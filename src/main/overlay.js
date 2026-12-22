'use strict';
// A trial: a small notice over the game when the clip key saves a clip. Off
// unless the user turns it on in Settings. The notice never takes focus or
// clicks, is left out of screen capture, and is closed again after a few
// seconds, so nothing stays in memory. Exclusive full-screen games draw over
// it; there only the clip sound is heard.
const path=require('node:path');
const {translate}=require('../i18n');

const SRC=path.join(__dirname,'..');
const WIDTH=360,HEIGHT=110,MARGIN=28,INSET=15,SHOW_MS=3000;

function clock(seconds){const total=Math.max(0,Math.round(Number(seconds)||0));return Math.floor(total/60)+':'+String(total%60).padStart(2,'0');}

function functions(ctx){
 // The words on the notice: "Son 2:00, Team Fortress 2".
 function overlayText(clip){
  const lang=ctx.state.language==='en'?'en':'tr',text=value=>translate(value,lang);
  const held=clip?.seconds||ctx.state.duration,game=clip?.game&&clip.game!=='İçe aktarılanlar'?clip.game:'';
  return{title:text('Klip kaydedildi'),sub:(lang==='en'?'Last ':'Son ')+clock(held)+(game?', '+game:''),lang};
 }
 function closeOverlay(){
  clearTimeout(ctx.overlayTimer);ctx.overlayTimer=null;
  const win=ctx.overlayWindow;ctx.overlayWindow=null;
  if(win&&!win.isDestroyed())win.destroy();
 }
 // preview: from Settings, shown even while Ember's own window is in front.
 async function showClipOverlay(clip,{preview=false}={}){
  if(!preview&&(!ctx.state.clipOverlay||ctx.win?.isFocused?.()))return false;
  const {BrowserWindow,screen}=ctx.electron;if(!BrowserWindow||!screen)return false;
  closeOverlay();
  const display=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()),area=display.bounds;
  const win=ctx.overlayWindow=new BrowserWindow({
   x:Math.round(area.x+area.width-MARGIN-(WIDTH-INSET)),y:Math.round(area.y+MARGIN-INSET),width:WIDTH,height:HEIGHT,
   show:false,frame:false,transparent:true,resizable:false,movable:false,minimizable:false,maximizable:false,fullscreenable:false,
   focusable:false,skipTaskbar:true,alwaysOnTop:true,hasShadow:false,backgroundColor:'#00000000',title:'Ember',
   webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true,javascript:true,backgroundThrottling:false}
  });
  win.setIgnoreMouseEvents(true);
  win.setContentProtection(true);// kept out of screen capture, so never in a clip
  win.setAlwaysOnTop(true,'screen-saver');
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',event=>event.preventDefault());
  try{
   await win.loadFile(path.join(SRC,'ui','overlay.html'),{hash:encodeURIComponent(JSON.stringify({...overlayText(clip),ms:SHOW_MS}))});
   if(win.isDestroyed()||ctx.overlayWindow!==win)return false;
   win.showInactive();
   ctx.overlayTimer=setTimeout(closeOverlay,SHOW_MS+400);ctx.overlayTimer.unref?.();
   return true;
  }catch(error){if(ctx.overlayWindow===win)closeOverlay();throw error;}
 }
 return{overlayText,showClipOverlay,closeOverlay};
}

function create(ctx){ctx.overlayWindow=null;ctx.overlayTimer=null;}

function register(ctx){
 ctx.handle('overlay-preview',()=>ctx.showClipOverlay({seconds:ctx.state.duration,game:ctx.capture?.focus?ctx.capture.lastGame:''},{preview:true}));
 ctx.app.on('will-quit',()=>ctx.closeOverlay());
}

module.exports={functions,create,register};
