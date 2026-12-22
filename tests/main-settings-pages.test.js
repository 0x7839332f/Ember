// What the main process does for the new Settings pages, the welcome
// questions, the notices and the in-game notice trial.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),fsp=require('node:fs/promises'),path=require('node:path');
const {bootMain}=require('./helpers/main-harness');
const {use}=require('./helpers/main-parts');
const {parseMicrophones}=require('../src/microphones');
const {captureSettingsChanged}=require('../src/settings-policy');

test('a first start without a settings file asks first in the new interface and starts at once in the old one',async t=>{
 await t.test('old interface',async t=>{
  const h=await bootMain(t,{fresh:true});await h.until(()=>h.capture.running,'buffer');
  assert.equal(h.settings().welcomeDone,false);
 });
 await t.test('new interface',async t=>{
  const h=await bootMain(t,{fresh:true,env:{EMBER_NEW_UI:'1'}});await h.settle();
  assert.equal(h.capture.running,false);assert.equal(h.window.isVisible(),true);
  assert.equal((await h.call('init')).settings.welcomeDone,false);
  const saved=await h.call('settings',{hotkey:'F9',duration:60,welcomeDone:true});
  assert.equal(saved.welcomeDone,true);assert(h.shortcuts.has('F9'));
  assert.deepEqual(await h.call('toggle'),{running:true});
 });
});

test('an existing settings file keeps every choice and gets quiet defaults for the new ones',async t=>{
 const h=await bootMain(t,{settings:{qualityMode:'bitrate',videoBitrate:100,duration:120,storage:'ram',hotkey:'F8',autoBuffer:true},env:{EMBER_NEW_UI:'1'}});
 await h.until(()=>h.capture.running,'buffer');
 const saved=h.settings();
 assert.equal(saved.welcomeDone,true);assert.equal(saved.qualityMode,'bitrate');assert.equal(saved.videoBitrate,100);assert.equal(saved.storage,'ram');
 assert.equal(saved.microphoneDevice,'default');assert.equal(saved.clipOverlay,false);assert.equal(saved.cleanupAge,30);assert.equal(saved.autoDownload,false);
});

test('new settings are checked; the live ones change while recording and the microphone waits',async t=>{
 const h=await bootMain(t);
 await assert.rejects(h.call('settings',{cleanupAge:45}),/Geçersiz ayar/);
 await assert.rejects(h.call('settings',{microphoneDevice:''}),/Geçersiz ayar/);
 await assert.rejects(h.call('settings',{microphoneDevice:'a\nb'}),/Geçersiz ayar/);
 await h.call('toggle');
 const live=await h.call('settings',{clipOverlay:true,cleanupAge:0,autoDownload:true});
 assert.equal(live.clipOverlay,true);assert.equal(live.cleanupAge,0);assert.equal(live.autoDownload,true);
 await assert.rejects(h.call('settings',{microphoneDevice:'{0.0.1.00000000}.{f5a1d78e-376f-4060-871a-ce261a384f06}'}),/tamponu durdur/);
 await h.call('toggle');
 assert.equal((await h.call('settings',{microphoneDevice:'{0.0.1.00000000}.{f5a1d78e-376f-4060-871a-ce261a384f06}'})).microphoneDevice,'{0.0.1.00000000}.{f5a1d78e-376f-4060-871a-ce261a384f06}');
 assert.equal(captureSettingsChanged({microphoneDevice:'default'},{microphoneDevice:'x'}),true);
 assert.equal(captureSettingsChanged({clipOverlay:false,welcomeDone:false},{clipOverlay:true,welcomeDone:true}),false);
});

test('microphones come from the switched-on endpoints, named and sorted, and a failure is reported',async t=>{
 const h=await bootMain(t);
 h.microphoneRows=[{key:'{F5A1D78E-376F-4060-871A-CE261A384F06}',device:'Mikrofon',adapter:'fifine Microphone'},{key:'{562f49c3-4e41-4405-bdbe-9a54dfd78645}',device:'Mikrofon',adapter:'Iriun Webcam'},{key:'bad'}];
 assert.deepEqual(await h.call('microphones'),[
  {id:'{0.0.1.00000000}.{f5a1d78e-376f-4060-871a-ce261a384f06}',name:'Mikrofon (fifine Microphone)'},
  {id:'{0.0.1.00000000}.{562f49c3-4e41-4405-bdbe-9a54dfd78645}',name:'Mikrofon (Iriun Webcam)'}]);
 assert.equal(h.microphoneRequests.length,1);assert(h.microphoneRequests[0].includes('-NonInteractive'));
 h.microphoneError='denied';await assert.rejects(h.call('microphones'),/Mikrofonlar okunamadı/);
 assert.deepEqual(parseMicrophones('{"key":"{06ebc030-5d6d-472a-9080-84d0eed269c9}","device":"","adapter":"CX31988"}'),[{id:'{0.0.1.00000000}.{06ebc030-5d6d-472a-9080-84d0eed269c9}',name:'CX31988'}]);
 assert.deepEqual(parseMicrophones(''),[]);
});

test('the clip folder can be picked, opened and measured, but never inside Ember itself',async t=>{
 const h=await bootMain(t);
 assert.equal(await h.call('folder-pick'),null);
 const other=path.join(h.dir,'other clips');
 h.openAnswers.push({canceled:false,filePaths:[other]});
 const picked=await h.call('folder-pick');
 assert.equal(picked.folder,other);assert(Number.isFinite(picked.freeBytes)&&picked.freeBytes>0);
 assert.deepEqual(h.dialogs.at(-1).open.properties,['openDirectory','createDirectory']);
 h.openAnswers.push({canceled:false,filePaths:[path.join(path.dirname(process.execPath),'clips')]});
 await assert.rejects(h.call('folder-pick'),/kendi klasörüne/);
 await assert.rejects(h.call('settings',{folder:path.join(path.dirname(process.execPath),'clips')}),/kendi klasörüne/);
 assert.equal((await h.call('settings',{folder:other})).folder,other);
 const info=await h.call('folder-info');assert.equal(info.folder,other);assert(info.freeBytes>0);
 assert.equal(await h.call('folder-open'),true);assert.deepEqual(h.openedPaths,[other]);assert(fs.existsSync(other));
});

test('levels for new clips are listed and changed one application at a time',async t=>{
 const h=await bootMain(t);
 assert.deepEqual(await h.call('audio-defaults'),[]);
 await fsp.writeFile(path.join(h.userData,'editor-audio-mixes.json'),JSON.stringify({version:1,defaults:{hl2:{enabled:true,gain:.86},'@microphone':{enabled:true,gain:.7}},overrides:{},presets:[]}));
 assert.deepEqual(await h.call('audio-defaults'),[{key:'hl2',enabled:true,gain:.86},{key:'@microphone',enabled:true,gain:.7}]);
 const changed=await h.call('audio-defaults',{key:'hl2',gain:.5});
 assert.deepEqual(changed[0],{key:'hl2',enabled:true,gain:.5});
 assert.equal(JSON.parse(fs.readFileSync(path.join(h.userData,'editor-audio-mixes.json'),'utf8')).defaults.hl2.gain,.5);
 await assert.rejects(h.call('audio-defaults',{key:'discord',gain:.5}),/bulunamadı/);
 await assert.rejects(h.call('audio-defaults',{key:'hl2',gain:2}),/Geçersiz/);
});

test('licences are shown from the notices that ship with Ember',async t=>{
 const h=await bootMain(t);
 const result=await h.call('licenses');
 assert.equal(result.license,'GPL-3.0-or-later');assert.match(result.notices,/Preact/);assert.match(result.notices,/OBS/);
});

test('a failed hotkey save is flagged, can go to another folder, and a missing picture can be retried',async t=>{
 const h=await bootMain(t);
 await h.shortcuts.get('F8')();await h.settle();
 const failed=h.states().find(state=>state.saveFailed);assert.match(failed.message,/Önce tamponu başlat/);
 await assert.rejects(h.call('save-elsewhere'),/Önce tamponu başlat/);
 await assert.rejects(h.call('capture-retry'),/Önce tamponu başlat/);
 await h.call('toggle');
 assert.equal(await h.call('save-elsewhere'),null);
 const rescue=path.join(h.dir,'rescue');h.openAnswers.push({canceled:false,filePaths:[rescue]});
 const saved=await h.call('save-elsewhere');
 assert.equal(saved.folder,rescue);assert(saved.clips.some(clip=>clip.file.startsWith(rescue)));
 const retried=await h.call('capture-retry');
 assert(h.capture.calls.includes('refresh-game-profile'));assert.equal(typeof retried.recordingHealth.state,'string');
 assert.equal(h.capture.running,true);
});

test('the in-game notice stays off by default, shows over a game when on, and never takes focus or appears in capture',async t=>{
 const h=await bootMain(t);
 await h.call('toggle');
 h.window.focused=false;
 await h.shortcuts.get('F8')();await h.settle();
 assert.equal(h.overlays.length,0);
 await h.call('settings',{clipOverlay:true});
 h.window.focused=true;await h.shortcuts.get('F8')();await h.settle();
 assert.equal(h.overlays.length,0,'not while Ember itself is in front');
 h.window.focused=false;await h.shortcuts.get('F8')();await h.until(()=>h.overlays[0]?.shownInactive,'notice');
 const notice=h.overlays[0];
 assert.equal(notice.options.focusable,false);assert.equal(notice.options.transparent,true);assert.equal(notice.options.skipTaskbar,true);
 assert.equal(notice.ignoresMouse,true);assert.equal(notice.contentProtected,true);assert.deepEqual(notice.onTop,[true,'screen-saver']);
 assert.equal(path.basename(notice.loaded),'overlay.html');
 const data=JSON.parse(decodeURIComponent(notice.loadOptions.hash));assert.equal(data.title,'Klip kaydedildi');assert.match(data.sub,/^Son \d+:\d\d/);
 assert.equal(notice.options.x+notice.options.width-15,1920-28);
 assert.equal(h.window.focused,false);
 assert.equal(await h.call('overlay-preview'),true);
 assert.equal(notice.destroyed,true,'a new notice replaces the old one');
 // It closes itself a few seconds later, so nothing stays in memory.
 for(let i=0;i<60&&!h.overlays.every(win=>win.destroyed);i++)await new Promise(resolve=>setTimeout(resolve,100));
 assert(h.overlays.every(win=>win.destroyed));
});

test('automatic downloads start only when switched on and an update is waiting',()=>{
 const calls=[];let status='available';
 const ctx={state:{autoDownload:false},updating:false,quitting:false,updates:{state:()=>({status}),download:async()=>{calls.push('download');},failure:()=>{}}};
 use(ctx,'update-flow','autoDownloadUpdate');
 ctx.autoDownloadUpdate();assert.deepEqual(calls,[]);
 ctx.state.autoDownload=true;ctx.updating=true;ctx.autoDownloadUpdate();assert.deepEqual(calls,[]);
 ctx.updating=false;status='ready';ctx.autoDownloadUpdate();assert.deepEqual(calls,[]);
 status='available';ctx.autoDownloadUpdate();assert.deepEqual(calls,['download']);
});
