'use strict';
// The main window: creating it, showing it, the window buttons and the state
// messages sent to it. Closing the window only hides it; Ember keeps running
// in the tray.
const path=require('node:path'),{pathToFileURL}=require('node:url');
const {translate}=require('../i18n');
const {shouldStartHidden}=require('../startup');
const {ClipSound}=require('../clip-sound');

const SRC=path.join(__dirname,'..');
// The start-up card appears only when the window takes longer than this to load,
// so a quick start never flashes it.
const SPLASH_AFTER_MS=350;
// A window kept hidden this long is closed to give its memory back; the tray
// opens it again where it was left.
const CLOSE_AFTER_MS=60000;
const PAGE=path.join(SRC,'ui','index.html');

function functions(ctx){
 // Shows the window, opening it again first if it was closed to save memory.
 function showMainWindow(){
  clearTimeout(ctx.closeTimer);ctx.closeTimer=null;
  const win=ctx.win;
  if(win&&!win.isDestroyed()){if(win.isMinimized())win.restore();win.show();win.focus();return Promise.resolve(win);}
  if(ctx.quitting)return Promise.resolve(null);
  ctx.reopening||=ctx.createWindow({reveal:true}).then(()=>{ctx.bindWindow();const next=ctx.win;if(next&&!next.isDestroyed())next.focus();return next;}).finally(()=>{ctx.reopening=null;});
  return ctx.reopening;
 }
 // Closes the hidden window. Recording, the clip key, the tray and the clip
 // sound go on without it.
 function releaseWindow(){
  const win=ctx.win;ctx.closeTimer=null;
  if(!win||win.isDestroyed()||win.isVisible()||ctx.quitting||ctx.updating||ctx.reopening)return false;
  if(ctx.updateContext&&!ctx.completedUpdateHealth)return false;
  ctx.win=null;ctx.clipSound?.prepare(ctx.state);win.destroy();return true;
 }
 function scheduleRelease(){
  clearTimeout(ctx.closeTimer);
  ctx.closeTimer=setTimeout(()=>ctx.releaseWindow(),Number(ctx.process.env.EMBER_WINDOW_CLOSE_MS)||CLOSE_AFTER_MS);ctx.closeTimer.unref?.();
 }
 // True while someone can see the window: shown and not minimised.
 function windowShowing(){const win=ctx.win;return !!win&&!win.isDestroyed()&&win.isVisible()&&!win.isMinimized();}
 function nativeState(message,extra={}){
  const capture=ctx.capture;
  return{message,saving:ctx.saving,running:!!capture?.running,captureHealth:capture?.health,engineRecovery:ctx.engineRecovery.state(),recordingHealth:ctx.recordingHealth.read(capture),displaySelection:capture?.displaySelection,recovery:ctx.recovery.state(),buffered:capture?.running?Math.min(ctx.state.duration,Math.floor((Date.now()-capture.started)/1000)):0,...extra};
 }
 // The tray window, when open, gets the same news without the clip list.
 function trayState(build){if(ctx.trayShowing?.()){const {clips,...rest}=typeof build==='function'?build():build;ctx.trayStatus(rest);}}
 function status(message,extra={}){
  const win=ctx.win;
  if(!win||win.isDestroyed()||win.webContents.isDestroyed()){
   // A failed save must not go unnoticed while the window is closed.
   if(extra.clipRequestCue&&ctx.state.sound!==false)ctx.clipSound?.play().catch(()=>{});
   if(extra.saveFailed&&message){ctx.missed=[...(ctx.missed||[]),{message,saveFailed:true}].slice(-5);try{ctx.tray?.displayBalloon({title:'Ember',content:message,iconType:'warning'});}catch{}}
   trayState(()=>nativeState(message,extra));
   return;
  }
  const payload=nativeState(message,extra);
  win.webContents.send('native-state',payload);
  trayState(payload);
 }
 // Once a second: refresh the windows that can be seen and keep engine
 // recovery moving. A hidden window gets no messages; it is brought up to date
 // the moment it is shown again.
 function tick(){
  if(windowShowing())ctx.status('');
  else if(ctx.trayShowing?.())trayState(nativeState(''));else if(ctx.capture)ctx.recordingHealth.read(ctx.capture);
  ctx.engineRecovery.tick();
 }
 async function confirmRecoveryDiscard(restarting=false){
  const win=ctx.win;
  if(!win||win.isDestroyed()||!win.isVisible()||win.isMinimized())await ctx.showMainWindow();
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
  const win=ctx.win;if(!win||win.isDestroyed())return;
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
 async function createWindow({reveal=false}={}){
  const {BrowserWindow}=ctx.electron;
  const visible=reveal||!ctx.updateContext&&(ctx.revealRequested||!ctx.state.welcomeDone||!shouldStartHidden(ctx.state,ctx.process.argv));
  // The window opens hidden and shows once it has drawn, with the card
  // standing in if that takes a moment.
  const waitForPaint=visible;
  const win=ctx.win=new BrowserWindow({width:1280,height:800,minWidth:850,minHeight:650,show:visible&&!waitForPaint,backgroundColor:'#181918',frame:false,title:'Ember',icon:path.join(SRC,'icon.ico'),autoHideMenuBar:true,webPreferences:{preload:path.join(SRC,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  const page=PAGE;
  win.webContents.on('will-navigate',(e,url)=>{if(url!==pathToFileURL(page).href)e.preventDefault();});
  win.on('show',()=>ctx.closeSplash());
  if(waitForPaint){
   const reveal=()=>{ctx.closeSplash();if(!win.isDestroyed()&&!win.isVisible())win.show();};
   win.once('ready-to-show',reveal);
   ctx.splashTimer=setTimeout(()=>ctx.showSplash(),SPLASH_AFTER_MS);
   try{await win.loadFile(page);}finally{reveal();}
  }else await win.loadFile(page);
 }
 // The events of the current window. A window that opened hidden, at sign-in
 // to Windows, is closed like any hidden one.
 function bindWindow(){
  const win=ctx.win;if(!win||win.isDestroyed())return;
  win.on('focus',()=>ctx.previewQueue.wake());
  win.on('close',e=>{if(!ctx.quitting){e.preventDefault();win.hide();}});
  for(const name of ['show','restore'])win.on(name,()=>{clearTimeout(ctx.closeTimer);ctx.closeTimer=null;ctx.status('');});
  win.on('hide',()=>ctx.scheduleRelease());
  if(!win.isVisible())ctx.scheduleRelease();
 }
 // Called once at start: the per-second tick and the first window's events.
 function watchWindow(){
  ctx.timer=setInterval(()=>ctx.tick(),1000);
  ctx.bindWindow();
 }
 return{showMainWindow,releaseWindow,scheduleRelease,windowShowing,status,tick,confirmRecoveryDiscard,windowAction,showSplash,closeSplash,createWindow,bindWindow,watchWindow};
}

function create(ctx){
 ctx.clipSound=new ClipSound({helper:path.join(ctx.toolDir,'clip-sound.exe'),cacheDir:path.join(ctx.app.getPath('userData'),'cache'),soundsDir:path.join(SRC,'sounds'),resolveCustom:file=>ctx.notificationSounds.resolve(file),run:(...args)=>ctx.run(...args),spawn:(...args)=>ctx.spawn(...args)});
}

function register(ctx){
 ctx.handle('window',action=>ctx.windowAction(action));
 ctx.app.on('will-quit',()=>ctx.clipSound.close());
 // Ember lives in the tray: closing its last window must not end it.
 ctx.app.on('window-all-closed',()=>{});
 // Where the window was, so a window opened again from the tray comes back there.
 ctx.handle('ui-state',value=>{const text=JSON.stringify(value??null);ctx.uiState=text.length<=20000&&value&&typeof value==='object'?JSON.parse(text):null;return true;});
}

module.exports={functions,create,register};
