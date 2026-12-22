'use strict';
// Settings: defaults, loading and saving settings.json, the clip hotkey, and
// the commands that change settings. Recording settings cannot change while
// the buffer runs; live preferences can.
const fs=require('node:fs/promises'),path=require('node:path');
const {isDeepStrictEqual}=require('node:util');
const {captureSettingsChanged}=require('../settings-policy');
const {translate}=require('../i18n');
const {reconcileStartup}=require('../startup');
const {migrateDefaultClipFolder}=require('../brand-migration');
const {normalizeVideoQuality}=require('../video-quality');
const {loadInstallationPreferences}=require('../installation-preferences');
const {validateEditorExecutable}=require('../project-transfer');
const {NotificationSound}=require('../notification-sound');

const STARTUP_BLOCKED='Windows başlangıç izni kapalı. Görev Yöneticisi → Başlangıç Uygulamaları bölümünden Ember’ı etkinleştir.';

function defaultSettings(videos){
 return{
  mode:'auto',duration:120,resolution:'1920x1080',fps:'60',customFps:90,codec:'h264',storage:'disk',stretch:true,holdFrame:true,cursor:true,hotkey:'F8',sound:true,launch:true,autoBuffer:true,autoAudio:true,folder:path.join(videos,'Ember'),
  audioEnabled:{},targetExe:'',launchMinimized:false,language:'tr',
  qualityMode:'quality',videoBitrate:60,
  notificationVolume:75,notificationSound:'ember',
  showCaptureHealth:false,saveBeforeUpdate:true,
  monitorId:'',followGameMonitor:false
 };
}

function functions(ctx){
 function writeSettings(value){return fs.writeFile(ctx.stateFile,JSON.stringify(value,null,2));}
 // Read settings.json over the defaults, apply installer choices and
 // migrations, and write the result back.
 async function loadSettings(){
  const {app}=ctx;
  await fs.mkdir(app.getPath('userData'),{recursive:true});
  let state=migrateDefaultClipFolder({...ctx.defaults,...await fs.readFile(ctx.stateFile,'utf8').then(JSON.parse).catch(()=>({}))},app.getPath('videos'));
  if(app.isPackaged)state=await loadInstallationPreferences(state,path.join(path.dirname(ctx.process.execPath),'installation.ini'));
  Object.assign(state,normalizeVideoQuality(state));
  ctx.state=state=await ctx.notificationSounds.initialize(state);
  await ctx.writeSettings(state);
  return state;
 }
 function bindHotkey(key){if(!ctx.globalShortcut.register(key,()=>ctx.save().then(clips=>ctx.status('',{clips,saved:true})).catch(e=>ctx.status(e.message))))throw new Error('Bu kısayol başka bir uygulamada kullanılıyor.');}
 async function updateSettings(next){
  // ctx.state is read at each step, as other commands may change it meanwhile.
  const {capture,defaults}=ctx;
  const c={...ctx.state,storage:ctx.state.storage||'disk'};
  for(const k in defaults)if(typeof next[k]===typeof defaults[k])c[k]=next[k];
  if(typeof c.monitorId!=='string'||c.monitorId.length>1024||/[\x00-\x1f]/.test(c.monitorId)||typeof c.followGameMonitor!=='boolean')throw new Error('Geçersiz ekran ayarı.');
  if(isDeepStrictEqual(c,ctx.state))return ctx.notificationSounds.settings(ctx.state);
  await ctx.notificationSounds.validate(c);
  if(!['quality','bitrate'].includes(c.qualityMode)||!Number.isInteger(c.videoBitrate)||c.videoBitrate<5||c.videoBitrate>250)throw new Error('Bitrate 5 ile 250 Mbps arasında olmalı.');
  if((capture.running||ctx.engineRecovery.state().pending)&&captureSettingsChanged(ctx.state,c))throw new Error('Kayıt ayarlarını değiştirmek için önce tamponu durdur.');
  if(!['tr','en'].includes(c.language)||!['screen','game','auto'].includes(c.mode)||!['ram','disk'].includes(c.storage)||![30,60,90,120,180,240,300].includes(c.duration)||!['1920x1080','2560x1440','1280x720'].includes(c.resolution)||!['24','30','60','120','144','240','custom'].includes(c.fps)||!Number.isInteger(c.customFps)||c.customFps<1||c.customFps>360||!path.isAbsolute(c.folder))throw new Error('Geçersiz kayıt ayarı.');
  if(c.folder!==ctx.state.folder)await ctx.recycle.addRoot(c.folder);
  if(c.hotkey!==ctx.state.hotkey){ctx.bindHotkey(c.hotkey);ctx.globalShortcut.unregister(ctx.state.hotkey);}
  if(c.launch!==ctx.state.launch||c.launchMinimized!==ctx.state.launchMinimized){
   const registration=await reconcileStartup({app:ctx.app,settings:c});
   if(registration.status==='error')throw new Error(registration.message);
   if(registration.status==='os-disabled')ctx.status(STARTUP_BLOCKED);
  }
  ctx.state=c;if(capture.running)capture.config=c;ctx.refreshTray();
  await ctx.writeSettings(ctx.state);
  return ctx.notificationSounds.settings(ctx.state);
 }
 async function setAudioTrack({track,enabled}){
  const {capture,state}=ctx;
  const base=track===1||track===6,application=typeof track==='string'&&/^app:[0-9a-f]{16}$/.test(track)&&capture.audio?.some(app=>app.track===track),legacy=!capture.dynamicAudio&&Number.isInteger(track)&&track>=2&&track<=5;
  if(typeof enabled!=='boolean'||!base&&!application&&!legacy)throw new Error('Geçersiz ses izi');
  const previous=capture.config,next={...state,audioEnabled:{...state.audioEnabled,[track]:enabled}};
  try{
   if(capture.running){
    if(capture.dynamicAudio){capture.config=next;await capture.setAudioEnabled(track,enabled);}
    else{
     const name=track===1?'Klip Sistem Sesi':track===6?'Klip Mikrofon':'Klip Ses '+track;
     await capture.obs.call('SetInputMute',{inputName:name,inputMuted:!enabled});
     if(track===1)await capture.obs.call('SetInputAudioTracks',{inputName:'Klip Mikrofon',inputAudioTracks:{1:enabled,2:false,3:false,4:false,5:false,6:true}});
    }
   }
   await ctx.writeSettings(next);ctx.state=next;if(capture.running)capture.config=ctx.state;return ctx.state.audioEnabled;
  }catch(error){capture.config=previous;throw error;}
 }
 async function importNotificationSound(){
  const text=value=>translate(value,ctx.state.language);
  const pick=await ctx.dialog.showOpenDialog(ctx.win,{title:text('Ses Dosyası Seç'),properties:['openFile'],filters:[{name:text('Ses Dosyaları'),extensions:['wav','mp3','ogg','m4a']}]});
  if(pick.canceled||!pick.filePaths.length)return null;
  const imported=await ctx.notificationSounds.importFile(pick.filePaths[0]);
  ctx.state={...ctx.state,...imported};if(ctx.capture.running)ctx.capture.config=ctx.state;
  await ctx.writeSettings(ctx.state);
  return ctx.notificationSounds.settings(ctx.state);
 }
 async function selectEditor(){
  const pick=await ctx.dialog.showOpenDialog(ctx.win,{title:translate('Video Editörünü Seç',ctx.state.language),properties:['openFile'],filters:[{name:'Windows EXE',extensions:['exe']}]});
  if(pick.canceled)return null;
  const editorExecutable=await validateEditorExecutable(pick.filePaths[0]),next={...ctx.state,editorExecutable};
  await ctx.writeSettings(next);ctx.state=next;if(ctx.capture.running)ctx.capture.config=ctx.state;
  return{editorExecutable};
 }
 return{writeSettings,loadSettings,bindHotkey,updateSettings,setAudioTrack,importNotificationSound,selectEditor};
}

function create(ctx){
 ctx.defaults=defaultSettings(ctx.app.getPath('videos'));
 ctx.notificationSounds=new NotificationSound({directory:path.join(ctx.app.getPath('userData'),'sounds'),asset:ctx.asset});
}

function register(ctx){
 ctx.handle('settings',next=>ctx.updateSettings(next));
 ctx.handle('audio',payload=>ctx.setAudioTrack(payload));
 ctx.handle('notification-sound-import',()=>ctx.importNotificationSound());
 ctx.handle('project-editor-select',()=>ctx.selectEditor());
}

module.exports={STARTUP_BLOCKED,defaultSettings,functions,create,register};
