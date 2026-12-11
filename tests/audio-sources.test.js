const test=require('node:test'),assert=require('node:assert/strict');
const {Capture}=require('../src/capture');

// A mock engine that enforces the same contract as the native one: every request that names
// an input the engine does not have fails with "Input not found".
function setup(t){
 const c=new Capture('unused'),native=new Set(),calls=[],warnings=[],state={sessions:[],failRemove:new Set(),clock:1_000_000};
 const realNow=Date.now;Date.now=()=>state.clock;t.after(()=>{Date.now=realNow;});
 c.obs.call=async(type,data={})=>{
  calls.push(type+(data.inputName?':'+data.inputName:''));
  const need=()=>{if(!native.has(data.inputName))throw new Error('Input not found: '+data.inputName);};
  switch(type){
   case 'ListAudioSessions':return{sessions:JSON.parse(JSON.stringify(state.sessions)),warnings:[]};
   case 'GetInputList':return{inputs:[...native].map(inputName=>({inputName}))};
   case 'CreateInput':if(native.has(data.inputName))throw new Error('Input already exists');native.add(data.inputName);return{sceneItemId:1};
   case 'RemoveInput':need();if(state.failRemove.has(data.inputName))throw new Error('engine busy');native.delete(data.inputName);return{};
   case 'SetInputSettings':case 'SetInputAudioSyncOffset':case 'SetInputAudioTracks':case 'SetInputMute':case 'AttachAudioReplay':case 'DetachAudioReplay':need();return{};
   default:return{};
  }
 };
 c.on('warning',message=>warnings.push(message));
 c.config={duration:120,autoAudio:true,audioEnabled:{}};c.running=true;c.dynamicAudio=true;c.bufferDir='C:/buffer';
 const app=(exe,...pids)=>({id:'app:'+exe,name:exe,exePath:'C:/apps/'+exe+'.exe',processId:pids[0],roots:pids,active:true});
 const poll=async(...sessions)=>{state.sessions=sessions;state.clock+=1000;await c.refreshDynamicAudio();};
 return{c,native,calls,warnings,state,app,poll};
}

test('a process ID reused by another application gets its own capture and nothing accumulates',async t=>{
 const {c,native,app,poll}=setup(t);
 await poll(app('discord',500),app('game',1000));
 assert.deepEqual([...native].sort(),['Klip Uygulama 1000','Klip Uygulama 500']);
 // The game exits and an editor reuses its process ID before the next poll.
 await poll(app('discord',500),app('editor',1000));
 assert.equal(c.audioSources.size,2);assert.equal(native.size,2,'the editor has a live engine input');
 assert(Array.from(c.audioSources.values()).some(source=>source.pid===1000&&source.id!==undefined));
 await poll(app('discord',500));
 assert.equal(c.audioSources.size,1);assert.deepEqual([...native],['Klip Uygulama 500']);
 for(let i=0;i<20;i++){await poll(app('discord',500),app('tool'+i,2000+i));await poll(app('discord',500));}
 assert.equal(c.audioSources.size,1,'sources do not accumulate');assert.equal(native.size,1,'engine inputs do not accumulate');
});

test('a source the engine already lost is treated as retired instead of blocking every later removal',async t=>{
 const {c,native,app,poll,warnings}=setup(t);
 await poll(app('discord',500),app('game',1000),app('browser',1500));
 native.delete('Klip Uygulama 1000');
 await poll(app('discord',500));
 assert.equal(c.audioSources.size,1);assert.deepEqual([...native],['Klip Uygulama 500']);assert.deepEqual(warnings,[]);
});

test('one source that cannot be closed is retried with back-off while the others are still closed',async t=>{
 const {c,native,app,poll,state,warnings,calls}=setup(t);
 await poll(app('stuck',1000),app('game',1100),app('browser',1200));
 state.failRemove.add('Klip Uygulama 1000');
 await poll();
 assert.deepEqual([...native],['Klip Uygulama 1000'],'the other sources were closed');
 assert.equal(c.audioSources.size,1);assert.equal(warnings.length,1);assert.match(warnings[0],/kapatılamadı/);
 const attempts=()=>calls.filter(call=>call==='RemoveInput:Klip Uygulama 1000').length,before=attempts();
 await poll();assert.equal(attempts(),before,'back-off: no retry one second later');
 state.clock+=3000;await poll();assert.equal(attempts(),before+1,'retried after the back-off');
 assert.equal(warnings.length,1,'the warning is not repeated');
 state.failRemove.clear();state.clock+=60000;await poll();
 assert.equal(native.size,0);assert.equal(c.audioSources.size,0);
});

test('a reused process ID waits for the previous owner to be retired before it is captured',async t=>{
 const {c,native,app,poll,state}=setup(t);
 await poll(app('game',1000));
 state.failRemove.add('Klip Uygulama 1000');
 await poll(app('editor',1000));
 assert.equal(c.audioSources.size,1,'the editor does not inherit the old input');
 assert(!Array.from(c.audioSources.keys()).some(key=>key.includes('editor')));
 state.failRemove.clear();state.clock+=60000;await poll(app('editor',1000));await poll(app('editor',1000));
 assert.equal(c.audioSources.size,1);assert.equal(native.size,1);
 assert(Array.from(c.audioSources.keys()).some(key=>key.endsWith(':1000')));
});

test('the periodic sweep closes engine inputs nothing refers to and forgets sources the engine lost',async t=>{
 const {c,native,app,poll,state}=setup(t);
 await poll(app('discord',500),app('game',1000));
 native.add('Klip Uygulama 777');native.add('Klip Ekran');native.delete('Klip Uygulama 1000');
 state.clock+=31000;await poll(app('discord',500),app('game',1000));
 assert(!native.has('Klip Uygulama 777'),'orphan process-audio input closed');assert(native.has('Klip Ekran'),'other inputs are untouched');
 await poll(app('discord',500),app('game',1000));
 assert(native.has('Klip Uygulama 1000'),'the lost source was created again');assert.equal(c.audioSources.size,2);
});

test('a persistent refresh failure raises one warning per minute, not one per second',t=>{
 const {c,warnings,state}=setup(t);
 for(let i=0;i<30;i++){state.clock+=1000;c.reportAudioRefreshError(new Error('Input not found: Klip Uygulama 1000'));}
 assert.equal(warnings.length,1);
 state.clock+=61000;c.reportAudioRefreshError(new Error('Input not found: Klip Uygulama 1000'));assert.equal(warnings.length,2);
 c.reportAudioRefreshError(new Error('another failure'));assert.equal(warnings.length,3);
});
