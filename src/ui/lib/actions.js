// What the buttons do: every change goes through a main-process command and
// the interface shows the answer. Failures become a notice; nothing is lost.
import {call,onState} from './bridge.js';
import {getState,setState} from './store.js';
import {setLanguage,currentLanguage,t} from './i18n.js';
import {chime} from './sound.js';
import {diskLow,oldClips,clipBytes} from './settings.js';
import {totals} from './library.js';
import {size as sizeText} from './format.js';
import {shouldOffer} from './update.js';

// Main-process messages arrive in Turkish; the old catalogue translates them.
export const nativeText=message=>globalThis.KlipI18n?.translate?.(message,currentLanguage())??message;
// Progress messages the record block already shows; they need no notice.
const QUIET=new Set(['','Kayıt motoru açılıyor…','Tampon hazır','Tampon hazır · Windows pencere yakalama','Klip hazırlanıyor…','Tampon durduruldu','Klip dışa aktarılıyor…','Klip kaydedildi']);

let toastId=0;
export function toast({tone='done',icon,title,body='',actions=[],timeout=6000}){
 const id=++toastId;
 setState(state=>({toasts:[...state.toasts.slice(-3),{id,tone,icon,title,body,actions}]}));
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
 for(const key of ['running','buffered','saving','engineRecovery','recordingHealth','recovery','captureHealth','displaySelection','audio','update'])if(key in message)native[key]=message[key];
 if(message.focus)native.focus=message.focus;
 if(message.captureSource)native.captureSource=message.captureSource;
 setState({native});
 if(message.clipRequestCue&&state.settings.sound!==false)chime(state.settings);
 if(Array.isArray(message.clips))setClips(message.clips,{markNew:true});
 if(message.saved)checkDisk();
 if(message.saveFailed){saveFailed(message.message);return;}
 if(message.message&&!QUIET.has(message.message))toast({tone:message.warnings?.length?'warn':'info',title:nativeText(message.message),timeout:7000});
 watch(native);
 // A new version found at start-up is offered once, unless something else is open.
 if(message.update&&shouldOffer(message.update,state.overlay||state.settings.welcomeDone===false))setState({overlay:{type:'update'}});
}

// Where the window is, sent to Ember when the window is hidden: after a while
// hidden the window is closed to save memory, and opened again right here.
export function uiSnapshot(state=getState()){
 const video=document.querySelector('.stage video'),scroll=document.querySelector('.grid-scroll');
 const {game,query,favorites,tag,olderThan}=state.filter;
 return{screen:state.screen,player:state.player?{id:state.player.id,mode:state.player.mode,panel:state.player.panel||null,time:video?Math.round(video.currentTime*100)/100:0}:null,filter:{game,query,favorites,tag,olderThan:olderThan||0},settingsTab:state.settingsTab,scroll:scroll?Math.round(scroll.scrollTop):0};
}
function restoreView(view,clips){
 if(!view||typeof view!=='object')return;
 const screens=['clips','trash','settings','player'],next={};
 if(screens.includes(view.screen))next.screen=view.screen;
 if(view.screen==='player'){const player=view.player;if(player&&clips.some(clip=>clip.id===player.id))next.player={id:player.id,mode:player.mode==='edit'?'edit':'watch',panel:player.panel||null,resumeAt:Math.max(0,Number(player.time)||0)};else next.screen='clips';}
 if(view.filter&&typeof view.filter==='object')next.filter={...getState().filter,game:String(view.filter.game||''),query:String(view.filter.query||'').slice(0,200),favorites:!!view.filter.favorites,tag:String(view.filter.tag||''),olderThan:Number(view.filter.olderThan)||0};
 if(typeof view.settingsTab==='string')next.settingsTab=view.settingsTab;
 setState(next);
 const scroll=Number(view.scroll)||0;if(scroll&&next.screen==='clips')requestAnimationFrame(()=>requestAnimationFrame(()=>{const element=document.querySelector('.grid-scroll');if(element)element.scrollTop=scroll;}));
}
export async function start(){
 onState(receive);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&getState().ready)call('ui-state',uiSnapshot()).catch(()=>{});});
 try{
  const init=await call('init');
  setLanguage(init.settings?.language);
  setState(state=>({ready:true,settings:init.settings||{},native:{...state.native,running:!!init.running,buffered:Number(init.buffered)||0,focus:init.focus,captureSource:init.captureSource,engineRecovery:init.engineRecovery,recovery:init.recovery,recordingHealth:init.recordingHealth,audio:init.audio||[]}}));
  document.documentElement.dataset.nativeReady='true';
  setClips(await call('library'));
  restoreView(init.uiState,getState().clips);
  for(const missed of init.missed||[])receive(missed);
  watch(getState().native);checkDisk();
 }catch(error){setState({ready:true,clipsLoaded:true});failed(error);}
}

export async function takeClip(){
 try{setClips(await call('save'),{markNew:true});checkDisk();}catch(error){saveFailed(error.message);}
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
// True when at least one clip went to the Recycle Bin.
export async function deleteClips(ids){
 const {clips}=getState(),chosen=clips.filter(clip=>ids.includes(clip.id));if(!chosen.length)return false;
 try{
  const result=await call('delete',{ids:chosen.map(clip=>clip.id)});setClips(result.clips);
  const gone=chosen.filter(clip=>result.deleted.includes(clip.id));
  if(result.failed?.length)failed(new Error(result.failed[0].error));
  if(!gone.length)return false;
  const one=gone.length===1;
  toast({title:one?t('toast.deleted'):t('toast.deletedMany',{count:gone.length}),body:one?t('toast.deletedBody',{name:gone[0].name}):t('toast.deletedManyBody'),timeout:10000,
   actions:[{label:t('toast.undo'),icon:'Undo2',run:()=>undoDelete(gone.map(clip=>clip.file))}]});
  if(getState().screen==='trash')loadTrash();
  return true;
 }catch(error){failed(error);return false;}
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
// A video from elsewhere opens in the editor and joins the library under Imported.
export async function openVideo(){
 try{const clip=await call('import');if(!clip)return;setClips(await call('library'));openClip(clip.id,'edit');}catch(error){failed(error);}
}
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

// ---- settings ----------------------------------------------------------------
// Every change goes to the main process, which checks and saves it; the page
// then shows what was saved. A refusal (say, while recording) becomes a notice.
export async function saveSettings(patch){
 try{
  const settings=await call('settings',patch);
  if(settings.language!==currentLanguage())setLanguage(settings.language);
  setState({settings});return true;
 }catch(error){failed(error);return false;}
}
export async function setTrack(track,enabled){
 try{const audioEnabled=await call('audio',{track,enabled});setState(state=>({settings:{...state.settings,audioEnabled}}));return true;}
 catch(error){failed(error);return false;}
}
export async function importSound(){
 try{const settings=await call('notification-sound-import');if(settings)setState({settings});}catch(error){failed(error);}
}
export async function pickClipFolder(){
 try{const picked=await call('folder-pick');if(!picked)return null;if(await saveSettings({folder:picked.folder}))return picked;return null;}
 catch(error){failed(error);return null;}
}
export function openClipFolder(){call('folder-open').catch(failed);}
export async function installUpdate(){setState({overlay:null});try{await call('update-install');}catch(error){failed(error);}}
export async function updateAction(name){try{return await call(name);}catch(error){failed(error);return null;}}

// ---- notices -------------------------------------------------------------------
// Things that need the user: shown once each, as a notice with what to do next.
const shown=new Set();
function once(key,show){if(shown.has(key))return;shown.add(key);show();}
export function forgetNotice(key){shown.delete(key);}

function saveFailed(message){
 const {native,settings}=getState(),held=Math.min(Number(settings.duration)||120,Number(native.buffered)||0);
 toast({tone:'error',title:t('notice.saveFailed'),body:nativeText(message||'')+(native.running?' '+t('notice.saveFailedHeld',{time:lengthText(held)}):''),timeout:0,
  actions:native.running?[{label:t('notice.saveElsewhere'),kind:'pri',run:saveElsewhere},{label:t('rec.retry'),run:takeClip}]:[]});
}
const lengthText=seconds=>{const m=Math.floor(seconds/60),s=seconds%60;return m?(s?m+':'+String(s).padStart(2,'0'):t('notice.minutes',{count:m})):t('notice.seconds',{count:s});};
async function saveElsewhere(){
 try{const result=await call('save-elsewhere');if(!result)return;setClips(result.clips,{markNew:true});toast({title:t('toast.saved'),body:result.folder,timeout:6000});}
 catch(error){saveFailed(error.message);}
}

// Looks at the latest state for problems worth a notice.
let stalledSince=0;
function watch(native){
 const recovery=native.recovery;
 if(recovery?.pending&&!recovery.live&&!recovery.recovering)once('recovery:'+recovery.count,()=>{
  let seconds=0;try{seconds=(recovery.manifests||[]).reduce((sum,item)=>sum+(item.endNs&&item.startNs?Math.max(0,Number(BigInt(item.endNs)-BigInt(item.startNs))/1e9):0),0);}catch{}
  toast({tone:'info',icon:'RotateCcw',title:t('notice.recovery'),body:seconds>=1?t('notice.recoveryBody',{time:lengthText(Math.round(seconds))}):t('notice.recoveryBodyPlain'),timeout:0,
   actions:[{label:t('notice.recover'),kind:'pri',run:recoverReplays},{label:t('notice.notNeeded'),run:archiveReplays}]});
 });
 const engine=native.engineRecovery;
 if(engine?.canRetry)once('engine:'+engine.phase+':'+engine.error,()=>toast({tone:'warn',title:t('notice.engine'),body:nativeText(engine.error||''),timeout:0,actions:[{label:t('rec.retry'),run:()=>call('engine-recovery-retry').catch(failed)}]}));
 // A game that gives no picture for five seconds while recording. A minimised
 // game is normal and shows only in the record block.
 const health=native.recordingHealth?.state,game=native.focus?.isGame&&native.focus.game;
 if(native.running&&game&&health==='stalled'){
  stalledSince||=Date.now();
  if(Date.now()-stalledSince>5000)once('picture:'+game,()=>toast({tone:'warn',title:t('notice.noPicture'),body:t('notice.noPictureBody'),timeout:0,
   actions:[{label:t('rec.retry'),run:retryPicture},{label:t('notice.gameSettings'),kind:'ghost',run:()=>setState({screen:'settings',settingsTab:'advanced',overlay:{type:'games'}})}]}));
 }else stalledSince=0;
}
export async function retryPicture(){try{const result=await call('capture-retry');setState(state=>({native:{...state.native,recordingHealth:result.recordingHealth}}));}catch(error){failed(error);}}
async function recoverReplays(){try{const result=await call('recover-replays');if(result?.clips)setClips(result.clips,{markNew:true});toast({title:t('notice.recovered'),timeout:5000});}catch(error){failed(error);}}
async function archiveReplays(){try{await call('recovery-archive');}catch(error){failed(error);}}

// Free space after start and after each clip. Shown once a session.
export async function checkDisk(){
 try{
  const {settings,clips}=getState(),info=await call('folder-info'),low=diskLow(info?.freeBytes,settings);
  setState({disk:info});
  if(!low)return;
  once('disk',()=>{
   const old=oldClips(clips,settings.cleanupAge),sum=totals(old),lang=currentLanguage();
   const body=[low.fits>0?t('notice.diskFits',{count:low.fits}):t('notice.diskFull'),old.length?t('notice.diskOld',{days:settings.cleanupAge,count:old.length,size:sizeText(sum.bytes,lang)}):''].filter(Boolean).join(' ');
   toast({tone:'warn',icon:'HardDrive',title:t('notice.diskLow',{size:sizeText(low.freeBytes,lang)}),body,timeout:0,
    actions:old.length?[{label:t('notice.reviewOld'),run:()=>setState(state=>({screen:'clips',selection:new Set(),overlay:null,filter:{...state.filter,game:'',tag:'',favorites:false,query:'',olderThan:settings.cleanupAge,sort:'oldest'}}))}]:[]});
  });
 }catch{}
}

export {failed as showError};
