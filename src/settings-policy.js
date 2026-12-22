const {isDeepStrictEqual}=require('node:util');
const livePreferences=new Set(['language','launch','launchMinimized','autoBuffer','sound','notificationVolume','notificationSound','hotkey','audioEnabled','showCaptureHealth','saveBeforeUpdate','clipOverlay','cleanupAge','autoDownload','welcomeDone']);
function captureSettingsChanged(before,after){return Object.keys({...before,...after}).some(key=>!livePreferences.has(key)&&!isDeepStrictEqual(before[key],after[key]));}
// Applying an update restarts Ember. By default the running replay is kept as a clip first;
// the user can turn that off so updates do not leave an unwanted clip behind.
function preserveBeforeUpdate(settings,running){return Boolean(running)&&settings?.saveBeforeUpdate!==false;}
module.exports={captureSettingsChanged,preserveBeforeUpdate};
