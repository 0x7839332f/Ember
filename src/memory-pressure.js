const {execFile}=require('node:child_process');
const GIB=1073741824;
// When the whole computer slows down, the diagnostics journal shows that memory ran out but
// not which program took it. This watch reads the system-wide numbers the journal already
// collects every ten seconds and, only when they look like exhaustion, asks Windows once for
// the programs holding the most graphics and system memory. Only program names are kept.
const INSPECT_SCRIPT=[
 "$ErrorActionPreference='SilentlyContinue'",
 "$names=@{}; Get-Process | ForEach-Object { $names[$_.Id]=$_.Name }",
 "$gpu=@{}; Get-CimInstance Win32_PerfRawData_GPUPerformanceCounters_GPUProcessMemory | ForEach-Object { if($_.Name -match 'pid_(\\d+)_'){ $n=[string]$names[[int]$Matches[1]]; if($n){ if(-not $gpu.ContainsKey($n)){ $gpu[$n]=@(0.0,0.0) }; $gpu[$n][0]+=[double]$_.DedicatedUsage; $gpu[$n][1]+=[double]$_.SharedUsage } } }",
 "$topGpu=@($gpu.GetEnumerator() | Sort-Object { $_.Value[0]+$_.Value[1] } -Descending | Select-Object -First 4 | ForEach-Object { @{name=$_.Key;dedicated=$_.Value[0];shared=$_.Value[1]} })",
 "$topMemory=@(Get-Process | Group-Object Name | ForEach-Object { @{name=$_.Name;private=[double](($_.Group | Measure-Object PrivateMemorySize64 -Sum).Sum)} } | Sort-Object { $_.private } -Descending | Select-Object -First 4)",
 "@{gpu=$topGpu;memory=$topMemory} | ConvertTo-Json -Depth 4 -Compress"
].join('; ');
function inspectWindows({timeoutMs=12000,run=execFile}={}){
 return new Promise(resolve=>{
  run('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-Command',INSPECT_SCRIPT],{windowsHide:true,timeout:timeoutMs,maxBuffer:262144},(error,stdout)=>{
   if(error)return resolve(null);
   try{const data=JSON.parse(String(stdout).trim());resolve({gpu:rows(data.gpu,['dedicated','shared']),memory:rows(data.memory,['private'])});}catch{resolve(null);}
  });
 });
}
function rows(value,fields){
 const list=Array.isArray(value)?value:value&&typeof value==='object'?[value]:[];
 return list.filter(row=>row&&typeof row.name==='string'&&/^[\w .+()-]{1,64}$/.test(row.name)).slice(0,4).map(row=>{const clean={name:row.name};for(const field of fields)clean[field]=Number.isFinite(Number(row[field]))?Math.max(0,Number(row[field])):0;return clean;});
}
const gb=bytes=>(bytes/GIB).toFixed(1);
class MemoryPressureWatch{
 constructor({inspect=inspectWindows,now=Date.now,onEvent=()=>{},onAlert=()=>{},cooldownMs=120000,alertCooldownMs=600000,confirmMs=6000,delay=ms=>new Promise(resolve=>setTimeout(resolve,ms)),ownNames=['Ember','Ember.Capture','electron']}={}){
  Object.assign(this,{inspect,now,onEvent,onAlert,cooldownMs,alertCooldownMs,confirmMs,delay});this.own=new Set(ownNames.map(name=>name.toLowerCase()));this.samples=[];this.nextAt=0;this.nextAlertAt=0;this.busy=null;
 }
 // Accepts the journal row. Returns the reason for an inspection, or '' when nothing is wrong.
 reason(row){
  const native=row?.native||{},limit=native.systemCommitLimitBytes,free=native.systemAvailableCommitBytes;
  const available=Number.isFinite(native.systemAvailableRamBytes)?native.systemAvailableRamBytes:row?.system?.availableRamBytes;
  const used=Number.isFinite(limit)&&Number.isFinite(free)?limit-free:null,at=this.now();
  this.samples.push({at,used});while(this.samples.length&&at-this.samples[0].at>45000)this.samples.shift();
  if(Number.isFinite(available)&&available<1.5*GIB)return 'low-memory';
  if(used!==null&&free<2*GIB)return 'commit-limit';
  if(used!==null){
   // Three gibibytes in half a minute and still climbing: ordinary loading settles, a leak does not.
   const older=this.samples.find(sample=>sample.used!==null&&at-sample.at>=25000),previous=this.samples.at(-2);
   if(older&&previous&&previous.used!==null&&used-older.used>=3*GIB&&used-previous.used>=0.5*GIB)return 'rapid-growth';
  }
  return '';
 }
 observe(row){
  const reason=this.reason(row),at=this.now();
  if(!reason||this.busy||at<this.nextAt)return this.busy||Promise.resolve(false);
  this.nextAt=at+this.cooldownMs;
  const native=row.native||{},limit=native.systemCommitLimitBytes,free=native.systemAvailableCommitBytes;
  const available=Number.isFinite(native.systemAvailableRamBytes)?native.systemAvailableRamBytes:row.system?.availableRamBytes;
  const work=(async()=>{
   let found=null;try{found=await this.inspect();}catch{}
   const detail={reason,availableRamGb:Number.isFinite(available)?Number(gb(available)):-1,commitUsedGb:Number.isFinite(limit)&&Number.isFinite(free)?Number(gb(limit-free)):-1,commitLimitGb:Number.isFinite(limit)?Number(gb(limit)):-1,inspected:!!found};
   if(found){
    detail.topGpu=found.gpu.map(row=>row.name+' '+gb(row.dedicated)+'+'+gb(row.shared)+' GB').join('; ');
    detail.topMemory=found.memory.map(row=>row.name+' '+gb(row.private)+' GB').join('; ');
   }
   try{this.onEvent('memory-pressure',detail);}catch{}
   let culprit=found&&this.culprit(found);
   // A large game loading normally also grows fast. Before naming it, look again: only a
   // program that is still growing quickly a few seconds later is reported. When memory is
   // already nearly exhausted there is no time to wait.
   if(culprit&&reason==='rapid-growth')culprit=await this.confirm(culprit);
   if(culprit&&this.now()>=this.nextAlertAt){this.nextAlertAt=this.now()+this.alertCooldownMs;try{this.onAlert(culprit);}catch{}}
   return true;
  })();
  this.busy=work;const done=()=>{if(this.busy===work)this.busy=null;};work.then(done,done);return work;
 }
 async confirm(culprit){
  await this.delay(this.confirmMs);let again=null;try{again=await this.inspect();}catch{}
  if(!again)return null;
  const list=culprit.kind==='gpu'?again.gpu:again.memory,row=list.find(item=>item.name===culprit.name);if(!row)return null;
  const bytes=culprit.kind==='gpu'?row.dedicated+row.shared:row.private,grown=bytes-culprit.gigabytes*GIB;
  return grown>=1.5*GIB?{...culprit,gigabytes:Number(gb(bytes))}:null;
 }
 // One other program holding most of the memory is worth telling the user about by name.
 culprit(found){
  const gpu=found.gpu.find(row=>!this.own.has(row.name.toLowerCase())&&row.dedicated+row.shared>=6*GIB);
  if(gpu)return{kind:'gpu',name:gpu.name,gigabytes:Number(gb(gpu.dedicated+gpu.shared))};
  const memory=found.memory.find(row=>!this.own.has(row.name.toLowerCase())&&row.private>=12*GIB);
  if(memory)return{kind:'memory',name:memory.name,gigabytes:Number(gb(memory.private))};
  return null;
 }
}
module.exports={MemoryPressureWatch,inspectWindows,INSPECT_SCRIPT};
