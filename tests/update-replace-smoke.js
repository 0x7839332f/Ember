// Real update hand-over on copies: node tests/update-replace-smoke.js <installed old Ember folder> <new packaged Ember folder>
// Copies both, starts the real update helper on the old copy three times and checks:
//  1. a helper stopped while unpacking leaves the old version untouched,
//  2. a new version that dies at start is rolled back and the old one reopened,
//  3. a working new version replaces the old one and confirms its start.
// Both copies start through a small entry that gives them their own temporary
// profile and stands in for capture, hotkeys, the tray and Windows sign-in, so
// the Ember in daily use, its buffer, settings and clips are never touched.
const fs=require('node:fs/promises'),sync=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');

const ENTRY=`'use strict';
const electron=require('electron'),{app,BrowserWindow}=electron,fs=require('fs'),path=require('path'),{EventEmitter}=require('events');
const config=JSON.parse(fs.readFileSync(process.env.EMBER_SMOKE_CONFIG,'utf8'));
const version=require('./package.json').version,updating=process.argv.some(arg=>arg.startsWith('--update-health='));
const log=event=>fs.appendFileSync(config.log,JSON.stringify({pid:process.pid,version,updating,event,at:Date.now()})+'\\n');
log('start');
if(updating&&config.crashNew&&version===config.newVersion){log('crash');process.exit(7);}
app.disableHardwareAcceleration();
app.setPath('appData',config.appData);app.setPath('videos',config.videos);
app.setLoginItemSettings=()=>log('login-item-ignored');
electron.globalShortcut.register=()=>true;electron.globalShortcut.unregister=()=>{};electron.globalShortcut.unregisterAll=()=>{};
class QuietTray extends EventEmitter{setToolTip(){}setContextMenu(){}setImage(){}displayBalloon(){}destroy(){}}
try{Object.defineProperty(electron,'Tray',{value:QuietTray,configurable:true});}catch{log('tray-not-replaced');}
for(const name of ['show','focus','showInactive','moveTop'])BrowserWindow.prototype[name]=function(){log('window-'+name);};
const {Capture}=require('./src/capture.js');
Capture.prototype.listDisplays=async function(){if(this.acceptDisplays)await this.acceptDisplays([{id:'smoke',name:'Smoke',width:1920,height:1080,x:0,y:0,primary:true}]);return this.displays||[];};
Capture.prototype.start=async function(settings,bufferDir){this.config=settings;this.bufferDir=bufferDir;this.started=Date.now();this.running=true;log('buffer-start');};
Capture.prototype.stop=async function(){this.running=false;};
const {Updates}=require('./src/updates.js');Updates.prototype.check=async function(){return this.update({status:'current',latestVersion:this.currentVersion,offer:false});};
app.on('will-quit',()=>log('quit'));
setTimeout(()=>{log('lifetime-over');app.exit(0);},config.lifetime).unref?.();
require('./src/main.js');
`;

const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function readVersion(root){return JSON.parse(await fs.readFile(path.join(root,'resources','app','package.json'),'utf8')).version;}
async function patchApp(root,version){
 const file=path.join(root,'resources','app','package.json'),pkg=JSON.parse(await fs.readFile(file,'utf8'));
 pkg.main='smoke-entry.js';if(version)pkg.version=version;
 await fs.writeFile(file,JSON.stringify(pkg,null,2));await fs.writeFile(path.join(root,'resources','app','smoke-entry.js'),ENTRY);
}
// Entry names with '/', as the release workflow's Compress-Archive writes them.
function zip(folder,output){
 const script=`Add-Type -AssemblyName System.IO.Compression,System.IO.Compression.FileSystem;$root='${folder.replaceAll("'","''")}';$name=Split-Path $root -Leaf;$zip=[IO.Compression.ZipFile]::Open('${output.replaceAll("'","''")}','Create');try{Get-ChildItem -LiteralPath $root -Recurse -File|ForEach-Object{$entry=$name+'/'+$_.FullName.Substring($root.Length+1).Replace('\\','/');[void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$_.FullName,$entry,[IO.Compression.CompressionLevel]::Fastest)}}finally{$zip.Dispose()}`;
 const result=spawnSync('powershell.exe',['-NoProfile','-Command',script],{encoding:'utf8',windowsHide:true,timeout:900000});assert.equal(result.status,0,result.stderr);
}
async function digest(file){const hash=crypto.createHash('sha256');let size=0;for await(const chunk of sync.createReadStream(file)){hash.update(chunk);size+=chunk.length;}return{sha256:hash.digest('hex'),size};}
async function deadPid(){const child=spawn(process.execPath,['-e','0']);await new Promise(resolve=>child.once('exit',resolve));return child.pid;}
async function job(work,appRoot,archive,version,identity){
 const cacheDir=path.join(work,'profile','Ember','updates'),dir=path.join(cacheDir,'install-'+crypto.randomBytes(16).toString('hex'));await fs.mkdir(dir,{recursive:true});
 const helper=path.join(dir,'update-install.exe');await fs.copyFile(path.join(__dirname,'..','tools','update-install.exe'),helper);
 const jobFile=path.join(dir,'job.json');
 await fs.writeFile(jobFile,JSON.stringify({schema:1,appRoot,cacheDir,archivePath:archive,sha256:identity.sha256,size:identity.size,version,parentPid:await deadPid(),healthTimeoutMs:90000,waitTimeoutMs:10000,language:'tr',showProgress:false,resumeBuffer:true}));
 return{dir,helper,jobFile};
}
async function events(file){try{return(await fs.readFile(file,'utf8')).trim().split('\n').filter(Boolean).map(line=>JSON.parse(line));}catch{return[];}}

(async()=>{
 const [oldSource,newSource]=process.argv.slice(2);
 if(!oldSource||!newSource)throw new Error('Expected <installed old Ember folder> <new packaged Ember folder>');
 const work=await fs.mkdtemp(path.join(os.tmpdir(),'ember-update-smoke-'));
 const appRoot=path.join(work,'apps','Ember'),log=path.join(work,'events.jsonl'),config=path.join(work,'smoke.json');
 const base={appData:path.join(work,'profile'),videos:path.join(work,'Videos'),log,lifetime:12000,newVersion:'9.0.0'};
 await fs.writeFile(config,JSON.stringify(base));process.env.EMBER_SMOKE_CONFIG=config;
 const report={work};
 try{
  console.log('copying the old version…');await fs.cp(oldSource,appRoot,{recursive:true});
  const oldVersion=await readVersion(appRoot);report.oldVersion=oldVersion;await patchApp(appRoot);
  console.log('preparing the new version…');const staged=path.join(work,'new','Ember-win32-x64');await fs.cp(newSource,staged,{recursive:true});await patchApp(staged,base.newVersion);
  const cacheDir=path.join(work,'profile','Ember','updates');await fs.mkdir(cacheDir,{recursive:true});
  const archive=path.join(cacheDir,'Ember-v'+base.newVersion+'-win32-x64.zip');zip(staged,archive);const identity=await digest(archive);report.archiveBytes=identity.size;

  // 1. Stopped while unpacking.
  {const j=await job(work,appRoot,archive,base.newVersion,identity);const child=spawn(j.helper,['--job',j.jobFile],{stdio:'ignore',windowsHide:true});
   let reached=false;for(let i=0;i<1200&&!reached;i++){const progress=await fs.readFile(path.join(j.dir,'progress.json'),'utf8').then(JSON.parse,()=>null);reached=progress?.phase==='extracting'&&progress.progress>.2;if(!reached)await wait(25);}
   assert(reached,'the helper reached unpacking before it was stopped');
   spawnSync('taskkill.exe',['/PID',String(child.pid),'/T','/F'],{windowsHide:true});await new Promise(resolve=>child.exitCode!==null?resolve():child.once('exit',resolve));
   assert.equal(await readVersion(appRoot),oldVersion,'old version untouched after an interrupted unpack');assert(sync.existsSync(path.join(appRoot,'Ember.exe')));
   const {readInstallHistory}=require('../src/update-session');const history=await readInstallHistory({cacheDir,appRoot,currentVersion:oldVersion});
   report.interrupted={appVersion:await readVersion(appRoot),history:history?.status,leftover:(await fs.readdir(path.dirname(appRoot))).filter(name=>name.includes('-stage-'))};
   for(const name of report.interrupted.leftover)await fs.rm(path.join(path.dirname(appRoot),name),{recursive:true,force:true});}

  // 2. The new version dies at start: rolled back and the old one reopened.
  {await fs.writeFile(config,JSON.stringify({...base,crashNew:true}));const j=await job(work,appRoot,archive,base.newVersion,identity);
   const result=spawnSync(j.helper,['--job',j.jobFile],{encoding:'utf8',windowsHide:true,timeout:300000});
   const final=JSON.parse(await fs.readFile(path.join(j.dir,'result.json'),'utf8'));
   assert.equal(result.status,2,result.stdout+result.stderr);assert.equal(final.status,'rolled-back');assert.equal(await readVersion(appRoot),oldVersion);
   let seen=[];for(let i=0;i<200;i++){seen=await events(log);if(seen.some(e=>e.version===oldVersion&&!e.updating&&e.event==='start'))break;await wait(100);}
   report.rollback={status:final.status,reopened:final.reopened,appVersion:await readVersion(appRoot),crashed:seen.some(e=>e.event==='crash'),oldStarted:seen.some(e=>e.version===oldVersion&&!e.updating&&e.event==='start'),backup:!!final.backup};
   assert(report.rollback.crashed&&report.rollback.oldStarted,'the broken start and the reopened old version are both seen');
   for(let i=0;i<200&&!(await events(log)).some(e=>e.version===oldVersion&&e.event==='lifetime-over'||e.version===oldVersion&&e.event==='quit');i++)await wait(100);}

  // 3. A working new version.
  {await fs.writeFile(config,JSON.stringify(base));await fs.writeFile(log,'');const j=await job(work,appRoot,archive,base.newVersion,identity);
   const result=spawnSync(j.helper,['--job',j.jobFile],{encoding:'utf8',windowsHide:true,timeout:300000});
   const final=JSON.parse(await fs.readFile(path.join(j.dir,'result.json'),'utf8'));
   assert.equal(result.status,0,result.stdout+result.stderr+JSON.stringify(final));assert.equal(final.status,'installed');assert.equal(final.bufferRunning,true);
   const seen=await events(log);
   report.update={status:final.status,appVersion:await readVersion(appRoot),bufferRunning:final.bufferRunning,backupKept:!!final.backup&&sync.existsSync(final.backup),backupVersion:final.backup?await readVersion(final.backup):null,shown:seen.some(e=>e.event==='window-show'),loginItemWrites:seen.filter(e=>e.event==='login-item-ignored').length};
   assert.equal(report.update.appVersion,base.newVersion);assert.equal(report.update.backupVersion,oldVersion);
   for(let i=0;i<200&&!(await events(log)).some(e=>e.event==='lifetime-over'||e.event==='quit');i++)await wait(100);}
  report.ok=true;
 }finally{
  console.log(JSON.stringify(report,null,1));
  if(report.ok)await fs.rm(work,{recursive:true,force:true}).catch(error=>console.log('left for inspection: '+work+' ('+error.code+')'));
  else console.log('left for inspection: '+work);
 }
})().catch(error=>{console.error(error.stack||error);process.exitCode=1;});
