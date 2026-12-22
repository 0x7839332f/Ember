const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),{NotificationSound}=require('../src/notification-sound'),{use,commands}=require('./helpers/main-parts');
async function harness(t){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'ember-sound-ipc-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));const handlers={},state={notificationSound:'ember',notificationVolume:75,qualityMode:'quality',videoBitrate:60,monitorId:'',followGameMonitor:false,storage:'disk',language:'tr',mode:'auto',duration:120,resolution:'1920x1080',fps:'60',customFps:90,folder:path.join(dir,'clips')},h={defaults:{notificationSound:'ember',notificationVolume:75},state,capture:{running:true},refreshTray(){},engineRecovery:{state:()=>({pending:false,canRetry:false})},stateFile:path.join(dir,'settings.json'),notificationSounds:new NotificationSound({directory:path.join(dir,'sounds'),asset:()=> 'klipmedia://local/owned-cue'}),win:{},dialog:{showOpenDialog:async()=>({canceled:true,filePaths:[]})}};use(h,'settings','writeSettings','updateSettings','importNotificationSound');Object.assign(handlers,commands(h,'settings'));return{h,dir,handlers};}
test('native sound import uses only the file picker selection and cancellation leaves settings unchanged',async t=>{
 const f=await harness(t);assert.equal(typeof f.handlers['notification-sound-import'],'function','native notification import handler is implemented');
 const before=JSON.stringify(f.h.state),shown=[];
 f.h.dialog.showOpenDialog=async(_win,options)=>{shown.push(options);return{canceled:true,filePaths:[]};};assert.equal(await f.handlers['notification-sound-import']({file:'C:/private.wav'}),null);assert.equal(JSON.stringify(f.h.state),before);
 assert.equal(shown[0].title,'Ses dosyası seç');
 assert.equal(shown[0].filters[0].name,'Ses Dosyaları');
 f.h.state.language='en';
 await f.handlers['notification-sound-import']();
 assert.equal(shown[1].title,'Choose Audio File');
 assert.equal(shown[1].filters[0].name,'Audio Files');
 const bytes=Buffer.from('ID3controlled audio'),file=path.join(f.dir,'chosen.mp3');await fs.writeFile(file,bytes);f.h.dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});
 const visible=await f.handlers['notification-sound-import']({file:'C:/private.wav'});assert.equal(visible.notificationSound,'custom');assert.equal(visible.notificationCustom.name,'chosen.mp3');assert.equal(visible.notificationCustom.url,'klipmedia://local/owned-cue');assert(!('notificationCustomFile'in visible));assert.deepEqual(await fs.readFile(file),bytes);assert.equal(f.h.capture.config,f.h.state);
});
test('renderer settings cannot replace the native custom file, migration marker or opaque URL',async t=>{
 const f=await harness(t),file=path.join(f.dir,'chosen.mp3');await fs.writeFile(file,'ID3controlled audio');Object.assign(f.h.state,await f.h.notificationSounds.importFile(file));const owned=f.h.state.notificationCustomFile;
 const visible=await f.handlers.settings({notificationSound:'custom',notificationCustomFile:'../private.wav',notificationCustomName:'secret',notificationMedalMigrated:false,notificationCustom:{available:true,url:'file:///private.wav'}});
 assert.equal(f.h.state.notificationCustomFile,owned);assert.equal(f.h.state.notificationMedalMigrated,true);assert.equal(visible.notificationCustom.url,'klipmedia://local/owned-cue');assert.equal(visible.notificationCustom.name,'chosen.mp3');assert(!('notificationCustomFile'in visible));
 const changed=await f.handlers.settings({notificationVolume:32,notificationSound:'custom'});assert.equal(changed.notificationVolume,32);assert.equal(f.h.capture.running,true);assert.equal(f.h.capture.config,f.h.state);
});
