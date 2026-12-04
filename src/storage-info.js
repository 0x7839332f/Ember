const fs=require('node:fs/promises'),path=require('node:path');
// Read-only summary for the status strip. It never deletes or rewrites files.
// The preview cache is shared by several services, so it is only measured here.
class StorageInfo{
 constructor({cacheDir,io=fs,now=Date.now,ttlMs=60000}){Object.assign(this,{cacheDir,io,now,ttlMs});this.cached=null;this.pending=null;}
 async directoryBytes(dir,depth=0){
  let total=0;const entries=await this.io.readdir(dir,{withFileTypes:true}).catch(()=>[]);
  for(const entry of entries){const file=path.join(dir,entry.name);
   if(entry.isDirectory()){if(depth<2)total+=await this.directoryBytes(file,depth+1);continue;}
   if(entry.isFile()){const stat=await this.io.stat(file).catch(()=>null);if(stat)total+=stat.size;}}
  return total;
 }
 async read({folder,clips=[]}){
  const clipsBytes=clips.reduce((sum,clip)=>sum+(Number.isFinite(clip?.size)&&clip.size>0?clip.size:0),0);
  const key=String(folder||'');
  if(this.cached&&this.cached.key===key&&this.now()-this.cached.at<this.ttlMs)return{...this.cached.value,clipsBytes};
  if(this.pending&&this.pending.key===key)return{...(await this.pending.work),clipsBytes};
  const work=(async()=>{
   let freeBytes=null,totalBytes=null;
   try{const s=await this.io.statfs(folder);freeBytes=Number(s.bavail)*Number(s.bsize);totalBytes=Number(s.blocks)*Number(s.bsize);}catch{}
   const cacheBytes=await this.directoryBytes(this.cacheDir);
   return{folder:key,root:key?path.parse(key).root:'',freeBytes,totalBytes,cacheBytes};
  })();
  this.pending={key,work};
  try{const value=await work;this.cached={key,at:this.now(),value};return{...value,clipsBytes};}
  finally{if(this.pending?.work===work)this.pending=null;}
 }
}
module.exports={StorageInfo};
