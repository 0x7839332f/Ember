// Long-session memory of the app side: node tests/memory-session.js <old Ember folder> <new Ember folder> [minutes]
// [minutes between openings, default 30]
// Runs copies of both versions side by side for the given time (default 120)
// with the same settings and the same clip folder, and samples every process
// of each app twice a minute. The capture engine is stood in for, because a
// second real engine would compete with the Ember in daily use; what changes
// between the versions is the window and the interface, and that is measured.
// The window is opened off screen and without focus: two minutes at the start,
// then hidden, and opened again from the tray every half hour for two minutes.
const fs=require('node:fs/promises'),sync=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawn,spawnSync}=require('node:child_process');

const ENTRY=`'use strict';
const electron=require('electron'),{app,BrowserWindow}=electron,fs=require('fs'),path=require('path');
const config=JSON.parse(fs.readFileSync(process.env.EMBER_MEASURE_CONFIG,'utf8'));
const log=row=>fs.appendFileSync(config.log,JSON.stringify({at:Date.now(),...row})+'\\n');
app.setPath('appData',config.appData);app.setPath('videos',config.videos);
app.setLoginItemSettings=()=>{};
electron.globalShortcut.register=()=>true;electron.globalShortcut.unregister=()=>{};electron.globalShortcut.unregisterAll=()=>{};
let trayMenu=null;
// No icon in the real tray: it goes as soon as it is made, and its menu is kept for the driver.
const Tray=electron.Tray.prototype;Tray.setToolTip=function(){try{this.destroy();}catch{}};Tray.setContextMenu=function(menu){trayMenu=menu;};Tray.displayBalloon=function(){};Tray.setImage=function(){};
// Off screen and without focus: the window is open as far as Ember knows, but never in the way.
const realShowInactive=BrowserWindow.prototype.showInactive;
BrowserWindow.prototype.show=function(){try{this.setBounds({x:-32000,y:-32000,width:1280,height:800});}catch{}return realShowInactive.call(this);};
BrowserWindow.prototype.focus=function(){};BrowserWindow.prototype.moveTop=function(){};
const {Capture}=require('./src/capture.js');
Capture.prototype.listDisplays=async function(){if(this.acceptDisplays)await this.acceptDisplays([{id:'measure',name:'Measure',width:1920,height:1080,x:0,y:0,primary:true}]);return this.displays||[];};
Capture.prototype.start=async function(settings,bufferDir){this.config=settings;this.bufferDir=bufferDir;this.started=Date.now();this.running=true;};
Capture.prototype.stop=async function(){this.running=false;};
const {Updates}=require('./src/updates.js');Updates.prototype.check=async function(){return this.update({status:'current',latestVersion:this.currentVersion,offer:false});};
const main=()=>BrowserWindow.getAllWindows().find(win=>!win.isDestroyed()&&/index\\.html/.test(win.webContents.getURL()));
const open=()=>{const item=trayMenu&&trayMenu.items.find(entry=>/Aç|Open/.test(entry.label||''));if(item){item.click();log({event:'open'});}else log({event:'no-open-item'});};
const hide=()=>{const win=main();if(win){win.hide();log({event:'hide'});}};
function sample(){
 const rows=app.getAppMetrics(),sum=key=>rows.reduce((total,row)=>total+(row.memory?.[key]||0),0),win=main();
 log({event:'sample',processes:rows.length,types:rows.map(row=>row.type),workingSetMB:Math.round(sum('workingSetSize')/1024),privateMB:Math.round(sum('privateBytes')/1024),cpu:Math.round(rows.reduce((t,r)=>t+(r.cpu?.percentCPUUsage||0),0)*10)/10,window:win?(win.isVisible()?'open':'hidden'):'closed'});
}
app.whenReady().then(()=>{
 const minute=60000,start=Date.now(),steps=[[2*minute,hide]];
 for(let at=config.every;at<config.minutes;at+=config.every){steps.push([at*minute,open],[(at+2)*minute,hide]);}
 for(const [at,action] of steps)setTimeout(action,at);
 setInterval(sample,30000);setTimeout(sample,20000);
 setTimeout(()=>{sample();log({event:'end'});app.exit(0);},config.minutes*minute);
});
require('./src/main.js');
`;

async function prepare(source,target){await fs.cp(source,target,{recursive:true});const file=path.join(target,'resources','app','package.json'),pkg=JSON.parse(await fs.readFile(file,'utf8'));pkg.main='measure-entry.js';await fs.writeFile(file,JSON.stringify(pkg,null,2));await fs.writeFile(path.join(target,'resources','app','measure-entry.js'),ENTRY);return pkg.version;}
async function clips(ffmpeg,folder,count){
 const games=['Team Fortress 2','Quake Live','Counter-Strike 2','Minecraft'],sources=['testsrc2','smptebars','rgbtestsrc','mandelbrot'];
 for(let i=0;i<count;i++){const game=games[i%games.length],dir=path.join(folder,game);await fs.mkdir(dir,{recursive:true});const file=path.join(dir,'Klip '+String(i+1).padStart(3,'0')+'.mp4');
  const result=spawnSync(ffmpeg,['-v','error','-n','-f','lavfi','-i',sources[i%sources.length]+'=size=640x360:rate=30','-t','2','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p',file],{windowsHide:true,timeout:30000});
  if(result.status!==0)throw new Error('ffmpeg failed');
  const time=new Date(Date.now()-i*3600000);await fs.utimes(file,time,time);}
}
function summary(rows,label){
 const samples=rows.filter(row=>row.event==='sample'),pick=state=>samples.filter(row=>row.window===state&&row.at-samples[0].at>5*60000);
 const stats=list=>{if(!list.length)return null;const values=list.map(row=>row.workingSetMB).sort((a,b)=>a-b);return{samples:list.length,medianMB:values[Math.floor(values.length/2)],maxMB:values.at(-1),minMB:values[0]};};
 const tail=samples.slice(-10).map(row=>row.workingSetMB);
 return{label,first:samples[0]?.workingSetMB,open:stats(samples.filter(row=>row.window==='open')),hidden:stats(pick('hidden')),closed:stats(pick('closed')),lastTenMB:tail,processesHiddenOrClosed:samples.filter(row=>row.window!=='open').map(row=>row.processes).at(-1),cpuMean:Math.round(samples.reduce((t,r)=>t+r.cpu,0)/Math.max(1,samples.length)*10)/10,events:rows.filter(row=>row.event!=='sample').map(row=>row.event)};
}

(async()=>{
 const [oldSource,newSource,minutesText,everyText]=process.argv.slice(2),minutes=Number(minutesText)||120,every=Number(everyText)||30;
 if(!oldSource||!newSource)throw new Error('Expected <old Ember folder> <new Ember folder> [minutes]');
 const work=await fs.mkdtemp(path.join(os.tmpdir(),'ember-memory-')),videos=path.join(work,'Videos'),folder=path.join(videos,'Ember');
 console.log('work: '+work);
 await clips(path.join(__dirname,'..','tools','ffmpeg.exe'),folder,200);
 const runs=[];
 for(const [label,source] of [['old',oldSource],['new',newSource]]){
  const root=path.join(work,label,'Ember'),version=await prepare(source,root),appData=path.join(work,label+'-profile'),log=path.join(work,label+'.jsonl'),config=path.join(work,label+'.json');
  await fs.mkdir(path.join(appData,'Ember'),{recursive:true});
  await fs.writeFile(path.join(appData,'Ember','settings.json'),JSON.stringify({launch:false,launchMinimized:false,autoBuffer:true,folder,language:'tr',welcomeDone:true,hotkey:'Ctrl+Alt+Shift+F11',duration:120,storage:'ram',qualityMode:'bitrate',videoBitrate:100,fps:'60',resolution:'1920x1080'}));
  await fs.writeFile(config,JSON.stringify({appData,videos,log,minutes,every}));
  const child=spawn(path.join(root,'Ember.exe'),[],{env:{...process.env,EMBER_MEASURE_CONFIG:config},stdio:'ignore',windowsHide:true});
  runs.push({label,version,log,done:new Promise(resolve=>child.once('exit',resolve))});
 }
 await Promise.all(runs.map(run=>run.done));
 const report={minutes,work};
 for(const run of runs){const rows=(await fs.readFile(run.log,'utf8')).trim().split('\n').map(line=>JSON.parse(line));report[run.label]={version:run.version,...summary(rows,run.label)};await fs.copyFile(run.log,path.join(__dirname,'..','dist','memory-'+run.label+'.jsonl')).catch(()=>{});}
 console.log(JSON.stringify(report,null,1));
 await fs.rm(work,{recursive:true,force:true}).catch(()=>console.log('left: '+work));
})().catch(error=>{console.error(error.stack||error);process.exitCode=1;});
