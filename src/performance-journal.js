const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const numeric=value=>typeof value==='number'&&Number.isFinite(value)?value:null;
function performanceSample({metrics=[],capture,state={},visible=false,minimized=false,saving=false,operations=0,now=Date.now()}){
 const health=capture?.health||{},native=health.processResources||{},video=capture?.video,resources={};
 for(const key of ['pid','cpuTime100ns','workingSetBytes','peakWorkingSetBytes','privateBytes','pageFaults','handles','ioReadBytes','ioWriteBytes','systemRamBytes','systemAvailableRamBytes','systemCommitLimitBytes','systemAvailableCommitBytes'])resources[key]=numeric(native[key]);
 const counters={};for(const key of ['retainedBytes','liveBytes','limitBytes','retainedDurationSeconds','encodedVideoFrames','rendererLaggedFrames','lastVideoPacketAgeMs'])counters[key]=numeric(health[key]);
 return{visible:!!visible,minimized:!!minimized,saving:!!saving,operations:numeric(operations),settings:{storage:state.storage==='ram'?'ram':'disk',duration:numeric(state.duration),fps:state.fps==='custom'?numeric(state.customFps):Number(state.fps)||null,videoBitrate:numeric(state.videoBitrate),qualityMode:state.qualityMode==='bitrate'?'bitrate':'quality'},system:{ramBytes:os.totalmem(),availableRamBytes:os.freemem()},native:resources,nativeTimestampNs:typeof health.nativeNowMonotonicNs==='string'?health.nativeNowMonotonicNs:null,capture:{running:!!capture?.running,uptimeMs:capture?.running?Math.max(0,now-(capture.started||now)):0,method:video?.wanted?(video.method==='window'?'window':'game'):'display',displayMethod:capture?.running&&typeof capture.displayMethod==='string'?capture.displayMethod:null,video:typeof video?.diagnostics==='function'?video.diagnostics():null,focusGame:capture?.focus?!!capture.focus:false,healthAgeMs:capture?.healthObservedAt?Math.max(0,now-capture.healthObservedAt):null,audioSources:capture?.audioSources?.size||0,audioApps:capture?.audioApps?.size||0,audioFailures:capture?.audioFailures?.size||0,...counters},electron:metrics.slice(0,32).map(row=>({pid:numeric(row.pid),type:['Browser','Tab','Utility','GPU','Unknown'].includes(row.type)?row.type:'Other',cpuPercent:numeric(row.cpu?.percentCPUUsage),workingSetBytes:numeric(row.memory?.workingSetSize)===null?null:row.memory.workingSetSize*1024,privateBytes:numeric(row.memory?.privateBytes)===null?null:row.memory.privateBytes*1024}))};
}
class PerformanceJournal{
 constructor({directory,version,collect,intervalMs=10000,maxBytes=4*1024*1024,processors=os.cpus().length,onError=error=>console.warn('[performance-journal]',error.message)}){
  if(!path.isAbsolute(directory)||!Number.isSafeInteger(maxBytes)||maxBytes<256)throw Error('Invalid performance journal configuration.');Object.assign(this,{directory,version,collect,intervalMs,maxBytes,processors:Math.max(1,processors),onError});this.file=path.join(directory,'performance.jsonl');this.session=crypto.randomUUID();this.bytes=0;
 }
 start(){if(this.timer||this.closing||this.failed)return;this.sample();this.timer=setInterval(()=>this.sample(),this.intervalMs);this.timer.unref();}
 async initialize(){if(this.initialized)return;await fs.mkdir(this.directory,{recursive:true});const dir=await fs.lstat(this.directory);if(!dir.isDirectory()||dir.isSymbolicLink())throw Error('Performance journal directory is not a regular directory.');try{const stat=await fs.lstat(this.file);if(!stat.isFile()||stat.isSymbolicLink())throw Error('Performance journal is not a regular file.');this.bytes=stat.size;}catch(error){if(error.code!=='ENOENT')throw error;}this.initialized=true;}
 async append(row){
  await this.initialize();const line=JSON.stringify({timestamp:new Date().toISOString(),version:this.version,session:this.session,...row})+'\n',size=Buffer.byteLength(line);if(size>this.maxBytes)throw Error('Performance sample exceeds the journal limit.');
  if(this.bytes+size>this.maxBytes){const oldest=path.join(this.directory,'performance.2.jsonl'),previous=path.join(this.directory,'performance.1.jsonl');await fs.unlink(oldest).catch(error=>{if(error.code!=='ENOENT')throw error;});await fs.rename(previous,oldest).catch(error=>{if(error.code!=='ENOENT')throw error;});await fs.rename(this.file,previous).catch(error=>{if(error.code!=='ENOENT')throw error;});this.bytes=0;}
  await fs.appendFile(this.file,line,'utf8');this.bytes+=size;
 }
 nativeCpu(row){
  const n=row.native;if(!n)return;let at;try{if(typeof row.nativeTimestampNs!=='string'||!/^\d{1,24}$/.test(row.nativeTimestampNs))throw Error();at=BigInt(row.nativeTimestampNs);}catch{n.cpuPercentMachine=null;this.previousNative=null;return;}
  const previous=this.previousNative,cpu=numeric(n.cpuTime100ns);n.cpuPercentMachine=null;if(cpu!==null&&previous&&previous.pid===n.pid&&at>previous.at&&cpu>=previous.cpu){const seconds=Number(at-previous.at)/1e9;n.cpuPercentMachine=Math.round(Math.min(100,(cpu-previous.cpu)/1e7/seconds/this.processors*100)*100)/100;}this.previousNative=cpu===null?null:{pid:n.pid,cpu,at};
 }
 sample(){
  if(this.closing||this.failed)return Promise.resolve(false);if(this.pending)return this.pending;
  const work=(async()=>{try{await this.initialize();const row=await this.collect();this.nativeCpu(row);await this.append(row);return true;}catch(error){this.fail(error);return false;}})();this.pending=work;const done=()=>{if(this.pending===work)this.pending=null;};work.then(done,done);return work;
 }
 // Rare, discrete events (e.g. a buffer start failure). Paths are removed and text is bounded.
 event(name,detail={}){
  if(this.closing||this.failed||typeof name!=='string'||!/^[a-z][a-z0-9-]{1,40}$/.test(name))return Promise.resolve(false);
  const clean={};for(const [key,value]of Object.entries(detail||{})){if(!/^[a-zA-Z]{1,30}$/.test(key))continue;if(typeof value==='string')clean[key]=value.replace(/[A-Za-z]:[\\/][^\s'"]*/g,'<path>').slice(0,300);else if(typeof value==='number'&&Number.isFinite(value)||typeof value==='boolean')clean[key]=value;}
  const run=async()=>{try{await this.append({event:name,...clean});return true;}catch(error){this.fail(error);return false;}};
  const work=(this.pending||Promise.resolve()).then(run,run);this.pending=work;const done=()=>{if(this.pending===work)this.pending=null;};work.then(done,done);return work;
 }
 fail(error){if(this.failed)return;this.failed=true;clearInterval(this.timer);try{this.onError(error);}catch{}}
 close(){if(this.closing)return this.closing;clearInterval(this.timer);this.closing=(async()=>{await this.pending;if(!this.failed)try{await this.append({event:'closed'});}catch(error){this.fail(error);}})();return this.closing;}
}
module.exports={PerformanceJournal,performanceSample};
