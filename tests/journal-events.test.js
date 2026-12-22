const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {PerformanceJournal}=require('../src/performance-journal');
const logo=require('../src/logo');

test('journal events are bounded, path-free and ordered after samples',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'ember-events-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const journal=new PerformanceJournal({directory:dir,version:'test',collect:async()=>({sample:1})});
 await journal.sample();
 assert.equal(await journal.event('buffer-start-failed',{source:'startup',message:'Cannot open C:/Users/me/Videos/x.mkv now'.padEnd(400,'!'),ok:false,count:2,nested:{a:1}}),true);
 assert.equal(await journal.event('Bad Name',{}),false);
 const rows=(await fs.readFile(path.join(dir,'performance.jsonl'),'utf8')).trim().split('\n').map(JSON.parse);
 assert.equal(rows.length,2);assert.equal(rows[0].sample,1);assert.equal(rows[1].event,'buffer-start-failed');
 assert.match(rows[1].message,/^Cannot open <path> now/);assert(rows[1].message.length<=300);assert.equal(rows[1].ok,false);assert.equal(rows[1].count,2);assert.equal(rows[1].nested,undefined);
});

test('logo draws the ember mark as vector markup at every size',()=>{
 for(const size of [16,24,32,256]){const icon=logo.icon(size);assert.match(icon,new RegExp('^<svg[^>]+width="'+size+'"'));assert.match(icon,/#F25C2E/);assert.match(icon,/#232523/);assert.doesNotMatch(icon,/ id=/,'no ids that could collide on one page');}
 assert.match(logo.mark(24),/viewBox="6 6 52 52"/);assert.match(logo.mark(24,{ash:'#111'}),/fill="#111"/);
});
