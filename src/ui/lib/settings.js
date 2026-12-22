// The last two parts of a folder, as "Videos\Ember"; the full path goes in a tooltip.
export function shortFolder(folder){
 const parts=String(folder||'').split(/[\\/]+/).filter(Boolean);
 return parts.length>2?parts.slice(-2).join('\\'):String(folder||'');
}

// Pure settings logic for the Settings pages and the welcome questions:
// which choice is on, what a change writes, and the estimates shown.

// Settings the main process accepts while recording (src/settings-policy.js).
// Everything else waits until recording is stopped.
export const LIVE=new Set(['language','launch','launchMinimized','autoBuffer','sound','notificationVolume','notificationSound','hotkey','audioEnabled','showCaptureHealth','saveBeforeUpdate','clipOverlay','cleanupAge','autoDownload','welcomeDone']);
export const locked=(key,running)=>!!running&&!LIVE.has(key);

// How far back a clip goes. Lengths kept from the old settings stay choosable.
export const DURATIONS=[30,60,120,180,300];
export const WELCOME_DURATIONS=[30,60,120,300];
export function durationChoices(current,list=DURATIONS){
 const value=Number(current);return Number.isInteger(value)&&!list.includes(value)?[...list,value].sort((a,b)=>a-b):list;
}

// Quality presets. "Highest" is the engine's constant-quality mode; the other
// two are fixed bitrates. Any other bitrate counts as set by hand (Advanced).
export const QUALITY={balanced:{qualityMode:'bitrate',videoBitrate:30},high:{qualityMode:'bitrate',videoBitrate:60},max:{qualityMode:'quality'}};
export function qualityChoice(settings){
 if(settings.qualityMode!=='bitrate')return'max';
 return settings.videoBitrate===30?'balanced':settings.videoBitrate===60?'high':null;
}
export const BITRATES=[20,30,45,60,80,100,150,200,250];
export function bitrateChoices(current){const value=Number(current);return Number.isInteger(value)&&!BITRATES.includes(value)?[...BITRATES,value].sort((a,b)=>a-b):BITRATES;}

// Smoothness: the three common rates; the rest live under "Custom FPS".
export const FPS=['30','60','120'];
export const CUSTOM_FPS=['24','144','240','custom'];

export const RESOLUTIONS=[['1920x1080','1080p'],['2560x1440','1440p'],['1280x720','720p']];
export const CODECS=[['h264','H.264'],['h265','HEVC'],['av1','AV1']];
export const SOUNDS=['ember','soft','glass','arcade'];
export const CLEANUP=[0,30,60,90];

// Bytes one clip of the chosen length takes, or null when the size depends
// on the picture (constant quality). Sound adds about half a megabit.
export function clipBytes(settings,seconds=settings.duration){
 if(settings.qualityMode!=='bitrate')return null;
 const rate=(Number(settings.videoBitrate)||0)+.5;
 return Math.round(rate*1e6/8*(Number(seconds)||0));
}

// Electron accelerator from a key press: "F8", "Ctrl+Shift+K". Null for a
// lone modifier, Escape (cancel) and keys a global shortcut cannot use.
export function acceleratorFor(event){
 const key=event.key;
 if(!key||['Control','Alt','Shift','Meta','Escape','Dead','Unidentified','Process'].includes(key))return null;
 let name;
 if(/^F([1-9]|1[0-9]|2[0-4])$/.test(key))name=key;
 else if(/^Key[A-Z]$/.test(event.code||''))name=event.code.slice(3);
 else if(/^Digit[0-9]$/.test(event.code||''))name=event.code.slice(5);
 else if(/^Numpad[0-9]$/.test(event.code||''))name='num'+event.code.slice(6);
 else name={' ':'Space',Insert:'Insert',Delete:'Delete',Home:'Home',End:'End',PageUp:'PageUp',PageDown:'PageDown',ArrowUp:'Up',ArrowDown:'Down',ArrowLeft:'Left',ArrowRight:'Right',ScrollLock:'Scrolllock',PrintScreen:'PrintScreen',Tab:'Tab',Enter:'Return',Backspace:'Backspace'}[key];
 if(!name)return null;
 const mods=[event.ctrlKey&&'Ctrl',event.altKey&&'Alt',event.shiftKey&&'Shift',event.metaKey&&'Super'].filter(Boolean);
 // Letters, digits and editing keys alone would fire while typing anywhere.
 if(!mods.length&&!/^F\d+$|^num\d$|^(Insert|Scrolllock|PrintScreen)$/.test(name))return null;
 return[...mods,name].join('+');
}

// Clips the disk notice may suggest: older than the chosen age, never favourites.
export function oldClips(clips,days,now=Date.now()){
 if(!days)return[];
 const limit=now-days*86400000;
 return clips.filter(clip=>!clip.favorite&&Number(clip.mtime)<limit);
}
// Space is low when fewer than three clips of the current length still fit,
// or under 5 GB when the clip size cannot be known.
export function diskLow(freeBytes,settings){
 if(!Number.isFinite(freeBytes)||freeBytes<0)return null;
 const one=clipBytes(settings)||1.5e9,fits=Math.floor(freeBytes/one);
 return freeBytes<Math.max(5e9,one*3)?{freeBytes,fits}:null;
}

// The name and icon a track key gets in "levels for new clips".
export function trackLook(key){
 const name=String(key||'');
 if(name==='@microphone')return{icon:'Mic',label:'mic'};
 if(name==='@combined')return{icon:'AudioLines',label:'combined'};
 if(/discord/i.test(name))return{icon:'Headphones',name:'Discord'};
 if(/^(chrome|msedge|firefox|brave|opera)$/i.test(name))return{icon:'Globe',label:'browser'};
 if(/spotify|music/i.test(name))return{icon:'Music2',name:name.charAt(0).toUpperCase()+name.slice(1)};
 return{icon:'Gamepad2',name:name.charAt(0).toUpperCase()+name.slice(1)};
}
