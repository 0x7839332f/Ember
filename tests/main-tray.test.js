// The tray window: a right-click on the tray icon opens a small Ember window
// with the record block and four rows. It may call only its own commands,
// hides when it loses focus and is closed after a while hidden.
const test=require('node:test'),assert=require('node:assert/strict');
const {bootMain}=require('./helpers/main-harness');
const {placeTrayWindow,TRAY_COMMANDS}=require('../src/main/tray');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function envFor(t,name,value){const saved=process.env[name];process.env[name]=value;t.after(()=>{if(saved===undefined)delete process.env[name];else process.env[name]=saved;});}
function listen(win){const got=[];const send=win.webContents.send;win.webContents.send=(channel,data)=>{got.push({channel,data});return send(channel,data);};return got;}

test('the tray window sits by the icon on whichever edge the taskbar is',()=>{
 const size={width:322,height:330},screen={x:0,y:0,width:1920,height:1032};
 assert.deepEqual(placeTrayWindow({x:1790,y:1036,width:24,height:40},screen,size),{x:1598,y:702,width:322,height:330},'bottom: inside the work area, held to the right edge');
 assert.deepEqual(placeTrayWindow({x:900,y:1036,width:24,height:40},screen,size),{x:751,y:702,width:322,height:330},'bottom: centred on the icon');
 assert.deepEqual(placeTrayWindow({x:1790,y:0,width:24,height:40},{x:0,y:48,width:1920,height:1032},size),{x:1598,y:48,width:322,height:330},'top');
 assert.deepEqual(placeTrayWindow({x:0,y:900,width:48,height:24},{x:48,y:0,width:1872,height:1080},size),{x:48,y:747,width:322,height:330},'left');
 assert.deepEqual(placeTrayWindow({x:1880,y:900,width:40,height:24},{x:0,y:0,width:1872,height:1080},size),{x:1550,y:747,width:322,height:330},'right');
 assert.deepEqual(placeTrayWindow({x:3700,y:2100,width:24,height:40},{x:1920,y:0,width:1920,height:2112},size).x,3518,'a second screen');
});

test('a right-click opens the tray window, which shows once it has measured itself',async t=>{
 const h=await bootMain(t);
 assert.equal(h.tray.menu,undefined,'no Windows menu is set on the icon');
 const win=await h.openTray();
 assert.match(win.loaded,/ui[\\/]tray\.html$/);
 assert.equal(win.options.transparent,true);assert.equal(win.options.skipTaskbar,true);assert.equal(win.options.frame,false);assert.equal(win.contentProtected,true,'never in a clip');
 assert.match(win.options.webPreferences.preload,/preload\.js$/);assert.equal(win.options.webPreferences.sandbox,true);
 assert.equal(win.isVisible(),false,'not before the page answers');
 await h.trayCall('tray-size',{height:300});
 assert.equal(win.isVisible(),true);assert.equal(win.isFocused(),true);
 assert.deepEqual(win.bounds,{x:1598,y:700,width:322,height:332});
 await assert.rejects(h.trayCall('tray-size',{height:5}),/Geçersiz/);
 // The icon clicked again while open: the click first takes focus away.
 win.emit('blur');win.hide();assert.equal(win.isVisible(),false);
 h.tray.emit('right-click');await wait(30);assert.equal(win.isVisible(),false,'that same click does not open it again');
 await wait(320);h.tray.emit('right-click');await h.trayCall('tray-size',{height:300});assert.equal(win.isVisible(),true);
 h.tray.emit('right-click');assert.equal(win.isVisible(),false,'a click while open closes it');
 assert.equal(h.trayWindow(),win,'the same window is used again');
});

test('the tray window shows anyway when its page is slow to answer',async t=>{
 const h=await bootMain(t);const win=await h.openTray();
 await h.until(()=>win.isVisible(),'shown after the wait');
});

test('the tray window may call only its own commands',async t=>{
 const h=await bootMain(t);await h.openTray();
 for(const name of ['settings','delete','trim','library','init','folder-open','update-install','window'])await assert.rejects(h.trayCall(name,{}),/İstek reddedildi/,name);
 assert.deepEqual([...TRAY_COMMANDS].sort(),['capture-retry','save','toggle','tray-action','tray-hide','tray-init','tray-size']);
 const init=await h.trayCall('tray-init');
 assert.equal(init.running,false);assert.equal(typeof init.settings.duration,'number');
 await h.trayCall('toggle');assert.equal(h.capture.running,true,'it starts the buffer');
 await assert.rejects(h.trayCall('tray-action','format-disk'),/Bilinmeyen/);
 // The main window's page may also ask the tray window to hide, and nothing else from it.
 assert.equal(await h.call('tray-hide'),true);
});

test('the tray window gets the record block news only while it is open',async t=>{
 const h=await bootMain(t);const win=await h.openTray();await h.trayCall('tray-size',{height:300});
 const got=listen(win);
 await h.trayCall('toggle');await h.until(()=>got.some(m=>m.data?.running===true),'running reaches the tray window');
 assert(got.every(m=>!('clips' in m.data)),'the clip list stays with the main window');
 await h.trayCall('tray-hide');assert.equal(win.isVisible(),false);
 const count=got.length;await wait(1150);assert.equal(got.length,count,'nothing while hidden');
 // Opened again: the page reads everything afresh.
 await wait(320);h.tray.emit('right-click');assert(got.some(m=>m.data?.trayOpen===true));
});

test('a tray window unused for a while is closed to give its memory back',async t=>{
 envFor(t,'EMBER_TRAY_CLOSE_MS','60');
 const h=await bootMain(t);const win=await h.openTray();await h.trayCall('tray-size',{height:300});
 await h.trayCall('tray-hide');await wait(150);
 assert.equal(win.destroyed,true);assert.equal(h.trayWindow(),undefined);assert.equal(h.exited,false,'Ember keeps running');
 assert.equal(h.window.destroyed,false,'the main window is untouched');
});

test('the rows open the clips or settings, restart or quit',async t=>{
 await t.test('main window open: it is told where to go',async t=>{
  const h=await bootMain(t);await h.call('window','close');
  const win=await h.openTray();await h.trayCall('tray-size',{height:300});const before=h.sent.length;
  await h.trayCall('tray-action','settings');
  assert.equal(win.isVisible(),false,'the tray window hides');assert.equal(h.window.isVisible(),true);
  assert(h.sent.slice(before).some(m=>m.data?.navigate==='settings'));
 });
 await t.test('main window closed: it opens on that screen',async t=>{
  envFor(t,'EMBER_WINDOW_CLOSE_MS','40');
  const h=await bootMain(t);await h.call('ui-state',{screen:'player',settingsTab:'audio'});await h.call('window','close');await wait(120);assert.equal(h.window.destroyed,true);
  await h.openTray();await h.trayCall('tray-action','clips');
  await h.until(()=>h.current&&h.current!==h.window&&h.current.isVisible(),'window again');
  const init=await h.call('init');assert.equal(init.uiState.screen,'clips');assert.deepEqual(init.uiState.filter,{});
  await h.call('window','close');await wait(120);await h.openTray();await h.trayCall('tray-action','settings');
  await h.until(()=>h.current.isVisible()&&!h.current.destroyed,'window again');
  assert.equal((await h.call('init')).uiState.screen,'settings');
 });
 await t.test('quit',async t=>{
  const h=await bootMain(t);await h.openTray();const exited=new Promise(resolve=>{h.onExit=resolve;});
  await h.trayCall('tray-action','quit');await exited;assert.equal(h.exited,true);
 });
});

test('double-click opens Ember and closes the tray window',async t=>{
 const h=await bootMain(t);await h.call('window','close');const win=await h.openTray();await h.trayCall('tray-size',{height:300});
 h.tray.emit('double-click');await h.until(()=>h.window.isVisible(),'main window');
 assert.equal(win.isVisible(),false);
});

test('when the tray window cannot open, the Windows menu stands in',async t=>{
 const h=await bootMain(t);const Original=h.electron.BrowserWindow;
 h.electron.BrowserWindow=class{constructor(){throw new Error('no window');}};t.after(()=>{h.electron.BrowserWindow=Original;});
 h.tray.emit('right-click');
 assert(h.popped,'a menu popped up');
 assert.deepEqual(h.popped.filter(item=>item.label).map(item=>item.label),['Ember’ı Aç','Klip Al','Kurtarmayı Yeniden Dene','Yeniden Başlat','Çıkış']);
 h.electron.BrowserWindow=Original;
});
