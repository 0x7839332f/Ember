const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {verifyPackage,MODULES}=require('../tools/verify-package');
const root=path.join(__dirname,'..');
async function fixture(t){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'ember-package-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const add=async(name,bytes='x')=>{const file=path.join(dir,'resources/app/engine/obs',name);await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,bytes);};
 for(const name of MODULES)await add(`core/${name}/${name}.dll`);
 for(const name of ['data/libobs/default.effect','data/obs-studio/license/gplv2.txt','data/obs-studio/authors/AUTHORS','bin/64bit/obs.dll','bin/64bit/libobs-d3d11.dll','bin/64bit/libobs-winrt.dll'])await add(name);
 return{dir,add};
}
async function ignoreRule(){
 const source=await fs.readFile(path.join(root,'tools/package.ps1'),'utf8'),block=source.match(/\$ignore=@\(([\s\S]*?)\r?\n\s*\) -join/)[1];
 return new RegExp(block.split(/\r?\n/).filter(line=>!line.trim().startsWith('#')).join('\n').match(/'[^']+'/g).map(rule=>rule.slice(1,-1)).join('|'));
}
test('packaging keeps only the OBS files the engine uses',async()=>{
 const rule=await ignoreRule(),obs='/engine/obs';
 for(const name of ['core/obs-browser','core/obs-browser/libcef.dll','core/obs-x264','core/obs-websocket','core/win-dshow','obs-plugins','data/obs-plugins','data/obs-scripting','data/obs-studio/locale','data/obs-studio/themes','data/obs-studio/OBSPublicRSAKey.pem','bin/64bit/obs64.pdb','core/win-capture/win-capture.pdb','bin/64bit/obs64.exe'])assert(rule.test(`${obs}/${name}`),name+' must be left out');
 for(const name of ['','/core','/data','/data/libobs/default.effect','/data/obs-studio','/data/obs-studio/license/gplv2.txt','/data/obs-studio/authors/AUTHORS','/bin/64bit/obs.dll','/bin/64bit/libobs-winrt.dll','/bin/64bit/obs-nvenc-test.exe','/bin/64bit/avcodec-62.dll','/core/win-capture/data/graphics-hook64.dll',...MODULES.flatMap(name=>[`/core/${name}`,`/core/${name}/${name}.dll`,`/core/${name}/data/locale/en-US.ini`])])assert(!rule.test(obs+name),name+' must be packaged');
});
test('the packaged module list matches what the engine opens',async()=>{
 const source=await fs.readFile(path.join(root,'tools/native-capture/main.cpp'),'utf8');
 const loaded=source.match(/for\(auto name:\{([^}]+)\}\)loadModule\(name\)/)[1].match(/[\w-]+/g).sort();
 assert.deepEqual(loaded,[...MODULES].sort());
});
test('a trimmed package passes verification',async t=>{const f=await fixture(t);assert.deepEqual((await verifyPackage(f.dir)).problems,[]);});
test('unused modules, debug symbols and unexpected growth stop packaging',async t=>{
 const f=await fixture(t);await f.add('core/obs-browser/libcef.dll');await f.add('bin/64bit/obs64.pdb');await f.add('obs-plugins/64bit/x.dll');await f.add('data/obs-scripting/64bit/x.pyd');
 const {problems}=await verifyPackage(f.dir,{maxBytes:10}),text=problems.join('\n');
 for(const part of ['core/obs-browser','obs64.pdb','package: obs-plugins','data/obs-scripting','the limit is'])assert(text.includes(part),part);
});
test('a missing module or engine file stops packaging',async t=>{
 const f=await fixture(t),engine=path.join(f.dir,'resources/app/engine/obs');await fs.rm(path.join(engine,'core/obs-nvenc'),{recursive:true});await fs.rm(path.join(engine,'data/obs-studio/license/gplv2.txt'));
 const text=(await verifyPackage(f.dir)).problems.join('\n');assert(text.includes('Missing OBS component: core/obs-nvenc'));assert(text.includes('gplv2.txt'));
});
test('setup clears retired engine files only from an existing Ember, before copying',async()=>{
 const script=await fs.readFile(path.join(root,'tools/installer/ember.nsi'),'utf8');
 const guard=script.indexOf('${If} ${FileExists} "$INSTDIR\\Ember.exe"'),copy=script.indexOf('File /r "${RUNTIME}');assert(guard>0&&copy>guard);
 assert.deepEqual(script.match(/RMDir \/r .+/g).map(line=>line.trim()),['RMDir /r "$INSTDIR\\resources\\app\\engine\\obs\\core"','RMDir /r "$INSTDIR\\resources\\app\\engine\\obs\\data"']);
 for(const match of script.matchAll(/RMDir \/r/g))assert(match.index>guard&&match.index<copy);
});
