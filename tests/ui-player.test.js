// The new player's logic without a browser: the playback that starts from the
// file and hands over to the separate tracks, and which tracks get a level.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises'),os=require('node:os'),{pathToFileURL}=require('node:url');
const ui=file=>import(pathToFileURL(path.join(__dirname,'../src/ui',file)).href);

// A media element stand-in: events, play/pause, time, volume and readiness.
class FakeMedia extends EventTarget{
 constructor(){super();this.currentTime=0;this.paused=true;this.seeking=false;this.ended=false;this.playbackRate=1;this.muted=false;this.volume=1;this.duration=90;this.src='';}
 play(){this.paused=false;this.dispatchEvent(new Event('play'));return Promise.resolve();}
 pause(){if(!this.paused){this.paused=true;this.dispatchEvent(new Event('pause'));}}
 load(){}removeAttribute(name){if(name==='src')this.src='';}
}
function audioFactory(made,{fail=false}={}){return class extends FakeMedia{constructor(){super();made.push(this);setImmediate(()=>this.dispatchEvent(new Event(fail?'error':'canplaythrough')));}};}

test('the picture plays its own first track until the separate tracks are ready, then they take over in step',async()=>{
 const made=[];globalThis.Audio=audioFactory(made);
 const {Playback}=await ui('lib/playback.js'),video=new FakeMedia(),pb=new Playback(video);
 pb.setGains({0:.5,1:.8});pb.setVolume(.8);
 assert.equal(video.muted,false);assert.equal(video.volume,.4,'before the tracks arrive the picture plays track 0 at its level');
 video.currentTime=12;await video.play();
 assert.equal(await pb.useStems([{index:0,url:'a'},{index:1,url:'b'}]),true);
 assert.equal(video.muted,true,'the picture goes quiet once the tracks play');
 assert.deepEqual(made.map(a=>[a.paused,a.currentTime,+a.volume.toFixed(2)]),[[false,12,.4],[false,12,.64]]);
 video.currentTime=40;video.dispatchEvent(new Event('seeked'));assert.deepEqual(made.map(a=>a.currentTime),[40,40]);
 video.playbackRate=1.5;video.dispatchEvent(new Event('ratechange'));assert.deepEqual(made.map(a=>a.playbackRate),[1.5,1.5]);
 made[1].currentTime=40.5;video.dispatchEvent(new Event('timeupdate'));assert.equal(made[1].currentTime,40,'drift is pulled back');
 made[0].currentTime=40.03;video.dispatchEvent(new Event('timeupdate'));assert.equal(made[0].currentTime,40.03,'small differences are left alone');
 video.pause();assert.deepEqual(made.map(a=>a.paused),[true,true]);
 pb.setGain(1,0);assert.equal(made[1].volume,0);pb.setMuted(true);assert.equal(made[0].muted,true);
 pb.dispose();assert.deepEqual(made.map(a=>a.src),['','']);
 delete globalThis.Audio;
});

test('if a separate track cannot load, the picture keeps its own sound',async()=>{
 const made=[];globalThis.Audio=audioFactory(made,{fail:true});
 const {Playback}=await ui('lib/playback.js'),video=new FakeMedia(),pb=new Playback(video);
 assert.equal(await pb.useStems([{index:0,url:'a'}]),false);assert.equal(video.muted,false);assert.equal(pb.active,false);
 pb.dispose();delete globalThis.Audio;
});

test('levels are offered for the separate tracks, never alongside a combined mix',async()=>{
 const {editableTracks}=await ui('lib/library.js');
 assert.deepEqual(editableTracks({audio:[{index:0,name:'Birleşik ses'},{index:1,name:'Oyun'},{index:2,name:'Mikrofon'}]}).map(t=>t.index),[1,2]);
 assert.deepEqual(editableTracks({audio:[{index:0,name:'Birleşik ses'}]}).map(t=>t.index),[0],'a clip with only the mix keeps it');
 assert.deepEqual(editableTracks({tracks:2}).map(t=>t.name),['Ses 1','Ses 2']);
});

test('opening a clip jumps ahead of waiting thumbnails',async()=>{
 const {PreviewQueue}=require('../src/media-work'),order=[];let ready=false;const queue=new PreviewQueue(()=>ready);
 const jobs=[queue.run(async()=>order.push('thumb 1')),queue.run(async()=>order.push('thumb 2')),queue.run(async()=>order.push('playback'),{first:true})];
 ready=true;queue.wake();await Promise.all(jobs);assert.deepEqual(order,['playback','thumb 1','thumb 2']);
});

test('separate audio tracks come from one read and the cache keeps to its budget without removing tracks in use',async t=>{
 const {EditorAudio}=require('../src/audio-editor'),dir=await fs.mkdtemp(path.join(os.tmpdir(),'ember-stems-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const cacheDir=path.join(dir,'cache');await fs.mkdir(cacheDir);
 const old=path.join(cacheDir,'a'.repeat(64)+'.stem.flac');await fs.writeFile(old,Buffer.alloc(3000));await fs.utimes(old,new Date(2020,1,1),new Date(2020,1,1));
 const file=path.join(dir,'clip.mp4');await fs.writeFile(file,'clip');const clip={id:'c',file,tracks:2,audio:[{index:0,name:'Oyun'},{index:1,name:'Mikrofon'}]};
 const runs=[];const audio=new EditorAudio({cacheDir,budget:2500,resolve:id=>id==='c'?clip:null,asset:f=>'klipmedia://local/'+path.basename(f),revoke(){},run:async(_tool,args)=>{runs.push(args);for(const out of args.filter(a=>a.endsWith('.flac')))await fs.writeFile(out,Buffer.alloc(1000));}});
 const tracks=await audio.get({id:'c',tracks:[0,1]});
 assert.equal(runs.length,1);assert.deepEqual(tracks.map(t=>t.name),['Oyun','Mikrofon']);
 const left=(await fs.readdir(cacheDir)).filter(n=>n.endsWith('.stem.flac'));assert.equal(left.length,2,'the oldest unused stem was removed');assert(!left.includes(path.basename(old)));
 assert.equal((await audio.get({id:'c',tracks:[1]}))[0].url,tracks[1].url);assert.equal(runs.length,1,'cached tracks are not extracted again');
});
