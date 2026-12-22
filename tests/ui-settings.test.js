// The new interface's Settings logic (src/ui/lib/settings.js) and the notices
// the action layer shows, against a fake bridge.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const ui=name=>import(pathToFileURL(path.join(__dirname,'../src/ui/lib',name)).href);

test('the interface locks exactly the settings the main process holds while recording',async()=>{
 const {LIVE,locked}=await ui('settings.js');
 const policy=fs.readFileSync(path.join(__dirname,'../src/settings-policy.js'),'utf8'),list=JSON.parse(policy.match(/livePreferences=new Set\((\[[^\]]*\])\)/)[1].replace(/'/g,'"'));
 assert.deepEqual([...LIVE].sort(),[...list].sort());
 assert.equal(locked('duration',true),true);assert.equal(locked('duration',false),false);assert.equal(locked('hotkey',true),false);assert.equal(locked('clipOverlay',true),false);
});

test('quality presets, durations and bitrates keep the values already chosen',async()=>{
 const {qualityChoice,QUALITY,durationChoices,bitrateChoices,clipBytes}=await ui('settings.js');
 assert.equal(qualityChoice({qualityMode:'quality',videoBitrate:60}),'max');
 assert.equal(qualityChoice({qualityMode:'bitrate',videoBitrate:30}),'balanced');assert.equal(qualityChoice({qualityMode:'bitrate',videoBitrate:60}),'high');
 assert.equal(qualityChoice({qualityMode:'bitrate',videoBitrate:100}),null,'a hand-set 100 Mbps is shown as set in Advanced, never changed');
 assert.deepEqual(QUALITY.max,{qualityMode:'quality'});
 assert.deepEqual(durationChoices(120),[30,60,120,180,300]);assert.deepEqual(durationChoices(90),[30,60,90,120,180,300]);assert.deepEqual(durationChoices(240),[30,60,120,180,240,300]);
 assert(bitrateChoices(100).includes(100));assert.deepEqual(bitrateChoices(77).filter(v=>v===77),[77]);
 assert.equal(clipBytes({qualityMode:'bitrate',videoBitrate:100,duration:120}),1507500000);assert.equal(clipBytes({qualityMode:'quality',duration:120}),null);
});

test('the clip key accepts F keys and combinations, never a bare letter',async()=>{
 const {acceleratorFor}=await ui('settings.js');
 assert.equal(acceleratorFor({key:'F8',code:'F8'}),'F8');assert.equal(acceleratorFor({key:'F13',code:'F13'}),'F13');
 assert.equal(acceleratorFor({key:'K',code:'KeyK',ctrlKey:true,shiftKey:true}),'Ctrl+Shift+K');
 assert.equal(acceleratorFor({key:'ş',code:'Semicolon',altKey:true}),null);
 assert.equal(acceleratorFor({key:'1',code:'Digit1',altKey:true}),'Alt+1');assert.equal(acceleratorFor({key:'1',code:'Numpad1'}),'num1');
 assert.equal(acceleratorFor({key:'k',code:'KeyK'}),null);assert.equal(acceleratorFor({key:' ',code:'Space'}),null);
 for(const key of ['Control','Shift','Escape'])assert.equal(acceleratorFor({key,code:key}),null);
});

test('low space is judged by clips that still fit, and only old non-favourites are suggested',async()=>{
 const {diskLow,oldClips,shortFolder,trackLook}=await ui('settings.js'),now=Date.UTC(2026,11,22);
 const bitrate={qualityMode:'bitrate',videoBitrate:100,duration:120};
 assert.deepEqual(diskLow(4e9,bitrate),{freeBytes:4e9,fits:2});assert.equal(diskLow(412e9,bitrate),null);assert.equal(diskLow(null,bitrate),null);
 assert.deepEqual(diskLow(4e9,{qualityMode:'quality',duration:120}),{freeBytes:4e9,fits:2});
 const day=86400000,clips=[{id:'a',mtime:now-40*day},{id:'b',mtime:now-40*day,favorite:true},{id:'c',mtime:now-2*day}];
 assert.deepEqual(oldClips(clips,30,now).map(c=>c.id),['a']);assert.deepEqual(oldClips(clips,0,now),[]);
 assert.equal(shortFolder('C:\\Users\\Oyuncu\\Videos\\Ember'),'Videos\\Ember');assert.equal(shortFolder('D:\\Klipler'),'D:\\Klipler');
 assert.equal(trackLook('@microphone').icon,'Mic');assert.equal(trackLook('discord').name,'Discord');assert.equal(trackLook('chrome').label,'browser');assert.equal(trackLook('hl2').name,'Hl2');
 const {visibleClips}=await ui('library.js');
 assert.deepEqual(visibleClips(clips,{olderThan:30,sort:'oldest'},now).map(c=>c.id),['a']);
});

test('notices: a failed save offers another folder, a crash offers recovery, a full disk offers old clips',async()=>{
 const calls=[],day=86400000,now=Date.now();
 const clips=[{id:'old',file:'C:/K/G/old.mp4',name:'Old',game:'G',mtime:now-45*day,size:3e9},{id:'fav',file:'C:/K/G/fav.mp4',name:'Fav',game:'G',mtime:now-45*day,size:3e9,favorite:true}];
 const answers={settings:patch=>({hotkey:'F8',duration:120,qualityMode:'bitrate',videoBitrate:100,cleanupAge:30,language:'tr',...patch}),'folder-info':()=>({folder:'C:/K',freeBytes:4e9}),'save-elsewhere':()=>({clips,folder:'D:/K'}),'recover-replays':()=>({clips}),save:()=>{throw new Error('Klasöre yazılamadı.');}};
 globalThis.klip={call:async(name,...args)=>{calls.push([name,...args]);return answers[name](...args);},onState:()=>()=>{}};
 const actions=await ui('actions.js'),{getState,setState}=await ui('store.js');
 setState({clips,clipsLoaded:true,toasts:[],settings:{duration:120,qualityMode:'bitrate',videoBitrate:100,cleanupAge:30,language:'tr'},native:{running:true,buffered:84}});
 assert.equal(await actions.saveSettings({hotkey:'F9'}),true);assert.equal(getState().settings.hotkey,'F9');
 await actions.takeClip();
 let notice=getState().toasts.at(-1);assert.equal(notice.title,'Klip kaydedilemedi');assert.match(notice.body,/Son 1:24 hâlâ tamponda/);
 assert.deepEqual(notice.actions.map(a=>a.label),['Başka klasöre kaydet','Yeniden dene']);
 await notice.actions[0].run();assert(calls.some(call=>call[0]==='save-elsewhere'));
 await actions.checkDisk();
 notice=getState().toasts.find(item=>item.title==='Diskte 4,0 GB kaldı');assert(notice,'disk notice');assert.match(notice.body,/30 günden eski 1 klip 3,0 GB tutuyor/);
 notice.actions[0].run();assert.equal(getState().filter.olderThan,30);assert.equal(getState().screen,'clips');
 await actions.checkDisk();assert.equal(getState().toasts.filter(item=>item.title.startsWith('Diskte')).length,1,'shown once');
 delete globalThis.klip;
});

test('the in-game notice page shows only text it is given and allows nothing else',()=>{
 const page=fs.readFileSync(path.join(__dirname,'../src/ui/overlay.html'),'utf8'),csp=page.match(/Content-Security-Policy" content="([^"]+)"/)[1];
 assert.match(csp,/default-src 'none'/);assert.match(csp,/script-src 'self'/);assert.match(csp,/img-src 'none'/);assert.doesNotMatch(csp,/unsafe|https?:/);
 const script=fs.readFileSync(path.join(__dirname,'../src/ui/overlay.js'),'utf8');
 assert.doesNotMatch(script,/innerHTML|insertAdjacentHTML|eval\(/);assert.match(script,/textContent/);
});
