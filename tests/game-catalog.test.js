const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {resolveGame,discoverSteamGames,GameCatalog}=require('../src/game-catalog');
test('Minecraft Java needs a game window signature; unrelated Java and launchers are not games',()=>{
 for(const w of [{exe:'javaw.exe',class:'GLFW30',title:'Minecraft 1.21.4'},{exe:'java.exe',class:'LWJGL',title:'Lunar Client 1.8.9'}])assert.equal(resolveGame(w).name,'Minecraft');
 for(const w of [{exe:'javaw.exe',class:'SunAwtFrame',title:'Minecraft Launcher'},{exe:'java.exe',class:'GLFW30',title:'Java Demo'}])assert.equal(resolveGame(w),null);
 assert.equal(resolveGame({exe:'TF_WIN64.EXE'}).name,'Team Fortress 2');
});
test('Steam catalogue matches executable folder boundaries, excludes helpers and respects explicit targets',()=>{
 const catalog={steam:[{root:'D:\\SteamLibrary\\steamapps\\common\\A Game',name:'A Game',appId:'42'}]};
 assert.equal(resolveGame({exe:'game.exe',exePath:'d:\\steamlibrary\\steamapps\\common\\a game\\bin\\game.exe',title:'A Game'},catalog).name,'A Game');
 assert.equal(resolveGame({exe:'other.exe',exePath:'D:\\SteamLibrary\\steamapps\\common\\A Game Copy\\other.exe',title:'Other'},catalog),null);
 assert.equal(resolveGame({exe:'UnityCrashHandler64.exe',exePath:'D:\\SteamLibrary\\steamapps\\common\\A Game\\UnityCrashHandler64.exe',title:'Crash'},catalog),null);
 assert.equal(resolveGame({exe:'tf.exe'},catalog,'quakelive.exe'),null);
});
test('a user profile persists name and capture preference without classifying every Java program',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'ember-games-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));const file=path.join(dir,'games.json'),c=new GameCatalog(file,{steamRoots:async()=>[]});await c.load();
 await c.saveProfile({exePath:'C:\\Java\\javaw.exe',class:'GLFW30',name:'Minecraft',captureMethod:'game'});
 const reopened=new GameCatalog(file,{steamRoots:async()=>[]});await reopened.load();
 assert.equal(resolveGame({exe:'javaw.exe',exePath:'C:\\Java\\javaw.exe',class:'GLFW30'},reopened.data).captureMethod,'game');
 assert.equal(resolveGame({exe:'javaw.exe',exePath:'C:\\Java\\javaw.exe',class:'SunAwtFrame'},reopened.data),null);
 await assert.rejects(c.saveProfile({exePath:'relative.exe',name:'Broken',captureMethod:'auto'}));
});
test('Steam discovery reads additional libraries and Unicode manifests without scanning executable trees',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'ember-steam-')),other=path.join(root,'İkinci Kütüphane');t.after(()=>fs.rm(root,{recursive:true,force:true}));
 await fs.mkdir(path.join(root,'steamapps'),{recursive:true});await fs.mkdir(path.join(other,'steamapps'),{recursive:true});
 await fs.writeFile(path.join(root,'steamapps','libraryfolders.vdf'),'"libraryfolders" { "0" { "path" "'+other.replaceAll('\\','\\\\')+'" } }');
 await fs.writeFile(path.join(other,'steamapps','appmanifest_42.acf'),'"AppState" { "appid" "42" "name" "Türkçe Oyun" "installdir" "Türkçe Oyun" }');
 await fs.writeFile(path.join(other,'steamapps','appmanifest_43.acf'),'"AppState" { "appid" "43" "name" "Bad" "installdir" "../Escape" }');
 const games=await discoverSteamGames([root]);assert.equal(games.length,1);assert.equal(games[0].name,'Türkçe Oyun');assert.equal(games[0].root,path.join(await fs.realpath(other),'steamapps','common','Türkçe Oyun'));
});
