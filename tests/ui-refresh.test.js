const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process');
const src=path.join(__dirname,'../src');

// Loads the real built renderer with a fake preload bridge, so the refreshed layout is
// exercised together with every existing UI module.
const bridge=language=>`(()=>{const now=Date.now();const games=['Team Fortress 2','Minecraft','Team Fortress 2','Quake Live'];
 const clips=games.map((game,i)=>({id:'C:/v/'+i+'.mkv',file:'C:/v/'+i+'.mkv',fileName:'Klip-'+i+'.mkv',name:'Clip '+i,game,mtime:now-(i===3?40*86400e3:i*3600e3),size:(500+i)*1048576,seconds:60+i,resolution:'1920x1080',fps:60,tracks:2,audio:[{index:0,name:'tf_win64.exe'},{index:1,name:'Mikrofon'}],codec:'h264',videoUrl:'',thumbnail:'',thumb:0,day:'today',clock:'20:0'+i,displayName:'',favorite:false,tags:i===0?['airshot']:[]}));
 window.calls=[];let listener=null;window.pushState=s=>listener&&listener(s);
 window.klip={onState:f=>{listener=f;return()=>{};},call:async(name,arg)=>{window.calls.push(name);switch(name){
  case 'init':return{engineRecovery:{},focus:{game:'Team Fortress 2',isGame:true},captureSource:'game',settings:{mode:'auto',duration:120,resolution:'1920x1080',fps:'60',customFps:90,qualityMode:'bitrate',videoBitrate:100,codec:'h264',storage:'ram',stretch:true,cursor:true,hotkey:'F8',sound:false,notificationVolume:75,notificationSound:'ember',launch:true,language:'${language}',autoBuffer:true,autoAudio:true,folder:'C:/Videos/Ember',showCaptureHealth:true},clips:[],recovery:null,recordingHealth:{state:'healthy',verification:'delivery',method:'window'},projectTransfers:[]};
  case 'library':return clips;
  case 'storage-info':return{folder:'C:/Videos/Ember',root:'C:/',freeBytes:412*1073741824,totalBytes:1000*1073741824,clipsBytes:2*1073741824,cacheBytes:3*1073741824};
  case 'editor-audio-waveform':return{id:arg.id,index:arg.index,seconds:60,peaks:Array.from({length:arg.bins},(_,i)=>(i%10)/10)};
  case 'editor-timeline':return{id:arg.id,seconds:60,frames:Array.from({length:12},(_,i)=>({time:i*5,url:'icon.png'}))};
  case 'clip-metadata':return{clips:clips.map(c=>arg.ids.includes(c.id)?{...c,tags:[...new Set([...c.tags,...(arg.patch.addTags||[])])]}:c)};
  case 'delete':return{clips:clips.filter(c=>!arg.ids.includes(c.id)),deleted:arg.ids,failed:[]};
  case 'settings':return arg;default:return{};}}};})();`;

async function run(t,language,inspect,width=1280,height=800){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'ember-ui-refresh-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 for(const f of ['i18n.js','lucide.js','logo.js','icon.png'])await fs.copyFile(path.join(src,f),path.join(dir,f));
 let html=await fs.readFile(path.join(src,'index.html'),'utf8');html=html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/,'').replace('<head>','<head><script>'+bridge(language)+'</script>');
 await fs.writeFile(path.join(dir,'index.html'),html);const resultFile=path.join(dir,'out.json'),script=path.join(dir,'electron.js');
 await fs.writeFile(script,`const {app,BrowserWindow}=require('electron'),fs=require('node:fs');app.setPath('userData',${JSON.stringify(path.join(dir,'profile'))});app.disableHardwareAcceleration();app.whenReady().then(async()=>{let w;try{w=new BrowserWindow({show:false,width:${width},height:${height},useContentSize:true,webPreferences:{offscreen:true,sandbox:true,contextIsolation:false}});await w.loadFile(${JSON.stringify(path.join(dir,'index.html'))});fs.writeFileSync(${JSON.stringify(resultFile)},JSON.stringify(await w.webContents.executeJavaScript(${JSON.stringify(inspect)},true)));}catch(e){fs.writeFileSync(${JSON.stringify(resultFile)},JSON.stringify({error:e.stack}));}finally{w?.destroy();app.quit();}});`);
 const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;const child=spawnSync(require('electron'),[script],{env,windowsHide:true,encoding:'utf8',timeout:30000});assert.equal(child.status,0,child.stderr);
 const out=JSON.parse(await fs.readFile(resultFile));assert(!out.error,out.error);return out;
}
const settle=`const $=id=>document.getElementById(id),wait=ms=>new Promise(r=>setTimeout(r,ms));const until=async f=>{const end=Date.now()+5000;while(!f()&&Date.now()<end)await wait(30);return f();};await until(()=>document.documentElement.dataset.nativeReady==='true'&&document.querySelector('.sk-card'));await wait(150);`;

test('refreshed shell keeps existing controls, shows storage and the latest clip',async t=>{
 const out=await run(t,'tr',`(async()=>{${settle}
  window.pushState({running:true,buffered:60,captureHealth:{storage:'ram',liveBytes:1e9,limitBytes:2e9,outputActive:true},recordingHealth:{state:'healthy',verification:'delivery',method:'window'},focus:{game:'Team Fortress 2',isGame:true}});await wait(80);
  const capsule=$('sk-capsule'),o={};
  o.capsule=['sk-recording-health','sk-ring','sk-buffer-time','sk-capture-summary'].map(id=>!!capsule.querySelector('#'+id));
  o.actions=['sk-buffer-toggle','sk-save'].map(id=>$('sk-top-actions').contains($(id)));
  o.dockHidden=getComputedStyle(document.querySelector('.sk-dock')).display==='none';
  o.ring=document.querySelector('#sk-ring .fg').getAttribute('stroke-dashoffset');
  o.game=$('sk-capsule-game').textContent.replace(/\\s+/g,' ').trim();
  await until(()=>/412/.test($('sk-statusbar').textContent));o.status=$('sk-statusbar').textContent.replace(/\\s+/g,' ');
  o.featured=$('sk-featured')?.querySelector('h2')?.textContent;o.featuredFirst=$('sk-library-body').firstElementChild?.id;
  o.stats=$('sk-library-stats').textContent;o.avatars=document.querySelectorAll('#sk-game-folders .sk-avatar').length;
  const card=document.querySelector('.sk-card[data-clip-id]');o.tag=card.querySelector('.sk-game-tag')?.textContent;o.cardActions=card.querySelectorAll('.sk-card-actions button').length;o.size=card.querySelector('.sk-card-size')?.textContent;
  window.pushState({clips:window.__clips||undefined});await wait(50);o.noDuplicateActions=[...document.querySelectorAll('.sk-card')].every(c=>c.querySelectorAll('.sk-card-actions').length===1);
  o.saveLabel=$('sk-save-label').textContent;o.stopLabel=$('sk-buffer-toggle').textContent.trim();
  card.querySelector('.sk-card-actions button').click();await until(()=>!$('sk-page-viewer').hidden&&document.querySelector('.sk-viewer-side .sk-kv'));
  await until(()=>document.querySelectorAll('.sk-bars b').length>0);
  o.viewer={title:$('sk-viewer-title').textContent,rows:document.querySelectorAll('.sk-viewer-side .sk-kv dt').length,tracks:document.querySelectorAll('.sk-vtrack').length,bars:document.querySelectorAll('.sk-bars b').length,crumbs:$('sk-viewer-crumbs').textContent};
  const nav=document.querySelectorAll('.sk-viewer-nav button');o.prevDisabled=nav[0].disabled;nav[1].click();await wait(120);o.nextTitle=$('sk-viewer-title').textContent;
  o.overflow=document.documentElement.scrollWidth>document.documentElement.clientWidth;
  return o;})()`);
 assert.deepEqual(out.capsule,[true,true,true,true]);assert.deepEqual(out.actions,[true,true]);assert.equal(out.dockHidden,true);
 assert.equal(Number(out.ring)<56.55,true,'ring shows buffer progress');assert.match(out.game,/Team Fortress 2s*· Pencere yakalama/);
 assert.match(out.status,/412 GB boş/);assert.match(out.status,/Önizleme önbelleği 3,0 GB/);assert.match(out.status,/RAM tamponu/);
 assert.equal(out.featured,'Clip 0');assert.equal(out.featuredFirst,'sk-featured');assert.match(out.stats,/^4 klip · /);assert(out.avatars>=4);
 assert.equal(out.tag,'Team Fortress 2');assert.equal(out.cardActions,4);assert.match(out.size,/MB/);assert.equal(out.noDuplicateActions,true);
 assert.equal(out.saveLabel,'Klip Al');assert.match(out.stopLabel,/Durdur/);
 assert.equal(out.viewer.title,'Clip 0');assert.equal(out.viewer.rows,6);assert.equal(out.viewer.tracks,2);assert(out.viewer.bars>0);assert.match(out.viewer.crumbs,/Kliplerim \/ Team Fortress 2/);
 assert.equal(out.prevDisabled,true);assert.equal(out.nextTitle,'Clip 1');assert.equal(out.overflow,false);
});

test('refreshed layout stays translatable and fits the minimum window',async t=>{
 const out=await run(t,'en',`(async()=>{${settle}await wait(100);return{save:$('sk-save-label').textContent,stats:$('sk-library-stats').textContent,featured:$('sk-featured')?.querySelector('.sk-eyebrow')?.textContent,overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,capsuleRight:$('sk-capsule').getBoundingClientRect().right,actionsLeft:$('sk-top-actions').getBoundingClientRect().left};})()`,850,650);
 assert.notEqual(out.save,'Klip al');assert.match(out.save,/Clip/i);assert.match(out.stats,/clips? · /);assert.match(out.featured,/Latest clip/);
 assert.equal(out.overflow,false);assert(out.capsuleRight<=out.actionsLeft+1,'capsule never overlaps the save button');
});

test('settings are grouped into categories by their controls, searchable and reachable by shortcut',async t=>{
 const out=await run(t,'tr',`(async()=>{${settle}
  document.dispatchEvent(new KeyboardEvent('keydown',{key:',',ctrlKey:true,bubbles:true}));await until(()=>!$('sk-page-settings').hidden);await wait(120);
  const paneOf=sel=>document.querySelector('#sk-page-settings '+sel)?.closest('.sk-set-pane')?.id;
  const o={settingsOpen:!$('sk-page-settings').hidden,
   placement:{mode:paneOf('[data-setting=mode]'),display:paneOf('#sk-display-settings'),resolution:paneOf('[data-setting=resolution]'),hotkey:paneOf('#sk-hotkey'),shortcuts:paneOf('#sk-open-shortcuts'),language:paneOf('[data-setting=language]'),health:paneOf('#sk-health-enabled'),update:paneOf('.sk-update-card'),audio:paneOf('[data-setting=autoAudio]'),recovery:paneOf('#sk-recovery-panel')},
   oldTabsHidden:getComputedStyle(document.querySelector('#sk-page-settings [role=tablist]:not(.sk-set-nav)')).display==='none',
   categories:[...document.querySelectorAll('.sk-set-nav button:not([hidden]) span')].map(s=>s.textContent)};
  $('sk-set-tab-quality').click();o.qualityVisible=!$('sk-set-pane-quality').hidden&&$('sk-set-pane-record').hidden;
  $('sk-settings-updates-tab').click();await wait(30);o.legacyTabMapsToUpdates=!$('sk-set-pane-updates').hidden;
  const q=document.querySelector('.sk-set-search input');q.value='FPS';q.dispatchEvent(new Event('input'));o.searchQuality=!$('sk-set-pane-quality').hidden;o.searchHidesUpdates=$('sk-set-pane-updates').hidden;
  q.value='zzzz-yok';q.dispatchEvent(new Event('input'));o.empty=document.querySelector('.sk-set-empty')?.textContent;
  const rail=document.querySelector('.sk-sidebar'),top=document.querySelector('.sk-topbar'),main=document.querySelector('.sk-main'),ms=getComputedStyle(main);
  o.wordmarkOnly=!document.querySelector('.sk-rail-logo')&&getComputedStyle(document.querySelector('.sk-brand svg')||document.body).display!=='block'||!document.querySelector('.sk-brand svg');
  o.topbarSpansRail=top.getBoundingClientRect().left<=1;o.noRules=getComputedStyle(top).borderBottomWidth==='0px'&&getComputedStyle(rail).borderRightWidth==='0px';
  o.panelCorner=parseFloat(ms.borderTopLeftRadius)>0&&ms.borderTopWidth!=='0px'&&ms.borderLeftWidth!=='0px';
  o.settingsBelowTrash=$('sk-tab-settings').getBoundingClientRect().top-$('sk-tab-trash').getBoundingClientRect().bottom<40;
  return o;})()`);
 assert.equal(out.settingsOpen,true);assert.equal(out.oldTabsHidden,true);
 assert.deepEqual(out.placement,{mode:'sk-set-pane-record',display:'sk-set-pane-record',resolution:'sk-set-pane-quality',hotkey:'sk-set-pane-keys',shortcuts:'sk-set-pane-keys',language:'sk-set-pane-general',health:'sk-set-pane-status',update:'sk-set-pane-updates',audio:'sk-set-pane-audio',recovery:'sk-set-pane-record'});
 assert.deepEqual(out.categories,['Kayıt','Kalite','Ses','Kısayollar ve Bildirim','Genel','Durum','Güncellemeler']);
 assert.equal(out.qualityVisible,true);assert.equal(out.legacyTabMapsToUpdates,true);assert.equal(out.searchQuality,true);assert.equal(out.searchHidesUpdates,true);assert.match(out.empty,/Eşleşen ayar/);
 assert.equal(out.wordmarkOnly,true);assert.equal(out.topbarSpansRail,true);assert.equal(out.noRules,true);assert.equal(out.panelCorner,true);assert.equal(out.settingsBelowTrash,true);
});

test('selection mode toggles by clicking cards and totals the selected size; hover scrubs cached frames',async t=>{
 const out=await run(t,'tr',`(async()=>{${settle}
  const cards=[...document.querySelectorAll('.sk-card[data-clip-id]')],o={};
  cards[0].querySelector('.sk-select-check').click();await wait(60);
  cards[1].querySelector('.sk-card-open').click();await wait(80);
  o.stayedInLibrary=!$('sk-page-clips').hidden;o.selected=[...document.querySelectorAll('.sk-select-check[aria-checked=true]')].length;
  o.size=$('sk-selection-size').textContent;o.selecting=document.getElementById('sunset-klip-organized').classList.contains('sk-selecting');
  cards[1].querySelector('.sk-card-open').click();await wait(80);o.afterToggle=[...document.querySelectorAll('.sk-select-check[aria-checked=true]')].length;
  cards[0].querySelector('.sk-select-check').click();await wait(80);o.cleared=!document.getElementById('sunset-klip-organized').classList.contains('sk-selecting');
  const card=document.querySelector('.sk-card[data-clip-id]'),thumb=card.querySelector('.sk-thumb'),r=thumb.getBoundingClientRect();
  const move=x=>thumb.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:x,clientY:r.top+r.height/2,pointerType:'mouse'}));
  move(r.left+5);await until(()=>window.calls.includes('editor-timeline'));await wait(80);move(r.left+r.width*0.75);await wait(40);
  const layer=card.querySelector('.sk-scrub');o.scrub={visible:card.classList.contains('sk-scrubbing'),bar:layer?.querySelector('.sk-scrub-bar i')?.style.width,time:layer?.querySelector('.sk-scrub-time')?.textContent,img:layer?.querySelector('img')?.dataset.index};
  o.timelineCalls=window.calls.filter(c=>c==='editor-timeline').length;move(r.left+r.width*0.2);await wait(30);o.timelineCallsAfter=window.calls.filter(c=>c==='editor-timeline').length;
  return o;})()`);
 assert.equal(out.stayedInLibrary,true,'a card click in selection mode does not open the clip');assert.equal(out.selected,2);assert.match(out.size,/· 1,0 GB|· 1001 MB|· 1,0/);assert.equal(out.selecting,true);
 assert.equal(out.afterToggle,1);assert.equal(out.cleared,true);
 assert.equal(out.scrub.visible,true);assert.equal(out.scrub.bar,'75%');assert.equal(out.scrub.time,'0:45');assert.equal(out.scrub.img,'8');
 assert.equal(out.timelineCalls,1);assert.equal(out.timelineCallsAfter,1,'frames are fetched once per clip');
});

test('English UI has no leftover Turkish text outside clip data and the language name',async t=>{
 const out=await run(t,'en',`(async()=>{${settle}await wait(200);
  const tr=/[çğıöşüÇĞİÖŞÜ]/,found=new Set(),skip='script,style,[data-clip-id],#sk-featured,.sk-viewer-side dd,.sk-chips,#sk-library-body h2,option,.sk-folder';
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let node;
  while(node=walker.nextNode()){const p=node.parentElement;if(!p||p.closest(skip))continue;const text=node.textContent.trim();if(tr.test(text))found.add(text);}
  for(const el of document.querySelectorAll('[aria-label],[title],[placeholder],[data-tooltip]')){if(el.closest(skip))continue;for(const a of ['aria-label','title','placeholder','data-tooltip']){const v=el.getAttribute(a);if(v&&tr.test(v))found.add('@'+v);}}
  return [...found];})()`);
 assert.deepEqual(out,[]);
});

test('bulk tags, select all, playback speed, frame step, storage cleanup and Discord export options',async t=>{
 const out=await run(t,'tr',`(async()=>{${settle}
  const o={};document.dispatchEvent(new KeyboardEvent('keydown',{key:'a',ctrlKey:true,bubbles:true}));await wait(80);
  o.selectAll=[...document.querySelectorAll('.sk-select-check[aria-checked=true]')].length;
  $('sk-bulk-tag').click();await wait(30);const input=document.querySelector('#sk-bulk-tag-panel input');input.value='turnuva, airshot';
  window.calls.length=0;document.querySelector('#sk-bulk-tag-panel .sk-grad').click();await until(()=>window.calls.includes('clip-metadata'));await wait(60);
  o.tagCall=window.calls.includes('clip-metadata');o.toast=$('sk-toast-text').textContent;
  document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));await wait(40);
  const speed=$('sk-speed'),video=$('sk-video');o.speed0=speed.textContent;speed.click();speed.click();o.speed1=speed.textContent;o.rate=video.playbackRate;
  document.querySelector('.sk-card .sk-card-actions button').click();await until(()=>!$('sk-page-viewer').hidden);
  Object.defineProperty(video,'duration',{configurable:true,get:()=>60});video.currentTime=1;
  document.dispatchEvent(new KeyboardEvent('keydown',{key:'.',bubbles:true}));o.stepped=Math.round((video.currentTime-1)*600)/10;o.paused=video.paused;
  $('sk-tab-settings').click();await wait(60);$('sk-set-tab-general')?.click();await wait(40);
  o.cleanup=$('sk-cleanup-summary').textContent;const button=$('sk-storage-cleanup').querySelector('button');button.click();o.armed=button.textContent;window.calls.length=0;button.click();await until(()=>window.calls.includes('delete'));await wait(60);
  o.deleted=window.calls.includes('delete');o.after=$('sk-cleanup-summary').textContent;
  o.exportOptions=[...$('sk-export-mode').options].map(x=>x.value);
  return o;})()`);
 assert.equal(out.selectAll,4);assert.equal(out.tagCall,true);assert.match(out.toast,/klibe etiket eklendi/);
 assert.equal(out.speed0,'1×');assert.equal(out.speed1,'2×');assert.equal(out.rate,2);
 assert.equal(out.stepped,1,'one frame at 60 FPS');assert.equal(out.paused,true);
 assert.match(out.cleanup,/^1 klip · /);assert.match(out.armed,/Onayla/);assert.equal(out.deleted,true);assert.match(out.after,/klip yok/);
 assert.deepEqual(out.exportOptions,['fast','precise','share:10','share:50','share:500']);
});
