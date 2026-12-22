'use strict';
// The clip library: reading clip files, names and favourites, the Recycle
// Bin, importing, exporting a range, the editor helpers and sending clips to
// an external editor.
const fs=require('node:fs/promises'),sync=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {translate}=require('../i18n');
const {needsAudioPreview,PlaybackMedia}=require('../playback-media');
const {trashClips}=require('../library-actions');
const {WindowsTrash}=require('../windows-trash');
const {TrashMedia}=require('../trash-media');
const {EditorAudio}=require('../audio-editor');
const {planClipExport,exportClip}=require('../clip-export');
const {EditorAudioPreferences}=require('../editor-audio-preferences');
const {AudioWaveforms}=require('../audio-waveform');
const {StorageInfo}=require('../storage-info');
const {assertClipSource}=require('../clip-source');
const {ClipMetadata}=require('../clip-metadata');
const {TimelinePreviews}=require('../timeline');
const {relocateRestoredClip}=require('../brand-migration');
const {ProjectTransfer}=require('../project-transfer');

const IMPORTED='İçe aktarılanlar';

function functions(ctx){
 const previews=()=>path.join(ctx.app.getPath('userData'),'previews');
 // Imported clips live outside the clip folder; keep them in every listing.
 function keepImports(merged){for(const imported of ctx.known.values())if(imported.game===IMPORTED&&!merged.has(imported.id))merged.set(imported.id,imported);return merged;}
 function clipKey(item){return item.file+'|'+item.mtime+'|'+item.size;}
 // What the window knows about one clip. The thumbnail is made on first use.
 function clipDescription(item,m,{preview=item.file}={}){
  const key=ctx.clipKey(item),v=m.streams.find(s=>s.codec_type==='video');if(!v)throw new Error('Video akışı yok');const audio=m.streams.filter(s=>s.codec_type==='audio');
  const [n,d]=(v.avg_frame_rate||'30/1').split('/').map(Number),seconds=Number(m.format.duration),cacheDir=previews(),hash=crypto.createHash('sha256').update(key).digest('hex'),thumb=path.join(cacheDir,hash+'.jpg');
  let thumbnailJob;
  const thumbnail=()=>thumbnailJob||=(async()=>{await fs.mkdir(cacheDir,{recursive:true});if(!sync.existsSync(thumb))await ctx.previewQueue.run(()=>ctx.run('ffmpeg',['-v','error','-n','-ss',String(Math.min(1,seconds/2)),'-i',item.file,'-frames:v','1','-vf','scale=320:-2','-q:v','4',thumb])).catch(()=>{});return sync.existsSync(thumb)?thumb:undefined;})();
  return ctx.clipMetadata.decorate({...item,seconds,resolution:v.width+'x'+v.height,fps:n/d||30,tracks:audio.length,separateAudio:needsAudioPreview(m),audio:audio.map((a,i)=>({index:i,name:a.tags?.title||a.tags?.name||a.tags?.handler_name||'Ses '+(i+1),codec:a.codec_name})),codec:v.codec_name,videoUrl:ctx.asset(needsAudioPreview(m)?()=>ctx.playbackMedia.get(item.file,m):preview),previewUrl:ctx.asset(preview),thumbnail:ctx.asset(sync.existsSync(thumb)?thumb:thumbnail),thumb:0,day:new Date(item.mtime).toDateString()===new Date().toDateString()?'today':'yesterday',clock:new Date(item.mtime).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})});
 }
 async function describe(item){
  const key=ctx.clipKey(item);
  if(ctx.cache.has(key)){const clip=ctx.clipMetadata.decorate(ctx.cache.get(key));ctx.known.set(clip.id,clip);ctx.cache.set(key,clip);return clip;}
  const m=await ctx.probe(item.file);let preview=item.file;
  // Non-MP4 files get a stream-copied MP4 the window can play.
  if(path.extname(item.file).toLowerCase()!=='.mp4'){const cacheDir=previews();await fs.mkdir(cacheDir,{recursive:true});preview=path.join(cacheDir,crypto.createHash('sha256').update(key).digest('hex')+'.mp4');if(!sync.existsSync(preview))await ctx.run('ffmpeg',['-v','error','-n','-i',item.file,'-map','0:v:0','-map','0:a:0?','-c','copy','-movflags','+faststart',preview]);}
  const clip=ctx.clipDescription(item,m,{preview});ctx.known.set(clip.id,clip);ctx.cache.set(key,clip);return clip;
 }
 // A scan keeps any clip published while it ran (publication revisions).
 async function library(){
  const revision=ctx.publicationRevision,clips=[];
  for(const item of await ctx.files.scan(ctx.state.folder))try{clips.push(await ctx.describe(item));}catch(e){ctx.status('Dosya okunamadı: '+item.fileName);}
  const merged=new Map(clips.map(clip=>[clip.id,clip]));
  for(const {revision:published,clip}of ctx.publishedClips.values())if(published>revision&&ctx.known.has(clip.id))merged.set(clip.id,clip);
  keepImports(merged);
  ctx.librarySnapshot=[...merged.values()].map(clip=>ctx.clipMetadata.decorate(clip)).sort((a,b)=>b.mtime-a.mtime);
  for(const clip of ctx.librarySnapshot)ctx.known.set(clip.id,clip);
  return ctx.librarySnapshot;
 }
 async function updateClipMetadata(payload){
  if(ctx.busy||ctx.saving||ctx.deleting)throw new Error('Devam eden işlemin bitmesini bekle.');
  await ctx.clipMetadata.patch(payload,ctx.known);
  const {known,cache,publishedClips,clipMetadata}=ctx;
  for(const [id,clip]of known)known.set(id,clipMetadata.decorate(clip));
  for(const [key,clip]of cache)cache.set(key,clipMetadata.decorate(clip));
  for(const [id,published]of publishedClips)publishedClips.set(id,{...published,clip:clipMetadata.decorate(published.clip)});
  const merged=keepImports(new Map(ctx.librarySnapshot.filter(clip=>known.has(clip.id)).map(clip=>[clip.id,known.get(clip.id)])));
  ctx.librarySnapshot=[...merged.values()].sort((a,b)=>b.mtime-a.mtime);
  return{clips:ctx.librarySnapshot};
 }
 function showInExplorer(id){const clip=ctx.known.get(id);if(!clip)throw new Error('Klip bulunamadı');ctx.shell.showItemInFolder(clip.file);}
 async function deleteClips({ids}){
  if(ctx.busy||ctx.saving)throw new Error('Devam eden işlemin bitmesini bekle.');
  ctx.busy=true;ctx.deleting=true;
  try{
   const result=await trashClips(ids,{known:ctx.known,trashItem:async file=>{await ctx.recycle.remember(file);await ctx.shell.trashItem(file);}});
   for(const id of result.deleted){ctx.editorAudio.invalidate(id);ctx.timeline.invalidate(id);ctx.waveforms.invalidate(id);}
   for(const [key,clip]of ctx.cache)if(result.deleted.includes(clip.id)){ctx.cache.delete(key);for(const url of [clip.videoUrl,clip.previewUrl,clip.thumbnail])if(url)ctx.revokeAsset(url);}
   return{...result,clips:await ctx.library()};
  }finally{ctx.busy=false;ctx.deleting=false;}
 }
 async function restoreFromTrash({ids}){
  if(ctx.busy||ctx.saving)throw new Error('Devam eden işlemin bitmesini bekle.');
  ctx.busy=true;
  try{
   const result=await ctx.trashMedia.restore(ids);
   for(const restored of result.restored){try{restored.file=await relocateRestoredClip(restored.file,ctx.app.getPath('videos'),ctx.state.folder);}catch(error){result.refreshError=[result.refreshError,error.message].filter(Boolean).join(' ');}}
   result.entries=ctx.trashMedia.entries(result.entries);
   let clips=null,libraryError;
   try{
    clips=await ctx.library();
    for(const restored of result.restored)if(!clips.some(clip=>clip.file===restored.file)){
     try{const stat=await fs.stat(restored.file);clips.unshift(await ctx.describe({file:restored.file,id:restored.file,name:path.parse(restored.file).name,fileName:path.basename(restored.file),game:restored.game||IMPORTED,mtime:stat.mtimeMs,size:stat.size}));}
     catch(error){libraryError=error.message;}
    }
   }catch(error){libraryError=error.message;}
   return{...result,clips,...libraryError?{libraryError}:{}};
  }finally{ctx.busy=false;}
 }
 async function importClip(){
  const text=value=>translate(value,ctx.state.language);
  const pick=await ctx.dialog.showOpenDialog(ctx.win,{title:text('Video Aç'),properties:['openFile'],filters:[{name:text('Video Dosyaları'),extensions:['mp4','mkv','mov','webm']}]});
  if(pick.canceled)return null;
  const file=pick.filePaths[0],st=await fs.stat(file);
  return ctx.describe({file,id:file,name:path.parse(file).name,fileName:path.basename(file),game:IMPORTED,mtime:st.mtimeMs,size:st.size});
 }
 async function planExport({id,start,end,mode,targetMB,sourceVersion}){
  return planClipExport({clip:await assertClipSource(ctx.known.get(id),sourceVersion),start,end,mode,targetMB},{run:ctx.run,probe:ctx.probe});
 }
 async function trimClip({id,start,end,mode='precise',targetMB,name,tracks,volumes,planToken,sourceVersion}){
  if(ctx.busy)throw new Error('Başka bir işlem devam ediyor');ctx.busy=true;
  try{
   ctx.status('Klip dışa aktarılıyor…');
   const result=await exportClip({clip:await assertClipSource(ctx.known.get(id),sourceVersion),start,end,mode,targetMB,name,tracks,volumes,folder:ctx.state.folder,planToken},{run:ctx.run,probe:ctx.probe});
   return{...result,media:undefined,clips:await ctx.library()};
  }finally{ctx.busy=false;}
 }
 // Puts the clip file on the clipboard as a file, so Ctrl+V in Discord or
 // Explorer pastes it. Windows' own Set-Clipboard does this; the path travels
 // in an environment variable, never inside the command text.
 function copyClip(id){
  const clip=ctx.known.get(id);if(!clip)throw new Error('Klip bulunamadı');
  const shell=path.join(ctx.process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
  return new Promise((resolve,reject)=>{ctx.execFile(shell,['-NoLogo','-NoProfile','-NonInteractive','-STA','-Command','Set-Clipboard -LiteralPath $env:EMBER_CLIPBOARD_FILE'],{windowsHide:true,timeout:15000,env:{...ctx.process.env,EMBER_CLIPBOARD_FILE:clip.file}},error=>error?reject(new Error('Klip panoya kopyalanamadı.')):resolve({copied:true,file:clip.file}));});
 }
 return{clipKey,clipDescription,describe,library,updateClipMetadata,showInExplorer,deleteClips,restoreFromTrash,importClip,planExport,trimClip,copyClip};
}

function create(ctx){
 const userData=ctx.app.getPath('userData'),cacheDir=path.join(userData,'previews');
 const resolve=id=>ctx.known.get(id),run=(...args)=>ctx.run(...args),probe=file=>ctx.probe(file),asset=file=>ctx.asset(file),revoke=url=>ctx.revokeAsset(url);
 ctx.audioPreferences=new EditorAudioPreferences({file:path.join(userData,'editor-audio-mixes.json')});
 ctx.clipMetadata=new ClipMetadata({file:path.join(userData,'clip-metadata.json')});
 ctx.storageInfo=new StorageInfo({cacheDir});
 ctx.waveforms=new AudioWaveforms({cacheDir,resolve,run});
 ctx.recycle=new WindowsTrash({historyFile:path.join(userData,'trash-history.json'),root:()=>ctx.state.folder,helper:path.join(ctx.toolDir,'recycle-bin.exe')});
 ctx.trashMedia=new TrashMedia({trash:ctx.recycle,cacheDir,run,probe,asset,revoke});
 ctx.editorAudio=new EditorAudio({cacheDir,resolve,run,asset,revoke});
 ctx.playbackMedia=new PlaybackMedia({cacheDir,run,probe,queue:job=>ctx.previewQueue.run(job,{first:true})});
 ctx.timeline=new TimelinePreviews({cacheDir,resolve,run,asset,revoke});
 ctx.projectTransfers=new ProjectTransfer({directory:path.join(userData,'project-imports'),resolveClip:resolve,getEditor:()=>ctx.state?.editorExecutable||'',probe});
 ctx.projectTransfers.on('change',jobs=>ctx.status('',{projectTransfers:jobs}));
}

function register(ctx){
 const {handle}=ctx;
 handle('library',()=>ctx.library());
 handle('storage-info',()=>ctx.storageInfo.read({folder:ctx.state.folder,clips:ctx.librarySnapshot}));
 handle('clip-metadata',payload=>ctx.updateClipMetadata(payload));
 handle('project-transfer-state',()=>ctx.projectTransfers.list());
 handle('project-transfer-start',payload=>ctx.trackOperation(()=>ctx.projectTransfers.create(payload)));
 handle('project-transfer-retry',({requestId})=>ctx.trackOperation(()=>ctx.projectTransfers.retry(requestId)));
 handle('explorer',id=>ctx.showInExplorer(id));
 handle('clip-copy',({id}={})=>ctx.copyClip(id));
 handle('delete',payload=>ctx.deleteClips(payload));
 handle('trash-list',async()=>ctx.trashMedia.entries(await ctx.recycle.list()));
 handle('trash-preview',({id})=>ctx.trashMedia.preview(id));
 handle('trash-open',()=>ctx.recycle.open());
 handle('trash-restore',payload=>ctx.restoreFromTrash(payload));
 handle('editor-audio',payload=>ctx.editorAudio.get(payload));
 handle('editor-timeline',payload=>ctx.timeline.get(payload));
 handle('editor-audio-preferences',payload=>ctx.trackOperation(()=>ctx.audioPreferences.handle(payload,ctx.known.get(payload?.id))));
 handle('editor-audio-waveform',payload=>ctx.trackOperation(()=>ctx.waveforms.get(payload)));
 handle('editor-audio-waveform-cancel',({id})=>{ctx.waveforms.invalidate(id);return true;});
 handle('import',()=>ctx.importClip());
 handle('export-plan',payload=>ctx.trackOperation(()=>ctx.planExport(payload)));
 handle('trim',payload=>ctx.trimClip(payload));
}

module.exports={IMPORTED,functions,create,register};
