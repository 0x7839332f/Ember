'use strict';
// Signed updates: checking, downloading, handing over to the installer and
// confirming the first start after an update.
const fs=require('node:fs/promises'),path=require('node:path');
const {Updates}=require('../updates');
const updateConfig=require('../update-config.json');
const {preserveBeforeUpdate}=require('../settings-policy');
const {updateLaunchContext,completeUpdateStartup,readInstallHistory}=require('../update-session');
const {cleanLeftovers}=require('../update-leftovers');

const CHECK_EVERY_MS=15*60*1000;

function functions(ctx){
 async function refreshInstallHistory(){
  let installation=await readInstallHistory({cacheDir:ctx.updateCache,appRoot:path.dirname(ctx.process.execPath),currentVersion:ctx.app.getVersion()});
  const health=ctx.completedUpdateHealth;
  if(health&&(!installation||installation.version===ctx.app.getVersion()))installation={...installation,version:ctx.app.getVersion(),status:'installed',phase:'completed',bufferRunning:health.bufferRunning,bufferError:health.bufferError||''};
  ctx.updates.update({installation});
  return installation;
 }
 // First start after an update: wait for the window, restart the buffer and
 // tell the installer the new version is healthy.
 async function acknowledgeUpdate(){
  if(!ctx.updateContext)return;
  const health=await completeUpdateStartup({context:ctx.updateContext,cacheDir:ctx.updateCache,waitForUI:async()=>{for(let i=0;i<300;i++){if(await ctx.win.webContents.executeJavaScript("document.documentElement.dataset.nativeReady==='true'"))return;await new Promise(resolve=>setTimeout(resolve,100));}throw new Error('Güncelleme sonrası arayüz başlatılamadı.');},startBuffer:()=>ctx.trackOperation(()=>ctx.start()),getRunning:()=>!!ctx.capture.running,show:ctx.showMainWindow});
  ctx.completedUpdateHealth=health;await ctx.refreshInstallHistory();
  if(health.bufferError)ctx.status('Güncelleme tamamlandı; tampon başlatılamadı: '+health.bufferError);else ctx.status('Güncelleme tamamlandı; tampon hazır.');
 }
 // The installer replaces the app folder, so clips must not live inside it.
 async function assertExternalLibrary(){
  const appRoot=await fs.realpath(path.dirname(ctx.process.execPath)),folder=await fs.realpath(ctx.state.folder).catch(()=>path.resolve(ctx.state.folder)),relative=path.relative(appRoot,folder);
  if(relative===''||relative!=='..'&&!relative.startsWith('..'+path.sep)&&!path.isAbsolute(relative))throw new Error('Güncellemeden önce klip klasörünü uygulama klasörünün dışına taşı.');
 }
 // Keep the buffer as a clip if the user wants that, stop capture, start the
 // installer and quit. Any failure before the installer starts puts the buffer back.
 async function applyUpdate(){
  const {updates}=ctx;
  if(ctx.updating)return updates.state();
  if(ctx.busy||ctx.saving||ctx.operations.size||ctx.quitAttempt)throw new Error('Devam eden işlemin bitmesini bekle.');
  const captureWasRunning=!!ctx.capture.running;let helperStarted=false;ctx.updating=true;
  return ctx.trackOperation(async()=>{try{
   await ctx.assertExternalLibrary();
   const installation=await ctx.refreshInstallHistory();if(installation?.status==='installing')throw new Error('Başka bir güncelleme işlemi sürüyor.');
   updates.update({installPhase:'verifying'});
   const plan=await updates.prepareInstall({parentPid:ctx.process.pid,language:ctx.state.language,showProgress:true});
   if(preserveBeforeUpdate(ctx.state,ctx.capture.running)){updates.update({installPhase:'preserving-buffer'});const clips=await ctx.updateMediaScope.run(true,()=>ctx.saveClipFile());ctx.status('Güncelleme öncesi tampon klip olarak korundu.',{clips});}
   await ctx.assertExternalLibrary();updates.update({installPhase:'stopping-capture'});await ctx.capture.stop();updates.update({installPhase:'waiting-exit'});
   await new Promise((resolve,reject)=>{const child=ctx.spawn(plan.helperPath,plan.args,{cwd:path.dirname(plan.helperPath),detached:true,windowsHide:false,stdio:'ignore'});child.once('error',reject);child.once('spawn',()=>{helperStarted=true;child.unref();resolve();});});
   ctx.app.quit();return updates.state();
  }catch(error){
   ctx.updating=false;
   if(captureWasRunning&&!helperStarted&&!ctx.capture.running)await ctx.start().catch(restart=>ctx.status('Tampon yeniden başlatılamadı: '+restart.message));
   ctx.previewQueue.wake();
   const verified=!!updates.archivePath&&!!updates.release;updates.failure(error);if(verified)updates.update({status:'ready'});
   throw error;
  }});
 }
 // With automatic downloads on, a found update is fetched and verified in the
 // background. Installing still waits for the user.
 function autoDownloadUpdate(){
  const {updates}=ctx;
  if(!ctx.state?.autoDownload||ctx.updating||ctx.quitting||updates.state().status!=='available')return;
  updates.download().catch(error=>updates.failure(error));
 }
 function startUpdateChecks(){
  const {updates}=ctx;
  updates.check({source:'startup'}).catch(error=>updates.failure(error));
  ctx.updateTimer=setInterval(()=>{if(!ctx.quitting&&!ctx.updating)updates.check({source:'background'}).catch(error=>updates.failure(error));},CHECK_EVERY_MS);
  ctx.updateTimer.unref();
 }
 // Some minutes after start, and never during an update: old backups and
 // unfinished update folders next to the app are removed, the newest backup kept.
 async function cleanUpdateLeftovers(){
  if(!ctx.app.isPackaged||ctx.updating||ctx.quitting||ctx.updateContext&&!ctx.completedUpdateHealth)return null;
  const installation=await ctx.refreshInstallHistory().catch(()=>null);if(installation?.status==='installing')return null;
  return cleanLeftovers(path.dirname(ctx.process.execPath));
 }
 return{refreshInstallHistory,acknowledgeUpdate,assertExternalLibrary,applyUpdate,autoDownloadUpdate,startUpdateChecks,cleanUpdateLeftovers};
}

function create(ctx){
 const {app}=ctx;
 ctx.updateCache=path.join(app.getPath('userData'),'updates');
 ctx.updateContext=updateLaunchContext(ctx.process.argv,app.getVersion());
 ctx.completedUpdateHealth=null;
 ctx.updates=new Updates({currentVersion:app.getVersion(),...updateConfig,cacheDir:ctx.updateCache,appRoot:path.dirname(ctx.process.execPath),installerPath:path.join(ctx.toolDir,'update-install.exe'),packaged:app.isPackaged});
 ctx.updates.on('state',update=>{ctx.status('',{update});if(update.status==='available')setImmediate(()=>ctx.autoDownloadUpdate());});
}

function register(ctx){
 const {handle}=ctx;
 handle('update-state',async()=>{await ctx.refreshInstallHistory();return ctx.updates.state();});
 handle('update-check',async()=>{await ctx.refreshInstallHistory();return ctx.updates.check({manual:true,source:'manual'});});
 handle('update-download',()=>ctx.updates.download());
 handle('update-cancel',()=>ctx.updates.cancelDownload());
 handle('update-install',()=>ctx.applyUpdate());
}

module.exports={functions,create,register};
