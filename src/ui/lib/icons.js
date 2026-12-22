// Lucide icons, read from the icon set the page loads (../lucide.js).
import {h} from '../vendor/preact.module.js';

const icons=()=>globalThis.lucide?.icons||{};

export function Icon({name,size=18,stroke=1.75,fill='none',color='currentColor',label}){
 const icon=icons()[name];if(!icon)return null;
 const nodes=Array.isArray(icon[0])?icon:(icon[2]||[]);
 return h('svg',{width:size,height:size,viewBox:'0 0 24 24',fill,stroke:color,'stroke-width':stroke,'stroke-linecap':'round','stroke-linejoin':'round',class:'icon',...(label?{role:'img','aria-label':label}:{'aria-hidden':'true'})},
  nodes.map(([tag,attrs],index)=>h(tag,{...attrs,key:index})));
}
