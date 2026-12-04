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

test('logo renders every variant as crisp vector markup, spark by default',()=>{
 assert.equal(logo.variant,'spark');
 for(const v of logo.variants){const icon=logo.icon(256,v),mark=logo.mark(24,v);assert.match(icon,/^<svg[^>]+width="256"/);assert.match(mark,/viewBox="8 5 50 50"/);}
 const a=logo.icon(32),b=logo.icon(32);assert.notEqual(a.match(/id="([^"]+)"/)[1],b.match(/id="([^"]+)"/)[1],'gradient ids never collide on one page');
});
