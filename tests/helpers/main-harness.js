'use strict';
// Boots the real main process (src/main.js) against fake Electron, a fake
// capture engine and fake media tools, so tests can call the same commands the
// window calls and watch what the main process sends back. Nothing here reaches
// the real engine, ffmpeg, the registry, the network or the Recycle Bin.
const Module=require('node:module'),path=require('node:path'),fs=require('node:fs'),fsp=require('node:fs/promises'),os=require('node:os'),util=require('node:util'),childProcess=require('node:child_process'),{EventEmitter}=require('node:events');
const SRC=path.resolve(__dirname,'../../src');
const CAPTURE=path.join(SRC,'capture.js'),UPDATES=path.join(SRC,'updates.js');

let current=null;// the harness whose fakes answer process-wide calls

const DEFAULT_MEDIA={streams:[{codec_type:'video',codec_name:'h264',width:1920,height:1080,avg_frame_rate:'60/1',duration:'20'},{codec_type:'audio',codec_name:'aac',channels:2,sample_rate:'48000',tags:{title:'Birleşik ses'}}],format:{duration:'20'}};
function mediaOf(file){try{const value=JSON.parse(fs.readFileSync(file,'utf8'));if(value&&value.fakeMedia)return value.fakeMedia;}catch{}return DEFAULT_MEDIA;}
function mediaFile(file,media=DEFAULT_MEDIA){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify({fakeMedia:media}));return file;}
function withDuration(media,seconds){const text=String(seconds);return{...media,streams:media.streams.map(stream=>({...stream,duration:text})),format:{...media.format,duration:text}};}

// --- process-wide tool fakes -------------------------------------------------
function fakeChild(){const child=new EventEmitter();child.stdout=new EventEmitter();child.stderr=new EventEmitter();child.stdin=new EventEmitter();child.stdin.end=()=>{};child.stdin.write=()=>true;child.pid=0;child.unref=()=>{};child.kill=()=>{};return child;}
function fakeSpawn(command,args=[]){
 const tool=path.basename(String(command)).toLowerCase(),child=fakeChild();
 current?.spawned.push({tool,args:[...args]});
 setImmediate(()=>{
  try{
   if(tool==='ffprobe.exe'){
    const file=args.at(-1);if(args.includes('-show_packets')){child.stdout.emit('data',Buffer.from(JSON.stringify({packets:[],frames:[]})));}else{if(!fs.existsSync(file))throw new Error(file+': No such file or directory');child.stdout.emit('data',Buffer.from(JSON.stringify(mediaOf(file))));}
    child.emit('close',0);
   }else if(tool==='ffmpeg.exe'){
    if(current?.ffmpegError){child.stderr.emit('data',Buffer.from(current.ffmpegError));child.emit('close',1);return;}
    const output=args.at(-1),input=args[args.indexOf('-i')+1],t=args.indexOf('-t'),media=mediaOf(input);
    if(output&&output!=='-'){if(args.includes('-n')&&fs.existsSync(output)){child.emit('close',0);return;}mediaFile(output,t>=0?withDuration(media,Number(args[t+1])):media);}
    child.emit('close',0);
   }else{child.emit('spawn');}
  }catch(error){child.stderr.emit('data',Buffer.from(error.message));child.emit('close',1);}
 });
 return child;
}
function execAnswer(file,args){
 const tool=path.basename(String(file)).toLowerCase();
 if(tool==='window-watcher.exe')return JSON.stringify(current?.windows||[]);
 return null;
}
function fakeExecFile(file,args,options,callback){
 if(typeof args==='function'){callback=args;args=[];}else if(typeof options==='function'){callback=options;}
 const child=fakeChild(),tool=path.basename(String(file)).toLowerCase();
 child.stdin.end=body=>{setImmediate(()=>{
  if(tool==='recycle-bin.exe'){const request=JSON.parse(body||'{}');current?.trashRequests.push(request);const data=request.action==='list'?(current?.trashRows||[]):null;callback?.(null,JSON.stringify({data}),'');return;}
  callback?.(new Error('unexpected tool '+tool),'','');
 });};
 if(tool==='powershell.exe'){setImmediate(()=>{
  // Two PowerShell jobs exist: putting a file on the clipboard and listing microphones.
  if(String(args.at(-1)).includes('MMDevices')){current?.microphoneRequests.push(args);if(current?.microphoneError)callback?.(new Error(current.microphoneError),'','');else callback?.(null,JSON.stringify(current?.microphoneRows??[]),'');return;}
  current?.clipboard.push({args:[...args],file:options?.env?.EMBER_CLIPBOARD_FILE});callback?.(null,'','');
 });return child;}
 if(tool!=='recycle-bin.exe')setImmediate(()=>{const out=execAnswer(file,args);if(out===null)callback?.(new Error('unexpected tool '+tool),'','');else callback?.(null,out,'');});
 return child;
}
fakeExecFile[util.promisify.custom]=(file,args,options)=>new Promise((resolve,reject)=>fakeExecFile(file,args,options,(error,stdout,stderr)=>error?reject(error):resolve({stdout,stderr})));
childProcess.spawn=fakeSpawn;childProcess.execFile=fakeExecFile;

// --- fake capture engine -----------------------------------------------------
class FakeCapture extends EventEmitter{
 constructor(root,options={}){
  super();this.root=root;this.options=options;this.running=false;this.started=0;this.audio=[];this.dynamicAudio=false;this.recoveryManifests=[];this.recoveryRequired=null;this.lastGame='Masaüstü';this.focus=false;this.calls=[];this.saved=0;
  this.obs={ready:false,call:async(type,data)=>{this.calls.push({obs:type,data});return{};}};
  current.capture=this;current.captures.push(this);
 }
 get displaySelection(){return{requestedMonitorId:this.config?.monitorId||'',actualMonitorId:'display-1'};}
 async start(config,buffer){this.calls.push({start:buffer});if(current.startGate)await current.startGate;if(current.startError)throw new Error(current.startError);this.running=true;this.started=Date.now();this.video={method:'game'};}
 async stop(options={}){this.calls.push({stop:options});if(current.stopGate)await current.stopGate;this.running=false;}
 async save(){const file=path.join(this.bufferDir,'replay-'+(++this.saved)+'.mkv');mediaFile(file);this.calls.push({save:file});return file;}
 async listDisplays(){return[{id:'display-1',name:'Ekran 1'}];}
 async setAudioEnabled(track,enabled){this.calls.push({track,enabled});}
 async refreshRecoveries(){}
 async refreshGameProfile(){this.calls.push('refresh-game-profile');}
 async archiveRecoveries(folder){const archive=path.join(folder,'.recovery-archive');await fsp.mkdir(archive,{recursive:true});this.recoveryManifests=[];return archive;}
 async recoverReplays(){this.calls.push('recover');this.recoveryManifests=[];this.recoveryRequired=null;}
 async completeRecovery(file){this.calls.push({complete:file});}
}

// --- module interception -----------------------------------------------------
const originalLoad=Module._load;
Module._load=function(request,parent,isMain){
 if(current&&request==='electron')return current.electron;
 if(current&&parent&&(request.startsWith('.')||path.isAbsolute(request))){
  let resolved;try{resolved=Module._resolveFilename(request,parent,isMain);}catch{}
  if(resolved===CAPTURE)return{Capture:FakeCapture};
  if(resolved===UPDATES){const real=originalLoad.apply(this,arguments);class Updates extends real.Updates{constructor(options){super({...options,transport:current.updateTransport});}}return{...real,Updates};}
 }
 return originalLoad.apply(this,arguments);
};
function forgetSource(){for(const key of Object.keys(require.cache))if(key.startsWith(SRC+path.sep))delete require.cache[key];}

// --- fake Electron -----------------------------------------------------------
function fakeElectron(h){
 const listeners=new Map(),on=(name,fn)=>{if(!listeners.has(name))listeners.set(name,[]);listeners.get(name).push(fn);};
 const paths={appData:h.appData,videos:h.videos,temp:h.dir,userData:path.join(h.appData,'Electron')};
 const app={
  on,once:on,setName(){},setAppUserModelId(){},setLoginItemSettings(value){h.loginItems.push(value);},
  setPath(name,value){paths[name]=value;},getPath:name=>{if(!paths[name])throw new Error('no path '+name);return paths[name];},
  getVersion:()=>h.version,get isPackaged(){return h.packaged;},requestSingleInstanceLock:()=>true,getAppMetrics:()=>[],
  whenReady:()=>({then(fn){h.ready=Promise.resolve().then(fn);return h.ready;}}),
  relaunch(options){h.relaunched.push(options);},
  quit(){h.quitCalls++;let prevented=false;const event={preventDefault(){prevented=true;}};for(const fn of listeners.get('before-quit')||[])fn(event);if(prevented)return;for(const fn of listeners.get('will-quit')||[])fn({preventDefault(){}});h.exited=true;h.onExit?.();},
  emit(name,...args){for(const fn of listeners.get(name)||[])fn(...args);},
  listenerCount:name=>(listeners.get(name)||[]).length,
 };
 class BrowserWindow extends EventEmitter{
  constructor(options){
   super();this.options=options;this.visible=!!options.show;this.minimized=false;this.maximized=false;this.focused=!!options.show;this.destroyed=false;h.windows.push(this);
   // The first window is the main one; later ones (the in-game notice) are kept apart.
   if(!h.window)h.window=this;else h.overlays.push(this);
   const contents=new EventEmitter();contents.mainFrame={};contents.send=(channel,data)=>{h.sent.push({channel,data,at:Date.now()});};contents.isDestroyed=()=>this.destroyed;contents.setWindowOpenHandler=fn=>{this.openHandler=fn;};contents.executeJavaScript=async()=>true;this.webContents=contents;
  }
  async loadFile(file,options){this.loaded=file;this.loadOptions=options;if(/index\.html$/.test(file))h.current=this;if(this===h.window&&h.loadDelay)await new Promise(resolve=>setTimeout(resolve,h.loadDelay));}
  setBounds(bounds){this.bounds=bounds;}setIgnoreMouseEvents(value){this.ignoresMouse=value;}setContentProtection(value){this.contentProtected=value;}setAlwaysOnTop(value,level){this.onTop=[value,level];}
  showInactive(){this.visible=true;this.shownInactive=true;}
  // Like Electron: when the last window goes and nobody listens for that, the app quits.
  destroy(){this.destroyed=true;this.visible=false;if(h.windows.every(win=>win.destroyed)){if(h.electron.app.listenerCount('window-all-closed'))h.electron.app.emit('window-all-closed');else h.electron.app.quit();}}
  isDestroyed(){return this.destroyed;}isVisible(){return this.visible;}isMinimized(){return this.minimized;}isFocused(){return this.focused;}isMaximized(){return this.maximized;}
  show(){this.visible=true;this.emit('show');}hide(){this.visible=false;this.focused=false;this.emit('hide');}focus(){this.focused=true;this.emit('focus');}
  minimize(){this.minimized=true;this.emit('minimize');}restore(){this.minimized=false;this.emit('restore');}maximize(){this.maximized=true;}unmaximize(){this.maximized=false;}
  close(){let prevented=false;this.emit('close',{preventDefault(){prevented=true;}});if(!prevented){this.destroyed=true;this.visible=false;this.emit('closed');}}
 }
 class Tray extends EventEmitter{constructor(icon){super();this.icon=icon;h.tray=this;}setToolTip(text){this.tooltip=text;}setContextMenu(menu){this.menu=menu;}popUpContextMenu(menu){h.popped=menu;}getBounds(){return h.trayBounds;}displayBalloon(options){h.balloons.push(options);}destroy(){}}
 return{
  app,BrowserWindow,Tray,
  ipcMain:{handle:(channel,fn)=>{h.handlers.set(channel,fn);}},
  dialog:{showOpenDialog:async(_win,options)=>{h.dialogs.push({open:options});return h.openAnswers.shift()||{canceled:true,filePaths:[]};},showMessageBox:async(_win,options)=>{h.dialogs.push({message:options});return h.messageAnswers.shift()||{response:0};}},
  screen:{getCursorScreenPoint:()=>({x:10,y:10}),getDisplayNearestPoint:()=>({bounds:{x:0,y:0,width:1920,height:1080}}),getDisplayMatching:()=>({bounds:{x:0,y:0,width:1920,height:1080},workArea:{x:0,y:0,width:1920,height:1032}})},
  shell:{openPath:async file=>{h.openedPaths.push(file);return '';},showItemInFolder:file=>{h.shown.push(file);},trashItem:async file=>{h.trashed.push(file);await fsp.rm(file);},openExternal:async url=>{h.opened.push(url);}},
  globalShortcut:{register:(key,fn)=>{if(h.takenKeys.includes(key))return false;h.shortcuts.set(key,fn);return true;},unregister:key=>{h.shortcuts.delete(key);},unregisterAll:()=>{h.shortcuts.clear();}},
  Menu:{buildFromTemplate:template=>template},
  nativeImage:{createFromPath:file=>({file})},
  protocol:{registerSchemesAsPrivileged(){},handle:(scheme,fn)=>{h.protocols.set(scheme,fn);}}
 };
}

/**
 * Start the main process. Options:
 *  settings: settings.json contents written before start (merged over defaults by the app)
 *  autoBuffer: shortcut for settings.autoBuffer (default false, so tests start stopped)
 *  show: whether the window starts visible (default true)
 */
async function bootMain(t,{settings={},autoBuffer=false,version='0.8.22',packaged=false,argv=[],env={},latest='0.8.22',fresh=false,loadDelay=0}={}){
 if(current&&!current.exited)throw new Error('previous main process is still running');
 const dir=await fsp.mkdtemp(path.join(os.tmpdir(),'ember-main-'));
 const h={dir,appData:path.join(dir,'appdata'),videos:path.join(dir,'videos'),version,packaged,handlers:new Map(),protocols:new Map(),shortcuts:new Map(),sent:[],dialogs:[],openAnswers:[],messageAnswers:[],shown:[],trashed:[],opened:[],balloons:[],loginItems:[],relaunched:[],spawned:[],trashRequests:[],trashRows:[],clipboard:[],windows:[],overlays:[],trayBounds:{x:1790,y:1036,width:24,height:40},loadDelay,openedPaths:[],microphoneRequests:[],microphoneRows:[],takenKeys:[],captures:[],quitCalls:0,exited:false};
 h.userData=path.join(h.appData,'Ember');h.folder=path.join(h.videos,'Ember');h.settingsFile=path.join(h.userData,'settings.json');
 h.updateTransport={json:async()=>({tag_name:'v'+latest,draft:false,prerelease:false,assets:[]}),bytes:async()=>Buffer.alloc(0),stream:async()=>{throw new Error('no download in tests');}};
 await fsp.mkdir(h.userData,{recursive:true});await fsp.mkdir(h.videos,{recursive:true});
 // fresh: no settings file at all, as on a first start.
 if(!fresh)await fsp.writeFile(h.settingsFile,JSON.stringify({autoBuffer,...settings}));
 h.electron=fakeElectron(h);current=h;
 const savedArgv=process.argv,savedEnv=process.env.EMBER_NEW_UI;process.argv=[process.execPath,...argv];if(env.EMBER_NEW_UI)process.env.EMBER_NEW_UI=env.EMBER_NEW_UI;else delete process.env.EMBER_NEW_UI;
 forgetSource();
 try{require(path.join(SRC,'main.js'));await h.ready;}finally{process.argv=savedArgv;if(savedEnv===undefined)delete process.env.EMBER_NEW_UI;else process.env.EMBER_NEW_UI=savedEnv;}
 h.request=(name,...args)=>{const handler=h.handlers.get('klip:'+name);if(!handler)throw new Error('no command '+name);const win=h.current||h.window;return handler({sender:win.webContents,senderFrame:win.webContents.mainFrame},...args);};
 h.call=async(name,...args)=>{const result=await h.request(name,...args);if(result.error)throw new Error(result.error);return result.data;};
 h.settings=()=>JSON.parse(fs.readFileSync(h.settingsFile,'utf8'));
 h.states=()=>h.sent.filter(item=>item.channel==='native-state').map(item=>item.data);
 h.messages=()=>h.states().map(state=>state.message).filter(Boolean);
 h.clipFile=(relative,media)=>mediaFile(path.join(h.folder,relative),media);
 // The tray window: a right-click opens it; its page calls with its own sender.
 h.trayWindow=()=>h.windows.find(win=>!win.destroyed&&/tray\.html$/.test(win.loaded||''));
 h.openTray=async()=>{h.tray.emit('right-click');await h.until(()=>h.trayWindow(),'tray window');return h.trayWindow();};
 h.trayRequest=(name,...args)=>{const win=h.trayWindow();if(!win)throw new Error('no tray window');return h.handlers.get('klip:'+name)({sender:win.webContents,senderFrame:win.webContents.mainFrame},...args);};
 h.trayCall=async(name,...args)=>{const result=await h.trayRequest(name,...args);if(result.error)throw new Error(result.error);return result.data;};
 h.quit=async()=>{if(h.exited)return;const exited=new Promise(resolve=>{h.onExit=resolve;});h.electron.app.quit();let timer;await Promise.race([exited,new Promise(resolve=>{timer=setTimeout(resolve,5000);})]);clearTimeout(timer);};
 h.settle=()=>new Promise(resolve=>setTimeout(resolve,20));
 h.until=async(check,label='condition')=>{for(let i=0;i<200;i++){if(check())return;await new Promise(resolve=>setTimeout(resolve,10));}throw new Error('timed out waiting for '+label);};
 t.after(async()=>{h.stopGate=null;h.startGate=null;await h.quit();if(!h.exited){h.messageAnswers.unshift({response:1});await h.quit();}h.exited=true;await fsp.rm(dir,{recursive:true,force:true}).catch(()=>{});});
 return h;
}

module.exports={bootMain,DEFAULT_MEDIA,mediaFile,withDuration};
