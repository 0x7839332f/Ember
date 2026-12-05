const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {sharePlan}=require('../src/clip-export');
const {ClipMetadata}=require('../src/clip-metadata');

test('share plans fit the size limit and scale down only when the bitrate requires it',()=>{
 const video={height:1080};
 const short=sharePlan(10,30,video,true);assert.equal(short.targetBytes,10e6);assert.equal(short.audioKbps,128);assert.equal(short.height,720);
 assert(short.videoKbps*30/8*1000+128*30/8*1000<=10e6*.9+1,'video plus audio stays under the margin');
 assert.equal(sharePlan(10,120,video,true).height,480);
 assert.equal(sharePlan(50,30,video,true).height,1080);
 assert.equal(sharePlan(500,30,{height:1440},false).height,1080,'never above 1080p for sharing');
 assert.equal(sharePlan(500,30,video,false).audioKbps,0);
 assert.throws(()=>sharePlan(10,600,video,true),/10 MB sınırına sığmıyor/);
});

test('bulk tags merge into existing tags without duplicates and keep favourites',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'ember-bulk-tags-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const known=new Map();
 for(const name of ['a','b']){const file=path.join(dir,name+'.mp4');await fs.writeFile(file,'clip '+name);const stat=await fs.stat(file);known.set(file,{id:file,file,fileName:name+'.mp4',name,game:'Test',mtime:stat.mtimeMs,size:stat.size,seconds:5});}
 const [a,b]=[...known.keys()],store=new ClipMetadata({file:path.join(dir,'meta','clip-metadata.json')});await store.initialize();
 await store.patch({ids:[a],patch:{tags:['airshot'],favorite:true}},known);
 const result=await store.patch({ids:[a,b],patch:{addTags:['Turnuva','AIRSHOT','turnuva']}},known);
 const byId=new Map(result.map(c=>[c.id,c]));
 assert.deepEqual(byId.get(a).tags,['airshot','Turnuva']);assert.equal(byId.get(a).favorite,true);
 assert.deepEqual(byId.get(b).tags,['Turnuva','AIRSHOT'].filter((v,i,all)=>all.findIndex(x=>x.toLowerCase()===v.toLowerCase())===i));
 await assert.rejects(store.patch({ids:[a],patch:{tags:['x'],addTags:['y']}},known),/Geçersiz klip bilgisi/);
 await assert.rejects(store.patch({ids:[a],patch:{addTags:Array.from({length:19},(_,i)=>'t'+i)}},known),/20 etiket/);
});
