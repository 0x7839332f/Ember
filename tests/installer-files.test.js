const test=require('node:test'),assert=require('node:assert/strict');
const manifest=require('../tools/installer/files');
test('the uninstall list names only packaged files, never settings, clips or its own bookkeeping',()=>{
 const list=manifest.uninstallList(['Ember.exe','resources/app/src/main.js','tools/$file.txt','locales/tr.pak','Uninstall.exe','installation.ini']).trim().split('\n');
 assert.deepEqual(list,['Ember.exe','resources/app/src/main.js','tools/$file.txt','locales/tr.pak']);
});
test('the uninstall list rejects absolute, traversal and line-injection paths',()=>{
 for(const bad of ['../secret','C:/Windows/system.ini','/root','a/../../b','a\nb.txt','a\\..\\b'])assert.throws(()=>manifest.uninstallList([bad]));
});
