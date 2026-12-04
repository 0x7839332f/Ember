const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {StorageInfo}=require('../src/storage-info');

test('storage info measures free space and cache without changing files, and caches briefly',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'ember-storage-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const cache=path.join(dir,'previews');await fs.mkdir(path.join(cache,'nested'),{recursive:true});
 await fs.writeFile(path.join(cache,'a.mp4'),Buffer.alloc(1000));await fs.writeFile(path.join(cache,'nested','b.jpg'),Buffer.alloc(24));
 let now=0,statfsCalls=0;const io={...fs,statfs:async folder=>{statfsCalls++;return fs.statfs(folder);}};
 const info=new StorageInfo({cacheDir:cache,io,now:()=>now,ttlMs:60000});
 const first=await info.read({folder:dir,clips:[{size:500},{size:-1},{size:'x'},{}]});
 assert.equal(first.cacheBytes,1024);assert.equal(first.clipsBytes,500);assert(first.freeBytes>0&&first.totalBytes>=first.freeBytes);
 assert.deepEqual((await fs.readdir(cache)).sort(),['a.mp4','nested'],'files are only measured');
 await fs.writeFile(path.join(cache,'c.mp4'),Buffer.alloc(10));
 const cached=await info.read({folder:dir,clips:[{size:7}]});assert.equal(cached.cacheBytes,1024,'cached within ttl');assert.equal(cached.clipsBytes,7,'clip totals are always current');assert.equal(statfsCalls,1);
 now=61000;const fresh=await info.read({folder:dir,clips:[]});assert.equal(fresh.cacheBytes,1034);assert.equal(statfsCalls,2);
 const missing=await new StorageInfo({cacheDir:path.join(dir,'none'),io:{...fs,statfs:async()=>{throw new Error('no');}}}).read({folder:dir});
 assert.equal(missing.cacheBytes,0);assert.equal(missing.freeBytes,null);
});
