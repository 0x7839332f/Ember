// The editor's timeline: time marks, a film strip, the cut range with its two
// handles, the playhead and the audio waveform. Dragging a handle changes the
// range; clicking or dragging elsewhere moves the playhead.
import {html} from '../lib/html.js';
import {useRef,useState,useLayoutEffect} from '../vendor/hooks.module.js';
import {t} from '../lib/i18n.js';
import {duration as clock} from '../lib/format.js';

const MIN_LENGTH=0.5;

function marks(length){const count=6;return Array.from({length:count+1},(_,i)=>length*i/count);}

function Wave({peaks,width,from,to}){
 if(!peaks?.length||!width)return null;
 const bars=Math.max(1,Math.floor(width/4)),height=26,path=[[],[]];
 for(let i=0;i<bars;i++){
  const peak=peaks[Math.min(peaks.length-1,Math.floor(i/bars*peaks.length))]||0,h=Math.max(2,Math.sqrt(peak)*height),x=i*4+1,inside=(x/width)>=from&&(x/width)<=to;
  path[inside?1:0].push(`M${x} ${((height-h)/2).toFixed(1)}v${h.toFixed(1)}`);
 }
 return html`<svg class="wave" aria-hidden="true" width=${width} height=${height} viewBox=${`0 0 ${width} ${height}`}><path d=${path[0].join('')} stroke="var(--off)" stroke-width="2"></path><path d=${path[1].join('')} stroke="var(--ember)" stroke-width="2"></path></svg>`;
}

export function Timeline({length,start,end,time,frames=[],peaks=[],onSeek,onRange,onRangeDone}){
 const box=useRef(),[width,setWidth]=useState(0),drag=useRef(null);
 useLayoutEffect(()=>{const element=box.current,measure=()=>setWidth(element.clientWidth);measure();const observer=new ResizeObserver(measure);observer.observe(element);return()=>observer.disconnect();},[]);
 const at=event=>{const rect=box.current.getBoundingClientRect();return Math.max(0,Math.min(length,(event.clientX-rect.left)/rect.width*length));};
 const down=(kind,event)=>{
  event.preventDefault();event.stopPropagation();event.currentTarget.setPointerCapture?.(event.pointerId);drag.current={kind};
  if(kind==='seek')onSeek(at(event));
 };
 const move=event=>{
  const current=drag.current;if(!current)return;const value=at(event);
  if(current.kind==='seek')onSeek(value);
  else if(current.kind==='start')onRange({start:Math.min(value,end-MIN_LENGTH),end});
  else if(current.kind==='end')onRange({start,end:Math.max(value,start+MIN_LENGTH)});
 };
 const up=()=>{const current=drag.current;drag.current=null;if(current&&current.kind!=='seek')onRangeDone?.();};
 const key=(kind,event)=>{
  const step=event.shiftKey?1:0.1;let value=kind==='start'?start:end;
  if(event.key==='ArrowLeft')value-=step;else if(event.key==='ArrowRight')value+=step;else return;
  event.preventDefault();event.stopPropagation();
  if(kind==='start')onRange({start:Math.max(0,Math.min(value,end-MIN_LENGTH)),end});else onRange({start,end:Math.min(length,Math.max(value,start+MIN_LENGTH))});
  onRangeDone?.();
 };
 const pct=value=>(length?value/length*100:0)+'%',from=length?start/length:0,to=length?end/length:1;
 return html`<div class="timeline" ref=${box} role="group" aria-label=${t('editor.timeline')} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up}>
  <div class="marks num" aria-hidden="true">${marks(length).map(value=>html`<span key=${value}>${clock(value)}</span>`)}</div>
  <div class="strip" onPointerDown=${event=>down('seek',event)}>
   ${frames.map(frame=>html`<span class="frame" key=${frame.time}><img src=${frame.url} alt="" draggable="false"/></span>`)}
   <span class="dim" style=${{left:0,width:pct(start)}}></span><span class="dim" style=${{left:pct(end),right:0}}></span>
  </div>
  <div class="wave-row" onPointerDown=${event=>down('seek',event)}><${Wave} peaks=${peaks} width=${width} from=${from} to=${to}/></div>
  <div class="range" style=${{left:pct(start),width:`calc(${pct(end-start)})`}} aria-hidden="true"></div>
  <button type="button" class="handle" style=${{left:`clamp(0px, calc(${pct(start)} - 7px), calc(100% - 14px))`}} aria-label=${t('editor.start')+' '+clock(start)} onPointerDown=${event=>down('start',event)} onKeyDown=${event=>key('start',event)}><span></span></button>
  <button type="button" class="handle" style=${{left:`clamp(0px, calc(${pct(end)} - 7px), calc(100% - 14px))`}} aria-label=${t('editor.end')+' '+clock(end)} onPointerDown=${event=>down('end',event)} onKeyDown=${event=>key('end',event)}><span></span></button>
  <span class="playhead" style=${{left:`calc(${pct(time)} - 1px)`}} onPointerDown=${event=>down('seek',event)}></span>
 </div>`;
}
