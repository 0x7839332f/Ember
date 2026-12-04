// All sources share the existing scene/encoder. Switching never changes output settings.
// The game hook is the lightest path (no DWM capture session). Injection into an
// exclusive-fullscreen game can take several seconds, so non-Quake targets keep the
// hook trying while Windows capture covers the gap, and periodically retry the hook
// after falling back instead of staying on Windows capture for the whole session.
const HOOK_GRACE_MS=15000,HOOK_RETRY_EVERY_MS=60000,HOOK_RETRY_WINDOW_MS=15000;
class VideoSources {
 constructor(obs,{config,ensureInput,now=Date.now,onChange=()=>{},onWarning=()=>{}}){
  this.obs=obs;this.config=config;this.ensureInput=ensureInput;this.now=now;
  this.onChange=onChange;this.onWarning=onWarning;this.enabled=new Map();
  this.method='game';this.target='';this.pendingTarget=null;this.focus=false;this.serial=Promise.resolve();
  this.stopped=false;this.failedSince=null;this.probing=false;this.windowUnavailable=false;this.hadGameImage=false;
  this.health=new Map();this.gameResets=0;this.windowAttempts=0;this.windowRetryAt=0;this.resumeUntil=0;
  this.quake=false;this.resumeFrameAfter=null;this.warnedUnavailable=false;
  this.gameRetryUntil=0;this.nextGameRetryAt=0;this.hookAttempts=0;this.fallbackReason='';this.lastHookAt=0;
 }
 enqueue(fn){const result=this.serial.then(()=>this.stopped?undefined:fn());this.serial=result.catch(()=>{});return result;}
 setDisplay(display){return this.enqueue(async()=>{
  if(!display?.id)throw new Error('Kaydedilecek ekran bulunamadı.');
  const geometryKey=JSON.stringify([display.id,display.width,display.height,this.config.resolution,this.config.stretch]);
  if(this.displayMonitorId!==display.id){
   // Overlay only the identity; native startup may already have selected WGC.
   await this.obs.call('SetInputSettings',{inputName:'Klip Ekran',inputSettings:{monitor_id:display.id,capture_cursor:this.config.cursor},overlay:true});
   this.displayMonitorId=display.id;
  }
  if(this.displayGeometryKey!==geometryKey){await this.geometry(this.displayId);this.displayGeometryKey=geometryKey;}
 });}
 get wanted(){return this.config.mode==='game'||this.config.mode==='auto'&&this.focus;}
 async setEnabled(id,enabled){if(this.stopped&&enabled)return;if(id==null||this.enabled.get(id)===enabled)return;await this.obs.call('SetSceneItemEnabled',{sceneName:'Klip',sceneItemId:id,sceneItemEnabled:enabled});this.enabled.set(id,enabled);}
 async geometry(id){const [width,height]=this.config.resolution.split('x').map(Number);await this.obs.call('SetSceneItemTransform',{sceneName:'Klip',sceneItemId:id,sceneItemTransform:{positionX:0,positionY:0,rotation:0,scaleX:1,scaleY:1,cropLeft:0,cropTop:0,cropRight:0,cropBottom:0,boundsType:this.config.stretch?'OBS_BOUNDS_STRETCH':'OBS_BOUNDS_SCALE_INNER',boundsWidth:width,boundsHeight:height,boundsAlignment:5}});}
 async visibility(){
  await this.setEnabled(this.displayId,this.config.mode==='screen'||this.config.mode==='auto'&&!this.focus);
  if(this.pendingTarget){await this.setEnabled(this.gameId,false);await this.setEnabled(this.windowId,false);return;}
  if(this.method==='window'){
   await this.setEnabled(this.windowId,this.wanted);
   await this.setEnabled(this.gameId,this.wanted&&!this.quake&&this.gameRetryUntil>this.now());
  }else{
   await this.setEnabled(this.gameId,this.wanted);
   await this.setEnabled(this.windowId,this.wanted&&this.probing);
  }
 }
 initialize({displayId,gameId,windowId}){return this.enqueue(async()=>{
  this.displayId=displayId;this.gameId=gameId;this.windowId=windowId;
  await this.setEnabled(gameId,false);await this.setEnabled(windowId,false);
  for(const id of [displayId,gameId,windowId].filter(id=>id!=null))await this.geometry(id);
  await this.obs.call('SetSceneItemIndex',{sceneName:'Klip',sceneItemId:gameId,sceneItemIndex:windowId==null?1:2});
  this.failedSince=this.now();await this.visibility();
 });}
 setTarget(selector,{captureMethod='auto'}={}){return this.enqueue(()=>this.bindTarget(selector,captureMethod));}
 topologyChanged(){return this.enqueue(async()=>{
  if(!this.target||!this.wanted)return;
  this.resumeFrameAfter=this.quake?this.now():null;this.failedSince=this.now();this.resumeUntil=this.now()+2500;this.gameResets=0;this.windowRetryAt=0;
  await this.recreate(this.method);
 });}
 async bindTarget(selector,captureMethod=this.preference||'auto'){
  if(!selector||selector===this.target&&captureMethod===this.preference)return;
  this.preference=captureMethod;
  const previous=this.method;this.pendingTarget=selector;
  try{
   await this.setEnabled(this.gameId,false);await this.setEnabled(this.windowId,false);
   this.method='game';this.probing=false;this.windowUnavailable=false;this.failedSince=this.now();this.hadGameImage=false;
   this.health.clear();this.gameResets=0;this.windowAttempts=0;this.windowRetryAt=0;this.resumeUntil=0;
   // Quake Live's OpenGL shared-texture transport can retain a stale frame.
   // Shared memory avoids that interop path; other games keep texture capture.
   this.quake=/^quakelive(?:_steam)?\.exe$/i.test(selector.split(':').at(-1));
   this.resumeFrameAfter=null;this.warnedUnavailable=false;
   this.gameRetryUntil=0;this.nextGameRetryAt=0;this.hookAttempts=0;this.fallbackReason='';
   // Keep Steam's overlay out of the game feed when the hook supports it.
   // WGC/display fallback cannot promise exclusion of already composited pixels.
   await this.obs.call('SetInputSettings',{inputName:'Klip Oyun',inputSettings:{capture_mode:'window',window:selector,priority:2,sli_compatibility:this.quake||captureMethod==='game',capture_overlays:false},overlay:true});
   if(this.windowId!=null)await this.obs.call('SetInputSettings',{inputName:'Klip Pencere',inputSettings:{window:selector,priority:2,method:2},overlay:true});
   // Keep the requested identity separate from the last successfully bound one.
   this.pendingTarget=null;this.target=selector;
   if(captureMethod==='window'){await this.prepareWindow();this.method='window';this.probing=false;}
   await this.visibility();
   if(previous!==this.method)this.onChange({method:this.method,target:selector});
  }catch(error){this.target='';this.pendingTarget=selector;this.enabled.clear();await this.setEnabled(this.gameId,false).catch(()=>{});await this.setEnabled(this.windowId,false).catch(()=>{});throw error;}
 }
 setFocus(isGame){return this.enqueue(async()=>{
  const gained=isGame&&!this.focus;
  this.focus=isGame;
  if(!isGame)this.resumeFrameAfter=null;
  if(gained){
   const now=this.now();
   this.failedSince=now;this.resumeUntil=now+2500;
   if(this.quake&&this.wanted){
    this.resumeFrameAfter=now;
    this.gameResets=0;this.windowAttempts=0;this.windowRetryAt=now;
    this.warnedUnavailable=false;
    if(this.method==='window'){
     // A new WGC session cannot report the dimensions of its previous frame.
     await this.setEnabled(this.displayId,false);
     await this.retryWindow();
     return;
    }
   }
  }
  await this.visibility();
 });}
 async ready(id){
  if(id==null||this.enabled.get(id)===false)return false;
  const inputName=id===this.gameId?'Klip Oyun':'Klip Pencere';
  const sampledAfter=this.now();
  const health=await this.obs.call('GetInputSourceHealth',{inputName});health.observedAt=this.now();this.health.set(id,health);
  if(!(health.sourceWidth>0&&health.sourceHeight>0)||health.suspended||health.hookStatusAvailable&&!health.hooked||health.freshnessRequired&&!health.transportObserved)return false;
  if(id===this.gameId&&this.resumeFrameAfter!==null){
   const age=health.lastFrameAgeMs;
   if(!health.transportObserved||!Number.isFinite(age)||age<0||sampledAfter-age<=this.resumeFrameAfter)return false;
  }
  // A producer advancing the transport proves new frames even in a static menu.
  // Stock OBS exposes no equivalent counter for shared textures or WGC. Those
  // transports report that limit explicitly; render ticks/pixel hashes are not evidence.
  return !health.transportObserved||Number(health.frameSequence)>0&&Number.isFinite(health.lastFrameAgeMs)&&health.lastFrameAgeMs<=3000;
 }
 async recreate(method){
  const key=method==='game'?'gameId':'windowId',old=this[key];
  await this.setEnabled(old,false);
  this.health.delete(old);
  const result=await this.obs.call('RecreateInput',{sceneName:'Klip',inputName:method==='game'?'Klip Oyun':'Klip Pencere'});
  if(this.stopped)return;
  this.enabled.delete(old);this[key]=result.sceneItemId;
  if(this[key]==null)throw new Error('Yakalama kaynağı yeniden oluşturulamadı.');
  await this.geometry(this[key]);await this.visibility();
 }
 async retryWindow(){
  if(this.now()<this.windowRetryAt)return false;
  this.windowRetryAt=this.now()+Math.min(30000,2500*2**Math.min(this.windowAttempts++,4));
  try{if(this.windowId==null)await this.prepareWindow();else await this.recreate('window');}
  catch(error){this.onWarning('Windows pencere yakalama yeniden denenemedi: '+error.message);}
  return false;
 }
 async prepareWindow(){
  if(this.quake&&this.windowId!=null){
   this.probing=true;
   try{await this.recreate('window');}
   catch(error){this.probing=false;throw error;}
   return;
  }
  await this.ensureInput('Klip Pencere','window_capture',{window:this.target,priority:2,method:2,cursor:this.config.cursor,client_area:true,capture_audio:false},false);
  const {sceneItems}=await this.obs.call('GetSceneItemList',{sceneName:'Klip'});
  this.windowId=sceneItems.find(i=>i.sourceName==='Klip Pencere')?.sceneItemId;
  if(this.windowId==null)throw new Error('Windows pencere kaynağı oluşturulamadı.');
  await this.geometry(this.windowId);
  await this.obs.call('SetSceneItemIndex',{sceneName:'Klip',sceneItemId:this.windowId,sceneItemIndex:1});
  await this.obs.call('SetSceneItemIndex',{sceneName:'Klip',sceneItemId:this.gameId,sceneItemIndex:2});
  this.probing=true;await this.visibility();
 }
 warnQuakeUnavailable(){
  if(!this.quake||!this.focus||this.warnedUnavailable||this.now()<this.windowRetryAt)return;
  this.warnedUnavailable=true;
  this.onWarning('Quake Live görüntüsü alınamıyor. Yakalama yeniden deneniyor.');
 }
 describeHook(health){
  if(!health)return 'no-health';if(health.suspended)return 'suspended';
  if(health.hookStatusAvailable&&!health.hooked)return 'not-hooked';
  if(!(health.sourceWidth>0&&health.sourceHeight>0))return 'no-frames';
  return 'not-ready';
 }
 async retryGameHook(){
  const now=this.now();
  if(this.gameRetryUntil){
   if(await this.ready(this.gameId)){
    this.method='game';this.probing=false;this.gameRetryUntil=0;this.hadGameImage=true;this.failedSince=null;this.lastHookAt=this.now();this.fallbackReason='';
    await this.setEnabled(this.windowId,false);await this.visibility();this.onChange({method:'game',target:this.target});return true;
   }
   if(now>=this.gameRetryUntil){this.gameRetryUntil=0;this.nextGameRetryAt=now+HOOK_RETRY_EVERY_MS;this.fallbackReason=this.describeHook(this.health.get(this.gameId));await this.visibility();}
   return false;
  }
  if(this.wanted&&now>=this.nextGameRetryAt){this.hookAttempts++;this.gameRetryUntil=now+HOOK_RETRY_WINDOW_MS;await this.visibility();}
  return false;
 }
 diagnostics(){return{method:this.method,hookAttempts:this.hookAttempts,fallbackReason:this.fallbackReason,retrying:this.gameRetryUntil>this.now(),game:pick(this.health.get(this.gameId)),window:pick(this.health.get(this.windowId))};}
 check(){
  if(this.checking)return this.checking;
  const work=this.enqueue(async()=>{
   if(!this.wanted)return false;
   if(this.pendingTarget)await this.bindTarget(this.pendingTarget);
   if(this.method==='window'&&!this.quake&&this.target&&await this.retryGameHook())return !this.stopped;
   if(this.method==='window'){
    if(await this.ready(this.windowId)){
     this.resumeFrameAfter=null;this.warnedUnavailable=false;
     return !this.stopped;
    }
    if(this.stopped)return false;
    if(this.health.get(this.windowId)?.suspended||this.now()<this.resumeUntil)return false;
    this.warnQuakeUnavailable();
    return this.retryWindow();
   }
   if(await this.ready(this.gameId)){
    if(this.stopped)return false;
    this.failedSince=null;this.hadGameImage=true;this.resumeFrameAfter=null;this.warnedUnavailable=false;
    if(this.probing){this.probing=false;await this.setEnabled(this.windowId,false);}
    return true;
   }
   if(this.stopped)return false;
   if(this.health.get(this.gameId)?.suspended||this.now()<this.resumeUntil)return false;
   if(this.failedSince==null)this.failedSince=this.now();
   if(!this.quake&&!this.hadGameImage&&this.target&&!this.probing){
    // Cover the hook warm-up with Windows capture; the hook stays enabled on top.
    try{await this.prepareWindow();}catch(error){this.onWarning('Windows pencere yakalama açılamadı: '+error.message);}
   }
   if(!this.hadGameImage&&this.now()-this.failedSince<(this.quake?2500:HOOK_GRACE_MS)||!this.target)return false;
   if(!this.gameResets){
    this.gameResets++;this.hadGameImage=false;this.failedSince=this.now();
    try{await this.recreate('game');return false;}catch(error){this.onWarning('Oyun yakalama yeniden açılamadı: '+error.message);}
   }
   if(!this.probing){if(this.now()<this.windowRetryAt)return false;try{await this.prepareWindow();this.windowRetryAt=this.now()+2500;}catch(error){this.windowRetryAt=this.now()+Math.min(30000,2500*2**Math.min(this.windowAttempts++,4));this.onWarning('Windows pencere yakalama açılamadı: '+error.message);return false;}}
   if(!await this.ready(this.windowId)){
    if(!this.stopped&&!this.health.get(this.windowId)?.suspended){
     this.warnQuakeUnavailable();
     await this.retryWindow();
    }
    return false;
   }
   if(this.stopped)return false;
   this.method='window';this.probing=false;this.resumeFrameAfter=null;this.warnedUnavailable=false;
   this.fallbackReason=this.describeHook(this.health.get(this.gameId));this.nextGameRetryAt=this.now()+HOOK_RETRY_EVERY_MS;this.gameRetryUntil=0;await this.visibility();
   this.onChange({method:'window',target:this.target,reason:this.fallbackReason});return true;
  });
  this.checking=work;work.then(()=>{this.checking=null;},()=>{this.checking=null;});return work;
 }
 async stop(){this.stopped=true;await this.serial;await this.setEnabled(this.gameId,false);await this.setEnabled(this.windowId,false);}
}
function pick(h){return h?{hookStatusAvailable:!!h.hookStatusAvailable,hooked:!!h.hooked,suspended:!!h.suspended,width:Number(h.sourceWidth)||0,height:Number(h.sourceHeight)||0}:null;}
module.exports={VideoSources,HOOK_GRACE_MS,HOOK_RETRY_EVERY_MS,HOOK_RETRY_WINDOW_MS};
