// Deleted clips, which stay in the Windows Recycle Bin until it is emptied.
import {html} from '../lib/html.js';
import {useState} from '../vendor/hooks.module.js';
import {Icon} from '../lib/icons.js';
import {Button} from '../components/common.js';
import {t,currentLanguage} from '../lib/i18n.js';
import {useStore} from '../lib/store.js';
import {size,dayGroup,clipTime} from '../lib/format.js';
import {columns} from '../lib/layout.js';
import {restore,openRecycleBin} from '../lib/actions.js';

function deletedWhen(value){
 const time=Date.parse(value);if(!Number.isFinite(time))return'';
 const key=dayGroup(time).key;
 return key==='today'?t('trash.today'):key==='yesterday'?t('trash.yesterday'):t('trash.on',{date:clipTime(time,currentLanguage())});
}

function Entry({entry}){
 const [loaded,setLoaded]=useState(false),when=deletedWhen(entry.deletedAt);
 return html`<div class="card trash">
  <div class="thumb" aria-hidden="true">${entry.thumbnail&&html`<img src=${entry.thumbnail} alt="" decoding="async" class=${loaded?'loaded':''} onLoad=${()=>setLoaded(true)}/>`}</div>
  <div class="meta"><div class="meta-text"><div class="name"><span>${entry.name}</span></div><div class="sub">${when?t('trash.deleted',{game:entry.game,when}):entry.game}</div></div>
   <${Button} size="sm" icon="RotateCcw" onClick=${()=>restore([entry.id])}>${t('trash.restore')}<//></div>
 </div>`;
}

export function TrashScreen(){
 const trash=useStore(state=>state.trash),entries=trash.entries,lang=currentLanguage();
 const bytes=entries.reduce((sum,entry)=>sum+(Number(entry.size)>0?Number(entry.size):0),0);
 const [width,setWidth]=useState(984);
 return html`<div class="page-head">
   <h1 class="page-title">${t('trash.title')}</h1>
   <span class="page-count num">${trash.loaded&&entries.length?t('trash.count',{count:entries.length,size:size(bytes,lang)}):''}</span>
   ${entries.length>0&&html`<${Button} icon="RotateCcw" disabled=${trash.busy} onClick=${()=>restore(entries.map(entry=>entry.id))}>${t('trash.restoreAll')}<//>`}
   <${Button} icon="ExternalLink" onClick=${openRecycleBin}>${t('trash.open')}<//>
  </div>
  <p class="note">${t('trash.note')}</p>
  ${trash.loaded&&!entries.length
   ?html`<div class="center"><${Icon} name="Trash2" size=${34} color="var(--mut)"/><h1>${t('trash.empty')}</h1><p>${t('trash.emptyHint')}</p></div>`
   :html`<div class="trash-grid" ref=${element=>{if(element){const w=element.clientWidth-parseFloat(getComputedStyle(element).paddingLeft)*2;if(Math.abs(w-width)>1)setWidth(w);}}} style=${{gridTemplateColumns:`repeat(${columns(width)},minmax(0,1fr))`}}>
     ${entries.map(entry=>html`<${Entry} key=${entry.id} entry=${entry}/>`)}
    </div>`}`;
}
