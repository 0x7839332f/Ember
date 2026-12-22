// Menus, dialogs and notices that float above the page.
import {html} from '../lib/html.js';
import {useEffect,useLayoutEffect,useRef,useState} from '../vendor/hooks.module.js';
import {Icon} from '../lib/icons.js';
import {Button} from './common.js';
import {t} from '../lib/i18n.js';
import {dismissToast} from '../lib/actions.js';

// When a floating part closes, focus goes back where it was, or to the
// focused clip if that element is gone.
function restoreFocus(previous){requestAnimationFrame(()=>{if(document.activeElement&&document.activeElement!==document.body)return;(previous?.isConnected?previous:document.querySelector('.thumb[tabindex="0"]'))?.focus?.();});}

// items: {icon,label,hint,run,disabled,checked} | 'sep' | {title}
export function Menu({x,y,items,onClose,label,width=236,layer=''}){
 const box=useRef(),[place,setPlace]=useState({left:x,top:y,visibility:'hidden'});
 useLayoutEffect(()=>{
  const rect=box.current.getBoundingClientRect(),left=Math.max(8,Math.min(x,innerWidth-rect.width-8)),top=y+rect.height>innerHeight-8?Math.max(8,y-rect.height):y;
  setPlace({left,top});
 },[x,y]);
 // Focus once placed: a hidden menu cannot take focus.
 useLayoutEffect(()=>{if(place.visibility!=='hidden')box.current.querySelector('[role^=menuitem]:not([aria-disabled=true])')?.focus();},[place.visibility]);
 useEffect(()=>{
  const away=event=>{if(!box.current?.contains(event.target))onClose();};
  const blur=()=>onClose();
  const previous=document.activeElement;addEventListener('mousedown',away,true);addEventListener('blur',blur);addEventListener('resize',blur);
  return()=>{restoreFocus(previous);removeEventListener('mousedown',away,true);removeEventListener('blur',blur);removeEventListener('resize',blur);};
 },[]);
 const keys=event=>{
  const all=[...box.current.querySelectorAll('[role^=menuitem]:not([aria-disabled=true])')],at=all.indexOf(document.activeElement);
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();onClose();}
  else if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();all[(at+(event.key==='ArrowDown'?1:all.length-1))%all.length]?.focus();}
  else if(event.key==='Tab'){event.preventDefault();onClose();}
 };
 return html`<div class=${'menu'+(layer?' '+layer:'')} role="menu" aria-label=${label} ref=${box} style=${{left:place.left+'px',top:place.top+'px',width:width+'px',visibility:place.visibility}} onKeyDown=${keys} onContextMenu=${event=>event.preventDefault()}>
  ${items.map((item,index)=>item==='sep'?html`<div class="menu-sep" key=${index}></div>`:item.title?html`<div class="menu-title" key=${index}>${item.title}</div>`:html`<button type="button" key=${index} class="menu-item" role=${item.checked===undefined?'menuitem':'menuitemradio'} aria-checked=${item.checked===undefined?undefined:String(item.checked)} aria-disabled=${item.disabled?'true':undefined} onClick=${()=>{if(item.disabled)return;onClose();item.run();}}>
   ${item.icon?html`<${Icon} name=${item.icon} size=${16}/>`:html`<span class="tick" style=${{width:'16px',display:'flex'}}>${item.checked&&html`<${Icon} name="Check" size=${16} stroke=${2.5}/>`}</span>`}
   <span class="label">${item.label}</span>${item.hint&&html`<span class="hint">${item.hint}</span>`}
  </button>`)}
 </div>`;
}

export function Dialog({title,body,children,onClose,label,wide=false,head,class:extra=''}){
 const box=useRef();
 useLayoutEffect(()=>{const previous=document.activeElement;(box.current.querySelector('input')||box.current.querySelector('.btn.pri')||box.current.querySelector('button'))?.focus();return()=>restoreFocus(previous);},[]);
 const keys=event=>{
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();onClose();}
  if(event.key==='Tab'){const all=[...box.current.querySelectorAll('button:not(:disabled),input:not(:disabled),[tabindex="0"]')],first=all[0],last=all.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}
 };
 return html`<div class="scrim" onMouseDown=${event=>{if(event.target===event.currentTarget)onClose();}}>
  <div class=${'dialog'+(wide?' wide':'')+(extra?' '+extra:'')} role="dialog" aria-modal="true" aria-label=${label||title} ref=${box} onKeyDown=${keys}>${head||html`<h2>${title}</h2>`}${body&&html`<p>${body}</p>`}${children}</div>
 </div>`;
}

export function TextDialog({title,value='',placeholder,submit,onSubmit,onClose,maxLength=200}){
 const [text,setText]=useState(value);
 const done=event=>{event.preventDefault();if(text.trim())onSubmit(text);onClose();};
 return html`<${Dialog} title=${title} onClose=${onClose}>
  <form onSubmit=${done}>
   <label class="field"><span class="sr-only">${title}</span><input value=${text} maxLength=${maxLength} placeholder=${placeholder} onInput=${event=>setText(event.currentTarget.value)} onFocus=${event=>event.currentTarget.select()}/></label>
   <div class="buttons"><${Button} kind="ghost" strong onClick=${onClose}>${t('common.cancel')}<//><button type="submit" class="btn pri" disabled=${!text.trim()}>${submit}</button></div>
  </form>
 <//>`;
}

export function ConfirmDialog({title,body,actions,onClose}){
 return html`<${Dialog} title=${title} body=${body} onClose=${onClose}>
  <div class="buttons">${actions.map(action=>html`<${Button} kind=${action.kind||'sec'} strong=${action.kind==='ghost'} onClick=${action.run}>${action.label}<//>`)}</div>
 <//>`;
}

const TONE={done:['Check','var(--ember)'],info:['Info','var(--text)'],warn:['TriangleAlert','var(--warn)'],error:['CircleAlert','var(--warn)']};
export function Toasts({toasts}){
 return html`<div class="toasts" role="status" aria-live="polite">${toasts.map(item=>{const [toneIcon,color]=TONE[item.tone]||TONE.done,icon=item.icon||toneIcon;return html`<div class="toast" key=${item.id}>
  <${Icon} name=${icon} size=${18} color=${color} stroke=${2}/>
  <div class="toast-text"><div class="toast-title">${item.title}</div>${item.body&&html`<div class="toast-body">${item.body}</div>`}
   ${item.actions.length>0&&html`<div class="toast-actions">${item.actions.map(action=>html`<${Button} size="sm" kind=${action.kind||'sec'} strong=${action.kind==='ghost'} icon=${action.icon} onClick=${()=>{dismissToast(item.id);action.run();}}>${action.label}<//>`)}</div>`}</div>
  <${Button} kind="ghost" size="sm" icon="X" label=${t('toast.dismiss')} class="dismiss" onClick=${()=>dismissToast(item.id)}/>
 </div>`;})}</div>`;
}
