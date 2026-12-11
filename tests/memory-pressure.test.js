const test=require('node:test'),assert=require('node:assert/strict');
const {MemoryPressureWatch,INSPECT_SCRIPT}=require('../src/memory-pressure');
const {performanceSample}=require('../src/performance-journal');
const GIB=1073741824;
const row=(usedGb,availableGb,limitGb=37.6)=>({native:{systemCommitLimitBytes:limitGb*GIB,systemAvailableCommitBytes:(limitGb-usedGb)*GIB,systemAvailableRamBytes:availableGb*GIB},system:{availableRamBytes:availableGb*GIB}});
function setup(found){
 const state={clock:0,events:[],alerts:[],inspections:0,waited:0};
 const watch=new MemoryPressureWatch({now:()=>state.clock,delay:async ms=>{state.waited+=ms;},inspect:async()=>{state.inspections++;return typeof found==='function'?found(state.inspections):found;},onEvent:(name,detail)=>state.events.push({name,...detail}),onAlert:culprit=>state.alerts.push(culprit)});
 const feed=async(usedGb,availableGb,limitGb)=>{state.clock+=10000;await watch.observe(row(usedGb,availableGb,limitGb));};
 return{state,watch,feed};
}
const leak={gpu:[{name:'Zenith',dedicated:7*GIB,shared:.5*GIB},{name:'dwm',dedicated:1.1*GIB,shared:0},{name:'Ember.Capture',dedicated:.4*GIB,shared:.07*GIB}],memory:[{name:'brave',private:4.7*GIB},{name:'Ember.Capture',private:2.2*GIB}]};

test('steady memory and ordinary loading never trigger an inspection',async()=>{
 const {state,feed}=setup(leak);
 for(const used of [22.8,22.9,22.7,23.0,22.8,22.9])await feed(used,16);
 // A game loading two gibibytes and settling is not a runaway.
 for(const used of [23.0,24.2,25.0,25.1,25.0,25.1])await feed(used,14);
 assert.equal(state.inspections,0);assert.deepEqual(state.events,[]);
});

const grown=bytes=>({gpu:[{name:'Zenith',dedicated:bytes,shared:.5*GIB},{name:'dwm',dedicated:1.1*GIB,shared:0}],memory:leak.memory});
test('runaway commit growth is inspected, names the programs and alerts once the culprit keeps growing',async()=>{
 const {state,feed}=setup(look=>look===1?leak:grown(9.7*GIB));
 // The measured incident: about 4.6 GiB every ten seconds.
 for(const used of [22.8,22.7,24.9,29.4,34.1,36.1])await feed(used,16);
 assert.equal(state.inspections,2,'one inspection and one confirming look');assert.equal(state.waited,6000);
 const event=state.events[0];assert.equal(state.events.length,1);assert.equal(event.name,'memory-pressure');assert.equal(event.reason,'rapid-growth');assert.equal(event.inspected,true);
 assert.match(event.topGpu,/^Zenith 7\.0\+0\.5 GB; dwm 1\.1\+0\.0 GB/);assert.match(event.topMemory,/^brave 4\.7 GB/);
 assert.deepEqual(state.alerts,[{kind:'gpu',name:'Zenith',gigabytes:10.2}]);
 // Still critical ten seconds later: the cool-down prevents another inspection.
 await feed(37.0,14);assert.equal(state.inspections,2);
});

test('a large program that stops growing, such as a game that finished loading, is recorded but not reported',async()=>{
 const {state,feed}=setup(leak);
 for(const used of [22.8,22.7,24.9,29.4,34.1,36.1])await feed(used,16);
 assert.equal(state.events.length,1);assert.equal(state.inspections,2);assert.deepEqual(state.alerts,[]);
 const vanished=setup(look=>look===1?leak:{gpu:[],memory:[]});
 for(const used of [22.8,22.7,24.9,29.4,34.1,36.1])await vanished.feed(used,16);assert.deepEqual(vanished.state.alerts,[]);
});

test('nearly exhausted memory or commit is inspected even without a fast rise',async()=>{
 const low=setup(leak);await low.feed(30,1.2);assert.equal(low.state.events[0].reason,'low-memory');assert.equal(low.state.inspections,1,'no waiting when memory is already critical');assert.deepEqual(low.state.alerts,[{kind:'gpu',name:'Zenith',gigabytes:7.5}]);
 const commit=setup(leak);await commit.feed(36.2,9);assert.equal(commit.state.events[0].reason,'commit-limit');
});

test('Ember itself and small users are never named as the culprit; a failed inspection is still recorded',async()=>{
 const own=setup({gpu:[{name:'Ember.Capture',dedicated:9*GIB,shared:0},{name:'dwm',dedicated:2*GIB,shared:0}],memory:[{name:'brave',private:5*GIB}]});
 await own.feed(30,1.0);assert.equal(own.state.events.length,1);assert.deepEqual(own.state.alerts,[]);
 const failed=setup(null);await failed.feed(30,1.0);
 assert.equal(failed.state.events[0].inspected,false);assert.equal(failed.state.events[0].topGpu,undefined);assert.deepEqual(failed.state.alerts,[]);
 const memory=setup({gpu:[],memory:[{name:'chrome',private:14*GIB}]});await memory.feed(30,1.0);
 assert.deepEqual(memory.state.alerts,[{kind:'memory',name:'chrome',gigabytes:14}]);
});

test('a second inspection waits for the cool-down and alerts are limited to one per ten minutes',async()=>{
 const {state,feed}=setup(leak);
 await feed(30,1.0);assert.equal(state.inspections,1);
 for(let i=0;i<11;i++)await feed(30,1.0);assert.equal(state.inspections,1,'still inside the two minute cool-down');
 await feed(30,1.0);await feed(30,1.0);assert.equal(state.inspections,2);assert.equal(state.alerts.length,1,'alert not repeated');
});

test('the inspection reads program names only and the journal records the display capture method',()=>{
 assert(!/Path|MainWindowTitle|CommandLine/i.test(INSPECT_SCRIPT),'no paths, titles or command lines are queried');
 const sample=performanceSample({capture:{running:true,displayMethod:'wgc',health:{}},state:{}});
 assert.equal(sample.capture.displayMethod,'wgc');
 assert.equal(performanceSample({capture:{running:false,displayMethod:'wgc'},state:{}}).capture.displayMethod,null);
});
