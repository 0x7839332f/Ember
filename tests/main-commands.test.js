// Pins what every command between the window and the main process does today.
// The real main process runs against fake Electron, a fake capture engine and
// fake media tools (tests/helpers/main-harness.js), so these tests keep
// passing however the main process is organised inside.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {bootMain}=require('./helpers/main-harness');

const COMMANDS=['audio','audio-defaults','capture-displays','capture-retry','clip-copy','clip-metadata','delete','editor-audio','editor-audio-preferences','editor-audio-waveform','editor-audio-waveform-cancel','editor-timeline','engine-recovery-retry','engine-recovery-state','explorer','export-plan','folder-info','folder-open','folder-pick','game-catalog-refresh','game-profile-remove','game-profile-save','game-profiles','import','init','library','licenses','microphones','notification-sound-import','overlay-preview','project-editor-select','project-transfer-retry','project-transfer-start','project-transfer-state','recover-replays','recovery-archive','recovery-state','save','save-elsewhere','settings','storage-info','toggle','trash-list','trash-open','trash-preview','trash-restore','trim','update-cancel','update-check','update-download','update-install','update-login','update-state','window'];

test('the window can reach exactly the known commands, and nothing else can reach them',async t=>{
 const h=await bootMain(t);
 assert.deepEqual([...h.handlers.keys()].map(name=>name.replace(/^klip:/,'')).sort(),COMMANDS);
 const handler=h.handlers.get('klip:init');
 await assert.rejects(handler({sender:{},senderFrame:{}}),/İstek reddedildi/);
 await assert.rejects(handler({sender:h.window.webContents,senderFrame:{}}),/İstek reddedildi/);
});

test('first start writes default settings, binds F8, shows the window and leaves the buffer stopped when asked',async t=>{
 const h=await bootMain(t);const saved=h.settings();
 assert.equal(saved.folder,h.folder);assert.equal(saved.storage,'disk');assert.equal(saved.hotkey,'F8');assert.equal(saved.language,'tr');assert.equal(saved.duration,120);assert.equal(saved.saveBeforeUpdate,true);
 assert(h.shortcuts.has('F8'));assert.equal(h.window.isVisible(),true);assert.equal(h.tray.tooltip,'Ember');assert.equal(h.capture.running,false);
 const init=await h.call('init');
 assert.deepEqual(Object.keys(init).sort(),['audio','buffered','captureSource','clips','engineRecovery','focus','projectTransfers','recordingHealth','recovery','running','settings']);
 assert.equal(init.settings.folder,h.folder);assert.deepEqual(init.clips,[]);assert.equal(init.recovery.count,0);assert.equal(init.engineRecovery.pending,false);assert.equal(init.captureSource,'game');assert.equal(init.running,false);assert.equal(init.buffered,0);
});

test('auto start opens the buffer in the app data buffer folder',async t=>{
 const h=await bootMain(t,{autoBuffer:true});await h.settle();
 assert.equal(h.capture.running,true);assert.equal(h.capture.calls[0].start,path.join(h.userData,'buffer'));
 assert(h.messages().includes('Tampon hazır'));
});

test('the buffer starts and stops on toggle, and a failed start is reported and cleaned up',async t=>{
 const h=await bootMain(t);
 assert.deepEqual(await h.call('toggle'),{running:true});
 assert.deepEqual(await h.call('toggle'),{running:false});assert(h.messages().includes('Tampon durduruldu'));
 h.startError='motor açılamadı';
 await assert.rejects(h.call('toggle'),/motor açılamadı/);assert.equal(h.capture.running,false);assert.deepEqual(h.capture.calls.at(-1),{stop:{}});
 h.startError=null;h.capture.recoveryRequired={keepAlive:true};
 await assert.rejects(h.call('toggle'),/Önce bekleyen tamponu kurtar/);h.capture.recoveryRequired=null;
});

test('saving needs a running buffer and publishes a verified clip into the game folder',async t=>{
 const h=await bootMain(t);
 await assert.rejects(h.call('save'),/Önce tamponu başlat/);
 await h.call('toggle');const clips=await h.call('save'),clip=clips[0];
 assert.equal(clips.length,1);assert(fs.existsSync(clip.file));assert.equal(path.dirname(clip.file),path.join(h.folder,clip.game));
 assert.equal(clip.seconds,20);assert.equal(clip.resolution,'1920x1080');assert.equal(clip.fps,60);assert.equal(clip.tracks,1);
 assert.match(clip.videoUrl,/^klipmedia:\/\/local\//);assert.match(clip.thumbnail,/^klipmedia:\/\/local\//);
 assert(h.states().some(state=>state.clipRequestCue===true));assert(h.messages().includes('Klip kaydedildi'));
 await h.settle();assert.equal(fs.existsSync(h.capture.calls.find(call=>call.save).save),false,'the raw replay is removed after publishing');
});

test('the clip hotkey and the tray both save a clip and announce it',async t=>{
 const h=await bootMain(t);await h.call('toggle');
 const saved=()=>h.states().filter(state=>state.saved===true);
 h.shortcuts.get('F8')();await h.until(()=>saved().length===1,'hotkey clip');
 assert.equal(saved()[0].clips.length,1);
 h.menu('Klip Al').click();await h.until(()=>saved().length===2,'tray clip');
 assert.equal(saved()[1].clips.length,2);
});

test('settings are validated, saved to disk and returned to the window',async t=>{
 const h=await bootMain(t);
 assert.equal((await h.call('settings',{duration:60})).duration,60);assert.equal(h.settings().duration,60);
 assert.equal((await h.call('settings',{duration:'90'})).duration,60,'a value of the wrong type is ignored');
 assert.equal(h.settings().anything,undefined);await h.call('settings',{anything:true});assert.equal(h.settings().anything,undefined,'unknown keys are not stored');
 const before=fs.readFileSync(h.settingsFile,'utf8');
 await assert.rejects(h.call('settings',{qualityMode:'bitrate',videoBitrate:4}),/Bitrate 5 ile 250/);
 await assert.rejects(h.call('settings',{duration:45}),/Geçersiz kayıt ayarı/);
 await assert.rejects(h.call('settings',{folder:'relative/clips'}),/Geçersiz kayıt ayarı/);
 await assert.rejects(h.call('settings',{monitorId:'bad\0id'}),/Geçersiz ekran ayarı/);
 assert.equal(fs.readFileSync(h.settingsFile,'utf8'),before);
});

test('recording settings are locked while the buffer runs but live preferences still change',async t=>{
 const h=await bootMain(t);await h.call('toggle');
 await assert.rejects(h.call('settings',{resolution:'2560x1440'}),/tamponu durdur/);
 const result=await h.call('settings',{language:'en'});
 assert.equal(result.language,'en');assert.equal(h.capture.config.language,'en');assert.equal(h.capture.running,true);
 assert(h.menu('Restart'),'the tray follows the new language');
});

test('changing the hotkey moves the shortcut, and a taken key is refused',async t=>{
 const h=await bootMain(t);
 await h.call('settings',{hotkey:'F9'});assert(h.shortcuts.has('F9'));assert(!h.shortcuts.has('F8'));
 h.takenKeys.push('F10');
 await assert.rejects(h.call('settings',{hotkey:'F10'}),/kısayol başka bir uygulamada/);
 assert.equal(h.settings().hotkey,'F9');assert(h.shortcuts.has('F9'));
});

test('audio switches accept only known tracks and are remembered',async t=>{
 const h=await bootMain(t);
 await assert.rejects(h.call('audio',{track:7,enabled:false}),/Geçersiz ses izi/);
 await assert.rejects(h.call('audio',{track:6,enabled:'no'}),/Geçersiz ses izi/);
 assert.deepEqual(await h.call('audio',{track:6,enabled:false}),{6:false});assert.deepEqual(h.settings().audioEnabled,{6:false});
 await h.call('toggle');await h.call('audio',{track:1,enabled:false});
 assert(h.capture.calls.some(call=>call.obs==='SetInputMute'&&call.data.inputName==='Klip Sistem Sesi'&&call.data.inputMuted===true));
});

test('window buttons minimise, maximise and hide instead of closing',async t=>{
 const h=await bootMain(t);
 await h.call('window','minimize');assert.equal(h.window.isMinimized(),true);
 await h.call('window','maximize');assert.equal(h.window.isMaximized(),true);await h.call('window','maximize');assert.equal(h.window.isMaximized(),false);
 await h.call('window','close');assert.equal(h.window.isVisible(),false);assert.equal(h.window.isDestroyed(),false);
 h.electron.app.emit('second-instance',{},['Ember.exe']);assert.equal(h.window.isVisible(),true,'opening Ember again shows the window');
});

test('the library lists clip files with their media details and serves them to the window',async t=>{
 const h=await bootMain(t);const file=h.clipFile('Game/first.mp4');
 const clips=await h.call('library');
 assert.equal(clips.length,1);assert.equal(clips[0].file,file);assert.equal(clips[0].game,'Game');assert.equal(clips[0].name,'first');assert.equal(clips[0].seconds,20);
 const serve=h.protocols.get('klipmedia');
 assert.equal((await serve(new Request(clips[0].previewUrl))).status,200);
 assert.equal((await serve(new Request('klipmedia://local/unknown'))).status,404);
 const info=await h.call('storage-info');assert.equal(typeof info,'object');assert.equal(info.clipsBytes,clips[0].size);
});

test('clips can be shown in Explorer, renamed and moved to the Recycle Bin',async t=>{
 const h=await bootMain(t);const file=h.clipFile('Game/first.mp4');const [clip]=await h.call('library');
 await h.call('explorer',clip.id);assert.deepEqual(h.shown,[file]);
 await assert.rejects(h.call('explorer','missing'),/Klip bulunamadı/);
 const renamed=await h.call('clip-metadata',{ids:[clip.id],patch:{displayName:'Yeni ad',favorite:true}});
 assert.equal(renamed.clips[0].name,'Yeni ad');assert.equal(renamed.clips[0].favorite,true);assert.equal((await h.call('library'))[0].name,'Yeni ad');
 const removed=await h.call('delete',{ids:[clip.id]});
 assert.deepEqual(removed.deleted,[clip.id]);assert.deepEqual(removed.clips,[]);assert.deepEqual(h.trashed,[file]);assert.equal(fs.existsSync(file),false);
 assert(JSON.parse(fs.readFileSync(path.join(h.userData,'trash-history.json'),'utf8')).files.includes(file));
 await assert.rejects(h.call('delete',{ids:[]}),/Silinecek klip seçilmedi/);
});

test('a clip can be put on the clipboard as a file, and unknown clips are refused',async t=>{
 const h=await bootMain(t);const file=h.clipFile('Game/first.mp4');const [clip]=await h.call('library');
 assert.equal(clip.separateAudio,false);
 assert.deepEqual(await h.call('clip-copy',{id:clip.id}),{copied:true,file});
 assert.equal(h.clipboard.length,1);assert.equal(h.clipboard[0].file,file);assert(!h.clipboard[0].args.join(' ').includes(file),'the path is not part of the command');
 await assert.rejects(h.call('clip-copy',{id:'missing'}),/Klip bulunamadı/);
});

test('importing a video adds it to the library under imports, and cancelling does nothing',async t=>{
 const h=await bootMain(t);
 assert.equal(await h.call('import'),null);
 const outside=require('./helpers/main-harness').mediaFile(path.join(h.dir,'outside','match.mp4'));h.openAnswers.push({canceled:false,filePaths:[outside]});
 const clip=await h.call('import');assert.equal(clip.game,'İçe aktarılanlar');assert.equal(clip.file,outside);
 assert((await h.call('library')).some(item=>item.id===clip.id));
});

test('a clip range can be planned and exported as a new clip',async t=>{
 const h=await bootMain(t);h.clipFile('Game/long.mp4');const [clip]=await h.call('library');const sourceVersion={mtime:clip.mtime,size:clip.size};
 const plan=await h.call('export-plan',{id:clip.id,start:2,end:7,mode:'precise',sourceVersion});
 assert.equal(plan.range.duration,5);
 const result=await h.call('trim',{id:clip.id,start:2,end:7,mode:'precise',planToken:plan.token,sourceVersion,name:'kesit',tracks:[0]});
 assert(fs.existsSync(result.file));assert(result.clips.some(item=>item.file===result.file));assert.equal(result.media,undefined);
 await assert.rejects(h.call('export-plan',{id:clip.id,start:2,end:7,mode:'precise',sourceVersion:{mtime:1,size:1}}),/Klip dosyası değişti/);
});

test('Recycle Bin commands go through the helper and refuse empty selections',async t=>{
 const h=await bootMain(t);
 assert.deepEqual(await h.call('trash-list'),[]);
 await h.call('trash-open');assert(h.trashRequests.some(request=>request.action==='open'));
 await assert.rejects(h.call('trash-restore',{ids:[]}),/Geri yüklenecek klip seçilmedi/);
 const preview=await h.request('trash-preview',{id:'missing'});assert(preview.error);
});

test('displays, game profiles and engine recovery report their state',async t=>{
 const h=await bootMain(t);
 const displays=await h.call('capture-displays');assert.deepEqual(displays.displays,[{id:'display-1',name:'Ekran 1'}]);assert.equal(displays.selection.actualMonitorId,'display-1');
 const games=await h.call('game-profiles');assert(Array.isArray(games.profiles));assert.deepEqual(games.windows,[]);
 await assert.rejects(h.call('game-profile-remove',{id:'missing'}),/Game profile not found/);
 const engine=await h.call('engine-recovery-state');assert.equal(engine.pending,false);assert.equal(engine.canRetry,false);
 await h.call('engine-recovery-retry');
});

test('replay recovery reports, recovers and archives only when it is safe',async t=>{
 const h=await bootMain(t);
 assert.equal((await h.call('recovery-state')).count,0);
 const recovered=await h.call('recover-replays');assert.equal(recovered.recovery.count,0);assert.deepEqual(recovered.clips,[]);
 await h.call('toggle');await assert.rejects(h.call('recovery-archive'),/Devam eden işlemin bitmesini bekle/);await h.call('toggle');
 h.capture.recoveryManifests=[{manifest:'one',snapshotId:'a'}];assert.equal((await h.call('recovery-state')).count,1);
 assert.equal(await h.call('recovery-archive'),null,'cancelling the question keeps the files');
 h.messageAnswers.push({response:1});const archived=await h.call('recovery-archive');
 assert.equal(archived.count,0);assert.equal(h.shown.length,1);
});

test('update commands check, refuse an install with nothing ready and keep the app working',async t=>{
 const h=await bootMain(t,{latest:'0.8.22'});
 assert.equal(typeof (await h.call('update-state')).status,'string');
 const checked=await h.call('update-check');assert.equal(checked.status,'current');assert.equal(checked.latestVersion,'0.8.22');
 await assert.rejects(h.call('update-download'));
 await h.call('toggle');await assert.rejects(h.call('update-install'));
 assert.equal(h.capture.running,true);assert.deepEqual(await h.call('library'),[]);
});

test('editor helpers refuse unknown clips without disturbing the app',async t=>{
 const h=await bootMain(t);
 for(const [name,payload]of [['editor-audio',{id:'missing'}],['editor-timeline',{id:'missing'}],['editor-audio-waveform',{id:'missing'}],['export-plan',{id:'missing',start:0,end:1,mode:'precise'}],['trim',{id:'missing',start:0,end:1}]])assert((await h.request(name,payload)).error,name);
 assert.equal(await h.call('editor-audio-waveform-cancel',{id:'missing'}),true);
 assert.deepEqual(await h.call('library'),[]);
});

test('notification sound and editor pickers return nothing when cancelled',async t=>{
 const h=await bootMain(t);
 assert.equal(await h.call('notification-sound-import'),null);
 assert.equal(await h.call('project-editor-select'),null);
 assert.deepEqual(await h.call('project-transfer-state'),[]);
 assert.equal(h.dialogs.length,2);assert.equal(h.settings().editorExecutable,undefined);
});

test('quitting stops the buffer first and refuses new commands meanwhile',async t=>{
 const h=await bootMain(t);await h.call('toggle');
 let release;h.stopGate=new Promise(resolve=>release=resolve);
 const exited=new Promise(resolve=>{h.onExit=resolve;});h.electron.app.quit();await h.settle();
 assert.deepEqual(await h.request('library'),{error:'Uygulama kapanıyor.'});
 release();await exited;
 assert.equal(h.capture.running,false);assert.deepEqual(h.relaunched,[]);assert.equal(h.shortcuts.size,0);
});

test('restart from the tray carries a running buffer into the new process',async t=>{
 const h=await bootMain(t);await h.call('toggle');
 const exited=new Promise(resolve=>{h.onExit=resolve;});h.menu('Yeniden Başlat').click();await exited;
 assert.equal(h.relaunched.length,1);assert(h.relaunched[0].args.includes('--restart-buffer'));
});

test('the once-a-second state update reaches the window only while it can be seen',async t=>{
 const h=await bootMain(t);await h.call('toggle');
 const second=()=>new Promise(resolve=>setTimeout(resolve,1150));
 let shownAt=h.sent.length;await second();
 assert(h.sent.length>shownAt,'a visible window gets the update every second');
 for(const [hide,show]of [[()=>h.call('window','close'),()=>h.window.show()],[()=>h.call('window','minimize'),()=>h.window.restore()]]){
  await hide();const hiddenAt=h.sent.length;await second();
  assert.equal(h.sent.length,hiddenAt,'a hidden or minimised window gets no updates');
  show();assert.equal(h.sent.length,hiddenAt+1,'showing the window brings it up to date at once');
  assert.equal(h.states().at(-1).running,true);
 }
});
