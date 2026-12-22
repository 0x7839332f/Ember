// The first start: three questions, then recording begins. Shown once, when
// there was no settings file before. Closing it starts nothing.
import {html} from '../lib/html.js';
import {useEffect,useLayoutEffect,useRef,useState} from '../vendor/hooks.module.js';
import {Icon} from '../lib/icons.js';
import {Button,Kbd,Mark} from './common.js';
import {Segmented} from './controls.js';
import {t,currentLanguage} from '../lib/i18n.js';
import {useStore,setState,getState} from '../lib/store.js';
import {call} from '../lib/bridge.js';
import {size} from '../lib/format.js';
import {WELCOME_DURATIONS,durationChoices,shortFolder} from '../lib/settings.js';
import {saveSettings,showError} from '../lib/actions.js';

export function Welcome(){
 const settings=useStore(state=>state.settings),box=useRef();
 const [hotkey,setHotkey]=useState(settings.hotkey||'F8'),[length,setLength]=useState(Number(settings.duration)||120);
 const [folder,setFolder]=useState({folder:settings.folder,freeBytes:null}),[busy,setBusy]=useState(false);
 useEffect(()=>{call('folder-info').then(info=>setFolder(current=>current.folder===info.folder?info:current),()=>{});},[]);
 useLayoutEffect(()=>{box.current?.querySelector('.btn.pri')?.focus();},[]);
 const later=()=>saveSettings({welcomeDone:true});
 const start=async()=>{
  if(busy)return;setBusy(true);
  try{
   if(!await saveSettings({hotkey,duration:length,folder:folder.folder,welcomeDone:true}))return;
   if(!getState().native.running)await call('toggle');
  }catch(error){showError(error);}finally{setBusy(false);}
 };
 const pick=async()=>{try{const picked=await call('folder-pick');if(picked)setFolder(picked);}catch(error){showError(error);}};
 const keys=event=>{if(event.key==='Escape'&&!getState().overlay){event.preventDefault();event.stopPropagation();later();}};
 const label=value=>value%60?t('set.seconds',{count:value}):t('set.minutesShort',{count:value/60});
 return html`<div class="scrim welcome-scrim">
  <div class="welcome" role="dialog" aria-modal="true" aria-labelledby="welcome-title" ref=${box} onKeyDown=${keys}>
   <button type="button" class="welcome-close" aria-label=${t('welcome.later')} title=${t('welcome.later')} onClick=${later}><${Icon} name="X" size=${16}/></button>
   <div class="welcome-body">
    <div class="welcome-mark"><${Mark} size=${34}/></div>
    <h1 id="welcome-title">${t('welcome.title')}</h1>
    <p class="welcome-lead">${t('welcome.lead')}</p>
    <div class="welcome-q">
     <div class="set-text"><div class="set-title">${t('welcome.key')}</div><div class="set-hint">${t('welcome.keyHint')}</div></div>
     <${Kbd}>${hotkey}<//><${Button} onClick=${()=>setState({overlay:{type:'hotkey',onSave:setHotkey}})}>${t('set.change')}<//>
    </div>
    <div class="welcome-q">
     <div class="set-text"><div class="set-title">${t('set.duration')}</div><div class="set-hint">${t('set.durationHint')}</div></div>
     <${Segmented} label=${t('set.duration')} value=${length} options=${durationChoices(length,WELCOME_DURATIONS).map(value=>({value,label:label(value)}))} onChange=${setLength}/>
    </div>
    <div class="welcome-q">
     <div class="set-text"><div class="set-title">${t('welcome.folder')}</div><div class="set-hint" title=${folder.folder}>${shortFolder(folder.folder)}${Number.isFinite(folder.freeBytes)?', '+t('set.free',{size:size(folder.freeBytes,currentLanguage())}):''}</div></div>
     <${Button} icon="Folder" onClick=${pick}>${t('set.change')}<//>
    </div>
   </div>
   <div class="welcome-foot">
    <span>${t('welcome.note')}</span>
    <${Button} kind="pri" size="xl" disabled=${busy} onClick=${start}>${t('welcome.start')}<//>
   </div>
  </div>
 </div>`;
}
