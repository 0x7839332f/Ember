// One window for an update from the moment it is found until Ember restarts:
// what is new, the download, and the restart that installs it.
import {html} from '../lib/html.js';
import {useEffect} from '../vendor/hooks.module.js';
import {Button,Mark,Ticks} from './common.js';
import {Dialog} from './overlays.js';
import {t,currentLanguage} from '../lib/i18n.js';
import {useStore,setState} from '../lib/store.js';
import {call} from '../lib/bridge.js';
import {duration,size} from '../lib/format.js';
import {saveSettings,installUpdate,updateAction} from '../lib/actions.js';
import {noteLines} from '../lib/update.js';

export function UpdateDialog({onClose}){
 const {update,settings,native}=useStore(state=>({update:state.native.update,settings:state.settings,native:state.native}));
 useEffect(()=>{call('update-state').then(value=>setState(state=>({native:{...state.native,update:value}})),()=>{});},[]);
 const u=update||{},lang=currentLanguage(),version=u.latestVersion||'';
 const total=Number(u.size)||0,progress=Math.max(0,Math.min(1,Number(u.progress)||0)),lines=noteLines(u.notes);
 let title,sub,body=null,buttons;
 if(u.status==='downloading'){
  title=t('upd.downloadingTitle',{version});sub=native.running?t('upd.downloadingRec'):t('upd.downloadingIdle');
  body=html`<div class="upd-progress">
   <${Ticks} count=${60} lit=${Math.round(progress*60)} width=${448} height=${28} label=${t('upd.progress',{percent:Math.round(progress*100)})}/>
   <div class="upd-meter"><span>${total?size(progress*total,lang)+' / '+size(total,lang):''}</span><span>%${Math.round(progress*100)}</span></div>
  </div><p class="upd-note">${t('upd.background')}</p>`;
  buttons=html`<${Button} onClick=${()=>updateAction('update-cancel')}>${t('upd.stop')}<//><${Button} onClick=${onClose}>${t('upd.keepGoing')}<//>`;
 }else if(u.status==='ready'||u.status==='installing'){
  const held=Math.min(Number(settings.duration)||120,Number(native.buffered)||0),keep=settings.saveBeforeUpdate!==false;
  title=t('upd.readyTitle',{version});sub=t('upd.readySub');
  body=html`${lines.length>0&&html`<ul class="upd-notes">${lines.map((line,i)=>html`<li key=${i}>${line}</li>`)}</ul>`}
   ${native.running&&html`<label class="upd-keep"><input type="checkbox" class="tick-box" checked=${keep} onChange=${event=>saveSettings({saveBeforeUpdate:event.currentTarget.checked})}/>
    <span><span class="upd-keep-title">${t('upd.keep',{time:duration(held)})}</span><span class="upd-keep-hint">${t('upd.keepHint')}</span></span></label>`}`;
  buttons=u.status==='installing'?html`<span class="upd-note" role="status">${t('update.installing')}</span>`:html`<${Button} onClick=${onClose}>${t('upd.later')}<//><${Button} kind="pri" onClick=${installUpdate}>${t('update.restart')}<//>`;
 }else if(u.status==='available'||u.status==='error'&&version){
  title=t('upd.availableTitle',{version});
  sub=total?t('upd.availableSub',{current:u.currentVersion,size:size(total,lang)}):t('upd.availableSubNoSize',{current:u.currentVersion});
  body=html`${lines.length>0&&html`<ul class="upd-notes">${lines.map((line,i)=>html`<li key=${i}>${line}</li>`)}</ul>`}${u.status==='error'&&html`<p class="upd-error" role="alert">${u.error}</p>`}`;
  buttons=html`<${Button} onClick=${onClose}>${t('upd.later')}<//><${Button} kind="pri" onClick=${()=>updateAction('update-download')}>${u.status==='error'?t('upd.retry'):t('update.download')}<//>`;
 }else{
  title=t('upd.noneTitle');sub=u.status==='checking'?t('update.checking'):u.error||t('update.current');
  buttons=html`<${Button} kind="pri" onClick=${onClose}>${t('common.close')}<//>`;
 }
 const head=html`<div class="upd-head"><span class="app-tile"><${Mark} size=${30}/></span><div><h2>${title}</h2><div class="upd-sub" role="status">${sub}</div></div><${Button} kind="ghost" size="sm" icon="X" label=${t('common.close')} class="upd-close" onClick=${onClose}/></div>`;
 return html`<${Dialog} class="update" label=${title} head=${head} onClose=${onClose}>${body}<div class="buttons">${buttons}</div><//>`;
}
