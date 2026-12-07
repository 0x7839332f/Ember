const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

test('the built UI refreshes the update view after every update render',()=>{
 const html=read('src/index.html');
 assert.match(html,/window\.EmberUpdateView\?\.\(updateUI\.state\);\s*\}\s*function receiveUpdateState/);
 assert.match(html,/uiUpdates=window\.EmberUIUpdates\.attach/);
});

test('update view hides actions that do not fit the state and never repeats the current version as new',()=>{
 const src=read('src/ui-updates.js');
 assert.match(src,/download\.hidden=!\['available','downloading'\]\.includes\(status\)/);
 assert.match(src,/install\.hidden=!\['ready','installing'\]\.includes\(status\)/);
 assert.match(src,/newer=!!latest&&latest!==current/);
});

test('the quick capture panel lives outside the draggable title bar and open overlays disable dragging',()=>{
 const src=read('src/ui-refresh.js');
 assert.match(src,/if\(panel\)root\.append\(panel\)/);
 assert.doesNotMatch(src,/topbar\.append\(panel\)/);
 assert.match(src,/:has\(dialog\[open\]\) \.sk-topbar/);
 assert.match(src,/:has\(\[popover\]:popover-open\) \.sk-topbar/);
});
