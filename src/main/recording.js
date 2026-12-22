'use strict';
// The replay buffer: starting and stopping it, saving clips from it, engine
// and replay recovery, displays and game profiles.
const fs=require('node:fs/promises'),path=require('node:path');
const {translate}=require('../i18n');
const {EngineRecovery}=require('../engine-recovery');
const {GameCatalog,listGameWindows}=require('../game-catalog');
const {GameProfileActions}=require('../game-profile-actions');
const {RecordingHealth}=require('../recording-health');
const {RecoveryController,RecoveryExitGuard}=require('../recovery-controller');
const {RESTART_BUFFER_ARG}=require('./lifecycle');

const IMPORTED='İçe aktarılanlar';

function functions(ctx){
 async function start(){
  if(ctx.busy)return;
  if(ctx.recovery.active)throw new Error(translate('Devam eden işlemin bitmesini bekle.',ctx.state.language));
  ctx.busy=true;
  const capture=ctx.capture;
  try{
   ctx.status('Kayıt motoru açılıyor…');
   await fs.mkdir(ctx.state.folder,{recursive:true});
   const buffer=path.join(ctx.app.getPath('userData'),'buffer');await fs.mkdir(buffer,{recursive:true});
   await capture.start(ctx.state,buffer);
   ctx.status(capture.video?.method==='window'?'Tampon hazır · Windows pencere yakalama':'Tampon hazır');
  }catch(e){await capture.stop().catch(()=>{});await capture.refreshRecoveries?.().catch(()=>{});throw e;}
  finally{ctx.busy=false;}
 }
 // A clip asked for by the user: the hotkey, the tray or the window.
 function save(){
  if(ctx.engineRecovery.state().pending)return Promise.reject(new Error('Kayıt motoru toparlanıyor; tampon korunuyor.'));
  if(ctx.updating||ctx.deviceChanging)return Promise.reject(new Error('Uygulama hazırlanıyor; birazdan tekrar dene.'));
  if(ctx.quitting)return Promise.reject(new Error('Uygulama kapanıyor.'));
  return ctx.trackOperation(async()=>{
   const capture=ctx.capture,detail=capture.recoveryRequired,clips=await ctx.saveClipFile({notifyOnRequest:true});
   if(detail?.keepAlive&&capture.recoveryRequired===detail)capture.recoveryRequired=null;
   return clips;
  });
 }
 // Turns the buffer (or an automatic snapshot) into a verified clip file and
 // publishes it to the library without rescanning the folder.
 async function saveClipFile({notifyOnRequest=false,source=ctx.capture,folder=ctx.state.folder}={}){
  if(ctx.deleting)throw new Error('Klipler siliniyor; birazdan tekrar dene.');
  if(ctx.saving)throw new Error('Önceki klip hâlâ kaydediliyor.');
  const automatic=source!==ctx.capture&&!!source.lastSnapshot?.automatic;
  if(!source.running&&!automatic&&!source.recoveryRequired?.keepAlive)throw new Error('Önce tamponu başlat.');
  ctx.saving=true;ctx.status('Klip hazırlanıyor…',{warnings:[],clipRequestCue:notifyOnRequest&&!automatic});
  try{
   const result=await ctx.saveReplay({capture:source,folder,mode:ctx.state.mode,run:ctx.run,probe:ctx.probe,defer:job=>{ctx.trackOperation(()=>new Promise(resolve=>setImmediate(resolve)).then(job));}}),clip=ctx.clipDescription(result.item,result.media);
   ctx.known.set(clip.id,clip);ctx.cache.set(ctx.clipKey(result.item),clip);ctx.publishedClips.set(clip.id,{revision:++ctx.publicationRevision,clip});
   const merged=new Map([clip,...ctx.librarySnapshot].map(item=>[item.id,item]));
   for(const imported of ctx.known.values())if(imported.game===IMPORTED&&!merged.has(imported.id))merged.set(imported.id,imported);
   ctx.librarySnapshot=[...merged.values()];
   ctx.console.info('[replay-save]',JSON.stringify(result.timings));
   const warnings=result.warnings||[];
   ctx.status(warnings.length?'Klip kaydedildi. Bazı uygulamaların ayrı ses izi kullanılamadı; birleşik ses korundu.':'Klip kaydedildi',{saveTiming:result.timings,warnings});
   return ctx.librarySnapshot;
  }finally{ctx.saving=false;ctx.previewQueue.wake();}
 }
 // The engine saved a replay on its own (buffer limit or crash recovery).
 async function preserveAutomaticReplay({detail,complete,fail}){
  return ctx.trackOperation(()=>ctx.updateMediaScope.run(true,async()=>{
   try{
    while(ctx.saving||ctx.deleting)await new Promise(resolve=>setTimeout(resolve,100));
    const source=Object.create(ctx.capture);source.lastSnapshot=detail;source.save=async()=>detail.savedReplayPath;
    const clips=await ctx.saveClipFile({source});
    if(detail.recoveryManifest)try{await source.completeRecovery?.(detail.savedReplayPath);}catch(error){ctx.status('Klip kaydedildi; kurtarma günlüğü temizlenemedi: '+error.message);}
    ctx.status(detail.recovered?'Kayıt kurtarıldı; görüntü ve kullanılabilir ayrı ses izleri klibe eklendi.':'Tampon sınırına ulaşıldı; mevcut klip otomatik korundu.',{clips,automaticReplay:true});complete?.(clips);
   }catch(error){ctx.status('Otomatik klip tamamlanamadı; orijinal kayıt kurtarma için korundu: '+error.message);fail?.(error);}
  }));
 }
 // A new default audio device: keep the current buffer as a clip, then reopen.
 async function restartAfterAudioChange(){
  if(ctx.deviceChanging||ctx.quitting||ctx.updating)return;ctx.deviceChanging=true;
  try{return await ctx.trackOperation(async()=>{
   while(ctx.busy||ctx.saving||ctx.deleting){if(ctx.quitting)return;await new Promise(resolve=>setTimeout(resolve,100));}
   if(ctx.quitting||!ctx.capture.running)return;ctx.busy=true;
   try{
    ctx.status('Ses aygıtı değişti; tampon korunuyor…');
    const clips=await ctx.saveClipFile();await ctx.capture.stop();ctx.busy=false;
    if(!ctx.quitting){await ctx.start();ctx.status('Ses aygıtı yenilendi; önceki tampon klip olarak korundu.',{clips});}
   }finally{ctx.busy=false;}
  });}catch(error){ctx.status('Ses aygıtı değişimi tamamlanamadı: '+error.message);}
  finally{ctx.deviceChanging=false;ctx.previewQueue.wake();}
 }
 async function toggleBuffer(){
  const capture=ctx.capture;
  if(ctx.engineRecovery.state().pending)throw new Error('Kayıt motoru toparlanıyor; tampon korunuyor.');
  if(ctx.saving)throw new Error('Klip hazırlanırken tampon durdurulamaz.');
  if(capture.recoveryRequired?.keepAlive)throw new Error('Önce bekleyen tamponu kurtar.');
  if(capture.running){await capture.stop();ctx.status('Tampon durduruldu');}
  else{try{await ctx.start();}catch(error){ctx.performanceJournal.event('buffer-start-failed',{source:'toggle',message:String(error.message||error)});throw error;}}
  return{running:capture.running};
 }
 // A clip that could not be written: try again into a folder the user picks,
 // while the buffer still holds the moment.
 async function saveElsewhere(){
  if(!ctx.capture.running)throw new Error('Önce tamponu başlat.');
  const pick=await ctx.pickFolder({purpose:'save'});if(!pick)return null;
  if(ctx.engineRecovery.state().pending)throw new Error('Kayıt motoru toparlanıyor; tampon korunuyor.');
  return ctx.trackOperation(async()=>{await fs.mkdir(pick.folder,{recursive:true});return{clips:await ctx.saveClipFile({folder:pick.folder}),folder:pick.folder};});
 }
 // The game gives no picture: look at its window again without stopping the buffer.
 async function retryCapture(){
  const capture=ctx.capture;if(!capture.running)throw new Error('Önce tamponu başlat.');
  await capture.refreshGameProfile();return{recordingHealth:ctx.recordingHealth.read(capture)};
 }
 async function captureDisplays(){
  const capture=ctx.capture;
  if(!capture.running)capture.config=ctx.state;
  return{displays:await capture.listDisplays(),selection:capture.displaySelection};
 }
 async function recoverReplays(){await ctx.recovery.recover();return{recovery:ctx.recovery.state(),clips:ctx.librarySnapshot};}
 async function archiveRecoveries(){
  const text=value=>translate(value,ctx.state.language),capture=ctx.capture;
  if(ctx.busy||ctx.saving||ctx.recovery.active||capture.running||capture.recoveryRequired?.keepAlive)throw new Error(text('Devam eden işlemin bitmesini bekle.'));
  ctx.busy=true;
  try{
   const choice=await ctx.dialog.showMessageBox(ctx.win,{type:'question',title:text('Kurtarma Dosyalarını Arşivle'),message:text('Bekleyen kayıt dosyaları bir arşiv klasörüne taşınacak.'),detail:text('Önce Kurtar ile kullanılabilir klipleri kaydedebilirsin. Arşivleme dosyaları diskte korur ve yeni bir tampon başlatmana izin verir.'),buttons:[text('Vazgeç'),text('Arşivle')],defaultId:0,cancelId:0,noLink:true});
   if(choice.response!==1)return null;
   const archive=await capture.archiveRecoveries(ctx.state.folder);
   ctx.recovery.error='';
   ctx.shell.showItemInFolder(archive);
   return ctx.recovery.state();
  }finally{ctx.busy=false;}
 }
 async function createCapture(){
  const {Capture}=require('../capture');
  const {app,status}=ctx,journal=ctx.performanceJournal;
  const audioSyncProfile=await fs.readFile(path.join(app.getPath('userData'),'audio-sync.json'),'utf8').then(JSON.parse).catch(()=>null);
  const capture=ctx.capture=new Capture(path.join(ctx.root,'engine/obs'),{audioSyncProfile,gameCatalog:ctx.gameCatalog});
  capture.on('engine-fault',fault=>ctx.engineRecovery.request(fault));
  capture.config=ctx.state;capture.bufferDir=path.join(app.getPath('userData'),'buffer');capture.audioSnapshotRoot=path.join(capture.bufferDir,'audio-snapshots');
  capture.on('recovery-required',detail=>status(detail?.message||'',{recovery:ctx.recovery.state()}));
  capture.on('recoveries',()=>status('',{recovery:ctx.recovery.state()}));
  await capture.refreshRecoveries?.().catch(error=>status(error.message));
  capture.on('audio-sync',audioSync=>status('',{audioSync}));
  capture.on('audio-device-changed',()=>ctx.restartAfterAudioChange());
  capture.on('automatic-replay',detail=>ctx.preserveAutomaticReplay(detail));
  capture.on('warning',message=>status(message));
  capture.on('display-method',method=>journal.event('display-capture-method',{method:String(method)}));
  capture.on('recoveries-pruned',info=>journal.event('recoveries-pruned',{count:Number(info?.count)||0,bytes:Number(info?.bytes)||0}));
  capture.on('audio',audio=>status('',{audio}));
  capture.on('focus',focus=>status('',{focus}));
  capture.on('capture-source',source=>journal.event('capture-source',{method:String(source?.method||''),reason:String(source?.reason||'')}));
  capture.on('capture-source',source=>status(source.method==='window'?'Windows pencere yakalamaya geçildi.':'Oyun yakalama etkin.',{captureSource:source.method}));
  capture.on('displays',displays=>status('',{displays}));
  capture.on('display-selection',displaySelection=>status('',{displaySelection}));
  return capture;
 }
 // At launch: start the buffer if the settings or a restart ask for it, and
 // try once more after 15 s, as displays and audio may not be ready at boot.
 function startBufferOnLaunch(){
  if(ctx.updateContext||!(ctx.state.autoBuffer||ctx.process.argv.includes(RESTART_BUFFER_ARG)))return;
  // On a first start the new interface asks three questions; recording starts from there.
  if(!ctx.state.welcomeDone&&ctx.newInterface)return;
  const journal=ctx.performanceJournal;
  ctx.trackOperation(()=>ctx.start()).catch(e=>{
   ctx.status(e.message);journal.event('buffer-start-failed',{source:'startup',message:String(e.message||e)});
   setTimeout(()=>{if(ctx.quitting||ctx.capture.running||ctx.updating)return;ctx.trackOperation(()=>ctx.start()).then(()=>journal.event('buffer-start-retried',{ok:true})).catch(error=>{ctx.status(error.message);journal.event('buffer-start-failed',{source:'startup-retry',message:String(error.message||error)});});},15000).unref?.();
  });
 }
 return{start,save,saveClipFile,saveElsewhere,retryCapture,preserveAutomaticReplay,restartAfterAudioChange,toggleBuffer,captureDisplays,recoverReplays,archiveRecoveries,createCapture,startBufferOnLaunch};
}

function create(ctx){
 const userData=ctx.app.getPath('userData');
 ctx.gameCatalog=new GameCatalog(path.join(userData,'games.json'));
 ctx.gameProfiles=new GameProfileActions(ctx.gameCatalog,{listWindows:()=>listGameWindows(path.join(ctx.toolDir,'window-watcher.exe')),changed:()=>ctx.capture?.refreshGameProfile()});
 ctx.engineRecovery=new EngineRecovery({
  getCapture:()=>ctx.capture,
  isBlocked:()=>ctx.busy||ctx.saving||ctx.deleting||ctx.quitting||ctx.updating||ctx.deviceChanging||ctx.recovery.active,
  restart:()=>ctx.start(),
  execute:fn=>ctx.trackOperation(()=>ctx.updateMediaScope.run(true,fn)),
  onChange:recoveryState=>{
   ctx.refreshTray();ctx.status('',{engineRecovery:recoveryState});
   if(recoveryState.phase==='failed')ctx.status('Tampon kurtarma bekliyor. Mevcut veriler silinmedi; yeniden deneyebilirsin.');
   if(recoveryState.phase==='paused')ctx.status('Tekrarlanan motor hataları nedeniyle kayıt duraklatıldı. Tampon klip olarak korundu.');
  }
 });
 ctx.recordingHealth=new RecordingHealth();
 ctx.recovery=new RecoveryController({getCapture:()=>ctx.capture,isSaving:()=>ctx.saving||ctx.busy||ctx.deleting,save:()=>ctx.save(),onChange:()=>ctx.status('')});
 ctx.recoveryExit=new RecoveryExitGuard({getCapture:()=>ctx.capture,waitForOperations:()=>ctx.waitForOperations(),confirmDiscard:()=>ctx.confirmRecoveryDiscard(ctx.restartRequested)});
}

function register(ctx){
 const {handle}=ctx;
 handle('game-profiles',()=>ctx.gameProfiles.list());
 handle('game-profile-save',payload=>ctx.trackOperation(()=>ctx.gameProfiles.save(payload)));
 handle('game-profile-remove',payload=>ctx.trackOperation(()=>ctx.gameProfiles.remove(payload)));
 handle('game-catalog-refresh',()=>ctx.trackOperation(()=>ctx.gameProfiles.refresh()));
 handle('engine-recovery-state',()=>ctx.engineRecovery.state());
 handle('engine-recovery-retry',()=>ctx.engineRecovery.retry());
 handle('capture-displays',()=>ctx.trackOperation(()=>ctx.captureDisplays()));
 handle('recovery-state',()=>ctx.recovery.state());
 handle('recover-replays',()=>ctx.recoverReplays());
 handle('recovery-archive',()=>ctx.trackOperation(()=>ctx.archiveRecoveries()));
 handle('toggle',()=>ctx.toggleBuffer());
 handle('save',()=>ctx.save());
 handle('save-elsewhere',()=>ctx.saveElsewhere());
 handle('capture-retry',()=>ctx.trackOperation(()=>ctx.retryCapture()));
}

module.exports={functions,create,register};
