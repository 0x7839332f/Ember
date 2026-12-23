// A hidden window is closed after a while to give its memory back; the tray
// opens it again where it was, and nothing that happens meanwhile is lost.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs/promises');
const {bootMain}=require('./helpers/main-harness');
const {ClipSound}=require('../src/clip-sound');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function closeSoon(t){const saved=process.env.EMBER_WINDOW_CLOSE_MS;process.env.EMBER_WINDOW_CLOSE_MS='60';t.after(()=>{if(saved===undefined)delete process.env.EMBER_WINDOW_CLOSE_MS;else process.env.EMBER_WINDOW_CLOSE_MS=saved;});}
// A double-click on the tray icon opens Ember.
async function openFromTray(h){const before=h.current||h.window;h.tray.emit('double-click');await h.until(()=>h.current&&h.current!==before&&h.current.isVisible(),'window from the tray');}

test('the new interface closes a hidden window, opens it again from the tray and gives back where it was',async t=>{
 await closeSoon(t);
 const h=await bootMain(t,{env:{EMBER_NEW_UI:'1'},settings:{launchMinimized:false}});await h.settle();
 const first=h.window;assert.equal(first.isVisible(),true);
 await h.call('ui-state',{screen:'settings',settingsTab:'audio',filter:{game:'Team Fortress 2'},scroll:300});
 await h.call('window','close');assert.equal(first.isVisible(),false);assert.equal(first.destroyed,false,'not at once');
 await wait(150);
 assert.equal(first.destroyed,true,'closed after a while hidden');assert.equal(h.exited,false,'Ember keeps running in the tray');assert.equal(h.quitCalls,0);
 const sent=h.sent.length;await wait(1200);assert.equal(h.sent.length,sent,'nothing is sent to a closed window');
 // A save failure meanwhile is kept and shown on Windows.
 h.balloons.length=0;
 await assert.rejects(h.call('save'));
 await openFromTray(h);
 const second=h.current;assert.notEqual(second,first);assert.equal(second.isVisible(),true);assert.match(second.loaded,/ui[\\/]index\.html$/);
 const init=await h.call('init');
 assert.equal(init.uiState.screen,'settings');assert.equal(init.uiState.settingsTab,'audio');assert.equal(init.uiState.scroll,300);
 assert.equal((await h.call('init')).missed.length,0,'missed notices are handed over once');
 // Shown again: the timer is off.
 await wait(150);assert.equal(second.destroyed,false);
});

test('a window opened hidden at sign-in is closed too',async t=>{
 await closeSoon(t);
 await t.test('tray start',async t=>{const h=await bootMain(t,{env:{EMBER_NEW_UI:'1'},argv:['--startup'],settings:{launch:true,launchMinimized:true}});await h.settle();await wait(150);assert.equal(h.window.destroyed,true);assert.equal(h.window.isVisible(),false);});
});

test('a failed save while the window is closed is shown on Windows and waits for the window',async t=>{
 await closeSoon(t);
 const h=await bootMain(t,{env:{EMBER_NEW_UI:'1'},settings:{launchMinimized:false}});await h.settle();
 await h.call('window','close');await wait(150);assert.equal(h.window.destroyed,true);
 const save=h.shortcuts.get(h.settings().hotkey||'F8');assert(save,'the clip key is still bound');
 await save();await wait(100);
 assert(h.balloons.some(b=>/tampon|Tampon|başlat/i.test(b.content)),JSON.stringify(h.balloons));
 await openFromTray(h);
 const init=await h.call('init');assert.equal(init.missed.length,1);assert.equal(init.missed[0].saveFailed,true);
});

test('the clip sound is made once at the chosen volume and played by a small helper',async t=>{
 const dir=await fs.mkdtemp(path.join(require('node:os').tmpdir(),'ember-sound-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const runs=[],writes=[],spawned=[];
 const sound=new ClipSound({helper:'clip-sound.exe',cacheDir:path.join(dir,'cache'),soundsDir:path.join(__dirname,'..','src','sounds'),resolveCustom:async()=>{throw new Error('none');},
  run:async(name,args)=>{runs.push(args);await fs.writeFile(args.at(-1),'wav');},
  spawn:(file,args)=>{const {EventEmitter}=require('node:events');const child=new EventEmitter();child.exitCode=null;child.stdin=new EventEmitter();child.stdin.write=line=>writes.push(line);child.stdin.end=()=>{};child.kill=()=>{};spawned.push(file);return child;}});
 assert.equal(await sound.prepare({sound:false}),null,'off means nothing is made');
 const file=await sound.prepare({notificationSound:'glass',notificationVolume:40});
 assert.match(path.basename(file),/^clip-sound-[a-f0-9]{24}\.wav$/);assert(runs[0].includes('volume=0.40'));assert(runs[0].some(arg=>arg.endsWith('glass.wav')));
 await sound.prepare({notificationSound:'glass',notificationVolume:40});assert.equal(runs.length,1,'made once');
 await sound.play();await sound.play();assert.deepEqual(spawned,['clip-sound.exe']);assert.deepEqual(writes,['play '+file+'\n','play '+file+'\n']);
 const other=await sound.prepare({notificationSound:'ember',notificationVolume:75});
 assert.deepEqual((await fs.readdir(path.join(dir,'cache'))).filter(n=>n.endsWith('.wav')),[path.basename(other)],'older sounds are removed');
});
