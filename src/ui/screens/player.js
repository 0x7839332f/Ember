// Watching and editing one clip. Both share one layout: the picture starts at
// once from the file; editing adds the cut range, audio levels and sharing.
import {html} from '../lib/html.js';
import {useEffect,useMemo,useRef,useState,useCallback} from '../vendor/hooks.module.js';
import {Icon} from '../lib/icons.js';
import {Button} from '../components/common.js';
import {Timeline} from '../components/timeline.js';
import {AudioPanel} from '../components/audio-panel.js';
import {SharePanel} from '../components/share.js';
import {t,currentLanguage} from '../lib/i18n.js';
import {useStore,setState,getState} from '../lib/store.js';
import {visibleClips,editableTracks,combinedTrack as combined} from '../lib/library.js';
import {duration as clock,size,clipTime,dayGroup} from '../lib/format.js';
import {call} from '../lib/bridge.js';
import {Playback} from '../lib/playback.js';
import {openClip,openVideo,setFavorite,deleteClips,showError} from '../lib/actions.js';
import {clipMenuItems} from './clips.js';
import {go} from '../components/sidebar.js';

const SPEEDS=[1,1.5,2,0.5];
function when(clip,lang){
 const group=dayGroup(clip.mtime).key,time=clipTime(clip.mtime,lang);
 return group==='today'?t('player.today',{time}):group==='yesterday'?t('player.yesterday',{time}):time;
}
const tenth=value=>value.toLocaleString(currentLanguage()==='en'?'en-GB':'tr-TR',{minimumFractionDigits:1,maximumFractionDigits:1});
const exact=value=>{const m=Math.floor(value/60),s=value-m*60;return m+':'+tenth(s).padStart(4,'0');};

export function PlayerScreen(){
 const {player,clips}=useStore(state=>({player:state.player,clips:state.clips}));
 const clip=clips.find(item=>item.id===player?.id);
 if(!clip)return html`<div class="center"><${Icon} name="Film" size=${34} color="var(--mut)"/><h1>${player?.mode==='edit'?t('editor.noClip'):t('player.missing')}</h1>${player?.mode==='edit'&&html`<p>${t('editor.noClipBody')}</p>`}<div class="actions"><${Button} onClick=${()=>go('clips')}>${t('player.back')}<//>${player?.mode==='edit'&&html`<${Button} icon="FolderOpen" onClick=${openVideo}>${t('editor.openVideo')}<//>`}</div></div>`;
 return html`<${Player} key=${clip.id} clip=${clip} mode=${player.mode} panel=${player.panel}/>`;
}

function Player({clip,mode,panel}){
 const editing=mode==='edit',lang=currentLanguage(),length=Number(clip.seconds)||0;
 const video=useRef(),stage=useRef(),playback=useRef(),idle=useRef();
 const [time,setTime]=useState(0),[playing,setPlaying]=useState(false),[speed,setSpeed]=useState(1),[muted,setMuted]=useState(false),[volume,setVolume]=useState(1),[controls,setControls]=useState(true),[loadingAudio,setLoadingAudio]=useState(false);
 const tracks=useMemo(()=>editableTracks(clip),[clip.id]);
 const [range,setRange]=useState({start:0,end:length}),[gains,setGains]=useState({}),[remember,setRemember]=useState(false);
 const [frames,setFrames]=useState([]),[peaks,setPeaks]=useState([]);
 const history=useRef({past:[],future:[],committed:{range:{start:0,end:length},gains:{}}}),[,redraw]=useState(0);

 // ---- playback ----
 useEffect(()=>{
  const element=video.current,pb=playback.current=new Playback(element);
  const sync=()=>{setTime(element.currentTime);setPlaying(!element.paused&&!element.ended);};
  for(const name of ['play','pause','seeked','ended','loadedmetadata'])element.addEventListener(name,sync);
  // Back where it was when the window was closed to save memory.
  const resume=()=>{const at=getState().player?.resumeAt;if(at>0&&at<element.duration){element.currentTime=at;}if(at!==undefined)setState(state=>({player:{...state.player,resumeAt:undefined}}));};
  if(element.readyState>=1)resume();else element.addEventListener('loadedmetadata',resume,{once:true});
  let frame;const loop=()=>{setTime(element.currentTime);frame=requestAnimationFrame(loop);};
  const start=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(loop);},stop=()=>cancelAnimationFrame(frame);
  element.addEventListener('play',start);element.addEventListener('pause',stop);
  // The saved mix for this clip, then the separate tracks.
  call('editor-audio-preferences',{action:'resolve',id:clip.id}).then(result=>{
   const enabled=new Set(result.mix.tracks),next={};for(const track of tracks)next[track.index]=enabled.has(track.index)?(result.mix.volumes[track.index]??1):0;
   setGains(next);pb.setGains(next);history.current.committed={...history.current.committed,gains:next};
  }).catch(()=>{});
  if(!editing)element.play().catch(()=>{});
  return()=>{stop();pb.dispose();};
 },[]);
 const wantStems=clip.separateAudio||(editing&&tracks.length>1);
 useEffect(()=>{
  if(!wantStems||playback.current.active)return;
  setLoadingAudio(true);let gone=false;
  call('editor-audio',{id:clip.id,tracks:tracks.map(track=>track.index)}).then(list=>gone?false:playback.current.useStems(list)).catch(()=>false).finally(()=>{if(!gone)setLoadingAudio(false);});
  return()=>{gone=true;};
 },[wantStems]);
 useEffect(()=>{playback.current.setMuted(muted);},[muted]);
 useEffect(()=>{playback.current.setVolume(volume);},[volume]);
 useEffect(()=>{video.current.playbackRate=speed;},[speed]);
 // While editing, playing stays inside the cut range.
 useEffect(()=>{if(editing&&playing&&time>=range.end-0.01){video.current.pause();video.current.currentTime=range.end;}},[time,editing,playing,range.end]);

 // ---- editor data ----
 useEffect(()=>{
  if(!editing||frames.length)return;
  call('editor-timeline',{id:clip.id}).then(result=>setFrames(result.frames||[])).catch(()=>{});
  const first=tracks.find(track=>!combined(track.name))||tracks[0];
  if(first)call('editor-audio-waveform',{id:clip.id,index:first.index,bins:600}).then(result=>setPeaks(result.peaks||[])).catch(()=>{});
 },[editing]);

 const seek=value=>{const element=video.current;element.currentTime=Math.max(0,Math.min(length,value));setTime(element.currentTime);};
 const toggle=()=>{const element=video.current;if(element.paused){if(editing&&(element.currentTime>=range.end-0.05||element.currentTime<range.start))element.currentTime=range.start;element.play().catch(()=>{});}else element.pause();};
 const nudge=delta=>seek(video.current.currentTime+delta);
 const fullscreen=()=>{if(document.fullscreenElement)document.exitFullscreen();else stage.current.requestFullscreen?.().catch(()=>{});};

 // ---- history: cut range and levels ----
 const snapshot=()=>({range,gains});
 const commit=useCallback(next=>{const h=history.current;h.past.push(h.committed);if(h.past.length>100)h.past.shift();h.future=[];h.committed=next;redraw(n=>n+1);},[]);
 const restore=state=>{setRange(state.range);setGains(state.gains);playback.current.setGains(state.gains);history.current.committed=state;redraw(n=>n+1);};
 const undo=()=>{const h=history.current;if(!h.past.length)return;h.future.push(h.committed);restore(h.past.pop());};
 const redo=()=>{const h=history.current;if(!h.future.length)return;h.past.push(h.committed);restore(h.future.pop());};
 const setCut=next=>{setRange(next);};
 const cutDone=()=>commit({...snapshot()});
 const markIn=()=>{const value=Math.min(video.current.currentTime,range.end-0.5);if(value<0)return;const next={start:value,end:range.end};setRange(next);commit({range:next,gains});};
 const markOut=()=>{const value=Math.max(video.current.currentTime,range.start+0.5);if(value>length)return;const next={start:range.start,end:value};setRange(next);commit({range:next,gains});};
 const changeGain=(index,gain)=>{const next={...gains,[index]:gain};setGains(next);playback.current.setGain(index,gain);};
 const saveMix=(next=gains,keep=remember)=>{
  commit({range,gains:next});
  const mix={tracks:tracks.filter(track=>(next[track.index]??1)>0).map(track=>track.index),volumes:Object.fromEntries(tracks.map(track=>[track.index,next[track.index]??1]))};
  call('editor-audio-preferences',{action:'save',id:clip.id,scope:keep?'default':'clip',mix}).catch(showError);
 };

 // ---- navigation ----
 const order=useMemo(()=>{const {clips,filter}=getState();return visibleClips(clips,filter).map(item=>item.id);},[clip.id]);
 const step=delta=>{const at=order.indexOf(clip.id),next=order[at+delta];if(next)openClip(next,mode,null);};
 const setPanel=next=>setState(state=>({player:{...state.player,panel:next}}));
 // After a delete the next clip plays (or the one before it); the library when none is left.
 const afterDelete=()=>{const at=order.indexOf(clip.id),next=order[at+1]||order[at-1];if(next&&getState().clips.some(item=>item.id===next))openClip(next,mode,null);else go('clips');};
 const remove=async()=>{video.current?.pause();if(await deleteClips([clip.id]))afterDelete();};
 const more=event=>{const rect=event.currentTarget.getBoundingClientRect();setState({overlay:{type:'menu',x:rect.right-236,y:rect.bottom+6,label:t('card.more'),items:clipMenuItems([clip.id],{player:true,afterDelete})}});};

 // ---- keyboard ----
 useEffect(()=>{
  const keys=event=>{
   if(event.defaultPrevented||event.target.closest?.('input[type=text],input[type=search],textarea')||getState().overlay)return;
   const key=event.key.toLowerCase(),ctrl=event.ctrlKey||event.metaKey;
   if(ctrl&&key==='z'&&editing){event.preventDefault();event.shiftKey?redo():undo();return;}
   if(ctrl&&key==='y'&&editing){event.preventDefault();redo();return;}
   if(ctrl||event.altKey)return;
   if(event.target.closest?.('input[type=range]')&&key.startsWith('arrow'))return;
   if(key===' '||key==='k'){event.preventDefault();toggle();}
   else if(key==='j')nudge(-5);else if(key==='l')nudge(5);
   else if(key==='m')setMuted(value=>!value);
   else if(key==='arrowleft'){event.preventDefault();editing?nudge(event.shiftKey?-5:-1):step(-1);}
   else if(key==='arrowright'){event.preventDefault();editing?nudge(event.shiftKey?5:1):step(1);}
   else if(key==='i'&&editing)markIn();else if(key==='o'&&editing)markOut();
   else if(key==='f'&&!editing)fullscreen();
   else if(key==='delete'&&!editing){event.preventDefault();remove();}
   else if(key==='escape'&&!document.fullscreenElement){event.preventDefault();go('clips');}
  };
  addEventListener('keydown',keys);return()=>removeEventListener('keydown',keys);
 });
 const wake=()=>{setControls(true);clearTimeout(idle.current);idle.current=setTimeout(()=>setControls(false),2500);};
 useEffect(()=>()=>clearTimeout(idle.current),[]);
 const showControls=controls||!playing;
 const volumes=Object.fromEntries(tracks.map(track=>[track.index,gains[track.index]??1])),selected=tracks.filter(track=>(gains[track.index]??1)>0).map(track=>track.index);
 const [res]=String(clip.resolution||'').split('x').slice(1),fps=Math.round(Number(clip.fps)||0);

 return html`<div class=${'player'+(editing?' editing':'')}>
  <header class="player-head">
   <${Button} kind="ghost" icon="ChevronLeft" iconSize=${20} label=${t('player.back')} onClick=${()=>go('clips')}/>
   <div class="player-title"><h1>${clip.name}</h1><div class="sub num">${clip.game}, ${when(clip,lang)}</div></div>
   ${editing?html`<${Button} kind="ghost" icon="FolderOpen" label=${t('editor.openVideo')} onClick=${openVideo}/><${Button} kind="ghost" strong icon="Undo2" label=${t('player.undo')} disabled=${!history.current.past.length} onClick=${undo}/><${Button} kind="ghost" strong icon="Redo2" label=${t('player.redo')} disabled=${!history.current.future.length} onClick=${redo}/><span style=${{width:'8px'}}></span>`
    :html`<${Button} kind="ghost" icon="Star" label=${clip.favorite?t('card.removeFavorite'):t('card.addFavorite')} pressed=${clip.favorite} class=${clip.favorite?'fav-on':''} onClick=${()=>setFavorite([clip.id],!clip.favorite)}/><${Button} kind="ghost" icon="Ellipsis" label=${t('card.more')} onClick=${more}/><${Button} icon="Scissors" onClick=${()=>openClip(clip.id,'edit',null)}>${t('player.edit')}<//>`}
   <${Button} kind=${editing&&panel==='share'?'sec':'pri'} icon="Share2" onClick=${()=>editing?setPanel(panel==='share'?null:'share'):openClip(clip.id,'edit','share')}>${t('player.share')}<//>
  </header>
  <div class="player-body">
   <div class=${'stage'+(showControls?'':' idle')} ref=${stage} onPointerMove=${wake} onPointerLeave=${()=>playing&&setControls(false)}>
    <video ref=${video} src=${clip.previewUrl} preload="auto" playsinline onClick=${toggle} onDblClick=${editing?undefined:fullscreen}></video>
    ${loadingAudio&&html`<span class="audio-note">${t('player.audioLoading')}</span>`}
    ${!editing&&html`<div class="overlay">
     <input type="range" class="seek" min="0" max=${length} step="0.01" value=${time} style=${{'--fill':(length?time/length*100:0)+'%'}} aria-label=${t('player.position')} aria-valuetext=${clock(time)+' / '+clock(length)} onInput=${event=>seek(Number(event.currentTarget.value))}/>
     <div class="bar">
      <${Button} kind="ghost" icon=${playing?'Pause':'Play'} iconSize=${20} label=${playing?t('player.pause'):t('player.play')} class="on-video" onClick=${toggle}/>
      <${Button} kind="ghost" icon="SkipBack" label=${t('player.back5')} class="on-video" onClick=${()=>nudge(-5)}/>
      <${Button} kind="ghost" icon="SkipForward" label=${t('player.forward5')} class="on-video" onClick=${()=>nudge(5)}/>
      <${Button} kind="ghost" icon=${muted||!volume?'VolumeX':'Volume2'} label=${muted?t('player.unmute'):t('player.mute')} class="on-video" onClick=${()=>setMuted(!muted)}/>
      <input type="range" class="slider volume" min="0" max="1" step="0.01" value=${muted?0:volume} style=${{'--fill':(muted?0:volume*100)+'%'}} aria-label=${t('player.volume')} onInput=${event=>{setVolume(Number(event.currentTarget.value));setMuted(false);}}/>
      <span class="time num">${clock(time)} / ${clock(length)}</span>
      <span class="grow"></span>
      <${Button} kind="ghost" label=${t('player.speed',{speed:speed+'×'})} class="on-video" onClick=${()=>setSpeed(SPEEDS[(SPEEDS.indexOf(speed)+1)%SPEEDS.length])}>${String(speed).replace('.',lang==='en'?'.':',')}×<//>
      <${Button} kind="ghost" icon="Maximize" label=${t('player.fullscreen')} class="on-video" onClick=${fullscreen}/>
     </div>
    </div>`}
   </div>
   ${editing&&(panel==='share'
    ?html`<${SharePanel} clip=${clip} start=${range.start} end=${range.end} tracks=${selected} volumes=${volumes} onClose=${()=>setPanel(null)}/>`
    :tracks.length>0&&html`<${AudioPanel} tracks=${tracks} gains=${gains} onChange=${changeGain} onChangeDone=${()=>saveMix()} remember=${remember} onRemember=${value=>{setRemember(value);saveMix(gains,value);}}/>`)}
  </div>
  ${editing?html`<div class="cut-bar">
    <${Button} size="lg" icon=${playing?'Pause':'Play'} iconSize=${18} label=${playing?t('player.pause'):t('player.play')} class="play" onClick=${toggle}/>
    <span style=${{width:'6px'}}></span>
    <${Button} kind="ghost" strong kbd="I" onClick=${markIn}>${t('editor.in')}<//>
    <${Button} kind="ghost" strong kbd="O" onClick=${markOut}>${t('editor.out')}<//>
    <span class="grow"></span>
    <span class="cut-range num"><span class="mut">${exact(range.start)} – ${exact(range.end)}</span><strong>${t('editor.seconds',{seconds:tenth(range.end-range.start)})}</strong></span>
   </div>
   <${Timeline} length=${length} start=${range.start} end=${range.end} time=${time} frames=${frames} peaks=${peaks} onSeek=${seek} onRange=${setCut} onRangeDone=${cutDone}/>`
  :html`<div class="player-info num">
    ${res&&html`<span>${t('player.format',{resolution:res+'p',fps})}</span>`}<span>${size(clip.size,lang)}</span>${clip.tracks>0&&html`<span>${t('player.tracks',{count:clip.tracks})}</span>`}
    <span class="grow"></span><span class="nav-hint">${t('player.nav')}</span>
    <${Button} size="sm" icon="ArrowLeft" iconSize=${15} label=${t('player.prev')} class="key" disabled=${order.indexOf(clip.id)<=0} onClick=${()=>step(-1)}/>
    <${Button} size="sm" icon="ArrowRight" iconSize=${15} label=${t('player.next')} class="key" disabled=${order.indexOf(clip.id)>=order.length-1} onClick=${()=>step(1)}/>
   </div>`}
 </div>`;
}
