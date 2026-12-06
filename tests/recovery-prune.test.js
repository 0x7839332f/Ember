const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {Capture}=require('../src/capture');

async function setup(t,count,{unavailable=-1}={}){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'ember-prune-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const items=[];
 for(let i=0;i<count;i++){const manifest=path.join(dir,'Ember-Recovery-1-'+i+'-1.json');await fs.writeFile(manifest,'{}');const at=new Date(Date.UTC(2026,11,1+i));await fs.utimes(manifest,at,at);items.push(i===unavailable?{manifest,unavailable:true,message:'bad'}:{manifest,bytes:1000+i});}
 const c=new Capture('unused');c.bufferDir=dir;const completed=[],events=[];
 c.obs.ready=true;c.obs.call=async(type,data)=>{if(type==='CompleteRecovery'){completed.push(path.basename(data.manifest));await fs.rename(data.manifest,data.manifest+'.done');return{completed:true};}if(type==='ListRecoveryManifests'){const left=new Set(await fs.readdir(dir));return{manifests:items.filter(item=>left.has(path.basename(item.manifest)))};}throw new Error('unexpected '+type);};
 for(const name of ['recoveries-pruned','warning'])c.on(name,value=>events.push([name,value]));
 return {c,items,completed,events};
}

test('four pending recordings: the oldest is completed and the newest three remain',async t=>{
 const {c,items,completed,events}=await setup(t,4);
 const left=await c.pruneRecoveries(items,{language:'en'});
 assert.deepEqual(completed,['Ember-Recovery-1-0-1.json']);
 assert.equal(left.length,3);
 assert.deepEqual(events.find(e=>e[0]==='recoveries-pruned')[1],{count:1,bytes:1000});
 assert.match(events.find(e=>e[0]==='warning')[1],/newest 3/);
});

test('three or fewer pending recordings are never touched',async t=>{
 const {c,items,completed,events}=await setup(t,3);
 assert.equal((await c.pruneRecoveries(items,{})).length,3);assert.deepEqual(completed,[]);assert.deepEqual(events,[]);
});

test('an unreadable recording suspends pruning so nothing is deleted',async t=>{
 const {c,items,completed}=await setup(t,5,{unavailable:4});
 assert.equal((await c.pruneRecoveries(items,{})).length,5);assert.deepEqual(completed,[]);
});

test('a failed completion keeps the recording and reports a diagnostic',async t=>{
 const {c,items}=await setup(t,4);const diagnostics=[];c.on('diagnostic',d=>diagnostics.push(d));
 c.obs.call=async type=>{if(type==='CompleteRecovery')throw new Error('owner alive');throw new Error('unexpected');};
 assert.equal((await c.pruneRecoveries(items,{})).length,4);assert.equal(diagnostics[0].recoveryPruneFailed,'owner alive');
});
