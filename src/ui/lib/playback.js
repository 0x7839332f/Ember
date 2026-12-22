// Plays a clip at once. The picture and the file's first audio track start
// straight from the clip; when the separate tracks arrive (a fraction of a
// second later, see EditorAudio) they take over, each at its own level, and
// follow the picture: play, pause, seek, speed and drift are mirrored.
const DRIFT=0.08;// seconds a track may wander before it is pulled back

export class Playback{
 constructor(video){
  this.video=video;this.stems=new Map();this.gains={};this.volume=1;this.muted=false;this.active=false;this.disposed=false;
  this.events={play:()=>this.follow(true),pause:()=>this.follow(true),seeking:()=>this.follow(true),seeked:()=>this.follow(true),ratechange:()=>this.follow(true),timeupdate:()=>this.follow(false),waiting:()=>this.pauseStems(),playing:()=>this.follow(true)};
  for(const [name,fn]of Object.entries(this.events))video.addEventListener(name,fn);
  this.apply();
 }
 // tracks: [{index,url}] — ready when every track can play through.
 useStems(tracks){
  if(this.disposed||!tracks?.length)return Promise.resolve(false);
  const ready=tracks.map(track=>new Promise(resolve=>{
   const audio=new Audio();audio.preload='auto';audio.src=track.url;audio.load();
   const done=ok=>{audio.removeEventListener('canplaythrough',yes);audio.removeEventListener('error',no);resolve(ok);},yes=()=>done(true),no=()=>done(false);
   audio.addEventListener('canplaythrough',yes);audio.addEventListener('error',no);
   this.stems.set(track.index,audio);
  }));
  return Promise.all(ready).then(results=>{
   if(this.disposed)return false;
   if(results.some(ok=>!ok)){this.clearStems();return false;}
   this.active=true;this.apply();this.follow(true);return true;
  });
 }
 clearStems(){for(const audio of this.stems.values()){audio.pause();audio.removeAttribute('src');audio.load();}this.stems.clear();this.active=false;this.apply();}
 setGain(index,gain){this.gains={...this.gains,[index]:gain};this.apply();}
 setGains(gains){this.gains={...gains};this.apply();}
 setVolume(volume){this.volume=Math.max(0,Math.min(1,volume));this.apply();}
 setMuted(muted){this.muted=!!muted;this.apply();}
 gain(index){return this.gains[index]??1;}
 apply(){
  const video=this.video;
  if(this.active){video.muted=true;for(const [index,audio]of this.stems){audio.volume=Math.max(0,Math.min(1,this.volume*this.gain(index)));audio.muted=this.muted;}}
  else{video.muted=this.muted;video.volume=Math.max(0,Math.min(1,this.volume*this.gain(0)));}
 }
 pauseStems(){for(const audio of this.stems.values())audio.pause();}
 follow(force){
  if(!this.active)return;const video=this.video,time=video.currentTime,playing=!video.paused&&!video.seeking&&!video.ended;
  for(const audio of this.stems.values()){
   if(audio.playbackRate!==video.playbackRate)audio.playbackRate=video.playbackRate;
   if(force||Math.abs(audio.currentTime-time)>DRIFT){if(Math.abs(audio.currentTime-time)>0.02)audio.currentTime=Math.min(time,audio.duration||time);}
   if(playing&&audio.paused)audio.play().catch(()=>{});else if(!playing&&!audio.paused)audio.pause();
  }
 }
 dispose(){
  this.disposed=true;for(const [name,fn]of Object.entries(this.events))this.video.removeEventListener(name,fn);
  this.video.pause();this.clearStems();
 }
}
