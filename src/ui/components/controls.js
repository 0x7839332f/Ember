// Form parts for Settings and the welcome questions: a switch, a segmented
// choice, a drop-down, a level slider and one settings row.
import {html} from '../lib/html.js';
import {useRef} from '../vendor/hooks.module.js';
import {Icon} from '../lib/icons.js';
import {setState} from '../lib/store.js';

export function Switch({checked,label,disabled=false,onChange}){
 return html`<button type="button" role="switch" class="switch" aria-checked=${String(!!checked)} aria-label=${label} disabled=${disabled} onClick=${()=>onChange(!checked)}><span></span></button>`;
}

// options: [{value,label}]. Arrow keys move the choice like native radios.
export function Segmented({options,value,label,disabled=false,onChange}){
 const keys=event=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
  event.preventDefault();
  const at=options.findIndex(option=>option.value===value),step=event.key==='ArrowLeft'||event.key==='ArrowUp'?-1:1,next=options[(Math.max(0,at)+step+options.length)%options.length];
  onChange(next.value);requestAnimationFrame(()=>event.currentTarget?.querySelector('[aria-checked=true]')?.focus());
 };
 const focusable=options.some(option=>option.value===value)?value:options[0]?.value;
 return html`<div class="seg" role="radiogroup" aria-label=${label} aria-disabled=${disabled?'true':undefined} onKeyDown=${disabled?undefined:keys}>
  ${options.map(option=>html`<button type="button" role="radio" key=${String(option.value)} aria-checked=${String(option.value===value)} tabindex=${option.value===focusable?0:-1} disabled=${disabled} onClick=${()=>option.value!==value&&onChange(option.value)}>${option.label}</button>`)}
 </div>`;
}

// A button that opens a menu of choices under itself.
export function Select({options,value,label,width=190,disabled=false,onChange,placeholder=''}){
 const box=useRef(),current=options.find(option=>option.value===value);
 const open=()=>{
  const rect=box.current.getBoundingClientRect();
  // Menus of a drop-down have their own layer, so they also work inside a dialog.
  setState({menu:{x:rect.left,y:rect.bottom+4,width:Math.max(rect.width,180),label,items:options.map(option=>option==='sep'||option.title?option:{label:option.label,hint:option.hint,checked:option.value===value,run:()=>option.run?option.run():option.value!==value&&onChange(option.value)})}});
 };
 return html`<button type="button" ref=${box} class="select" aria-haspopup="menu" aria-label=${label+': '+(current?.label||placeholder)} style=${{width:width+'px'}} disabled=${disabled} onClick=${open}>
  <span>${current?.label||placeholder}</span><${Icon} name="ChevronDown" size=${16} color="var(--mut)"/>
 </button>`;
}

// A level from 0 to 1 shown as a percentage; zero reads as off.
export function Level({value,label,offText,disabled=false,onInput,onChange}){
 const percent=Math.round((Number(value)||0)*100);
 return html`<input type="range" class=${'slider level'+(percent?'':' zero')} min="0" max="100" step="1" value=${percent} aria-label=${label} aria-valuetext=${percent?'%'+percent:offText} disabled=${disabled} style=${{'--fill':percent+'%'}}
  onInput=${event=>onInput?.(Number(event.currentTarget.value)/100)} onChange=${event=>onChange?.(Number(event.currentTarget.value)/100)}/>`;
}

export function Row({title,hint,children,id,warn=false}){
 return html`<div class="set-row" id=${id}>
  <div class="set-text"><div class="set-title">${title}</div>${hint&&html`<div class=${'set-hint'+(warn?' warn':'')}>${hint}</div>`}</div>
  <div class="set-control">${children}</div>
 </div>`;
}
