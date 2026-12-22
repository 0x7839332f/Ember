// Dialogs opened from Settings: the clip key, release notes, installing an
// update, licences and per-game capture settings.
import {html} from '../lib/html.js';
import {useEffect,useState} from '../vendor/hooks.module.js';
import {Button} from './common.js';
import {Dialog} from './overlays.js';
import {Select} from './controls.js';
import {t} from '../lib/i18n.js';
import {useStore,setState} from '../lib/store.js';
import {call} from '../lib/bridge.js';
import {acceleratorFor} from '../lib/settings.js';
import {duration} from '../lib/format.js';
import {saveSettings,installUpdate,showError} from '../lib/actions.js';

// Press the new key. onSave lets the welcome questions keep the key until
// "Start recording"; Settings saves it at once.
export function HotkeyDialog({onClose,onSave}){
 const current=useStore(state=>state.settings.hotkey),[key,setKey]=useState(''),[hint,setHint]=useState(false);
 const press=event=>{
  if(event.key==='Tab')return;
  event.preventDefault();event.stopPropagation();
  if(event.key==='Escape'){onClose();return;}
  if(event.key==='Enter'&&key){save();return;}
  const value=acceleratorFor(event);
  if(value){setKey(value);setHint(false);}else if(!['Control','Alt','Shift','Meta'].includes(event.key))setHint(true);
 };
 const save=async()=>{if(!key)return;if(onSave){onSave(key);onClose();return;}if(await saveSettings({hotkey:key}))onClose();};
 return html`<${Dialog} title=${t('hotkey.title')} onClose=${onClose}>
  <p>${t('hotkey.body')}</p>
  <label class="key-capture"><span class="sr-only">${t('hotkey.title')}</span>
   <input readonly value=${key||''} placeholder=${t('hotkey.waiting')} onKeyDown=${press}/>
  </label>
  <p class=${'key-hint'+(hint?' warn':'')}>${hint?t('hotkey.invalid'):t('hotkey.current',{key:current})}</p>
  <div class="buttons"><${Button} kind="ghost" strong onClick=${onClose}>${t('common.cancel')}<//><${Button} kind="pri" disabled=${!key||key===current} onClick=${save}>${t('rename.save')}<//></div>
 <//>`;
}

// Release notes are plain text from GitHub; shown as text, never as markup.
export function NotesDialog({version,notes,onClose}){
 const lines=String(notes||'').split(/\r?\n/).map(line=>line.replace(/^#+\s*/,'').replace(/\*\*/g,'').trim()).filter(Boolean).slice(0,60);
 return html`<${Dialog} wide title=${t('update.notesTitle',{version})} onClose=${onClose}>
  <div class="notes">${lines.map((line,index)=>/^[-*]\s+/.test(line)?html`<p class="bullet" key=${index}>${line.replace(/^[-*]\s+/,'')}</p>`:line==='---'?html`<hr key=${index}/>`:html`<p key=${index}>${line}</p>`)}</div>
  <div class="buttons"><${Button} kind="pri" onClick=${onClose}>${t('common.close')}<//></div>
 <//>`;
}

export function InstallDialog({onClose}){
 const {settings,native}=useStore(state=>({settings:state.settings,native:state.native}));
 const keep=settings.saveBeforeUpdate!==false&&native.running,held=Math.min(Number(settings.duration)||120,Number(native.buffered)||0);
 return html`<${Dialog} title=${t('update.installTitle')} body=${keep?t('update.installKeep',{time:duration(held)}):native.running?t('update.installLose'):t('update.installBody')} onClose=${onClose}>
  <div class="buttons"><${Button} kind="ghost" strong onClick=${onClose}>${t('common.cancel')}<//><${Button} kind="pri" onClick=${installUpdate}>${t('update.restart')}<//></div>
 <//>`;
}

export function LicensesDialog({license,notices,onClose}){
 return html`<${Dialog} wide title=${t('license.title')} onClose=${onClose}>
  <p>${t('license.body',{license})}</p>
  <pre class="license-text" tabindex="0">${notices||''}</pre>
  <div class="buttons"><${Button} kind="pri" onClick=${onClose}>${t('common.close')}<//></div>
 <//>`;
}

// Per-game capture: name a game window, choose how it is captured, or remove it.
export function GamesDialog({onClose}){
 const [data,setData]=useState(null),[busy,setBusy]=useState(false),[choice,setChoice]=useState('');
 const run=async(command,payload)=>{setBusy(true);try{const result=await call(command,payload);setData(result);setState({gameProfiles:result});return result;}catch(error){showError(error);return null;}finally{setBusy(false);}};
 useEffect(()=>{run('game-profiles');},[]);
 const methods=[{value:'auto',label:t('games.auto')},{value:'game',label:t('games.game')},{value:'window',label:t('games.window')}];
 const windows=(data?.windows||[]).filter(win=>!(data?.profiles||[]).some(profile=>profile.exePath&&win.exePath&&profile.exePath.toLowerCase()===win.exePath.toLowerCase()));
 const picked=windows.find(win=>String(win.hwnd)===choice);
 return html`<${Dialog} wide title=${t('games.title')} onClose=${onClose}>
  <p>${t('games.body')}</p>
  <div class="games-list">
   ${data&&!data.profiles.length&&html`<p class="set-note">${t('games.none')}</p>`}
   ${(data?.profiles||[]).map(profile=>html`<div class="game-row" key=${profile.id}>
    <span class="name">${profile.name}</span>
    <${Select} width=${200} label=${t('games.method',{name:profile.name})} value=${profile.captureMethod||'auto'} disabled=${busy} options=${methods} onChange=${captureMethod=>run('game-profile-save',{id:profile.id,name:profile.name,captureMethod})}/>
    <${Button} kind="ghost" size="sm" icon="Trash2" label=${t('games.remove',{name:profile.name})} disabled=${busy} onClick=${()=>run('game-profile-remove',{id:profile.id})}/>
   </div>`)}
  </div>
  <div class="games-add">
   <${Select} width=${300} label=${t('games.window.pick')} placeholder=${windows.length?t('games.window.pick'):t('games.window.none')} value=${choice} disabled=${busy||!windows.length} options=${windows.map(win=>({value:String(win.hwnd),label:win.detectedName||win.title||win.exe}))} onChange=${setChoice}/>
   <${Button} disabled=${busy||!picked} onClick=${async()=>{if(await run('game-profile-save',{hwnd:picked.hwnd,name:(picked.detectedName||picked.title||picked.exe).slice(0,100),captureMethod:'auto'}))setChoice('');}}>${t('games.add')}<//>
   <${Button} kind="ghost" icon="RefreshCw" label=${t('games.refresh')} disabled=${busy} onClick=${()=>run('game-catalog-refresh')}/>
  </div>
  <div class="buttons"><${Button} kind="pri" onClick=${onClose}>${t('common.close')}<//></div>
 <//>`;
}

