// Fills the start-up card from the address the main process opens it with:
// #{"label":…,"version":…,"lang":…}. The ticks fill while the window loads;
// the card is closed the moment the main window is ready.
(function(){
 'use strict';
 let data={};
 try{data=JSON.parse(decodeURIComponent(location.hash.slice(1))||'{}');}catch{}
 const text=value=>typeof value==='string'?value.slice(0,80):'';
 document.documentElement.lang=data.lang==='en'?'en':'tr';
 document.querySelector('.label').textContent=text(data.label);
 document.querySelector('.version').textContent=text(data.version);
 const ticks=document.querySelector('.ticks'),count=60,width=376,height=22,step=width/count,ns='http://www.w3.org/2000/svg',bars=[];
 for(let i=0;i<count;i++){const bar=document.createElementNS(ns,'rect');bar.setAttribute('x',(i*step+(step-2.6)/2).toFixed(2));bar.setAttribute('width','2.6');bar.setAttribute('rx','1');ticks.append(bar);bars.push(bar);}
 const paint=lit=>{bars.forEach((bar,i)=>{const on=i<lit;bar.setAttribute('y',on?0:(height*.28).toFixed(2));bar.setAttribute('height',on?height:(height*.44).toFixed(2));bar.setAttribute('fill',on?'#f25c2e':'#434741');});ticks.setAttribute('aria-valuenow',String(Math.round(lit/count*100)));};
 // Loading has no real percentage, so the ticks ease towards nine tenths and wait there.
 const started=performance.now();
 const step2=()=>{const t=(performance.now()-started)/1000;paint(Math.round(count*.9*(1-Math.exp(-t*1.4))));if(t<8)requestAnimationFrame(step2);};
 paint(0);requestAnimationFrame(step2);
})();
