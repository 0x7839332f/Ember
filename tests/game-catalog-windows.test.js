const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process');
const {resolveGame}=require('../src/game-catalog');
test('the native watcher and sender resolve the same Steam, Java and saved profile identities',{skip:process.platform!=='win32'},async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'ember-game-parity-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const catalog={version:1,profiles:[{exePath:'C:\\Özel Oyun\\custom.exe',class:'Custom',name:'Özel Oyun',captureMethod:'window'}],steam:[{root:'D:\\Steam Library\\steamapps\\common\\Example',name:'Example',appId:'42'}]};
 const cases=[
  {exe:'tf_win64.exe',expected:true},{exe:'tf_launcher.exe',expected:false},
  {exe:'javaw.exe',class:'GLFW30',title:'Minecraft 1.21',expected:true},
  {exe:'javaw.exe',class:'SunAwtFrame',title:'Minecraft Launcher',expected:false},
  {exe:'javaw.exe',class:'GLFW30',title:'Demo',expected:false},
  {exe:'game.exe',exePath:'d:\\steam library\\steamapps\\common\\example\\game.exe',title:'Example',expected:true},
  {exe:'other.exe',exePath:'D:\\Steam Library\\steamapps\\common\\Example Copy\\other.exe',title:'Other',expected:false},
  {exe:'CrashReportClient.exe',exePath:'D:\\Steam Library\\steamapps\\common\\Example\\CrashReportClient.exe',title:'Crash',expected:false},
  {exe:'custom.exe',exePath:'C:\\Özel Oyun\\custom.exe',class:'Custom',title:'',expected:true},
  {exe:'custom.exe',exePath:'C:\\Özel Oyun\\custom.exe',class:'Other',title:'',expected:false},
  {exe:'tf.exe',target:'quakelive.exe',expected:false}
 ];
 for(const c of cases)assert.equal(!!resolveGame(c,catalog,c.target),c.expected,JSON.stringify(c));
 const catalogFile=path.join(dir,'Oyun Profilleri.json'),casesFile=path.join(dir,'cases.json'),source=path.join(dir,'Parity.cs'),exe=path.join(dir,'parity.exe');
 await fs.writeFile(catalogFile,JSON.stringify(catalog));await fs.writeFile(casesFile,JSON.stringify(cases));
 await fs.writeFile(source,'using System;using System.IO;using System.Reflection;using System.Web.Script.Serialization;class Case{public string exe,exePath,@class,title,target;public bool expected;}class Parity{static int Main(string[] args){var t=typeof(ForegroundWatcher);t.GetField("CatalogueFile",BindingFlags.NonPublic|BindingFlags.Static).SetValue(null,args[0]);t.GetMethod("RefreshCatalogue",BindingFlags.NonPublic|BindingFlags.Static).Invoke(null,null);var m=t.GetMethod("IsGameWindow",BindingFlags.NonPublic|BindingFlags.Static);int n=0;foreach(var c in new JavaScriptSerializer().Deserialize<Case[]>(File.ReadAllText(args[1]))){n++;if((bool)m.Invoke(null,new object[]{c.exe,c.exePath,c.@class,c.title,c.target})!=c.expected){Console.Error.WriteLine("Mismatch: "+n);return n;}}return 0;}}');
 const compiler=path.join(process.env.WINDIR,'Microsoft.NET/Framework64/v4.0.30319/csc.exe');const build=spawnSync(compiler,['/nologo','/target:exe','/main:Parity','/reference:System.Web.Extensions.dll','/out:'+exe,path.join(__dirname,'../tools/windows.cs'),source],{encoding:'utf8',windowsHide:true,timeout:10000});assert.equal(build.status,0,build.stdout+build.stderr);
 const result=spawnSync(exe,[catalogFile,casesFile],{encoding:'utf8',windowsHide:true,timeout:5000});assert.equal(result.status,0,result.stdout+result.stderr);
});
