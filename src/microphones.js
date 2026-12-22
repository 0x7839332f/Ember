// The microphones Windows has switched on, read from the audio endpoint list
// in the registry. Only reads; the id is the endpoint id the capture engine
// takes as its device_id ("{0.0.1.00000000}.{guid}").
const SCRIPT=[
 "$ErrorActionPreference='Stop'",
 "[Console]::OutputEncoding=[Text.Encoding]::UTF8",
 "$base='HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\MMDevices\\Audio\\Capture'",
 "$rows=@(Get-ChildItem -LiteralPath $base | ForEach-Object {",
 " $key=$_; $state=(Get-ItemProperty -LiteralPath $key.PSPath).DeviceState",
 " if($state -eq 1){",
 "  $p=Get-ItemProperty -LiteralPath (Join-Path $key.PSPath 'Properties') -ErrorAction SilentlyContinue",
 "  [pscustomobject]@{key=$key.PSChildName;device=[string]$p.'{a45c254e-df1c-4efd-8020-67d146a850e0},2';adapter=[string]$p.'{b3f8fa53-0004-438e-9003-51a46e139bfc},6'}",
 " }",
 "})",
 "ConvertTo-Json -InputObject $rows -Compress"
].join('\n');

function parseMicrophones(stdout){
 const rows=JSON.parse(String(stdout||'').replace(/^\uFEFF/,'').trim()||'[]');
 const list=Array.isArray(rows)?rows:[rows],seen=new Set(),result=[];
 for(const row of list){
  const key=String(row?.key||'').toLowerCase();
  if(!/^\{[0-9a-f-]{36}\}$/.test(key)||seen.has(key))continue;seen.add(key);
  const device=String(row.device||'').trim().slice(0,120),adapter=String(row.adapter||'').trim().slice(0,120);
  result.push({id:'{0.0.1.00000000}.'+key,name:device&&adapter?device+' ('+adapter+')':device||adapter||key});
 }
 return result.sort((a,b)=>a.name.localeCompare(b.name,'tr'));
}

function listMicrophones(execFile){
 return new Promise((resolve,reject)=>{
  execFile('powershell.exe',['-NoLogo','-NoProfile','-NonInteractive','-Command',SCRIPT],{windowsHide:true,timeout:10000,maxBuffer:256*1024,encoding:'utf8'},(error,stdout)=>{
   if(error){reject(new Error('Mikrofonlar okunamadı.'));return;}
   try{resolve(parseMicrophones(stdout));}catch{reject(new Error('Mikrofonlar okunamadı.'));}
  });
 });
}

module.exports={listMicrophones,parseMicrophones};
