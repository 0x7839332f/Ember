class CaptureLiveness{
 constructor(){this.started=null;this.lastTick=null;this.graceUntil=0;}
 check(capture,now=Date.now()){
  if(this.started!==capture.started){this.started=capture.started;this.graceUntil=Number(capture.started||now)+12000;this.lastTick=null;}
  if(this.lastTick!==null&&(now<this.lastTick||now-this.lastTick>5000))this.graceUntil=Math.max(this.graceUntil,now+5000);
  this.lastTick=now;
  if(!capture.running||capture.engineFault||capture.recoveryRequired||capture.recovering||now<this.graceUntil)return null;
  const h=capture.health,age=capture.healthObservedAt?now-capture.healthObservedAt:Infinity;
  if(!h||age>=8000)return 'health-stalled';
  if(h.outputActive===false)return 'output-stopped';
  if(h.journalAcceptingPackets===false)return null;
  if(!Number.isFinite(h.lastVideoPacketAgeMs)||h.lastVideoPacketAgeMs+age>8000||!Number(h.encodedVideoFrames))return 'video-stalled';
  return null;
 }
}
class EngineRecovery{
 constructor({getCapture,isBlocked=()=>false,restart,onChange=()=>{},execute=fn=>fn(),now=Date.now}){Object.assign(this,{getCapture,isBlocked,restart,onChange,execute,now});this.phase='idle';this.active=false;this.attempts=[];}
 state(){return{phase:this.phase,active:this.active,pending:!!this.pending,canRetry:['failed','paused'].includes(this.phase),error:this.error||'',reason:this.pending?.kind||''};}
 emit(phase){this.phase=phase;this.onChange(this.state());}
 request(fault){
  if(!fault||this.pending?.id===fault.id||this.active)return;
  this.pending=fault;this.prepared=null;this.disposed=false;this.published=false;this.error='';this.emit('waiting');this.tick();
 }
 tick(){if(!this.pending||this.work||this.phase!=='waiting'||this.isBlocked())return this.work;return this.run();}
 retry(){if(this.active||!this.pending)return this.work||Promise.resolve();if(this.isBlocked())return Promise.reject(new Error('Kurtarma için devam eden işlemin bitmesini bekle.'));if(this.phase==='paused')this.attempts=[];this.error='';return this.run();}
 run(){
  if(this.work)return this.work;this.active=true;
  const task=Promise.resolve().then(()=>this.execute(async()=>{
   const capture=this.getCapture();if(!capture)throw new Error('Kayıt motoru kullanılamıyor.');
   if(!this.prepared){this.emit('preserving');this.prepared=await capture.prepareEngineRecovery(this.pending);}
   if(!this.disposed){this.emit('closing');await capture.disposeForEngineRecovery(this.prepared);this.disposed=true;}
   if(!this.published){this.emit('recovering');await capture.recoverEngineReplay(this.prepared);this.published=true;}
   const now=this.now();this.attempts=this.attempts.filter(at=>now-at<300000);
   if(this.attempts.length>=3){this.emit('paused');return;}
   this.attempts.push(now);this.emit('restarting');await this.restart();
   this.pending=null;this.emit('idle');
  })).catch(error=>{this.error=String(error.message||error);this.emit('failed');throw error;}).finally(()=>{this.active=false;this.work=null;this.onChange(this.state());});
  this.work=task;task.catch(()=>{});return task;
 }
}
module.exports={CaptureLiveness,EngineRecovery};
