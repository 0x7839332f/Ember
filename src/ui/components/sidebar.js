// The left rail: menu, games, trash and the record block.
import {html} from '../lib/html.js';
import {useMemo} from '../vendor/hooks.module.js';
import {Icon} from '../lib/icons.js';
import {Button,Mark,Ticks} from './common.js';
import {t} from '../lib/i18n.js';
import {useStore,setState,getState} from '../lib/store.js';
import {gameList} from '../lib/library.js';
import {duration} from '../lib/format.js';
import {takeClip,toggleRecording,loadTrash,retryPicture} from '../lib/actions.js';

const SCREENS=[['clips','Film','nav.clips'],['editor','Scissors','nav.editor'],['settings','Settings','nav.settings']];

export function go(screen,filter={}){
 const state=getState();
 // The editor opens the newest clip; the player shows what to do if there is none.
 if(screen==='editor'){const newest=[...state.clips].sort((a,b)=>b.mtime-a.mtime)[0];setState({screen:'player',player:{id:newest?.id||'',mode:'edit',panel:null},selection:new Set(),overlay:null});return;}
 setState({screen,selection:new Set(),overlay:null,filter:{...state.filter,game:'',tag:'',favorites:false,query:'',olderThan:0,...filter}});
 if(screen==='trash')loadTrash();
}

export function Sidebar(){
 const {screen,game,clips,loaded,mode}=useStore(state=>({screen:state.screen,game:state.filter.game,clips:state.clips,loaded:state.clipsLoaded,mode:state.player?.mode}));
 const games=useMemo(()=>gameList(clips),[clips]);
 const allClips=(screen==='clips'&&!game)||(screen==='player'&&mode==='watch');
 const current=id=>id==='clips'?allClips:id==='editor'?screen==='player'&&mode==='edit':screen===id;
 return html`<aside class="rail">
  <div class="brand"><${Mark} size=${22}/><span>${t('app.name')}</span></div>
  <nav class="nav" aria-label=${t('nav.main')}>
   ${SCREENS.map(([id,icon,key])=>html`<button type="button" class="row" aria-current=${current(id)?'page':undefined} onClick=${()=>go(id)}><${Icon} name=${icon} size=${17}/>${t(key)}</button>`)}
  </nav>
  <div class="rail-label" id="games-label">${t('nav.games')}</div>
  ${loaded&&!games.length&&html`<p class="rail-note">${t('nav.gamesEmpty')}</p>`}
  <div class="games" role="list" aria-labelledby="games-label">
   ${games.map(item=>html`<button type="button" role="listitem" class="row small" key=${item.name} aria-current=${screen==='clips'&&game===item.name?'page':undefined} onClick=${()=>go('clips',{game:item.name})}>
    <span class="game-thumb">${item.thumbnail&&html`<img src=${item.thumbnail} alt="" loading="lazy" decoding="async"/>`}</span>
    <span class="game-name">${item.name}</span><span class="game-count num">${item.count}</span>
   </button>`)}
  </div>
  <button type="button" class="row small rail-trash" aria-current=${screen==='trash'?'page':undefined} onClick=${()=>go('trash')}><${Icon} name="Trash2" size=${17}/>${t('nav.trash')}</button>
  <div class="rail-fill"></div>
  <${RecordBlock}/>
 </aside>`;
}

// What the replay buffer is doing, and the two buttons that matter. The tray
// window shows the same block, wider and with its own handlers.
export function RecordBlock({width=208,onClip=takeClip,onToggle=()=>toggleRecording(),onRetry=retryPicture}={}){
 const {native,settings}=useStore(state=>({native:state.native,settings:state.settings}));
 const length=Number(settings.duration)||120,held=Math.min(length,Math.max(0,Number(native.buffered)||0)),hotkey=settings.hotkey||'F8';
 const health=native.recordingHealth?.state,recovering=!!native.engineRecovery?.pending,stalled=native.running&&(health==='stalled'||health==='suspended');
 const focus=native.focus||{},inGame=!!focus.isGame&&!!focus.game;
 let title,sub,color='var(--ember)';
 if(recovering){title=t('rec.recovering');sub='';color='var(--warn)';}
 else if(!native.running){title=t('rec.stopped');sub=t('rec.stoppedHint',{time:duration(length)});}
 else if(stalled){title=t('rec.problem');sub=health==='suspended'&&inGame?t('rec.minimised',{game:focus.game}):inGame?focus.game:t('rec.title.desktop');color='var(--warn)';}
 else{title=inGame?focus.game:t('rec.title.desktop');sub=inGame||settings.mode==='screen'?t('rec.recording'):t('rec.waiting');}
 const lit=native.running?Math.round(held/length*40):0;
 return html`<section class="rec" aria-label=${t('rec.heldLabel',{time:duration(held)})}>
  <div class="rec-head">
   <div class="rec-text"><div class="rec-title">${(stalled||recovering)&&html`<${Icon} name="TriangleAlert" size=${15} color="var(--warn)"/>`}<span>${title}</span></div>${sub&&html`<div class="rec-sub">${sub}</div>`}</div>
   ${native.running&&html`<${Button} size="sm" icon="Square" iconSize=${13} label=${t('rec.stop')} disabled=${native.saving||recovering} onClick=${onToggle}/>`}
  </div>
  <div>
   <${Ticks} width=${width} lit=${lit} color=${color} label=${t('rec.heldLabel',{time:duration(held)})}/>
   <div class="rec-scale num"><span>${t('rec.held',{time:duration(held)})}</span><span>${duration(length)}</span></div>
  </div>
  ${native.running&&stalled
   ?html`<${Button} size="lg" wide onClick=${onRetry}>${t('rec.retry')}<//>`
   :native.running
   ?html`<${Button} kind="pri" size="lg" wide kbd=${hotkey} disabled=${native.saving||recovering} onClick=${onClip}>${native.saving?t('rec.saving'):t('rec.clip')}<//>`
   :html`<${Button} kind="pri" size="lg" wide icon="Play" disabled=${recovering} onClick=${onToggle}>${t('rec.start')}<//>`}
 </section>`;
}
