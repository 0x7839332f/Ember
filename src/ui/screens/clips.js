// The clip library: header, day-grouped grid, selection and clip actions.
import {html,memo} from '../lib/html.js';
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from '../vendor/hooks.module.js';
import {Icon} from '../lib/icons.js';
import {Button,Ticks} from '../components/common.js';
import {t,currentLanguage} from '../lib/i18n.js';
import {useStore,setState,getState} from '../lib/store.js';
import {visibleClips,groupByDay,tagList,totals} from '../lib/library.js';
import {gridRows,visibleRows,neighbour} from '../lib/layout.js';
import {duration,size,clipTime,monthName,lengthWords} from '../lib/format.js';
import {takeClip,toggleRecording,setFavorite,showInFolder,deleteClips,seen,openClip,warmAudio} from '../lib/actions.js';
import {go} from '../components/sidebar.js';

const DENSITIES=['small','medium','large'];

function groupLabel(group){
 if(group.key==='today'||group.key==='yesterday'||group.key==='week')return t('day.'+group.key);
 return monthName(group.year,group.month,currentLanguage());
}

// ---- selection --------------------------------------------------------------
let anchor=null;
function setSelection(ids){setState({selection:new Set(ids)});}
// Explorer-like: a click picks one clip, Ctrl toggles, Shift adds a range.
// Clicking the only picked clip again lets go of it.
function pick(id,{shift=false,toggle=false}={},order){
 const {selection}=getState();let next;
 if(shift&&anchor&&order.includes(anchor)){
  next=new Set(selection);const a=order.indexOf(anchor),b=order.indexOf(id);
  for(const each of order.slice(Math.min(a,b),Math.max(a,b)+1))next.add(each);
 }else if(toggle){next=new Set(selection);if(next.has(id))next.delete(id);else next.add(id);anchor=id;}
 else{next=selection.size===1&&selection.has(id)?new Set():new Set([id]);anchor=id;}
 setState({selection:next});
}
// The clips an action applies to: the selection if the clip is part of it.
function targets(id){const {selection}=getState();return selection.has(id)?[...selection]:[id];}


// player: the menu inside the player, which has its own watch, edit and share buttons.
export function clipMenuItems(ids,{player=false,afterDelete}={}){
 const {clips}=getState(),chosen=clips.filter(clip=>ids.includes(clip.id)),one=chosen.length===1,allFavorite=chosen.every(clip=>clip.favorite);
 return[
  ...(player||!one?[]:[
   {icon:'Play',label:t('menu.watch'),hint:'Enter',run:()=>openClip(ids[0])},
   {icon:'Scissors',label:t('menu.edit'),hint:'E',run:()=>openClip(ids[0],'edit')},
   {icon:'Copy',label:t('menu.share'),hint:'D',run:()=>openClip(ids[0],'edit','share')},
   'sep']),
  ...(player?[]:[{icon:'Star',label:allFavorite?t('card.removeFavorite'):t('card.addFavorite'),hint:'F',run:()=>setFavorite(ids,!allFavorite)}]),
  ...(one?[{icon:'Pencil',label:t('menu.rename'),hint:'F2',run:()=>setState({overlay:{type:'rename',id:ids[0]}})}]:[]),
  {icon:'Tag',label:t('menu.tag'),hint:'T',run:()=>setState({overlay:{type:'tag',ids}})},
  ...(one?[{icon:'Folder',label:t('menu.folder'),run:()=>showInFolder(ids[0])}]:[]),
  'sep',
  {icon:'Trash2',label:t('menu.delete'),hint:'Del',run:async()=>{if(await deleteClips(ids))afterDelete?.();}}
 ];
}
function openMenu(id,x,y){
 // A clip outside the selection gets its own menu; the selection stays as it is.
 const ids=targets(id);setState({overlay:{type:'menu',x,y,label:t('card.more'),items:clipMenuItems(ids)}});
}

// ---- one clip ---------------------------------------------------------------
const ClipCard=memo(function ClipCard({clip,selected,fresh,picking,order,focused}){
 const [hover,setHover]=useState(false),[progress,setProgress]=useState(0),[loaded,setLoaded]=useState(false),timer=useRef(),video=useRef(),aim=useRef({at:0,pending:false});
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 const enter=()=>{clearTimeout(timer.current);timer.current=setTimeout(()=>{setHover(true);if(fresh)seen(clip.id);warmAudio(clip);},140);};
 const leave=()=>{clearTimeout(timer.current);setHover(false);setProgress(0);};
 // The preview plays from where the pointer is over the picture; moving
 // across it scrubs. One seek runs at a time and the last position wins.
 const seekTo=()=>{const element=video.current,length=element?.duration;if(!element||!(length>0)||element.readyState<1)return;if(element.seeking){aim.current.pending=true;return;}aim.current.pending=false;element.currentTime=Math.min(length-0.1,aim.current.at*length);setProgress(element.currentTime);};
 const point=event=>{const rect=event.currentTarget.getBoundingClientRect();aim.current.at=Math.max(0,Math.min(1,(event.clientX-rect.left)/(rect.width||1)));if(hover)seekTo();};
 const time=hover&&progress>0?duration(progress)+' / '+duration(clip.seconds):duration(clip.seconds);
 const classes=['card',hover&&'hover',selected&&'selected'].filter(Boolean).join(' ');
 return html`<div class=${classes} onMouseEnter=${enter} onMouseLeave=${leave} onContextMenu=${event=>{event.preventDefault();openMenu(clip.id,event.clientX,event.clientY);}}>
  <button type="button" class="thumb" data-clip=${clip.id} tabindex=${focused?0:-1} aria-label=${t('card.label',{name:clip.name,duration:duration(clip.seconds)})} aria-pressed=${picking?String(selected):undefined}
   onClick=${event=>{if(event.shiftKey||event.ctrlKey||event.metaKey||picking)pick(clip.id,{shift:event.shiftKey,toggle:true},order);else openClip(clip.id);}} onFocus=${()=>setState({focusId:clip.id})} onPointerMove=${point} onPointerEnter=${point}>
   ${clip.thumbnail&&html`<img src=${clip.thumbnail} alt="" decoding="async" class=${loaded?'loaded':''} onLoad=${()=>setLoaded(true)} draggable="false"/>`}
   ${hover&&clip.previewUrl&&html`<video ref=${video} src=${clip.previewUrl} muted autoplay loop playsinline onLoadedMetadata=${seekTo} onSeeked=${()=>{if(aim.current.pending)seekTo();}} onTimeUpdate=${event=>setProgress(event.currentTarget.currentTime)}></video>`}
   ${hover&&html`<span class="progress"><span style=${{width:Math.min(100,progress/(clip.seconds||1)*100)+'%'}}></span></span>`}
   <span class="badge num">${time}</span>
  </button>
  <button type="button" class="check" tabindex="-1" aria-label=${t('card.select')} aria-pressed=${String(selected)} onClick=${event=>{event.stopPropagation();pick(clip.id,{shift:event.shiftKey,toggle:true},order);}}>${selected&&html`<${Icon} name="Check" size=${15} stroke=${3}/>`}</button>
  <div class="meta">
   <div class="meta-text">
    <div class="name">${fresh&&html`<span class="dot" role="img" aria-label=${t('card.new')}></span>`}<span>${clip.name}</span></div>
    <div class="sub num">${clip.game}, ${clipTime(clip.mtime,currentLanguage())}</div>
   </div>
   ${hover?html`<div class="card-tools">
     <${Button} kind="ghost" icon="Star" iconSize=${16} label=${clip.favorite?t('card.removeFavorite'):t('card.addFavorite')} onClick=${()=>setFavorite([clip.id],!clip.favorite)}/>
     <${Button} kind="ghost" icon="Ellipsis" iconSize=${17} label=${t('card.more')} onClick=${event=>{const rect=event.currentTarget.getBoundingClientRect();openMenu(clip.id,rect.right-236,rect.bottom+4);}}/>
    </div>`
    :clip.favorite&&html`<span class="fav-mark" role="img" aria-label=${t('card.favorite')}><${Icon} name="Star" size=${15} fill="var(--text)" color="var(--text)"/></span>`}
  </div>
 </div>`;
});

// ---- grid -------------------------------------------------------------------
function ClipGrid({groups,density,order}){
 const scroller=useRef(),[box,setBox]=useState({width:0,height:0}),[range,setRange]=useState({top:0});
 const {selection,fresh,focusId}=useStore(state=>({selection:state.selection,fresh:state.fresh,focusId:state.focusId}));
 useLayoutEffect(()=>{
  const element=scroller.current,style=getComputedStyle(element);
  const measure=()=>setBox({width:element.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight),height:element.clientHeight});
  measure();const observer=new ResizeObserver(measure);observer.observe(element);return()=>observer.disconnect();
 },[]);
 const layout=useMemo(()=>box.width>0?gridRows(groups,box.width,density):{rows:[],height:0,cols:1},[groups,box.width,density]);
 // Redraw only when another row comes into view, not on every scrolled pixel.
 const STEP=200,onScroll=()=>{const top=Math.floor(scroller.current.scrollTop/STEP)*STEP;if(top!==range.top)setRange({top});};
 const rows=visibleRows(layout.rows,range.top,box.height+STEP,600);
 const picking=selection.size>0,focus=focusId&&order.includes(focusId)?focusId:order[0];

 const reveal=id=>{
  const row=layout.rows.find(item=>item.type==='cards'&&item.clips.some(clip=>clip.id===id)),element=scroller.current;if(!row)return;
  if(row.top<element.scrollTop)element.scrollTop=row.top-52;else if(row.top+row.height>element.scrollTop+element.clientHeight)element.scrollTop=row.top+row.height-element.clientHeight+24;
  onScroll();
 };
 const focusClip=id=>{setState({focusId:id});reveal(id);requestAnimationFrame(()=>requestAnimationFrame(()=>scroller.current?.querySelector(`[data-clip="${CSS.escape(id)}"]`)?.focus()));};
 const keys=event=>{
  if(event.target.closest('input'))return;
  const arrows={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'},current=focus;
  if(arrows[event.key]){event.preventDefault();const next=neighbour(layout.rows,current,arrows[event.key]);if(next){if(event.shiftKey){anchor??=current;pick(next,{shift:true},order);}focusClip(next);}return;}
  if(!current)return;
  const ids=targets(current),key=event.key.toLowerCase(),plain=!event.ctrlKey&&!event.altKey&&!event.metaKey;
  if(event.key===' '){event.preventDefault();pick(current,{toggle:true},order);}
  else if(event.key==='Enter'){event.preventDefault();openClip(current);}
  else if(key==='e'&&plain){event.preventDefault();openClip(current,'edit');}
  else if(key==='d'&&plain){event.preventDefault();openClip(current,'edit','share');}
  else if(event.key==='Delete'){event.preventDefault();deleteClips(ids);}
  else if(event.key==='F2'){event.preventDefault();if(ids.length===1)setState({overlay:{type:'rename',id:ids[0]}});}
  else if(key==='f'&&plain){event.preventDefault();const {clips}=getState(),all=clips.filter(clip=>ids.includes(clip.id)).every(clip=>clip.favorite);setFavorite(ids,!all);}
  else if(key==='t'&&plain){event.preventDefault();setState({overlay:{type:'tag',ids}});}
  else if(key==='a'&&(event.ctrlKey||event.metaKey)){event.preventDefault();setSelection(order);}
  else if(event.key==='ContextMenu'||(event.key==='F10'&&event.shiftKey)){event.preventDefault();const rect=scroller.current.querySelector(`[data-clip="${CSS.escape(current)}"]`)?.getBoundingClientRect();if(rect)openMenu(current,rect.left+24,rect.top+24);}
 };
 return html`<div class=${'grid-scroll'+(picking?' picking':'')} ref=${scroller} onScroll=${onScroll} onKeyDown=${keys} role="grid" aria-label=${t('nav.clips')} aria-multiselectable="true">
  <div class="grid-space" style=${{height:layout.height+'px'}}>
   ${rows.map(row=>row.type==='header'
    ?html`<h2 class="day" key=${row.key} style=${{top:row.top+'px'}}>${groupLabel(row.group)}</h2>`
    :html`<div class="card-row" role="row" key=${row.key} style=${{top:row.top+'px',gridTemplateColumns:`repeat(${layout.cols},minmax(0,1fr))`}}>
      ${row.clips.map(clip=>html`<div role="gridcell" key=${clip.id} style=${{minWidth:0}}><${ClipCard} clip=${clip} selected=${selection.has(clip.id)} fresh=${fresh.has(clip.id)} picking=${picking} order=${order} focused=${clip.id===focus}/></div>`)}
     </div>`)}
  </div>
 </div>`;
}

// ---- selection bar ----------------------------------------------------------
function SelectionBar({ids}){
 const clips=useStore(state=>state.clips),chosen=clips.filter(clip=>ids.includes(clip.id)),all=chosen.every(clip=>clip.favorite),lang=currentLanguage();
 return html`<div class="selbar" role="toolbar" aria-label=${t('select.bar')}>
  <span class="count num">${t('select.count',{count:chosen.length})}</span><span class="size num">${size(totals(chosen).bytes,lang)}</span>
  <${Button} kind="ghost" strong icon="Star" onClick=${()=>setFavorite(ids,!all)}>${all?t('card.removeFavorite'):t('select.favorite')}<//>
  <${Button} kind="ghost" strong icon="Tag" onClick=${()=>setState({overlay:{type:'tag',ids}})}>${t('select.tag')}<//>
  <${Button} kind="ghost" strong icon="Trash2" onClick=${()=>deleteClips(ids)}>${t('select.delete')}<//>
  <span class="divider"></span>
  <${Button} kind="ghost" icon="X" label=${t('select.clear')} onClick=${()=>setSelection([])}/>
 </div>`;
}

// ---- empty ------------------------------------------------------------------
function Empty(){
 const {native,settings}=useStore(state=>({native:state.native,settings:state.settings}));
 const length=Number(settings.duration)||120,held=Math.min(length,Number(native.buffered)||0),key=settings.hotkey||'F8',[before,after]=t('empty.body',{key:'\u0000'}).split('\u0000');
 if(!native.running)return html`<div class="center">
  <${Ticks} count=${40} lit=${0} width=${360} height=${34} label=${t('rec.stopped')}/>
  <h1>${t('empty.stoppedTitle')}</h1><p>${t('empty.stoppedBody',{key})}</p>
  <div class="actions"><${Button} kind="pri" size="lg" icon="Play" onClick=${()=>toggleRecording()}>${t('rec.start')}<//></div>
 </div>`;
 return html`<div class="center">
  <${Ticks} count=${40} lit=${Math.round(held/length*40)} width=${360} height=${34} label=${t('rec.heldLabel',{time:duration(held)})}/>
  <h1>${t('empty.title',{time:lengthWords(length,currentLanguage())})}</h1>
  <p>${before}<strong>${key}</strong>${after}</p>
  <div class="actions"><${Button} kind="pri" size="lg" kbd=${key} disabled=${native.saving} onClick=${takeClip}>${t('empty.try')}<//><${Button} size="lg" onClick=${()=>go('settings')}>${t('empty.changeKey')}<//></div>
 </div>`;
}

// ---- screen -----------------------------------------------------------------
export function ClipsScreen(){
 const {clips,loaded,filter,selection}=useStore(state=>({clips:state.clips,loaded:state.clipsLoaded,filter:state.filter,selection:state.selection}));
 const visible=useMemo(()=>visibleClips(clips,filter),[clips,filter]),groups=useMemo(()=>groupByDay(visible),[visible]),order=useMemo(()=>visible.map(clip=>clip.id),[visible]);
 const tags=useMemo(()=>tagList(clips),[clips]),sum=totals(visible),lang=currentLanguage();
 const title=filter.game||(filter.favorites?t('clips.favorites'):t('clips.all'));
 const setFilter=patch=>setState(state=>({filter:{...state.filter,...patch},selection:new Set()}));
 const search=useRef();
 useEffect(()=>{const keys=event=>{if((event.ctrlKey&&event.key.toLowerCase()==='f')||(event.key==='/'&&!event.target.closest('input'))){event.preventDefault();search.current?.focus();}};addEventListener('keydown',keys);return()=>removeEventListener('keydown',keys);},[]);
 const menuAt=(event,items,label)=>{const rect=event.currentTarget.getBoundingClientRect();setState({overlay:{type:'menu',x:rect.right-236,y:rect.bottom+6,items,label}});};
 const filterMenu=event=>menuAt(event,[
  {title:t('sort.title')},
  {label:t('sort.newest'),checked:filter.sort!=='oldest',run:()=>setFilter({sort:'newest'})},
  {label:t('sort.oldest'),checked:filter.sort==='oldest',run:()=>setFilter({sort:'oldest'})},
  'sep',{title:t('filter.tags')},
  ...(tags.length?[{label:t('filter.allTags'),checked:!filter.tag,run:()=>setFilter({tag:''})},...tags.slice(0,12).map(tag=>({label:tag.name,hint:String(tag.count),checked:filter.tag===tag.name,run:()=>setFilter({tag:tag.name})}))]:[{label:t('filter.noTags'),disabled:true}])
 ],t('clips.filter'));
 const densityMenu=event=>menuAt(event,DENSITIES.map(value=>({label:t('density.'+value),checked:filter.density===value,run:()=>setFilter({density:value})})),t('clips.density'));
 const filtered=filter.query||filter.favorites||filter.tag||filter.olderThan;

 if(loaded&&!clips.length)return html`<${Empty}/>`;
 return html`<div class="page-head">
   <h1 class="page-title">${title}</h1>
   <span class="page-count num">${loaded?t('clips.count',{count:sum.count,size:size(sum.bytes,lang)}):t('clips.loading')}</span>
   <label class="search"><${Icon} name="Search" size=${16}/><input ref=${search} type="search" aria-label=${t('clips.search')} placeholder=${t('clips.search')} value=${filter.query} onInput=${event=>setFilter({query:event.currentTarget.value})} onKeyDown=${event=>{if(event.key==='Escape'&&filter.query){event.stopPropagation();setFilter({query:''});}}}/>
    ${filter.query&&html`<button type="button" class="clear" aria-label=${t('clips.clearFilters')} onClick=${()=>setFilter({query:''})}><${Icon} name="X" size=${15}/></button>`}</label>
   <${Button} icon="Star" label=${t('clips.onlyFavorites')} pressed=${filter.favorites} onClick=${()=>setFilter({favorites:!filter.favorites})}/>
   <${Button} icon="SlidersHorizontal" label=${t('clips.filter')} pressed=${!!filter.tag||filter.sort==='oldest'} onClick=${filterMenu}/>
   <${Button} icon="LayoutGrid" label=${t('clips.density')} onClick=${densityMenu}/>
  </div>
  ${(filter.tag||filter.olderThan>0)&&html`<div class="chips">
   ${filter.tag&&html`<button type="button" class="chip" onClick=${()=>setFilter({tag:''})}><${Icon} name="Tag" size=${14}/>${filter.tag}<${Icon} name="X" size=${14}/></button>`}
   ${filter.olderThan>0&&html`<button type="button" class="chip" onClick=${()=>setFilter({olderThan:0,sort:'newest'})}><${Icon} name="Clock" size=${14}/>${t('clips.olderThan',{days:filter.olderThan})}<${Icon} name="X" size=${14}/></button>
    ${visible.length>0&&html`<${Button} size="sm" kind="ghost" strong onClick=${()=>setState({selection:new Set(order)})}>${t('clips.selectAll',{count:visible.length})}<//>`}`}
  </div>`}
  ${!loaded?html`<div class="center"></div>`
   :!visible.length?html`<div class="center"><${Icon} name="SearchX" size=${34} color="var(--mut)"/><h1>${t('clips.noMatch')}</h1><p>${t('clips.noMatchHint')}</p>${filtered&&html`<div class="actions"><${Button} onClick=${()=>setFilter({query:'',favorites:false,tag:'',olderThan:0})}>${t('clips.clearFilters')}<//></div>`}</div>`
   :html`<${ClipGrid} groups=${groups} density=${filter.density} order=${order}/>`}
  ${selection.size>0&&html`<${SelectionBar} ids=${[...selection]}/>`}`;
}
