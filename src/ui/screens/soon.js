// Screens that come to the new interface in a later stage.
import {html} from '../lib/html.js';
import {Icon} from '../lib/icons.js';
import {t} from '../lib/i18n.js';

export function SoonScreen({screen}){
 const name=t(screen==='editor'?'nav.editor':'nav.settings');
 return html`<div class="page-head"><h1 class="page-title">${name}</h1></div>
  <div class="center"><${Icon} name=${screen==='editor'?'Scissors':'Settings'} size=${34} color="var(--mut)"/><h1>${t('soon.title')}</h1><p>${t('soon.body',{screen:name})}</p></div>`;
}
