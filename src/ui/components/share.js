// Sharing the picked range: three Discord sizes or a file in original
// quality. Discord files go on the clipboard, ready for Ctrl+V.
import {html} from '../lib/html.js';
import {useEffect,useState} from '../vendor/hooks.module.js';
import {Icon} from '../lib/icons.js';
import {Button} from './common.js';
import {t,currentLanguage} from '../lib/i18n.js';
import {size} from '../lib/format.js';
import {exportRange,copyToClipboard,showInFolder,showError} from '../lib/actions.js';

const KINDS=[['d10','share.discord','share.discordHint',10],['d50','share.discord50','share.discord50Hint',50],['d500','share.discord500','share.discord500Hint',500],['file','share.file','share.fileHint',null]];
const seconds=value=>value.toLocaleString(currentLanguage()==='en'?'en-GB':'tr-TR',{minimumFractionDigits:1,maximumFractionDigits:1});

export function SharePanel({clip,start,end,tracks,volumes,onClose}){
 const [kind,setKind]=useState('d10'),[phase,setPhase]=useState('choose'),[made,setMade]=useState(null),[loaded,setLoaded]=useState(false),lang=currentLanguage(),length=end-start;
 // A new range or mix makes a finished file stale.
 const signature=[start,end,JSON.stringify(volumes),tracks.join()].join('|');
 useEffect(()=>{if(phase==='done'){setPhase('choose');setMade(null);}},[signature]);
 const estimate=k=>{const mb=KINDS.find(row=>row[0]===k)[3];return mb?mb+' MB':size((clip.size||0)*length/(clip.seconds||1),lang);};
 const run=async()=>{
  setPhase('working');
  try{
   const result=await exportRange({clip,start,end,kind,tracks,volumes});setMade(result);setLoaded(false);
   if(kind!=='file'&&result.id)await copyToClipboard(result.id).catch(showError);
   setPhase('done');
  }catch(error){showError(error);setPhase('choose');}
 };
 if(phase==='done'&&made){
  const discord=kind!=='file',[before,after]=t('share.paste',{keys:'\u0000',size:size(made.size,lang)}).split('\u0000');
  return html`<section class="side-panel share-panel" aria-label=${t('share.title')}>
   <div class="panel-head"><h2>${discord?t('share.ready'):t('share.saved')}</h2><${Button} kind="ghost" size="sm" icon="X" label=${t('share.close')} onClick=${onClose}/></div>
   <div class="share-thumb">${made.thumbnail&&html`<img src=${made.thumbnail} alt="" class=${loaded?'loaded':''} onLoad=${()=>setLoaded(true)}/>`}</div>
   ${discord?html`<div class="share-done"><${Icon} name="Check" size=${17} stroke=${2.5} color="var(--ember)"/>${t('share.copied')}</div><p class="share-text">${before}<strong>Ctrl + V</strong>${after}</p>`
    :html`<p class="share-text">${t('share.savedBody',{name:made.name,size:size(made.size,lang)})}</p>`}
   <div class="fill"></div>
   <div class="share-actions">
    <${Button} icon="Copy" class="grow" onClick=${()=>made.id&&copyToClipboard(made.id).catch(showError)}>${discord?t('share.copyAgain'):t('share.copy')}<//>
    <${Button} icon="Folder" label=${t('share.folder')} onClick=${()=>made.id&&showInFolder(made.id)}/>
   </div>
  </section>`;
 }
 const working=phase==='working';
 return html`<section class="side-panel share-panel" aria-label=${t('share.title')}>
  <div class="panel-head"><h2>${t('share.title')}</h2><${Button} kind="ghost" size="sm" icon="X" label=${t('share.close')} disabled=${working} onClick=${onClose}/></div>
  <div class="options" role="radiogroup" aria-label=${t('share.kind')}>
   ${KINDS.map(([id,title,hint])=>html`<button type="button" key=${id} role="radio" class="option" aria-checked=${String(kind===id)} disabled=${working} onClick=${()=>setKind(id)}>
    <span class="radio"></span><span class="option-text"><span class="option-title">${t(title)}</span><span class="option-hint">${t(hint)}</span></span><span class="option-size num">${estimate(id)}</span>
   </button>`)}
  </div>
  <div class="fill"></div>
  <p class="share-note">${t('share.note',{seconds:seconds(length)})}</p>
  <${Button} kind="pri" size="lg" wide icon=${kind==='file'?'Download':'Copy'} disabled=${working||length<0.1} onClick=${run}>${working?t('share.working'):kind==='file'?t('share.save'):t('share.prepare')}<//>
 </section>`;
}
