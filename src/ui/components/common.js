// Small parts used everywhere: buttons, key hints, the logo and the tick scale.
import {html} from '../lib/html.js';
import {Icon} from '../lib/icons.js';

export function Button({kind='sec',size='',icon,iconSize,label,kbd,wide=false,pressed,disabled=false,onClick,children,class:extra='',strong=false,...rest}){
 const square=!children&&icon;
 const classes=['btn',kind!=='sec'&&kind,size,square&&'square',wide&&'wide',strong&&'strong',extra].filter(Boolean).join(' ');
 return html`<button type="button" class=${classes} aria-label=${label||undefined} title=${square?label:undefined} aria-pressed=${pressed===undefined?undefined:String(!!pressed)} disabled=${disabled} onClick=${onClick} ...${rest}>
  ${icon&&html`<${Icon} name=${icon} size=${iconSize||(size==='sm'?15:17)}/>`}${children}${kbd&&html`<span class="kbd">${kbd}</span>`}
 </button>`;
}

export function Kbd({children}){return html`<span class="kbd">${children}</span>`;}

export function Mark({size=22}){
 return html`<svg role="img" aria-label="Ember" width=${size} height=${size} viewBox="6 6 52 52" class="icon"><path d="M37 8.53A24 24 0 1 0 37 55.47Z" fill="var(--text)"></path><path d="M42 10.18A24 24 0 0 1 42 53.82Z" fill="var(--ember)"></path></svg>`;
}

// Ember's one signature: held time, one tick per slice.
export function Ticks({count=40,lit=0,width=208,height=16,color='var(--ember)',label}){
 const step=width/count,bar=Math.max(2,Math.min(4,step*.45)),ticks=[];
 for(let i=0;i<count;i++){const on=i<lit;ticks.push(html`<rect x=${(i*step+(step-bar)/2).toFixed(2)} y=${on?0:height*.28} width=${bar.toFixed(2)} height=${on?height:height*.44} rx="1" fill=${on?color:'var(--off)'}></rect>`);}
 return html`<svg class="ticks" role="img" aria-label=${label} width=${width} height=${height} viewBox=${`0 0 ${width} ${height}`}>${ticks}</svg>`;
}
