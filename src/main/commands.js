'use strict';
// The gate every command from the window passes through. Only the main
// window's own page may call; while quitting nothing runs, and while an
// update or an audio device change is being prepared only the window buttons
// and the update commands do. Commands that read or write clip files are
// tracked, so quitting and updating wait for them.

const ALWAYS_ALLOWED=new Set(['window','update-state','update-install']);
const TRACKED=new Set(['trim','toggle','delete','trash-restore','settings','audio','import','notification-sound-import','recover-replays','library','clip-metadata','trash-list','editor-audio','editor-timeline']);

function functions(ctx){
 function handle(name,fn){
  ctx.ipcMain.handle('klip:'+name,async(e,...args)=>{
   const win=ctx.win;
   if(!win||win.isDestroyed()||e.sender!==win.webContents||e.senderFrame!==win.webContents.mainFrame)throw new Error('İstek reddedildi');
   try{
    if(ctx.quitting)throw new Error('Uygulama kapanıyor.');
    if((ctx.updating||ctx.deviceChanging)&&!ALWAYS_ALLOWED.has(name))throw new Error('Güncelleme hazırlanıyor.');
    return{data:await (TRACKED.has(name)?ctx.trackOperation(()=>fn(...args)):fn(...args))};
   }catch(error){return{error:error.message};}
  });
 }
 // Everything the window needs to draw its first screen.
 async function initialState(){
  const {capture}=ctx;
  const running=!!capture.running,buffered=running?Math.min(ctx.state.duration,Math.floor((Date.now()-capture.started)/1000)):0;
  return{running,buffered,audio:(capture.audio||[]).map(({track,id,name,exe})=>({track,id,name,exe})),engineRecovery:ctx.engineRecovery.state(),focus:{game:capture.lastGame,isGame:!!capture.focus},captureSource:capture.video?.method||'game',settings:await ctx.notificationSounds.settings(ctx.state),clips:[],recovery:ctx.recovery.state(),recordingHealth:ctx.recordingHealth.read(capture)};
 }
 return{handle,initialState};
}

function register(ctx){
 // A window opened again from the tray also gets where it was and any failed
 // save it missed while closed.
 ctx.handle('init',async()=>{const state=await ctx.initialState(),missed=ctx.missed||[];ctx.missed=[];return{...state,uiState:ctx.uiState||null,missed};});
}

module.exports={ALWAYS_ALLOWED,TRACKED,functions,register};
