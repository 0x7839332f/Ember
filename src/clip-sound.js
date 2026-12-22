'use strict';
// The clip sound while Ember's window is closed. The window plays it itself
// while it is open; once it is closed to save memory, this small helper does:
// the chosen sound is turned into a WAV at the chosen volume once, and a tiny
// process plays it on each clip.
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const BUILT_IN=new Set(['ember','soft','glass','arcade','medal']);

class ClipSound{
 constructor({helper,cacheDir,soundsDir,resolveCustom,run,spawn}){Object.assign(this,{helper,cacheDir,soundsDir,resolveCustom,run,spawn});this.ready=null;this.key='';this.child=null;}
 // Which file and volume the settings ask for; null when the sound is off.
 async source(settings){
  if(settings.sound===false)return null;
  const volume=Number.isInteger(settings.notificationVolume)?Math.max(0,Math.min(100,settings.notificationVolume)):75;if(!volume)return null;
  let file=null;
  if(settings.notificationSound==='custom'&&settings.notificationCustomFile)file=await this.resolveCustom(settings.notificationCustomFile).catch(()=>null);
  if(!file)file=path.join(this.soundsDir,(BUILT_IN.has(settings.notificationSound)?settings.notificationSound:'ember')+'.wav');
  const stat=await fs.stat(file).catch(()=>null);if(!stat)return null;
  return{file,volume,key:crypto.createHash('sha256').update(file+'|'+stat.size+'|'+stat.mtimeMs+'|'+volume).digest('hex').slice(0,24)};
 }
 // Makes the WAV for these settings, removing the ones made for earlier settings.
 prepare(settings){
  const work=(async()=>{
   const wanted=await this.source(settings);if(!wanted)return null;
   const target=path.join(this.cacheDir,'clip-sound-'+wanted.key+'.wav');
   if(!await fs.stat(target).then(()=>true,()=>false)){
    await fs.mkdir(this.cacheDir,{recursive:true});const part=target+'.part.wav';
    await this.run('ffmpeg',['-v','error','-y','-i',wanted.file,'-af','volume='+(wanted.volume/100).toFixed(2),'-ac','2','-ar','44100','-c:a','pcm_s16le',part]);
    await fs.rename(part,target);
   }
   for(const name of await fs.readdir(this.cacheDir).catch(()=>[]))if(/^clip-sound-[a-f0-9]{24}\.wav$/.test(name)&&path.join(this.cacheDir,name)!==target)await fs.rm(path.join(this.cacheDir,name),{force:true}).catch(()=>{});
   return target;
  })();
  this.ready=work.catch(()=>null);return this.ready;
 }
 async play(){
  const file=await this.ready;if(!file)return false;
  if(!this.child||this.child.exitCode!==null||this.child.killed){
   const child=this.child=this.spawn(this.helper,[],{windowsHide:true,stdio:['pipe','ignore','ignore']});
   child.on('error',()=>{if(this.child===child)this.child=null;});child.on('exit',()=>{if(this.child===child)this.child=null;});child.stdin.on('error',()=>{});
  }
  this.child.stdin.write('play '+file+'\n');return true;
 }
 close(){const child=this.child;this.child=null;if(child&&child.exitCode===null){try{child.stdin.end();}catch{}setTimeout(()=>{try{if(child.exitCode===null)child.kill();}catch{}},2000).unref?.();}}
}
module.exports={ClipSound};
