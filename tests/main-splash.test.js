const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {bootMain}=require('./helpers/main-harness');

test('the start-up card appears only while a slow window loads, never takes focus, and is gone once the window shows',async t=>{
 await t.test('slow load',async t=>{
  const h=await bootMain(t,{env:{EMBER_NEW_UI:'1'},settings:{launchMinimized:false},loadDelay:700});await h.settle();
  const splash=h.overlays.find(win=>String(win.loaded).endsWith(path.join('ui','splash.html')));
  assert(splash,'the card was opened');assert.equal(splash.options.focusable===false||splash.options.skipTaskbar,true);
  const data=JSON.parse(splash.loadOptions.hash);assert.equal(data.version,'0.8.22');assert.equal(data.label,'Açılıyor');
  assert.equal(splash.destroyed,true,'closed when the window showed');assert.equal(h.window.isVisible(),true);
 });
 await t.test('quick load',async t=>{
  const h=await bootMain(t,{env:{EMBER_NEW_UI:'1'},settings:{launchMinimized:false}});await h.settle();
  assert.equal(h.overlays.length,0,'no card flashes on a quick start');assert.equal(h.window.isVisible(),true);
  assert.equal(h.window.options.backgroundColor,'#181918');
 });
 await t.test('starting in the tray',async t=>{
  const h=await bootMain(t,{env:{EMBER_NEW_UI:'1'},argv:['--startup'],settings:{launch:true,launchMinimized:true},loadDelay:700});await h.settle();
  assert.equal(h.overlays.length,0);assert.equal(h.window.isVisible(),false);
 });
});
