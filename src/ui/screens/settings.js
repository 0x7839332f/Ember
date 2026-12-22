// Settings: Recording, Audio, General and Advanced. Every control saves at
// once through the main process; recording settings wait while recording.
import {html} from '../lib/html.js';
import {useEffect,useState} from '../vendor/hooks.module.js';
import {Icon} from '../lib/icons.js';
import {Button,Kbd,Mark,Ticks} from '../components/common.js';
import {Switch,Segmented,Select,Level,Row} from '../components/controls.js';
import {t,currentLanguage} from '../lib/i18n.js';
import {useStore,setState,getState} from '../lib/store.js';
import {call} from '../lib/bridge.js';
import {size,lengthWords} from '../lib/format.js';
import {chime} from '../lib/sound.js';
import {saveSettings,setTrack,importSound,pickClipFolder,openClipFolder,toggleRecording,showError,checkDisk,updateAction} from '../lib/actions.js';
import {shortFolder,locked,durationChoices,QUALITY,qualityChoice,bitrateChoices,FPS,CUSTOM_FPS,RESOLUTIONS,CODECS,SOUNDS,CLEANUP,clipBytes,trackLook} from '../lib/settings.js';

const TABS=['recording','audio','general','advanced'];

const durationLabel=seconds=>seconds%60?t('set.seconds',{count:seconds}):t('set.minutesShort',{count:seconds/60});

export function SettingsScreen(){
 const tab=useStore(state=>TABS.includes(state.settingsTab)?state.settingsTab:'recording');
 const keys=event=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  event.preventDefault();const at=TABS.indexOf(tab),next=event.key==='Home'?0:event.key==='End'?TABS.length-1:(at+(event.key==='ArrowRight'?1:-1)+TABS.length)%TABS.length;
  setState({settingsTab:TABS[next]});requestAnimationFrame(()=>document.getElementById('set-tab-'+TABS[next])?.focus());
 };
 return html`<div class="settings">
  <div class="set-head">
   <h1 class="page-title">${t('nav.settings')}</h1>
   <div class="set-tabs" role="tablist" aria-label=${t('set.sections')} onKeyDown=${keys}>
    ${TABS.map(id=>html`<button type="button" role="tab" id=${'set-tab-'+id} aria-selected=${String(tab===id)} aria-controls="set-panel" tabindex=${tab===id?0:-1} onClick=${()=>setState({settingsTab:id})}>${t('set.tab.'+id)}</button>`)}
   </div>
  </div>
  <div class="set-scroll">
   <div class="set-body" role="tabpanel" id="set-panel" aria-labelledby=${'set-tab-'+tab} key=${tab}>
    ${tab==='recording'?html`<${RecordingPage}/>`:tab==='audio'?html`<${AudioPage}/>`:tab==='general'?html`<${GeneralPage}/>`:html`<${AdvancedPage}/>`}
   </div>
  </div>
 </div>`;
}

function useSettings(){return useStore(state=>({settings:state.settings,running:!!state.native.running}));}

// While recording, most recording settings are held. One line says so, with
// the way out; the stop dialog offers to take a clip first.
function LockNote({running}){
 if(!running)return null;
 return html`<div class="lock-note"><${Icon} name="Lock" size=${16} color="var(--mut)"/><span>${t('set.locked')}</span><${Button} size="sm" onClick=${()=>toggleRecording()}>${t('rec.stop')}<//></div>`;
}

// ---- Recording -----------------------------------------------------------------
function RecordingPage(){
 const {settings,running}=useSettings(),disk=useStore(state=>state.disk),lang=currentLanguage();
 useEffect(()=>{checkDisk();},[settings.folder]);
 const held=Number(settings.duration)||120,isLocked=key=>locked(key,running),bytes=clipBytes(settings),quality=qualityChoice(settings);
 const custom=!FPS.includes(String(settings.fps));
 const memory=settings.storage==='ram'?t('set.usesMemory',{size:bytes?size(bytes,lang):''}):t('set.usesDisk',{size:bytes?size(bytes,lang):''});
 const qualityHint=quality==='max'?t('set.quality.maxHint'):quality?t('set.quality.estimate',{time:lengthWords(held,lang),size:size(bytes,lang)}):t('set.quality.custom',{rate:settings.videoBitrate});
 return html`
  <${LockNote} running=${running}/>
  <div class="set-duration">
   <${Row} title=${t('set.duration')} hint=${t('set.durationHint')}>
    <${Segmented} label=${t('set.duration')} value=${held} disabled=${isLocked('duration')} options=${durationChoices(held).map(value=>({value,label:durationLabel(value)}))} onChange=${duration=>saveSettings({duration})}/>
   <//>
   <div class="dur-scale">
    <${Ticks} count=${100} lit=${Math.round(held/300*100)} width=${804} height=${22} label=${t('set.durationScale',{time:lengthWords(held,lang)})}/>
    <div class="dur-labels num"><span>${bytes?lengthWords(held,lang)+', '+memory:lengthWords(held,lang)+', '+t('set.sizeVaries')}</span><span>${durationLabel(300)}</span></div>
   </div>
  </div>
  <${Row} title=${t('set.quality')} hint=${qualityHint}>
   <${Segmented} label=${t('set.quality')} value=${quality} disabled=${isLocked('qualityMode')} options=${['balanced','high','max'].map(value=>({value,label:t('set.quality.'+value)}))} onChange=${value=>saveSettings(QUALITY[value])}/>
  <//>
  <${Row} title=${t('set.resolution')}>
   <${Select} label=${t('set.resolution')} value=${settings.resolution} disabled=${isLocked('resolution')} options=${RESOLUTIONS.map(([value,label])=>({value,label}))} onChange=${resolution=>saveSettings({resolution})}/>
  <//>
  <${Row} title=${t('set.fps')} hint=${custom?t('set.fpsCustom',{fps:settings.fps==='custom'?settings.customFps:settings.fps}):''}>
   <${Segmented} label=${t('set.fps')} value=${custom?null:String(settings.fps)} disabled=${isLocked('fps')} options=${FPS.map(value=>({value,label:value+' FPS'}))} onChange=${fps=>saveSettings({fps})}/>
  <//>
  <${Row} title=${t('set.hotkey')} hint=${t('set.hotkeyHint')}>
   <${Kbd}>${settings.hotkey}<//><${Button} onClick=${()=>setState({overlay:{type:'hotkey'}})}>${t('set.change')}<//>
  <//>
  <${Row} title=${t('set.folder')} hint=${html`<span title=${settings.folder}>${shortFolder(settings.folder)}${Number.isFinite(disk?.freeBytes)&&disk.folder===settings.folder?', '+t('set.free',{size:size(disk.freeBytes,lang)}):''}</span>`}>
   <${Button} icon="Folder" onClick=${openClipFolder}>${t('set.open')}<//><${Button} disabled=${isLocked('folder')} onClick=${pickClipFolder}>${t('set.change')}<//>
  <//>
  <${Row} title=${t('set.autoBuffer')}>
   <${Switch} label=${t('set.autoBuffer')} checked=${settings.autoBuffer} onChange=${autoBuffer=>saveSettings({autoBuffer})}/>
  <//>`;
}

// ---- Audio ---------------------------------------------------------------------
const MIC=6,COMBINED=1;
function AudioPage(){
 const {settings,running}=useSettings(),apps=useStore(state=>state.native.audio||[]);
 const [mics,setMics]=useState(null),[levels,setLevels]=useState(null);
 useEffect(()=>{
  call('microphones').then(setMics,()=>setMics([]));
  call('audio-defaults').then(setLevels,()=>setLevels([]));
 },[]);
 const enabled=track=>settings.audioEnabled?.[track]!==false;
 const device=settings.microphoneDevice||'default',known=!mics||device==='default'||mics.some(mic=>mic.id===device);
 const micOptions=[{value:'default',label:t('set.mic.default')},...(mics||[]).map(mic=>({value:mic.id,label:mic.name})),...(known?[]:[{value:device,label:t('set.mic.missing')}])];
 const setLevel=(key,patch)=>call('audio-defaults',{key,...patch}).then(setLevels,showError);
 const custom=settings.notificationCustom?.available;
 const sounds=[...SOUNDS.map(value=>({value,label:t('set.sound.'+value)})),...(custom?[{value:'custom',label:settings.notificationCustom.name}]:[]),'sep',{value:'__import',label:t('set.sound.import'),run:importSound}];
 const separate=[...new Map(apps.map(app=>[app.track,app])).values()];
 return html`
  <${Row} title=${t('set.separate')} hint=${t('set.separateHint')}>
   <${Switch} label=${t('set.separate')} checked=${settings.autoAudio} disabled=${locked('autoAudio',running)} onChange=${autoAudio=>saveSettings({autoAudio})}/>
  <//>
  ${running&&html`<div class="set-sub">
   <div class="set-sub-title">${t('set.nowRecording')}</div>
   ${[{track:COMBINED,name:t('set.combined'),hint:t('set.combinedHint')},...separate].map(app=>html`<div class="set-mini" key=${app.track}>
    <span class="name">${app.name}</span><span class="hint">${app.hint||app.exe||''}</span>
    <${Switch} label=${app.name} checked=${enabled(app.track)} onChange=${value=>setTrack(app.track,value)}/>
   </div>`)}
   ${!separate.length&&html`<p class="set-sub-note">${t('set.noApps')}</p>`}
  </div>`}
  <${Row} title=${t('set.mic')} hint=${known?t('set.micHint'):t('set.micMissingHint')} warn=${!known}>
   <${Select} width=${210} label=${t('set.micDevice')} value=${device} disabled=${locked('microphoneDevice',running)} options=${micOptions} onChange=${microphoneDevice=>saveSettings({microphoneDevice})}/>
   <${Switch} label=${t('set.mic')} checked=${enabled(MIC)} onChange=${value=>setTrack(MIC,value)}/>
  <//>
  <h2 class="set-h2">${t('set.levels')}</h2>
  ${levels&&!levels.length&&html`<p class="set-note">${t('set.levelsEmpty')}</p>`}
  ${(levels||[]).map(row=>{const look=trackLook(row.key),known=apps.find(app=>String(app.exe||'').toLowerCase().replace(/\.exe$/,'')===row.key),name=known?.name||look.name||t('set.track.'+look.label),value=row.enabled?row.gain:0;return html`<div class="set-level" key=${row.key}>
   <${Icon} name=${look.icon} size=${17} color="var(--mut)"/><span class="name">${name}</span>
   <${LevelControl} name=${name} value=${value} onChange=${gain=>setLevel(row.key,{gain,enabled:gain>0})}/>
  </div>`;})}
  <h2 class="set-h2">${t('set.onClip')}</h2>
  <${Row} title=${t('set.sound')} hint=${t('set.soundHint')}>
   <${Button} icon="Volume2" onClick=${()=>chime(settings)}>${t('set.listen')}<//>
   <${Select} width=${150} label=${t('set.soundChoice')} value=${settings.notificationSound} options=${sounds} onChange=${notificationSound=>saveSettings({notificationSound})}/>
   <${Switch} label=${t('set.sound')} checked=${settings.sound} onChange=${sound=>saveSettings({sound})}/>
  <//>
  ${settings.sound&&html`<div class="set-level">
   <${Icon} name="Volume1" size=${17} color="var(--mut)"/><span class="name">${t('set.soundVolume')}</span>
   <${LevelControl} name=${t('set.soundVolume')} value=${(Number(settings.notificationVolume)||0)/100} onChange=${value=>saveSettings({notificationVolume:Math.round(value*100)})}/>
  </div>`}
  <${Row} title=${html`${t('set.overlay')}<span class="trial">${t('set.trial')}</span>`} hint=${t('set.overlayHint')}>
   <${Button} onClick=${()=>call('overlay-preview').catch(showError)}>${t('set.try')}<//>
   <${Switch} label=${t('set.overlay')} checked=${settings.clipOverlay} onChange=${clipOverlay=>saveSettings({clipOverlay})}/>
  <//>`;
}
// The slider moves freely and saves when let go.
function LevelControl({name,value,onChange}){
 const [live,setLive]=useState(value);useEffect(()=>setLive(value),[value]);
 const percent=Math.round(live*100);
 return html`<${Level} label=${t('editor.level',{name})} offText=${t('editor.off')} value=${live} onInput=${setLive} onChange=${onChange}/><span class="level-value num">${percent?'%'+percent:t('editor.off')}</span>`;
}

// ---- General -------------------------------------------------------------------
function GeneralPage(){
 const {settings}=useSettings(),pushed=useStore(state=>state.native.update),lang=currentLanguage();
 const [update,setUpdate]=useState(null);
 useEffect(()=>{call('update-state').then(setUpdate,()=>{});},[]);
 useEffect(()=>{if(pushed)setUpdate(pushed);},[pushed]);
 const run=async name=>{const result=await updateAction(name);if(result)setUpdate(result);};
 const u=update||{},version=u.currentVersion||'';
 let line=t('update.idle'),buttons=html`<${Button} onClick=${()=>run('update-check')}>${t('update.check')}<//>`;
 if(u.status==='checking'){line=t('update.checking');buttons=null;}
 else if(u.status==='current'){line=u.checkedAt?t('update.currentAt',{time:new Date(u.checkedAt).toLocaleTimeString(lang==='en'?'en-GB':'tr-TR',{hour:'2-digit',minute:'2-digit'})}):t('update.current');}
 else if(u.status==='available'){line=t('update.available',{version:u.latestVersion});buttons=html`${u.notes&&html`<${Button} onClick=${()=>setState({overlay:{type:'notes',version:u.latestVersion,notes:u.notes}})}>${t('update.notes')}<//>`}<${Button} kind="pri" onClick=${()=>{setState({overlay:{type:'update'}});run('update-download');}}>${t('update.download')}<//>`;}
 else if(u.status==='downloading'){line=t('update.downloading',{version:u.latestVersion,percent:Math.round((Number(u.progress)||0)*100)});buttons=html`<${Button} onClick=${()=>setState({overlay:{type:'update'}})}>${t('upd.show')}<//>`;}
 else if(u.status==='ready'){line=t('update.ready',{version:u.latestVersion});buttons=html`${u.notes&&html`<${Button} onClick=${()=>setState({overlay:{type:'notes',version:u.latestVersion,notes:u.notes}})}>${t('update.notes')}<//>`}<${Button} kind="pri" onClick=${()=>setState({overlay:{type:'update'}})}>${t('update.install')}<//>`;}
 else if(u.status==='installing'){line=t('update.installing');buttons=null;}
 else if(u.status==='error'||u.status==='auth-required'){line=u.error||t('update.failed');}
 return html`
  <div class="set-version">
   <span class="app-tile"><${Mark} size=${30}/></span>
   <div class="set-text"><div class="set-version-name">Ember ${version}</div><div class="set-hint" role="status">${line}</div></div>
   ${buttons}
  </div>
  <${Row} title=${t('set.autoDownload')} hint=${t('set.autoDownloadHint')}><${Switch} label=${t('set.autoDownload')} checked=${settings.autoDownload} onChange=${autoDownload=>saveSettings({autoDownload})}/><//>
  <${Row} title=${t('set.saveBeforeUpdate')} hint=${t('set.saveBeforeUpdateHint')}><${Switch} label=${t('set.saveBeforeUpdate')} checked=${settings.saveBeforeUpdate} onChange=${saveBeforeUpdate=>saveSettings({saveBeforeUpdate})}/><//>
  <${Row} title=${t('set.launch')} hint=${t('set.launchHint')}><${Switch} label=${t('set.launch')} checked=${settings.launch} onChange=${launch=>saveSettings({launch})}/><//>
  ${settings.launch&&html`<${Row} title=${t('set.launchHidden')} hint=${t('set.launchHiddenHint')}><${Switch} label=${t('set.launchHidden')} checked=${settings.launchMinimized} onChange=${launchMinimized=>saveSettings({launchMinimized})}/><//>`}
  <${Row} title=${t('set.language')}><${Select} label=${t('set.language')} value=${settings.language} options=${[{value:'tr',label:'Türkçe'},{value:'en',label:'English'}]} onChange=${language=>saveSettings({language})}/><//>
  <${Row} title=${t('set.cleanup')} hint=${t('set.cleanupHint')}><${Select} label=${t('set.cleanup')} value=${settings.cleanupAge} options=${CLEANUP.map(value=>({value,label:value?t('set.cleanupAge',{days:value}):t('set.cleanupOff')}))} onChange=${cleanupAge=>saveSettings({cleanupAge})}/><//>
  <${Row} title=${t('set.license')} hint=${t('set.licenseHint')}><${Button} onClick=${()=>call('licenses').then(data=>setState({overlay:{type:'licenses',...data}}),showError)}>${t('set.show')}<//><//>`;
}

// ---- Advanced ------------------------------------------------------------------
function AdvancedPage(){
 const {settings,running}=useSettings(),isLocked=key=>locked(key,running);
 const [displays,setDisplays]=useState(null),[profiles,setProfiles]=useState(null);
 useEffect(()=>{
  call('capture-displays').then(result=>setDisplays(result?.displays||[]),()=>setDisplays([]));
  call('game-profiles').then(result=>setProfiles(result?.profiles||[]),()=>setProfiles([]));
 },[]);
 const games=useStore(state=>state.gameProfiles);
 useEffect(()=>{if(games)setProfiles(games.profiles||[]);},[games]);
 const screenOptions=[{value:'',label:t('set.screen.primary')},...(displays||[]).filter(display=>!display.primary).map((display,index)=>({value:display.id,label:t('set.screen.other',{number:index+2,width:display.width,height:display.height})}))];
 if(settings.monitorId&&!screenOptions.some(option=>option.value===settings.monitorId))screenOptions.push({value:settings.monitorId,label:t('set.screen.missing')});
 const auto=qualityChoice(settings)!==null,bitrate=auto?'auto':settings.videoBitrate;
 const customFps=FPS.includes(String(settings.fps))?'off':String(settings.fps);
 return html`
  <p class="set-intro">${t('set.advancedIntro')}</p>
  <${LockNote} running=${running}/>
  <${Row} title=${t('set.mode')} hint=${t('set.modeHint')}>
   <${Segmented} label=${t('set.mode')} value=${settings.mode} disabled=${isLocked('mode')} options=${['auto','game','screen'].map(value=>({value,label:t('set.mode.'+value)}))} onChange=${mode=>saveSettings({mode})}/>
  <//>
  <${Row} title=${t('set.screen')}>
   <${Select} label=${t('set.screen')} value=${settings.monitorId||''} disabled=${isLocked('monitorId')} options=${screenOptions} onChange=${monitorId=>saveSettings({monitorId})}/>
  <//>
  ${(displays?.length||0)>1&&html`<${Row} title=${t('set.followGame')} hint=${t('set.followGameHint')}><${Switch} label=${t('set.followGame')} checked=${settings.followGameMonitor} disabled=${isLocked('followGameMonitor')} onChange=${followGameMonitor=>saveSettings({followGameMonitor})}/><//>`}
  <${Row} title=${t('set.bitrate')} hint=${t('set.bitrateHint')}>
   <${Select} label=${t('set.bitrate')} value=${bitrate} disabled=${isLocked('videoBitrate')} options=${[{value:'auto',label:t('set.bitrateAuto')},...bitrateChoices(settings.videoBitrate).map(value=>({value,label:value+' Mbps'}))]} onChange=${value=>saveSettings(value==='auto'?QUALITY.max:{qualityMode:'bitrate',videoBitrate:value})}/>
  <//>
  <${Row} title=${t('set.customFps')}>
   <${Select} label=${t('set.customFps')} value=${customFps} disabled=${isLocked('fps')} options=${[{value:'off',label:t('set.off')},...CUSTOM_FPS.map(value=>({value,label:value==='custom'?t('set.fpsOther'):value+' FPS'}))]} onChange=${value=>saveSettings({fps:value==='off'?'60':value})}/>
  <//>
  ${settings.fps==='custom'&&html`<${Row} title=${t('set.fpsNumber')}><input class="number" type="number" min="1" max="360" step="1" aria-label=${t('set.fpsNumber')} value=${settings.customFps} disabled=${isLocked('customFps')} onChange=${event=>{const value=Math.round(Number(event.currentTarget.value));if(value>=1&&value<=360)saveSettings({customFps:value});else event.currentTarget.value=settings.customFps;}}/><//>`}
  <${Row} title=${t('set.codec')} hint=${t('set.codecHint')}>
   <${Select} label=${t('set.codec')} value=${settings.codec} disabled=${isLocked('codec')} options=${CODECS.map(([value,label])=>({value,label}))} onChange=${codec=>saveSettings({codec})}/>
  <//>
  <${Row} title=${t('set.storage')} hint=${t('set.storageHint')}>
   <${Segmented} label=${t('set.storage')} value=${settings.storage} disabled=${isLocked('storage')} options=${[{value:'ram',label:t('set.storage.ram')},{value:'disk',label:t('set.storage.disk')}]} onChange=${storage=>saveSettings({storage})}/>
  <//>
  <${Row} title=${t('set.stretch')} hint=${t('set.stretchHint')}><${Switch} label=${t('set.stretch')} checked=${settings.stretch} disabled=${isLocked('stretch')} onChange=${stretch=>saveSettings({stretch})}/><//>
  <${Row} title=${t('set.cursor')}><${Switch} label=${t('set.cursor')} checked=${settings.cursor} disabled=${isLocked('cursor')} onChange=${cursor=>saveSettings({cursor})}/><//>
  <${Row} title=${t('set.holdFrame')} hint=${t('set.holdFrameHint')}><${Switch} label=${t('set.holdFrame')} checked=${settings.holdFrame} disabled=${isLocked('holdFrame')} onChange=${holdFrame=>saveSettings({holdFrame})}/><//>
  <${Row} title=${t('set.games')} hint=${profiles===null?'':profiles.length?t('set.gamesCount',{count:profiles.length}):t('set.gamesNone')}>
   <${Button} onClick=${()=>setState({overlay:{type:'games'}})}>${t('set.edit')}<//>
  <//>`;
}
