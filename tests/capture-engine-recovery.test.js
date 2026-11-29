const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {Capture}=require('../src/capture');
test('unexpected output stops latch one recoverable fault and retain the owner for preservation',()=>{
 const c=new Capture('unused'),faults=[];c.config={};c.running=true;c.started=100;c.obs.process={pid:123};c.obs.session={startedAt:1000};c.on('engine-fault',f=>faults.push(f));
 c.obs.emit('output-stopped',{outputCode:0});c.obs.emit('output-stopped',{outputCode:4});assert.equal(c.running,false);assert.equal(faults.length,1);assert.equal(faults[0].processId,123);assert.equal(c.recoveryRequired.keepAlive,true);assert.equal(c.obs.process.pid,123);
});
test('recovery cannot dispose an engine without a validated checkpoint',async()=>{const c=new Capture('unused');let killed=false;c.obs.terminate=async()=>killed=true;await assert.rejects(c.disposeForEngineRecovery({manifest:'fake'}),/validated/i);assert.equal(killed,false);});
test('a failed seal without durable history leaves the original engine intact',async t=>{const root=await fs.mkdtemp(path.join(os.tmpdir(),'ember-no-seal-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));const c=new Capture('unused');c.bufferDir=root;c.obs.ready=true;c.obs.process={pid:123};c.obs.call=async()=>{throw Error('unresponsive');};await assert.rejects(c.prepareEngineRecovery({id:'one',processId:123}),/korunamadı|checkpoint/i);assert.equal(c.obs.process.pid,123);});
