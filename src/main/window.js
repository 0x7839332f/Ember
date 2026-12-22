'use strict';
// The main window: creating it, showing it, the window buttons and the state
// messages sent to it. Closing the window only hides it; Ember keeps running
// in the tray.
const path=require('node:path'),{pathToFileURL}=require('node:url');
const {translate}=require('../i18n');
const {shouldStartHidden}=require('../startup');

const SRC=path.join(__dirname,'..');
const DEVICE_LOGIN=new Set(['https://github.com/login/device','https://github.com/login/device/']);
// The start-up card appears only when the window takes longer than this to load,
// so a quick start never flashes it.
const SPLASH_AFTER_MS=350;
// The new interface (src/ui) opens only with --new-ui or EMBER_NEW_UI=1 while
// it is being built; the old one stays the default.
function interfacePage({argv=process.argv,env=process.env}={}){
 return argv.includes('--new-ui')||env.EMBER_NEW_UI==='1'?path.join(SRC,'ui','index.html'):path.join(SRC,'index.html');
}

function functions(ctx){
 function showMainWindow(){const win=ctx.win;if(win&&!win.isDestroyed()){if(win.isMinimized())win.restore();win.show();win.focus();}}
 // True while someone can see the window: shown and not minimised.
 function windowShowing(){const win=ctx.win;return !!win&&!win.isDestroyed()&&win.isVisible()&&!win.isMinimized();}
 function status(message,extra={}){
  const win=ctx.win;if(!win||win.isDestroyed()||win.webContents.isDestroyed())return;
  const capture=ctx.capture;
  win.webContents.send('native-state',{message,saving:ctx.saving,running:!!capture?.running,captureHealth:capture?.health,engineRecovery:ctx.engineRecovery.state(),recordingHealth:ctx.recordingHealth.read(capture),displaySelection:capture?.displaySelection,recovery:ctx.recovery.state(),buffered:capture?.running?Math.min(ctx.state.duration,Math.floor((Date.now()-capture.started)/1000)):0,...extra});
 }
 // Once a second: refresh the window while it can be seen and keep engine
 // recovery moving. A hidden window gets no messages; it is brought up to date
 // the moment it is shown again.
 function tick(){
  if(windowShowing())ctx.status('');else if(ctx.capture)ctx.recordingHealth.read(ctx.capture);
  ctx.engineRecovery.tick();
 }
 async function confirmRecoveryDiscard(restarting=false){
  const win=ctx.win;
  if(!win?.isVisible()||win.isMinimized())ctx.showMainWindow();
  const text=value=>translate(value,ctx.state.language);
  const choice=await ctx.dialog.showMessageBox(ctx.win,{
   type:'warning',
   title:text('Kaydedilmemiş RAM Tamponu'),
   message:text('RAM tamponu henüz güvenli bir klip olarak kaydedilmedi.'),
   detail:text(restarting?'Yeniden başlatırsan bu tampon silinir. Ember’ı açık tutup diskte yer açtıktan sonra Kurtar’a basabilirsin.':'Çıkarsan bu tampon silinir. Ember’ı açık tutup diskte yer açtıktan sonra Kurtar’a basabilirsin.'),
   buttons:[text('Vazgeç'),text(restarting?'Tamponu Sil ve Yeniden Başlat':'Tamponu Sil Ve Çık')],
   defaultId:0,cancelId:0,noLink:true
  });
  return choice.response===1;
 }
 function windowAction(action){
  const win=ctx.win;
  if(action==='minimize')win.minimize();
  else if(action==='maximize')win.isMaximized()?win.unmaximize():win.maximize();
  else if(action==='close')win.close();
 }
 // A small card with the mark while the main window loads. It never takes focus
 // from a game and is gone as soon as the main window shows.
 function showSplash(){
  const {BrowserWindow}=ctx.electron;if(ctx.splash||!BrowserWindow||ctx.win?.isVisible())return;
  const lang=ctx.state.language==='en'?'en':'tr',data={label:lang==='en'?'Starting':'Açılıyor',version:ctx.app.getVersion(),lang};
  const splash=ctx.splash=new BrowserWindow({width:440,height:260,show:false,frame:false,resizable:false,minimizable:false,maximizable:false,fullscreenable:false,skipTaskbar:true,center:true,backgroundColor:'#1b1c1b',title:'Ember',icon:path.join(SRC,'icon.ico'),webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});
  splash.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  splash.webContents.on('will-navigate',e=>e.preventDefault());
  splash.once('ready-to-show',()=>{if(ctx.splash===splash&&!splash.isDestroyed())splash.showInactive();});
  splash.loadFile(path.join(SRC,'ui','splash.html'),{hash:JSON.stringify(data)}).catch(()=>{});
 }
 function closeSplash(){
  clearTimeout(ctx.splashTimer);ctx.splashTimer=null;
  const splash=ctx.splash;ctx.splash=null;
  if(splash&&!splash.isDestroyed())splash.destroy();
 }
 async function createWindow(){
  const {BrowserWindow}=ctx.electron;
  const visible=!ctx.updateContext&&(ctx.revealRequested||!ctx.state.welcomeDone&&ctx.newInterface||!shouldStartHidden(ctx.state,ctx.process.argv));
  // The new interface opens hidden and shows once it has drawn, with the card
  // standing in if that takes a moment.
  const waitForPaint=visible&&ctx.newInterface;
  const win=ctx.win=new BrowserWindow({width:1280,height:800,minWidth:850,minHeight:650,show:visible&&!waitForPaint,backgroundColor:ctx.newInterface?'#181918':'#19171d',frame:false,title:'Ember',icon:path.join(SRC,'icon.ico'),autoHideMenuBar:true,webPreferences:{preload:path.join(SRC,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
  win.webContents.setWindowOpenHandler(({url})=>{if(DEVICE_LOGIN.has(url))ctx.shell.openExternal(url).catch(error=>ctx.status(error.message));return{action:'deny'};});
  const page=interfacePage({argv:ctx.process.argv,env:ctx.process.env});
  win.webContents.on('will-navigate',(e,url)=>{if(url!==pathToFileURL(page).href)e.preventDefault();});
  win.on('show',()=>ctx.closeSplash());
  if(waitForPaint){
   const reveal=()=>{ctx.closeSplash();if(!win.isDestroyed()&&!win.isVisible())win.show();};
   win.once('ready-to-show',reveal);
   ctx.splashTimer=setTimeout(()=>ctx.showSplash(),SPLASH_AFTER_MS);
   try{await win.loadFile(page);}finally{reveal();}
  }else await win.loadFile(page);
 }
 // Called once the window has loaded: the per-second tick and window events.
 function watchWindow(){
  const win=ctx.win;
  ctx.timer=setInterval(()=>ctx.tick(),1000);
  win.on('focus',()=>ctx.previewQueue.wake());
  win.on('close',e=>{if(!ctx.quitting){e.preventDefault();win.hide();}});
  for(const name of ['show','restore'])win.on(name,()=>ctx.status(''));
 }
 return{showMainWindow,windowShowing,status,tick,confirmRecoveryDiscard,windowAction,showSplash,closeSplash,createWindow,watchWindow};
}

function create(ctx){ctx.newInterface=interfacePage({argv:ctx.process.argv,env:ctx.process.env})===path.join(SRC,'ui','index.html');}

function register(ctx){
 ctx.handle('window',action=>ctx.windowAction(action));
}

module.exports={interfacePage,functions,create,register};
