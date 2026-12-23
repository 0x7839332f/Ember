'use strict';
// The tray icon and its menu. A right-click opens a small Ember window above
// the icon: the record block from the main window and four rows. It hides as
// soon as it loses focus, and is closed after a minute unused, so it holds no
// memory while Ember sits in the tray. Should that window fail to open, the
// plain Windows menu stands in. Double-click opens Ember, as before.
const path=require('node:path');
const {translate}=require('../i18n');

const SRC=path.join(__dirname,'..');
const ICON=path.join(SRC,'icon.ico');
const CARD_WIDTH=290,INSET=16,WIDTH=CARD_WIDTH+INSET*2,HEIGHT=330;
const CLOSE_AFTER_MS=60000,SHOW_FALLBACK_MS=600,REOPEN_GUARD_MS=300;
// What the tray window's page may ask for. Everything else stays with the main window.
const TRAY_COMMANDS=new Set(['tray-init','tray-size','tray-hide','tray-action','save','toggle','capture-retry']);
const TRAY_ACTIONS=new Set(['clips','settings','restart','quit']);

// Where the window goes: next to the icon, inside the work area, whichever
// edge the taskbar is on. The window has a clear margin for the card's shadow.
function placeTrayWindow(icon,workArea,size){
 const {width,height}=size,wa=workArea,cx=icon.x+icon.width/2,cy=icon.y+icon.height/2;
 const left=icon.x+icon.width<=wa.x+1,right=icon.x>=wa.x+wa.width-1,above=icon.y+icon.height<=wa.y+1;
 let x=left?wa.x:right?wa.x+wa.width-width:cx-width/2;
 let y=above?wa.y:left||right?cy-height/2:wa.y+wa.height-height;
 x=Math.min(Math.max(x,wa.x),wa.x+wa.width-width);y=Math.min(Math.max(y,wa.y),wa.y+wa.height-height);
 return{x:Math.round(x),y:Math.round(y),width:Math.round(width),height:Math.round(height)};
}

function functions(ctx){
 const text=message=>translate(message,ctx.state.language);
 // The plain Windows menu, used only when the tray window cannot open.
 function fallbackMenu(){
  return ctx.Menu.buildFromTemplate([
   {label:text('Ember’ı Aç'),click:ctx.showMainWindow},
   {label:text('Klip Al'),enabled:!ctx.engineRecovery.state().pending,click:()=>ctx.save().then(clips=>ctx.status('',{clips,saved:true})).catch(e=>ctx.status(e.message))},
   {label:text('Kurtarmayı Yeniden Dene'),visible:ctx.engineRecovery.state().canRetry,click:()=>ctx.engineRecovery.retry().catch(e=>ctx.status(e.message))},
   {type:'separator'},
   {label:text('Yeniden Başlat'),click:ctx.requestRestart},
   {label:text('Çıkış'),click:()=>ctx.app.quit()}
  ]);
 }
 const trayWindowAlive=()=>!!ctx.trayWindow&&!ctx.trayWindow.isDestroyed();
 function trayShowing(){return trayWindowAlive()&&ctx.trayWindow.isVisible();}
 // The record block's numbers, for the tray window while it is open.
 function trayStatus(payload){
  if(!trayShowing()||ctx.trayWindow.webContents.isDestroyed())return;
  ctx.trayWindow.webContents.send('native-state',payload);
 }
 // Settings or recovery changed: an open tray window reads everything again.
 function refreshTray(){if(trayShowing())ctx.trayWindow.webContents.send('native-state',{trayOpen:true});}
 function closeTrayWindow(){
  clearTimeout(ctx.trayCloseTimer);ctx.trayCloseTimer=null;clearTimeout(ctx.trayShowTimer);ctx.trayShowTimer=null;
  const win=ctx.trayWindow;ctx.trayWindow=null;ctx.trayPending=false;
  if(win&&!win.isDestroyed())win.destroy();
 }
 function hideTrayWindow(){
  if(!trayWindowAlive())return;
  ctx.trayPending=false;clearTimeout(ctx.trayShowTimer);ctx.trayShowTimer=null;
  if(ctx.trayWindow.isVisible()){ctx.trayHiddenAt=Date.now();ctx.trayWindow.hide();}
 }
 function revealTrayWindow(){
  const win=ctx.trayWindow;if(!win||win.isDestroyed())return;
  ctx.trayPending=false;clearTimeout(ctx.trayShowTimer);ctx.trayShowTimer=null;
  clearTimeout(ctx.trayCloseTimer);ctx.trayCloseTimer=null;
  positionTrayWindow();win.show();win.focus();
 }
 function positionTrayWindow(){
  const win=ctx.trayWindow;if(!win||win.isDestroyed())return;
  const {screen}=ctx.electron,icon=ctx.tray?.getBounds?.()||{x:0,y:0,width:0,height:0};
  const display=screen.getDisplayMatching?.(icon)||screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  win.setBounds(placeTrayWindow(icon,display.workArea||display.bounds,{width:WIDTH,height:ctx.trayHeight||HEIGHT}));
 }
 function createTrayWindow(){
  const {BrowserWindow}=ctx.electron;
  const win=ctx.trayWindow=new BrowserWindow({
   width:WIDTH,height:ctx.trayHeight||HEIGHT,show:false,frame:false,transparent:true,resizable:false,movable:false,minimizable:false,maximizable:false,fullscreenable:false,
   skipTaskbar:true,alwaysOnTop:true,hasShadow:false,backgroundColor:'#00000000',title:'Ember',
   webPreferences:{preload:path.join(SRC,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}
  });
  win.setContentProtection?.(true);// kept out of screen capture, so never in a clip
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',event=>event.preventDefault());
  win.on('blur',()=>hideTrayWindow());
  win.on('hide',()=>{clearTimeout(ctx.trayCloseTimer);ctx.trayCloseTimer=setTimeout(closeTrayWindow,Number(ctx.process.env.EMBER_TRAY_CLOSE_MS)||CLOSE_AFTER_MS);ctx.trayCloseTimer.unref?.();});
  win.on('closed',()=>{if(ctx.trayWindow===win)ctx.trayWindow=null;});
  win.loadFile(path.join(SRC,'ui','tray.html')).catch(()=>{if(ctx.trayWindow===win){closeTrayWindow();ctx.tray?.popUpContextMenu?.(fallbackMenu());}});
  return win;
 }
 // The page shows itself once it has measured its height; should it not
 // answer quickly, the window shows at the last height it had.
 function openTrayWindow(){
  if(ctx.quitting)return;
  try{
   const fresh=!trayWindowAlive();
   if(fresh)createTrayWindow();else ctx.trayWindow.webContents.send('native-state',{trayOpen:true});
   ctx.trayPending=true;clearTimeout(ctx.trayShowTimer);
   ctx.trayShowTimer=setTimeout(revealTrayWindow,SHOW_FALLBACK_MS);ctx.trayShowTimer.unref?.();
  }catch{closeTrayWindow();ctx.tray?.popUpContextMenu?.(fallbackMenu());}
 }
 // Clicking the icon while the window is open closes it; the click first
 // takes focus away, so a click just after that hide is the same click.
 function toggleTrayWindow(){
  if(trayShowing()){hideTrayWindow();return;}
  if(Date.now()-(ctx.trayHiddenAt||0)<REOPEN_GUARD_MS)return;
  openTrayWindow();
 }
 function createTray(){
  const {Tray,nativeImage}=ctx.electron;
  const tray=ctx.tray=new Tray(nativeImage.createFromPath(ICON));
  tray.setToolTip('Ember');
  tray.on('right-click',toggleTrayWindow);
  tray.on('double-click',()=>{hideTrayWindow();ctx.showMainWindow();});
 }
 // The rows of the tray window.
 function trayAction(name){
  if(!TRAY_ACTIONS.has(name))throw new Error('Bilinmeyen tepsi komutu.');
  hideTrayWindow();
  if(name==='quit'){ctx.app.quit();return;}
  if(name==='restart'){ctx.requestRestart();return;}
  const win=ctx.win,open=win&&!win.isDestroyed()&&!win.webContents.isDestroyed();
  // A closed window opens again on that screen; an open one is told to go there.
  if(open)win.webContents.send('native-state',{navigate:name});
  else ctx.uiState=name==='clips'?{screen:'clips',filter:{}}:{...(ctx.uiState||{}),screen:'settings',player:null};
  ctx.showMainWindow();
 }
 return{refreshTray,createTray,trayShowing,revealTrayWindow,positionTrayWindow,trayStatus,openTrayWindow,hideTrayWindow,closeTrayWindow,toggleTrayWindow,trayAction,fallbackMenu};
}

function create(ctx){ctx.trayWindow=null;ctx.trayPending=false;ctx.trayHeight=0;ctx.trayHiddenAt=0;}

function register(ctx){
 ctx.handle('tray-init',()=>ctx.initialState());
 // The page's measured height; the first one shows the window.
 ctx.handle('tray-size',size=>{
  const height=Math.round(Number(size?.height));
  if(!Number.isFinite(height)||height<100||height>900)throw new Error('Geçersiz boyut.');
  ctx.trayHeight=height+INSET*2;
  if(ctx.trayPending)ctx.revealTrayWindow();else if(ctx.trayShowing())ctx.positionTrayWindow();
  return true;
 });
 ctx.handle('tray-hide',()=>{ctx.hideTrayWindow();return true;});
 ctx.handle('tray-action',name=>{ctx.trayAction(String(name||''));return true;});
 ctx.app.on('will-quit',()=>ctx.closeTrayWindow());
}

module.exports={TRAY_COMMANDS,TRAY_ACTIONS,placeTrayWindow,functions,create,register};
