'use strict';
// Background work tracking, restart and the quit sequence. Quitting waits for
// every tracked operation, protects an unsaved RAM buffer and stops capture
// before Electron is allowed to exit.
const {STARTUP_ARG}=require('../startup');

const RESTART_BUFFER_ARG='--restart-buffer';

function functions(ctx){
 function trackOperation(fn){
  const pending=Promise.resolve().then(fn);ctx.operations.add(pending);
  const done=()=>ctx.operations.delete(pending);pending.then(done,done);
  return pending;
 }
 async function waitForOperations(){while(ctx.operations.size)await Promise.allSettled([...ctx.operations]);}
 function requestRestart(){
  if(ctx.quitting||ctx.quitAttempt)return;
  if(ctx.updating){ctx.showMainWindow();ctx.status('Güncelleme devam ediyor. Bitince yeniden başlatabilirsin.');return;}
  ctx.restartRequested=true;
  ctx.app.quit();
 }
 function beforeQuit(event){
  if(ctx.quitReady)return;
  event.preventDefault();
  if(ctx.quitting||ctx.quitAttempt)return;
  const restarting=ctx.restartRequested;
  if(ctx.operations.size)ctx.status(restarting?'Devam eden işlem tamamlanınca Ember yeniden başlatılacak…':'Devam eden işlem tamamlanıp kapanılacak…');
  ctx.quitAttempt=ctx.recoveryExit.request().then(async choice=>{
   if(!choice.allowed)return;
   await ctx.waitForOperations();
   if(ctx.capture?.recoveryRequired?.keepAlive&&!choice.discardRecovery){ctx.status('Önce bekleyen tamponu kurtar.');return;}
   const resumeBuffer=restarting&&!!ctx.capture?.running;
   ctx.quitting=true;
   await ctx.capture?.stop({discardRecovery:choice.discardRecovery});
   await ctx.waitForOperations();
   if(restarting){
    const transient=new Set([STARTUP_ARG,RESTART_BUFFER_ARG,'--resume-buffer','--show-after-update']);
    const args=ctx.process.argv.slice(1).filter(arg=>!transient.has(arg)&&!arg.startsWith('--update-health=')&&!arg.startsWith('--update-version='));
    if(resumeBuffer)args.push(RESTART_BUFFER_ARG);
    ctx.app.relaunch({args});
   }
   ctx.previewQueue.close();clearInterval(ctx.timer);clearInterval(ctx.updateTimer);ctx.globalShortcut.unregisterAll();
   await ctx.performanceJournal.close();
   ctx.quitReady=true;
   ctx.app.quit();
  }).catch(error=>{
   ctx.quitting=false;
   ctx.previewQueue.wake();
   if(restarting)ctx.showMainWindow();
   ctx.status(restarting?'Ember yeniden başlatılamadı: '+error.message:error.message);
  }).finally(()=>{ctx.restartRequested=false;ctx.quitAttempt=null;});
 }
 return{trackOperation,waitForOperations,requestRestart,beforeQuit};
}

function register(ctx){
 ctx.app.on('second-instance',(_event,argv)=>{if(argv.includes(STARTUP_ARG))return;ctx.revealRequested=true;ctx.showMainWindow();});
 ctx.app.on('will-quit',()=>ctx.projectTransfers.close());
 ctx.app.on('before-quit',event=>ctx.beforeQuit(event));
}

module.exports={RESTART_BUFFER_ARG,functions,register};
