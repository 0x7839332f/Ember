const {test}=require('node:test'),assert=require('node:assert/strict');
const {Capture}=require('../src/capture');
const deferred=()=>{let resolve;return{promise:new Promise(r=>resolve=r),resolve};};
test('health polling has one outstanding call and ignores replies from an old engine',async()=>{
 const c=new Capture('unused'),reply=deferred();c.running=true;let calls=0;c.obs.call=()=>{calls++;return reply.promise;};
 const first=c.pollHealth();for(let i=0;i<100;i++)c.pollHealth();assert.equal(calls,1);
 c.audioEpoch++;reply.resolve({encodedFrames:42});await first;assert.equal(c.health,undefined);
 c.obs.call=async()=>({encodedFrames:43});await c.pollHealth();assert.equal(c.health.encodedFrames,43);
});
test('rapid focus events retain only the latest pending observation and its display snapshot',async()=>{
 const c=new Capture('unused'),gate=deferred(),seen=[];c.running=true;
 c.applyFocus=async f=>{seen.push(f);if(seen.length===1)await gate.promise;};
 const first=c.onFocus({exe:'first.exe'});await Promise.resolve();
 const middle=c.onFocus({exe:'middle.exe',displays:[{id:'latest-displays'}]});
 const last=c.onFocus({exe:'last.exe'});gate.resolve();await Promise.all([first,middle,last]);
 assert.deepEqual(seen.map(f=>f.exe),['first.exe','last.exe']);assert.deepEqual(seen[1].displays,[{id:'latest-displays'}]);
});
test('base audio does not resend unchanged routing but applies changed settings and engine epochs',async()=>{
 const c=new Capture('unused'),calls=[];c.config={audioEnabled:{}};c.ensureInput=async()=>{};c.obs.call=async(type,data)=>calls.push({type,...data});
 await c.ensureBaseAudio();assert.equal(calls.length,4);await c.ensureBaseAudio();assert.equal(calls.length,4);
 c.config.audioEnabled[1]=false;await c.ensureBaseAudio();assert.equal(calls.length,8);assert.equal(calls.at(-3).inputAudioTracks[1],false);
 c.audioEpoch++;await c.ensureBaseAudio();assert.equal(calls.length,12);
});
