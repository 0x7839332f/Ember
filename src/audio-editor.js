const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
function audioSelection(clip,tracks){
 if(!Array.isArray(tracks)||tracks.some(t=>!Number.isInteger(t)||t<0||t>=clip.tracks))throw new Error('Geçersiz ses izi.');
 const indexes=[...new Set(tracks)].sort((a,b)=>a-b),combined=clip.audio?.find(t=>/birleşik|combined|mixed|\bmix\b/iu.test(t.name));
 if(combined&&indexes.includes(combined.index)&&indexes.length>1)throw new Error('Birleşik ses ve ayrı ses izleri birlikte seçilemez.');
 return indexes;
}
function audioOutput(clip,tracks,volumes={},{alignTimeline=false,independent=false}={}){
 const indexes=audioSelection(clip,tracks),name=i=>clip.audio?.find(t=>t.index===i)?.name||'Ses '+(i+1);
 if(!volumes||typeof volumes!=='object'||Array.isArray(volumes)||Object.entries(volumes).some(([index,gain])=>!/^\d+$/.test(index)||Number(index)>=clip.tracks||typeof gain!=='number'||!Number.isFinite(gain)||gain<0||gain>1))throw new Error('Geçersiz ses seviyesi.');
 const gain=i=>volumes[i]??1;
 if(independent){
  if(!indexes.length)return{args:[],names:[]};
  const filters=indexes.map(i=>'[0:a:'+i+']'+(alignTimeline?'aresample=async=1:first_pts=0,':'')+'volume='+gain(i)+'[klipstem'+i+']');
  return{args:['-filter_complex',filters.join(';'),...indexes.flatMap(i=>['-map','[klipstem'+i+']'])],names:indexes.map(name)};
 }
 if(alignTimeline&&indexes.length){
  // amix combines samples, not independent stream start offsets. Pad each
  // decoded stream to the common video timeline before mixing or splitting.
  const input=i=>'[0:a:'+i+']aresample=async=1:first_pts=0,volume='+gain(i);
  if(indexes.length===1)return{args:['-filter_complex',input(indexes[0])+'[klipaudio]','-map','[klipaudio]'],names:indexes.map(name)};
  const stems=indexes.map(i=>input(i)+',asplit=2[klipmix'+i+'][klipstem'+i+']');
  const filter=stems.join(';')+';'+indexes.map(i=>'[klipmix'+i+']').join('')+'amix=inputs='+indexes.length+':duration=longest:dropout_transition=0:normalize=0,alimiter=limit=0.98:level=false:latency=true[klipmix]';
  return{args:['-filter_complex',filter,'-map','[klipmix]',...indexes.flatMap(i=>['-map','[klipstem'+i+']'])],names:['Birleşik ses (seçilenler)',...indexes.map(name)]};
 }
 if(indexes.some(i=>gain(i)!==1)){
  if(indexes.length===1)return{args:['-filter_complex','[0:a:'+indexes[0]+']volume='+gain(indexes[0])+'[klipaudio]','-map','[klipaudio]'],names:indexes.map(name)};
  const stems=indexes.map(i=>'[0:a:'+i+']volume='+gain(i)+',asplit=2[klipmix'+i+'][klipstem'+i+']');
  const filter=stems.join(';')+';'+indexes.map(i=>'[klipmix'+i+']').join('')+'amix=inputs='+indexes.length+':duration=longest:dropout_transition=0:normalize=0,alimiter=limit=0.98:level=false:latency=true[klipmix]';
  return{args:['-filter_complex',filter,'-map','[klipmix]',...indexes.flatMap(i=>['-map','[klipstem'+i+']'])],names:['Birleşik ses (seçilenler)',...indexes.map(name)]};
 }
 if(indexes.length<2)return{args:indexes.flatMap(i=>['-map','0:a:'+i]),names:indexes.map(name)};
 // The first track is what normal players hear. Remaining tracks retain only
 // selected stems; muted applications are absent from every exported track.
 const filter=indexes.map(i=>'[0:a:'+i+']').join('')+'amix=inputs='+indexes.length+':duration=longest:dropout_transition=0:normalize=0,alimiter=limit=0.98:level=false:latency=true[klipmix]';
 return{args:['-filter_complex',filter,'-map','[klipmix]',...indexes.flatMap(i=>['-map','0:a:'+i])],names:['Birleşik ses (seçilenler)',...indexes.map(name)]};
}
// Each audio track of a clip as its own file on the video's timeline, for
// in-app playback and the editor. All missing tracks come from one read of the
// clip, decoded to FLAC without re-encoding to AAC: a two-minute, 1.5 GB clip
// takes about 0.2 s instead of seconds. The cache keeps at most STEM_BUDGET.
const STEM_BUDGET=1.5e9;
const fileSignature=stat=>[stat.mtimeMs,stat.size,stat.dev,stat.ino].join('|');
class EditorAudio{
 constructor({cacheDir,resolve,asset,revoke,run,budget=STEM_BUDGET}){Object.assign(this,{cacheDir,resolve,asset,revoke,run,budget});this.cache=new Map();this.pending=new Map();this.active=0;this.waiters=[];this.epochs=new Map();}
 async acquire(){if(this.active<2){this.active++;return;}await new Promise(resolve=>this.waiters.push(resolve));}
 release(){if(this.waiters.length)this.waiters.shift()();else this.active--;}
 invalidate(id){this.epochs.set(id,(this.epochs.get(id)||0)+1);for(const [key,row]of this.cache)if(row.id===id){this.revoke(row.url);this.cache.delete(key);}}
 async get({id,tracks}){
  const clip=this.resolve(id);if(!clip)throw new Error('Klip bulunamadı.');const indexes=audioSelection(clip,tracks);
  const stat=await fs.stat(clip.file);if(!stat.isFile())throw new Error('Ses dosyası bulunamadı.');
  const signature=fileSignature(stat),epoch=this.epochs.get(clip.id)||0,current=()=>{const known=this.resolve(clip.id);if(!known||known.file!==clip.file||(this.epochs.get(clip.id)||0)!==epoch)throw new Error('Klip kaynağı değişti.');};current();
  const key=index=>clip.file+'|'+signature+'|audio-stem-flac-v1|'+index;
  const missing=indexes.filter(index=>!this.cache.has(key(index))&&!this.pending.has(key(index)));
  if(missing.length){
   const job=this.extract(clip,signature,missing,key,current);
   for(const index of missing){const one=job.then(results=>results.get(index));one.catch(()=>{});this.pending.set(key(index),one);}
   job.finally(()=>{for(const index of missing)this.pending.delete(key(index));}).catch(()=>{});
  }
  return Promise.all(indexes.map(index=>this.cache.get(key(index))?.result||this.pending.get(key(index))));
 }
 async extract(clip,signature,indexes,key,current){
  await this.acquire();const temps=[];
  try{
   current();await fs.mkdir(this.cacheDir,{recursive:true});
   const targets=new Map(indexes.map(index=>[index,path.join(this.cacheDir,crypto.createHash('sha256').update(key(index)).digest('hex')+'.stem.flac')])),todo=[];
   for(const [index,target]of targets){try{await fs.access(target);const now=new Date();await fs.utimes(target,now,now).catch(()=>{});}catch{todo.push(index);}}
   if(todo.length){
    // A copied stream loses its offset from the video; aresample adds the real
    // leading silence so every track lines up with the picture.
    const args=['-nostdin','-v','error','-n','-i',clip.file,'-filter_complex',todo.map(index=>'[0:a:'+index+']aresample=async=1:first_pts=0[stem'+index+']').join(';')];
    for(const index of todo){const temp=path.join(this.cacheDir,crypto.randomUUID()+'.flac');temps.push([index,temp]);args.push('-map','[stem'+index+']','-vn','-sn','-dn','-c:a','flac','-compression_level','0',temp);}
    await this.run('ffmpeg',args);
    current();if(fileSignature(await fs.stat(clip.file))!==signature)throw new Error('Klip kaynağı değişti.');
    for(const [index,temp]of temps)await fs.link(temp,targets.get(index)).catch(error=>{if(error.code!=='EEXIST')throw error;});
   }
   current();if(fileSignature(await fs.stat(clip.file))!==signature)throw new Error('Klip kaynağı değişti.');
   const results=new Map();
   for(const [index,file]of targets){const url=this.asset(file),result={index,name:clip.audio?.find(a=>a.index===index)?.name||'Ses '+(index+1),url};this.cache.set(key(index),{id:clip.id,url,file,result});results.set(index,result);}
   await this.prune().catch(()=>{});
   return results;
  }finally{for(const [,temp]of temps)await fs.unlink(temp).catch(()=>{});this.release();}
 }
 // Oldest stems go first once the cache passes its budget; stems in use stay.
 async prune(){
  const inUse=new Set([...this.cache.values()].map(row=>path.resolve(row.file))),rows=[];
  for(const name of await fs.readdir(this.cacheDir))if(/^[a-f0-9]{64}\.stem\.flac$/.test(name)){const file=path.join(this.cacheDir,name),stat=await fs.stat(file).catch(()=>null);if(stat)rows.push({file,size:stat.size,time:stat.mtimeMs});}
  let total=rows.reduce((sum,row)=>sum+row.size,0);rows.sort((a,b)=>a.time-b.time);
  for(const row of rows){if(total<=this.budget)break;if(inUse.has(path.resolve(row.file)))continue;await fs.unlink(row.file).catch(()=>{});total-=row.size;}
 }
}
module.exports={audioSelection,audioOutput,EditorAudio};
