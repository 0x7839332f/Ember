// A stand-in for the main process so the new interface can be looked at in a
// plain browser. Query: ?clips=N (generated clips), ?empty, ?stopped, ?lang=en,
// ?select=3 (pre-select), ?menu (open the menu on the second clip),
// ?settings=recording|audio|general|advanced, ?welcome (first start),
// ?notices (the six notices), ?bad=stalled|suspended, ?lowdisk, ?update=status,
// ?updatewin (opens the update window in that status).
(function(){
'use strict';
const query=new URLSearchParams(location.search);
const C={ember:'#f25c2e'};
let uid=0;
// The drawn game frames from the design canvas, as standalone SVG images.
function scene(k,v=0){
 const r=i=>((Math.sin((v+1)*37.7+i*91.3)+1)/2);let s='';
 const R=(x,y,w,h,f,o='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${o}/>`,P=(d,f,o='')=>`<path d="${d}" fill="${f}" ${o}/>`;
 const cross=(c='#fff')=>`<path d="M160 84v4M160 92v4M154 90h4M162 90h4" stroke="${c}" stroke-width="1.4" opacity=".85"/>`;
 if(k==='tf'){const sky=['#b9c7c4','#d8bd94','#8fa6b4'][v%3];s=R(0,0,320,180,sky)+P(`M0 ${84+r(1)*10}L38 ${60+r(2)*12}h40l22 26 34-34h30l26 38 44-18 32 12 54-24v110H0Z`,'#a9714c')+P('M0 104l70-10 90 8 80-10 80 10v78H0Z','#c49a68')+P(`M${190+r(3)*20} 46l58-14 52 12v84h-110Z`,'#7d4a37')+P(`M${190+r(3)*20} 46l58-14v96h-58Z`,'#94573f')+R(226,74,18,26,'#3b2a25')+R(262,66,22,16,'#e2c48e')+P('M0 124l320-12v68H0Z','#8d6a48')+P('M0 180l116-58h70l134 58Z','#a07b55')+`<path d="M196 178C188 150 176 ${118-r(4)*14} 166 ${98-r(5)*20}" stroke="#ece5da" stroke-width="7" fill="none" opacity=".75" stroke-linecap="round"/><circle cx="166" cy="${96-r(5)*20}" r="7" fill="#ffb25c"/>`+P('M212 180l14-32 30-12 26 8 12 36Z','#4b4a45')+P('M226 148l-30-20 6-7 36 18Z','#66655e')+cross();}
 if(k==='ql'){const g=['#56392c','#2f3f4c','#4d4430'][v%3],h=['#8a5237','#48667c','#7d6c44'][v%3];s=R(0,0,320,180,'#17181a')+P('M0 0h320L206 62h-92Z','#24262a')+P('M0 180h320L206 116h-92Z','#3a3836')+P('M0 0l114 62v54L0 180Z',g)+P('M320 0l-114 62v54l114 64Z',h)+R(114,62,92,54,'#0f1216')+R(134,72,52,44,['#c9622e','#5da7d6','#d4b14f'][v%3],'opacity=".8"')+R(146,82,28,34,'#1a1512')+P('M30 60l40 12v44l-40 14Z','#121314','opacity=".55"')+P('M250 72l40-12v70l-40-14Z','#121314','opacity=".45"')+P('M40 40l60 16v4L40 46Z','#e9dcc4','opacity=".5"')+`<path d="M190 170L${160+r(1)*8} ${92-r(2)*6}" stroke="#9fe0ff" stroke-width="2.4" opacity=".9"/>`+P('M186 180l8-26 34-10 30 36Z','#5b5e63')+cross('#ffe27a');}
 if(k==='mc'){s=R(0,0,320,180,['#8fbdea','#e0a27a','#28324e'][v%3]);const top=['#6fa04a','#76964a','#3f6247'][v%3],dirt=['#7b5a3f','#76503a','#443832'][v%3];for(let x=0;x<16;x++){const y=70+Math.round((Math.sin(x*.55+v*2)+Math.sin(x*.23+v))*1.4)*10;s+=R(x*20,y,20,10,top)+R(x*20,y+10,20,120,dirt);if((x*7+v*3)%5===0)s+=R(x*20+6,y-30,8,30,'#5c4330')+R(x*20-10,y-50,40,26,x%2?'#3f7a3c':'#4b8a45');}s+=P('M0 180l0-34 320 0 0 34Z',top,'opacity=".9"')+R(208,58,50,40,'#9a7a50')+R(200,46,66,12,'#5d4632')+R(226,74,14,24,'#3b2a1e')+R(236,130,40,50,'#c99a72')+cross();}
 if(k==='cs'){const w=['#cdb185','#b9a07c','#d3bd98'][v%3];s=R(0,0,320,180,'#a9c3d2')+P('M0 0h96v128L0 158Z',w)+P('M320 0h-92v128l92 30Z','#b0946b')+R(96,34,132,90,'#c3a67a')+P('M130 124V76a32 28 0 0 1 64 0v48Z','#5b4a38')+P('M138 124V80a24 22 0 0 1 48 0v44Z','#8fa9b4')+P('M0 158l96-34h132l92 34v22H0Z','#a78d66')+R(236,96,38,34,'#7a5f3e')+R(240,100,30,26,'#8b6e49')+R(24,74,30,40,'#6f8a86')+R(152+r(1)*10,100,8,22,'#2f3336')+P('M196 180l10-30 60-14 22 44Z','#33373a')+P('M206 150l-36-26 4-5 44 20Z','#494f53')+cross('#7dff9a');}
 if(k==='sz'){s=R(0,0,320,180,'#d9dde1');for(let i=0;i<17;i++)s+=R(i*20,0,1,180,'#c6ccd2')+(i<10?R(0,i*20,320,1,'#c6ccd2'):'');s+=R(20,60,220,20,'#8d97a3')+R(220,60,20,100,'#8d97a3')+R(100,20,20,60,'#8d97a3')+R(140,100,80,20,'#8d97a3');for(let i=0;i<8;i++)s+=`<circle cx="${34+i*26}" cy="70" r="6" fill="${['#e4574c','#4a86d8','#67b26a'][(i+v)%3]}"/>`;s+=R(236,136,44,32,'#4c5a6b')+R(90,90,40,40,'#4c5a6b')+R(98,98,24,24,'#ffd166');}
 if(k==='ms'){s=R(0,0,320,180,'#2d4a57')+P('M0 180L120 40l70 80 40-44 90 104Z','#21363f')+R(40,28,170,112,'#eceff0','rx="4"')+R(40,28,170,14,'#cfd6d8','rx="4"')+R(52,54,60,8,'#7a8a90')+R(52,70,140,5,'#b5c0c4')+R(52,82,120,5,'#b5c0c4')+R(52,94,132,5,'#b5c0c4')+R(170,64,120,82,'#1d2427','rx="4"')+R(182,80,60,5,'#7fb2a0')+R(182,92,84,5,'#8d9aa0')+R(182,104,48,5,'#d29b6a')+R(0,170,320,10,'#15232a');}
 const flip=v===1&&k!=='sz'?'<g transform="translate(320 0) scale(-1 1)">':'<g>';
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">${flip}${s}</g></svg>`);
}
const NAMES={tf:'Team Fortress 2',ql:'Quake Live',cs:'Counter-Strike 2',mc:'Minecraft',sz:'shapez 2',ms:'Masaüstü'};
const at=(daysAgo,clock)=>{const [h,m]=clock.split(':').map(Number),d=new Date();d.setDate(d.getDate()-daysAgo);d.setHours(h,m,0,0);return d.getTime();};
// The clips shown on the approved design canvas.
const DESIGN=[['tf',0,'Havada çifte vuruş',0,'21:10',120,0,1],['tf',1,'Son saniye savunması',0,'20:42',90],['ql',0,'Köprüde üç kişi',0,'19:05',60,1],
 ['cs',0,'B bölgesinde tek başına',1,'23:18',120],['mc',0,'Köy baskını',1,'22:40',120,1],['tf',2,'Uzun atlayış denemesi',1,'18:12',45],
 ['ql',1,'Ray serisi',3,'21:30',60],['sz',0,'Fabrika çalıştı',3,'17:02',30],['mc',2,'Gece madeni',4,'23:50',120],
 ['tf',2,'Merdivende sürpriz',0,'18:20',60],['cs',1,'Duman arkası',0,'17:48',120],['ql',2,'Son can',1,'17:30',60],['cs',2,'Eko turu',1,'16:05',90],['tf',1,'Yük arabası',4,'20:15',120],['ms',0,'Masaüstü kaydı',4,'12:30',30]];
// Every mock clip plays the sample from the preview server's media folder.
const AUDIO=[{index:0,name:'Oyun',codec:'aac'},{index:1,name:'Discord',codec:'aac'},{index:2,name:'Mikrofon',codec:'aac'},{index:3,name:'Tarayıcı',codec:'aac'}];
function clip(k,v,name,mtime,seconds,favorite=false){const id='mock-'+(++uid);return{id,file:'C:\\Klipler\\'+NAMES[k]+'\\'+name+'.mp4',name,displayName:'',game:NAMES[k],mtime,seconds:90,size:Math.round(90*13e6),resolution:'1920x1080',fps:60,tracks:4,separateAudio:true,audio:AUDIO,previewUrl:'/media/sample.mp4',favorite,tags:[],thumbnail:scene(k,v)};}
function generate(count){
 const keys=Object.keys(NAMES),words=['Çifte vuruş','Son saniye','Köprü','Kurtarış','Ray serisi','Uzun atlayış','Baskın','Eko turu','Duman','Merdiven'],out=[];
 for(let i=0;i<count;i++){const k=keys[i%keys.length];out.push(clip(k,i%3,words[i%words.length]+' '+(i+1),Date.now()-i*3.7*3600e3,30+(i*37)%150,i%9===0));}
 return out;
}
let clips=query.has('empty')?[]:query.has('clips')?generate(Number(query.get('clips'))||1000):DESIGN.slice(0,query.has('wide')?15:9).map(([k,v,name,days,clock,seconds,fav])=>clip(k,v,name,at(days,clock),seconds,!!fav));
let trash=[],running=!query.has('stopped'),started=Date.now()-84000,saving=false;
// Settings as the main process sends them; quality and storage as on the user's PC.
const settings={language:query.get('lang')==='en'?'en':'tr',mode:'auto',duration:120,resolution:'1920x1080',fps:'60',customFps:90,codec:'h264',storage:'ram',stretch:true,holdFrame:true,cursor:true,hotkey:'F8',sound:true,launch:true,autoBuffer:true,autoAudio:true,
 folder:'C:\\Users\\Oyuncu\\Videos\\Ember',audioEnabled:{},targetExe:'',launchMinimized:true,qualityMode:'bitrate',videoBitrate:100,notificationVolume:75,notificationSound:'ember',showCaptureHealth:false,saveBeforeUpdate:true,
 monitorId:'',followGameMonitor:false,microphoneDevice:'default',clipOverlay:false,cleanupAge:30,autoDownload:true,welcomeDone:!query.has('welcome'),notificationCustom:{available:false,name:'',url:''}};
const LIVE=new Set(['language','launch','launchMinimized','autoBuffer','sound','notificationVolume','notificationSound','hotkey','audioEnabled','showCaptureHealth','saveBeforeUpdate','clipOverlay','cleanupAge','autoDownload','welcomeDone']);
const APPS=[{track:'app:1',id:'1',name:'Team Fortress 2',exe:'hl2.exe'},{track:'app:2',id:'2',name:'Discord',exe:'Discord.exe'}];
let levels=[{key:'hl2',enabled:true,gain:.86},{key:'discord',enabled:true,gain:.42},{key:'@microphone',enabled:true,gain:.7},{key:'chrome',enabled:false,gain:0}];
let update={status:query.get('update')||'ready',currentVersion:'1.0.0',latestVersion:'1.1.0',size:450*1024*1024,progress:query.get('update')==='downloading'?.44:1,checkedAt:new Date().toISOString(),notes:'- Kesilen klipler doğrudan Discord’a yapıştırılabiliyor.\n- Silinen klip tek tuşla geri geliyor.\n- Çok klip varken kütüphane daha hızlı açılıyor.',error:''};
let profiles=[{id:'p1',name:'Team Fortress 2',captureMethod:'game'},{id:'p2',name:'Quake Live',captureMethod:'window'}];
const health=query.get('bad')||'healthy';
const listeners=new Set();
const state=(extra={})=>({message:'',saving,running,buffered:running?Math.min(settings.duration,Math.floor((Date.now()-started)/1000)):0,focus:{game:'Team Fortress 2',isGame:true},recordingHealth:{state:health},engineRecovery:{pending:false},recovery:{count:0},...extra});
const emit=extra=>{const value=state(extra);for(const fn of listeners)fn(value);};
setInterval(()=>emit(),1000);
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const copy=value=>JSON.parse(JSON.stringify(value));
const handlers={
 init:()=>({running,buffered:state().buffered,settings,audio:APPS,focus:{game:'Team Fortress 2',isGame:true},captureSource:'game',engineRecovery:{pending:false},recovery:{count:0},recordingHealth:{state:health},clips:[]}),
 settings:patch=>{
  const next={...settings};for(const key in patch)if(key in settings&&typeof patch[key]===typeof settings[key])next[key]=patch[key];
  if(running&&Object.keys(next).some(key=>!LIVE.has(key)&&JSON.stringify(next[key])!==JSON.stringify(settings[key])))throw new Error('Kayıt ayarlarını değiştirmek için önce tamponu durdur.');
  Object.assign(settings,next);return settings;
 },
 audio:({track,enabled})=>{settings.audioEnabled={...settings.audioEnabled,[track]:enabled};return settings.audioEnabled;},
 microphones:async()=>{await wait(120);return[{id:'{0.0.1.00000000}.{a}',name:'Mikrofon (fifine Microphone)'},{id:'{0.0.1.00000000}.{b}',name:'Mikrofon (Iriun Webcam)'},{id:'{0.0.1.00000000}.{c}',name:'Mikrofon (SIMGOT EG280)'}];},
 'folder-info':()=>({folder:settings.folder,freeBytes:query.has('lowdisk')?4e9:412e9}),
 'folder-pick':()=>({folder:'D:\\Klipler',freeBytes:1.2e12}),
 'folder-open':()=>true,
 'audio-defaults':payload=>{if(payload)levels=levels.map(row=>row.key===payload.key?{...row,...('gain'in payload?{gain:payload.gain}:{}),...('enabled'in payload?{enabled:payload.enabled}:{})}:row);return levels;},
 licenses:()=>({license:'GPL-3.0-or-later',notices:'# Üçüncü taraf bildirimleri\n\nOBS Studio — GPL-2.0-or-later\nFFmpeg — LGPL/GPL\nPreact — MIT\nhtm — Apache-2.0\nHanken Grotesk — SIL Open Font License 1.1\nLucide — ISC'}),
 'update-state':()=>update,'update-check':async()=>{await wait(300);update={...update,status:'current',checkedAt:new Date().toISOString()};return update;},
 'update-download':()=>{update={...update,status:'downloading',progress:.44};emit({update});return update;},'update-cancel':()=>{update={...update,status:'available',progress:0};emit({update});return update;},'update-install':()=>update,
 'capture-displays':()=>({displays:[{id:'a',name:'a',primary:true,width:2560,height:1440,x:0,y:0},{id:'b',name:'b',primary:false,width:1920,height:1080,x:2560,y:0}],selection:{}}),
 'game-profiles':()=>({profiles,windows:[{hwnd:7,exe:'cs2.exe',title:'Counter-Strike 2',detectedName:'Counter-Strike 2'}],steamCount:12}),
 'game-profile-save':({id,hwnd,name,captureMethod})=>{if(id)profiles=profiles.map(p=>p.id===id?{...p,captureMethod}:p);else profiles=[...profiles,{id:'p'+(++uid),name,captureMethod}];return handlers['game-profiles']();},
 'game-profile-remove':({id})=>{profiles=profiles.filter(p=>p.id!==id);return handlers['game-profiles']();},
 'game-catalog-refresh':()=>handlers['game-profiles'](),
 'overlay-preview':()=>true,'capture-retry':()=>({recordingHealth:{state:'healthy'}}),'notification-sound-import':()=>null,
 'save-elsewhere':async()=>({clips:await handlers.save(),folder:'D:\\Klipler'}),
 'recover-replays':()=>({recovery:{count:0},clips}),'recovery-archive':()=>({count:0}),'engine-recovery-retry':()=>null,
 library:async()=>{await wait(60);return clips;},
 save:async()=>{if(!running)throw new Error('Önce tamponu başlat.');saving=true;emit({clipRequestCue:true,message:'Klip hazırlanıyor…'});await wait(500);saving=false;clips=[clip('tf',0,new Date().toISOString().replace(/[:.]/g,'-'),Date.now(),Math.min(120,state().buffered)),...clips];emit({message:'Klip kaydedildi'});return clips;},
 toggle:()=>{running=!running;started=Date.now();emit({message:running?'Tampon hazır':'Tampon durduruldu'});return{running};},
 'clip-metadata':({ids,patch})=>{clips=clips.map(item=>ids.includes(item.id)?{...item,...('displayName'in patch?{displayName:patch.displayName,name:patch.displayName||item.name}:{}),...('favorite'in patch?{favorite:patch.favorite}:{}),...(patch.addTags?{tags:[...new Set([...item.tags,...patch.addTags])]}:{})}:item);return{clips};},
 delete:({ids})=>{const gone=clips.filter(item=>ids.includes(item.id));trash=[...gone.map(item=>({id:'t-'+item.id,clipId:item.id,originalPath:item.file,name:item.name,game:item.game,deletedAt:new Date().toISOString(),size:item.size,thumbnail:item.thumbnail,clip:item})),...trash];clips=clips.filter(item=>!ids.includes(item.id));return{deleted:gone.map(item=>item.id),failed:[],clips};},
 'trash-list':()=>trash.map(({clip,...entry})=>entry),
 'trash-restore':({ids})=>{const back=trash.filter(entry=>ids.includes(entry.id));trash=trash.filter(entry=>!ids.includes(entry.id));clips=[...clips,...back.map(entry=>entry.clip)].sort((a,b)=>b.mtime-a.mtime);return{restored:back.map(entry=>({file:entry.originalPath})),failed:[],entries:handlers['trash-list'](),clips};},
 'trash-open':()=>null,explorer:()=>null,window:()=>null,
 'editor-audio':async({tracks})=>{await wait(150);return tracks.map(index=>({index,name:AUDIO[index].name,url:'/media/s'+index+'.flac'}));},
 'editor-audio-preferences':({action})=>action==='resolve'?{scope:'clip',mix:{tracks:[0,1,2],volumes:{0:.86,1:.42,2:.7,3:0}},presets:[]}:{},
 'editor-timeline':({id})=>{const item=clips.find(c=>c.id===id);return{id,seconds:90,frames:Array.from({length:12},(_,i)=>({time:i*7.5,url:item.thumbnail}))};},
 'editor-audio-waveform':({bins})=>({peaks:Array.from({length:bins},(_,i)=>Math.abs(Math.sin(i*.31)*Math.sin(i*.07)*.7+Math.sin(i*1.7)*.3))}),
 'export-plan':({start,end})=>({range:{start,end,duration:end-start},token:'t'}),
 import:async()=>{await wait(200);const made={...clip('tf',1,'Dışarıdan video',Date.now()-4e6,48),game:'İçe aktarılanlar'};clips=[made,...clips];return made;},
 trim:async({id,start,end,targetMB,name})=>{await wait(900);const from=clips.find(c=>c.id===id),made={...from,id:'mock-'+(++uid),name,file:'C:\\Klipler\\'+from.game+'\\'+name+'.mp4',mtime:Date.now(),seconds:end-start,size:targetMB?targetMB*0.96e6:from.size*(end-start)/from.seconds};clips=[made,...clips];return{file:made.file,clips,range:{start,end}};},
 'clip-copy':()=>({copied:true})
};
window.klip={
 async call(name,...args){if(!handlers[name])throw new Error('mock: '+name);return copy(await handlers[name](...args));},
 onState(fn){listeners.add(fn);return()=>listeners.delete(fn);}
};
// Optional states for screenshots.
addEventListener('load',()=>setTimeout(async()=>{
 const card=()=>document.querySelectorAll('.thumb');
 if(query.has('select')){const n=Number(query.get('select'))||3;for(let i=0;i<n;i++){const el=card()[i*2];el?.dispatchEvent(new MouseEvent('click',{bubbles:true,ctrlKey:true}));}}
 if(query.has('menu')){const el=card()[1];const rect=el.getBoundingClientRect();el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:rect.left+rect.width*.95,clientY:rect.top+rect.height*.55}));}
 if(query.has('hover')){card()[1]?.closest('.card').dispatchEvent(new MouseEvent('mouseenter'));}
 if(query.has('settings')){for(let i=0;i<40&&!document.querySelector('.nav .row');i++)await wait(50);document.querySelectorAll('.nav .row')[2]?.click();await wait(50);document.getElementById('set-tab-'+(query.get('settings')||'recording'))?.click();}
 if(query.has('updatewin')){const want=update.status;emit({update:{...update,status:'available',progress:0,offer:true}});await wait(100);update={...update,status:want};emit({update});}
 if(query.has('notices')){
  // The six notices of the design, one after another.
  emit({message:'Klasöre yazılamadı.',saveFailed:true});
  emit({recovery:{count:1,pending:true,live:false,manifests:[{startNs:'0',endNs:String(106e9)}]}});
 }
},700));
})();
