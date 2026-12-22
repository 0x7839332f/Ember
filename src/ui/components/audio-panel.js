// The editor's audio levels: one slider per recorded track.
import {html} from '../lib/html.js';
import {Icon} from '../lib/icons.js';
import {t} from '../lib/i18n.js';

const fold=name=>String(name||'').toLocaleLowerCase('tr-TR');
export function trackIcon(name){
 const n=fold(name);
 if(/mikrofon|microphone|\bmic\b/.test(n))return 'Mic';
 if(/discord|teamspeak|skype|zoom|ses[ -]?sohbet|voice/.test(n))return 'Headphones';
 if(/chrome|firefox|edge|opera|brave|tarayıcı|browser|youtube/.test(n))return 'Monitor';
 if(/spotify|müzik|music|itunes|deezer/.test(n))return 'Music';
 if(/oyun|game|birleşik|combined|sistem|system/.test(n))return 'Gamepad2';
 return 'AudioLines';
}

export function AudioPanel({tracks,gains,onChange,onChangeDone,remember,onRemember}){
 return html`<section class="side-panel audio-panel" aria-label=${t('editor.sounds')}>
  <h2>${t('editor.sounds')}</h2>
  <div class="tracks">${tracks.map(track=>{const value=Math.round((gains[track.index]??1)*100);return html`<div class="track" key=${track.index}>
   <div class="track-head"><${Icon} name=${trackIcon(track.name)} size=${16}/><span class=${'track-name'+(value?'':' off')}>${track.name}</span><span class="track-value num">${value?'%'+value:t('editor.off')}</span></div>
   <input type="range" class="slider" min="0" max="100" step="1" value=${value} style=${{'--fill':value+'%'}} aria-label=${t('editor.level',{name:track.name})}
    onInput=${event=>onChange(track.index,Number(event.currentTarget.value)/100)} onChange=${onChangeDone}/>
  </div>`;})}</div>
  <div class="fill"></div>
  <label class="remember"><input type="checkbox" checked=${remember} onChange=${event=>onRemember(event.currentTarget.checked)}/><span class="box">${remember&&html`<${Icon} name="Check" size=${13} stroke=${3}/>`}</span>${t('editor.remember')}</label>
 </section>`;
}
