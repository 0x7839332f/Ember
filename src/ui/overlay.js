// Fills the in-game notice from the address the main process opens it with:
// #{"title":…,"sub":…,"lang":…}. No bridge, no network, nothing to click.
(function(){
 'use strict';
 let data={};
 try{data=JSON.parse(decodeURIComponent(location.hash.slice(1))||'{}');}catch{}
 const text=value=>typeof value==='string'?value.slice(0,120):'';
 document.documentElement.lang=data.lang==='en'?'en':'tr';
 const notice=document.querySelector('.notice');
 notice.querySelector('.title').textContent=text(data.title);
 notice.querySelector('.sub').textContent=text(data.sub);
 const ticks=notice.querySelector('.ticks'),count=60,step=308/count,ns='http://www.w3.org/2000/svg';
 for(let i=0;i<count;i++){const bar=document.createElementNS(ns,'rect');bar.setAttribute('x',(i*step+(step-2)/2).toFixed(2));bar.setAttribute('y','0');bar.setAttribute('width','2');bar.setAttribute('height','8');bar.setAttribute('rx','1');bar.setAttribute('fill','#f25c2e');ticks.append(bar);}
 notice.hidden=false;
 const stay=Math.max(1000,Math.min(8000,Number(data.ms)||3000));
 setTimeout(()=>notice.classList.add('out'),stay);
})();
