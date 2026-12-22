// What the buttons do: every change goes through a main-process command and
// the interface shows the answer. Failures become a notice; nothing is lost.
import {call,onState} from './bridge.js';
import {getState,setState} from './store.js';
import {setLanguage,currentLanguage,t} from './i18n.js';
import {chime} from './sound.js';

// Main-process messages arrive in Turkish; the old catalogue translates them.
export const nativeText=message=>globalThis.KlipI18n?.translate?.(message,currentLanguage())??message;
// Progress messages the record block already shows; they need no notice.
const QUIET=new Set(['','Kayıt motoru açılıyor…','Tampon hazır','Tampon hazır · Windows pencere yakalama','Klip hazırlanıyor…','Tampon durduruldu','Klip dışa aktarılıyor…','Klip kaydedildi']);

let toastId=0;
export function toast({tone='done',title,body='',actions=[],timeout=6000}){
 const id=++toastId;
 setState(state=>({toasts:[...state.toasts.slice(-3),{id,tone,title,body,actions}]}));
 if(timeout)setTimeout(()=>dismissToast(id),timeout);
 return id;
}
export function dismissToast(id){setState(state=>({toasts:state.toasts.filter(item=>item.id!==id)}));}
function failed(error){toast({tone:'error',title:t('toast.error'),body:nativeText(error?.message||String(error)),timeout:8000});}

// New clips that were not in the list before are marked until looked at.
function setClips(clips,{markNew=false}={}){
 if(!Array.isArray(clips))return;
 setState(state=>{
  const before=new Set(state.clips.map(clip=>clip.id)),fresh=new Set([...state.fresh].filter(id=>clips.some(clip=>clip.id===id)));
  if(markNew&&state.clipsLoaded)for(const clip of clips)if(!before.has(clip.id))fresh.add(clip.id);
  const ids=new Set(clips.map(clip=>clip.id)),selection=new Set([...state.selection].filter(id=>ids.has(id)));
  return{clips,clipsLoaded:true,fresh,selection};
 });
}
export function seen(id){const {fresh}=getState();if(fresh.has(id)){const next=new Set(fresh);next.delete(id);setState({fresh:next});}}

function receive(message){
 const state=getState(),native={...state.native};
 for(const key of ['running','buffered','saving','engineRecovery','recordingHealth','recovery','captureHealth','displaySelection'])if(key in message)native[key]=message[key];
 if(message.focus)native.focus=message.focus;
 if(message.captureSource)native.captureSource=message.captureSource;
 setState({native});
 if(message.clipRequestCue&&state.settings.sound!==false)chime(state.settings);
 if(Array.isArray(message.clips))setClips(message.clips,{markNew:true});
 if(message.message&&!QUIET.has(message.message))toast({tone:message.warnings?.length?'warn':'info',title:nativeText(message.message),timeout:7000});
}

export async function start(){
 onState(receive);
 try{
  const init=await call('init');
  setLanguage(init.settings?.language);
  setState(state=>({ready:true,settings:init.settings||{},native:{...state.native,running:!!init.running,buffered:Number(init.buffered)||0,focus:init.focus,captureSource:init.captureSource,engineRecovery:init.engineRecovery,recovery:init.recovery,recordingHealth:init.recordingHealth}}));
  document.documentElement.dataset.nativeReady='true';
  setClips(await call('library'));
 }catch(error){setState({ready:true,clipsLoaded:true});failed(error);}
}

export async function takeClip(){
 try{setClips(await call('save'),{markNew:true});}catch(error){failed(error);}
}
export async function toggleRecording({confirmed=false}={}){
 const {native}=getState();
 if(native.running&&native.buffered>0&&!confirmed){setState({overlay:{type:'stop'}});return;}
 try{await call('toggle');}catch(error){failed(error);}
}
export async function stopRecording({clipFirst=false}={}){
 setState({overlay:null});
 if(clipFirst){try{setClips(await call('save'),{markNew:true});}catch(error){failed(error);return;}}
 await toggleRecording({confirmed:true});
}

async function patchClips(ids,patch){
 try{setClips((await call('clip-metadata',{ids,patch})).clips);return true;}catch(error){failed(error);return false;}
}
export function setFavorite(ids,favorite){return patchClips(ids,{favorite});}
export function rename(id,name){return patchClips([id],{displayName:name.trim()});}
export function addTag(ids,tag){const value=tag.trim();return value?patchClips(ids,{addTags:[value]}):Promise.resolve(false);}
export function showInFolder(id){call('explorer',id).catch(failed);}

const normal=file=>String(file||'').replace(/\//g,'\\').toLowerCase();
export async function deleteClips(ids){
 const {clips}=getState(),chosen=clips.filter(clip=>ids.includes(clip.id));if(!chosen.length)return;
 try{
  const result=await call('delete',{ids:chosen.map(clip=>clip.id)});setClips(result.clips);
  const gone=chosen.filter(clip=>result.deleted.includes(clip.id));
  if(result.failed?.length)failed(new Error(result.failed[0].error));
  if(!gone.length)return;
  const one=gone.length===1;
  toast({title:one?t('toast.deleted'):t('toast.deletedMany',{count:gone.length}),body:one?t('toast.deletedBody',{name:gone[0].name}):t('toast.deletedManyBody'),timeout:10000,
   actions:[{label:t('toast.undo'),icon:'Undo2',run:()=>undoDelete(gone.map(clip=>clip.file))}]});
  if(getState().screen==='trash')loadTrash();
 }catch(error){failed(error);}
}
async function undoDelete(files){
 try{
  const wanted=new Set(files.map(normal)),entries=await call('trash-list'),ids=entries.filter(entry=>wanted.has(normal(entry.originalPath))).map(entry=>entry.id);
  if(!ids.length)throw new Error(t('trash.empty'));
  await restore(ids);
 }catch(error){failed(error);}
}

export async function loadTrash(){
 setState(state=>({trash:{...state.trash,busy:true}}));
 try{const entries=await call('trash-list');setState({trash:{entries,loaded:true,busy:false}});}
 catch(error){setState(state=>({trash:{...state.trash,loaded:true,busy:false}}));failed(error);}
}
export async function restore(ids){
 try{
  const result=await call('trash-restore',{ids});
  if(Array.isArray(result.entries))setState(state=>({trash:{...state.trash,entries:result.entries}}));
  if(result.clips)setClips(result.clips);
  if(result.failed?.length)failed(new Error(result.failed[0].error));
  if(result.restored?.length)toast({title:t('toast.restored'),timeout:4000});
 }catch(error){failed(error);}
}
export function openRecycleBin(){call('trash-open').catch(failed);}
export function windowAction(action){call('window',action).catch(()=>{});}

// ---- player ------------------------------------------------------------------
export function openClip(id,mode='watch',panel=null){setState({screen:'player',player:{id,mode,panel},overlay:null});seen(id);}
// Warm the separate audio tracks so they are ready when the clip opens.
const warmed=new Set();
export function warmAudio(clip){if(!clip?.separateAudio||warmed.has(clip.id))return;warmed.add(clip.id);call('editor-audio',{id:clip.id,tracks:(clip.audio||[]).map(track=>track.index)}).catch(()=>warmed.delete(clip.id));}

const SHARE={d10:10,d50:50,d500:500};
const fileName=name=>String(name||'klip').replace(/[<>:"/\\|?*\x00-\x1f]/g,' ').replace(/\s+/g,' ').trim().replace(/[. ]+$/,'').slice(0,150)||'klip';
// Turns the picked range into a new clip: a Discord size, or the original
// quality (copied without re-encoding when the range sits on keyframes).
export async function exportRange({clip,start,end,kind,tracks,volumes}){
 const sourceVersion={mtime:clip.mtime,size:clip.size},base={id:clip.id,start,end,sourceVersion};
 let mode='share',targetMB=SHARE[kind];
 if(kind==='file'){
  mode='precise';
  try{const fast=await call('export-plan',{...base,mode:'fast'}),frame=1/(Number(clip.fps)||60);if(Math.abs(fast.range.start-start)<=frame&&Math.abs(fast.range.end-end)<=frame)mode='fast';}catch{}
 }
 const plan=await call('export-plan',{...base,mode,...targetMB?{targetMB}:{}});
 const result=await call('trim',{...base,mode,...targetMB?{targetMB}:{},name:fileName(clip.name+(kind==='file'?' kesit':' discord')),tracks,volumes,planToken:plan.token});
 setClips(result.clips,{markNew:true});
 return result.clips.find(item=>item.file===result.file)||{file:result.file,name:fileName(clip.name),size:0};
}
export async function copyToClipboard(id){await call('clip-copy',{id});}
export {failed as showError};
