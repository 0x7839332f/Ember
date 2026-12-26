// Builds the real Setup.exe around a small stand-in application and runs it in
// sandbox mode: registry values, Start menu and desktop links all land in a
// temporary folder, so this machine's own Ember setup is never touched.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),sync=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync,spawn}=require('node:child_process');
const root=path.join(__dirname,'..'),csc=path.join(process.env.WINDIR||'C:\\Windows','Microsoft.NET','Framework64','v4.0.30319','csc.exe');
const skip=process.platform!=='win32'||!sync.existsSync(csc);
const read=file=>fs.readFile(file,'utf8');
const exists=file=>fs.access(file).then(()=>true,()=>false);
// The uninstaller's own file goes a moment after it exits.
async function gone(file){for(let i=0;i<40&&await exists(file);i++)await new Promise(r=>setTimeout(r,250));return !await exists(file);}

let built;
async function build(t){
 if(built)return built;
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'ember-setup-test-'));
 const app=path.join(dir,'app','Ember-win32-x64');
 await fs.mkdir(path.join(app,'resources','app','engine'),{recursive:true});
 await fs.writeFile(path.join(app,'Ember.exe'),'stand-in, never run');
 await fs.writeFile(path.join(app,'resources','app','package.json'),'{"version":"9.8.7"}');
 // Enough data for more than one compressed block's worth of bookkeeping.
 await fs.writeFile(path.join(app,'resources','app','engine','big.bin'),Buffer.alloc(3*1024*1024,7));
 await fs.writeFile(path.join(app,'LICENSE'),'GPL');
 const output=path.join(dir,'Setup.exe');
 const result=spawnSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',path.join(root,'tools','installer','build.ps1'),'-Runtime',app,'-Version','9.8.7','-Output',output,'-Work',path.join(dir,'work')],{encoding:'utf8',windowsHide:true,timeout:240000});
 assert.equal(result.status,0,result.stdout+result.stderr);
 built={dir,app,output};
 return built;
}
// The long form of the folder: a runner's temp folder can come in its short 8.3 form.
async function sandbox(t){const dir=await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'ember-setup-sandbox-')));t.after(()=>fs.rm(dir,{recursive:true,force:true}));return dir;}
function run(exe,args){const r=spawnSync(exe,args,{encoding:'utf8',windowsHide:true,timeout:120000});return r;}
async function registry(box){return JSON.parse(await read(path.join(box,'registry.json')));}
const UNINSTALL='Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Ember',RUN='Software\\Microsoft\\Windows\\CurrentVersion\\Run';

test.after(async()=>{if(built)await fs.rm(built.dir,{recursive:true,force:true});});

test('setup installs every file, the preferences, shortcuts and the Apps entry, and uninstall takes only its own files',{skip},async t=>{
 const {output}=await build(t),box=await sandbox(t),target=path.join(box,'Local','Programs','Ember');
 const install=run(output,['/S','/LANG=en','/MINIMIZED=1','--sandbox',box]);
 assert.equal(install.status,0,install.stderr);
 assert.equal(await read(path.join(target,'resources','app','package.json')),'{"version":"9.8.7"}');
 assert.equal((await fs.stat(path.join(target,'resources','app','engine','big.bin'))).size,3*1024*1024);
 assert(await exists(path.join(target,'Uninstall.exe')),'the matching uninstaller is installed');
 const ini=await read(path.join(target,'installation.ini'));
 assert.match(ini,/^\[Setup\]\r\nid=\{[0-9A-F-]{36}\}\r\nlanguage=en\r\nlaunch=1\r\nlaunchMinimized=1\r\nautoBuffer=1\r\n$/);
 const values=await registry(box);
 assert.equal(values[UNINSTALL].InstallLocation,target);assert.equal(values[UNINSTALL].DisplayVersion,'9.8.7');assert.equal(values[UNINSTALL].UninstallString,'"'+path.join(target,'Uninstall.exe')+'"');
 assert.equal(values[RUN].Ember,'"'+path.join(target,'Ember.exe')+'" --startup');
 assert(await exists(path.join(box,'Desktop','Ember.lnk')));assert(await exists(path.join(box,'Programs','Ember','Ember.lnk')));
 // Something the user put there, settings and clips must survive uninstalling.
 await fs.writeFile(path.join(target,'my-notes.txt'),'mine');
 const settings=path.join(box,'Roaming','Ember','settings.json');await fs.mkdir(path.dirname(settings),{recursive:true});await fs.writeFile(settings,'{"duration":120}');
 const clip=path.join(box,'Videos','Ember','clip.mp4');await fs.mkdir(path.dirname(clip),{recursive:true});await fs.writeFile(clip,'clip');
 const remove=run(path.join(target,'Uninstall.exe'),['/S','--sandbox',box]);
 assert.equal(remove.status,0,remove.stderr);
 assert(!await exists(path.join(target,'Ember.exe')));assert(!await exists(path.join(target,'resources')));assert(await gone(path.join(target,'Uninstall.exe')));
 assert.equal(await read(path.join(target,'my-notes.txt')),'mine');
 assert.equal(await read(settings),'{"duration":120}');assert.equal(await read(clip),'clip');
 const after=await registry(box);assert.equal(after[UNINSTALL],undefined);assert.equal(after[RUN].Ember,undefined);
 assert(!await exists(path.join(box,'Desktop','Ember.lnk')));assert(!await exists(path.join(box,'Programs','Ember')));
});

test('installing over Ember replaces the old version whole, keeps choices from settings and leaves another Ember’s sign-in alone',{skip},async t=>{
 const {output}=await build(t),box=await sandbox(t),target=path.join(box,'Games','Ember');
 const settings=path.join(box,'Roaming','Ember','settings.json');await fs.mkdir(path.dirname(settings),{recursive:true});await fs.writeFile(settings,JSON.stringify({language:'tr',launch:false,launchMinimized:true,autoBuffer:false}));
 assert.equal(run(output,['/S','--sandbox',box,'/D='+target]).status,0);
 assert.match(await read(path.join(target,'installation.ini')),/language=tr\r\nlaunch=0\r\nlaunchMinimized=1\r\nautoBuffer=0/);
 // A retired file of the old version, and another Ember's start-up entry.
 await fs.writeFile(path.join(target,'resources','retired.dll'),'old');
 const reg=await registry(box);reg[RUN]={Ember:'"C:\\Elsewhere\\Ember.exe" --startup'};await fs.writeFile(path.join(box,'registry.json'),JSON.stringify(reg));
 assert.equal(run(output,['/S','/DESKTOP=0','--sandbox',box,'/D='+target]).status,0);
 assert(!await exists(path.join(target,'resources','retired.dll')),'no file of the old version is left behind');
 assert(await exists(path.join(target,'Ember.exe')));
 const values=await registry(box);assert.equal(values[RUN].Ember,'"C:\\Elsewhere\\Ember.exe" --startup');assert.equal(values[UNINSTALL].DesktopShortcut,0);
 assert(!await exists(path.join(box,'Desktop','Ember.lnk')),'a shortcut it made before goes when turned off');
 const leftovers=(await fs.readdir(path.dirname(target))).filter(name=>name.startsWith('.'));assert.deepEqual(leftovers,[]);
});

test('setup refuses a folder with other things in it and never closes a running Ember',{skip},async t=>{
 const {output}=await build(t),box=await sandbox(t);
 const busy=path.join(box,'Busy');await fs.mkdir(busy,{recursive:true});await fs.writeFile(path.join(busy,'keep.txt'),'keep');
 const refused=run(output,['/S','--sandbox',box,'/D='+busy]);
 assert.equal(refused.status,1);assert.match(refused.stderr,/not empty|boş değil/);assert.deepEqual(await fs.readdir(busy),['keep.txt']);
 const target=path.join(box,'Ember');assert.equal(run(output,['/S','--sandbox',box,'/D='+target]).status,0);
 // A process named Ember running from the install folder stands in for the app.
 await fs.copyFile(path.join(process.env.WINDIR,'System32','PING.EXE'),path.join(target,'Ember.exe'));
 const child=spawn(path.join(target,'Ember.exe'),['-n','30','127.0.0.1'],{windowsHide:true,stdio:'ignore'});
 await new Promise(r=>setTimeout(r,500));
 const again=run(output,['/S','--sandbox',box,'/D='+target]);
 assert.equal(again.status,2,'setup stops and says Ember is running');
 const remove=run(path.join(target,'Uninstall.exe'),['/S','--sandbox',box]);
 assert.equal(remove.status,2,'uninstall stops too');assert(await exists(path.join(target,'Uninstall.exe')));
 assert.equal(child.exitCode,null,'the running Ember was not closed');
 const exited=new Promise(r=>child.once('exit',r));child.kill();await exited;
});

test('uninstalling with settings removes them, but not a clip folder kept among them',{skip},async t=>{
 const {output}=await build(t),box=await sandbox(t),target=path.join(box,'Ember');
 assert.equal(run(output,['/S','--sandbox',box,'/D='+target]).status,0);
 const data=path.join(box,'Roaming','Ember'),clips=path.join(data,'Clips');await fs.mkdir(clips,{recursive:true});
 await fs.writeFile(path.join(data,'settings.json'),JSON.stringify({folder:clips}));await fs.writeFile(path.join(clips,'a.mp4'),'clip');
 assert.equal(run(path.join(target,'Uninstall.exe'),['/S','/SETTINGS=1','--sandbox',box]).status,0);
 assert(!await exists(path.join(data,'settings.json')));assert.equal(await read(path.join(clips,'a.mp4')),'clip');
 assert.equal(run(output,['/S','--sandbox',box,'/D='+target]).status,0);
 await fs.writeFile(path.join(data,'settings.json'),'{}');
 assert.equal(run(path.join(target,'Uninstall.exe'),['/S','/SETTINGS=1','--sandbox',box]).status,0);
 assert(!await exists(data),'with clips elsewhere the whole settings folder goes');
});

test('every page of setup and uninstall can be drawn',{skip},async t=>{
 const {output}=await build(t),box=await sandbox(t),shots=path.join(box,'shots');await fs.mkdir(shots);
 const result=run(output,['--sandbox',box,'--shot',shots]);assert.equal(result.status,0,result.stderr);
 assert.deepEqual((await fs.readdir(shots)).sort(),['setup-choose.png','setup-done.png','setup-error.png','setup-running.png','setup-working.png','uninstall-confirm.png','uninstall-removed.png']);
});
