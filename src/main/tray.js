'use strict';
// The tray icon and its menu.
const path=require('node:path');
const {translate}=require('../i18n');

const ICON=path.join(__dirname,'..','icon.ico');

function functions(ctx){
 function refreshTray(){
  if(!ctx.tray)return;
  const text=message=>translate(message,ctx.state.language);
  ctx.tray.setContextMenu(ctx.Menu.buildFromTemplate([
   {label:text('Ember’ı Aç'),click:ctx.showMainWindow},
   {label:text('Klip Al'),enabled:!ctx.engineRecovery.state().pending,click:()=>ctx.save().then(clips=>ctx.status('',{clips,saved:true})).catch(e=>ctx.status(e.message))},
   {label:text('Kurtarmayı Yeniden Dene'),visible:ctx.engineRecovery.state().canRetry,click:()=>ctx.engineRecovery.retry().catch(e=>ctx.status(e.message))},
   {type:'separator'},
   {label:text('Yeniden Başlat'),click:ctx.requestRestart},
   {label:text('Çıkış'),click:()=>ctx.app.quit()}
  ]));
 }
 function createTray(){
  const {Tray,nativeImage}=ctx.electron;
  const tray=ctx.tray=new Tray(nativeImage.createFromPath(ICON));
  tray.setToolTip('Ember');ctx.refreshTray();tray.on('double-click',ctx.showMainWindow);
 }
 return{refreshTray,createTray};
}

module.exports={functions};
