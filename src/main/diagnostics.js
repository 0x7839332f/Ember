'use strict';
// The local performance journal and the memory-pressure warning. Nothing here
// leaves the computer.
const path=require('node:path');
const {translate}=require('../i18n');
const {PerformanceJournal,performanceSample}=require('../performance-journal');
const {MemoryPressureWatch}=require('../memory-pressure');

const GPU_WARNING='Ekran kartı belleği doluyor: {name} {gb} GB kullanıyor. Discord ekran paylaşımı açıkken tam ekran oyun buna yol açabilir; paylaşımı durdurmak veya oyunu pencereye almak belleği geri verir.';
const MEMORY_WARNING='Bellek doluyor: {name} {gb} GB kullanıyor. Bilgisayar bu yüzden yavaşlayabilir.';

function create(ctx){
 const {app}=ctx;
 ctx.performanceJournal=new PerformanceJournal({directory:path.join(app.getPath('userData'),'diagnostics'),version:app.getVersion(),collect:()=>{
  const win=ctx.win,row=performanceSample({metrics:app.getAppMetrics(),capture:ctx.capture,state:ctx.state,visible:!!win&&!win.isDestroyed()&&win.isVisible(),minimized:!!win&&!win.isDestroyed()&&win.isMinimized(),saving:ctx.saving,operations:ctx.operations.size});
  ctx.memoryPressure.observe(row).catch(()=>{});
  return row;
 }});
 // Names the program that is exhausting memory, once, when the whole computer is about to slow down.
 ctx.memoryPressure=new MemoryPressureWatch({onEvent:(name,detail)=>ctx.performanceJournal.event(name,detail),onAlert:culprit=>{
  const text=translate(culprit.kind==='gpu'?GPU_WARNING:MEMORY_WARNING,ctx.state.language).replace('{name}',culprit.name).replace('{gb}',String(culprit.gigabytes));
  ctx.status(text);try{ctx.tray?.displayBalloon({title:'Ember',content:text,iconType:'warning'});}catch{}
 }});
}

module.exports={create};
