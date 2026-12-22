const test=require('node:test'),assert=require('node:assert/strict'),{captureSettingsChanged}=require('../src/settings-policy');
test('language, startup and other live preferences do not interrupt replay',()=>{const before={language:'tr',launch:false,launchMinimized:false,autoBuffer:false,sound:true,hotkey:'F8',audioEnabled:{},resolution:'1920x1080'};assert.equal(captureSettingsChanged(before,{...before,language:'en',launch:true,launchMinimized:true,autoBuffer:true,sound:false,hotkey:'F9',audioEnabled:{2:false}}),false);});
test('notification selection and volume remain adjustable while replay is active',()=>{const before={notificationSound:'ember',notificationVolume:75,resolution:'1920x1080'};assert.equal(captureSettingsChanged(before,{...before,notificationSound:'glass',notificationVolume:95}),false);});
test('optional recording health can be changed without restarting capture',()=>{assert.equal(captureSettingsChanged({showCaptureHealth:false},{showCaptureHealth:true}),false);});
test('desktop monitor and game-monitor-follow preferences require a stopped buffer',()=>{const before={monitorId:'',followGameMonitor:false};assert.equal(captureSettingsChanged(before,{...before,monitorId:'display-id'}),true);assert.equal(captureSettingsChanged(before,{...before,followGameMonitor:true}),true);});
test('capture format, target and destination changes require a stopped encoder',()=>{const before={mode:'auto',duration:120,resolution:'1920x1080',targetExe:'',folder:'C:\\clips'};for(const [key,value]of Object.entries({mode:'game',duration:180,resolution:'2560x1440',targetExe:'other.exe',folder:'D:\\clips'}))assert.equal(captureSettingsChanged(before,{...before,[key]:value}),true,key);assert.equal(captureSettingsChanged(before,{...before}),false);});

test('saving the replay before an update is optional, on by default and changes without restarting capture',()=>{
 const {preserveBeforeUpdate}=require('../src/settings-policy');
 assert.equal(preserveBeforeUpdate({},true),true,'older settings files keep the previous behaviour');
 assert.equal(preserveBeforeUpdate({saveBeforeUpdate:true},true),true);
 assert.equal(preserveBeforeUpdate({saveBeforeUpdate:false},true),false);
 assert.equal(preserveBeforeUpdate({saveBeforeUpdate:true},false),false,'nothing to save while the buffer is stopped');
 assert.equal(captureSettingsChanged({saveBeforeUpdate:true},{saveBeforeUpdate:false}),false);
 const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..');
 const html=fs.readFileSync(path.join(root,'src/ui-template.html'),'utf8');
 assert.equal(require('../src/main/settings').defaultSettings(root).saveBeforeUpdate,true);
 assert.match(fs.readFileSync(path.join(root,'src/main/update-flow.js'),'utf8'),/if\(preserveBeforeUpdate\(ctx\.state,ctx\.capture\.running\)\)\{updates\.update\(\{installPhase:'preserving-buffer'\}\)/);
 const panel=html.slice(html.indexOf('id="sk-settings-updates"'),html.indexOf('id="sk-settings-audio"'));
 assert.match(panel,/<input type="checkbox" data-setting="saveBeforeUpdate" id="sk-save-before-update">/);
});
