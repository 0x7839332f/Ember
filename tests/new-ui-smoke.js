// Opt-in smoke of the new interface in real Electron: node tests/new-ui-smoke.js [app root] [screenshot folder]
// Isolated app data, the actual main process, preload and media tools, real clip files, no capture session.
// The window stays hidden; it checks the page loads under its CSP, shows the real library and that a
// favourite set from the keyboard reaches clip-metadata.json.
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
(async()=>{
 const app=path.resolve(process.argv[2]||path.join(__dirname,'..')),shots=process.argv[3]?path.resolve(process.argv[3]):null,dir=await fs.mkdtemp(path.join(os.tmpdir(),'ember-new-ui-'));
 try{
  const appData=path.join(dir,'AppData'),profile=path.join(appData,'Ember'),videos=path.join(dir,'Klipler');await fs.mkdir(profile,{recursive:true});
  const files=[['Team Fortress 2','Havada çifte vuruş.mp4','testsrc2'],['Team Fortress 2','Son saniye savunması.mp4','smptebars'],['Quake Live','Köprüde üç kişi.mp4','rgbtestsrc']];
  for(const [game,name,source]of files){await fs.mkdir(path.join(videos,game),{recursive:true});const ff=spawnSync(path.join(app,'tools/ffmpeg.exe'),['-v','error','-n','-f','lavfi','-i',source+'=size=640x360:rate=30','-t','2','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p',path.join(videos,game,name)],{windowsHide:true,encoding:'utf8',timeout:20000});assert.equal(ff.status,0,ff.stderr);}
  await fs.writeFile(path.join(profile,'settings.json'),JSON.stringify({launch:false,autoBuffer:false,launchMinimized:true,hotkey:'Ctrl+Alt+Shift+F10',folder:videos,language:'tr'}));
  const out=path.join(dir,'result.json'),fixture=path.join(dir,'fixture.js');
  const inspect=`(async()=>{
   const wait=ms=>new Promise(r=>setTimeout(r,ms)),until=async(check,label)=>{for(let i=0;i<600;i++){const v=check();if(v)return v;await wait(25);}throw Error('timed out: '+label);};
   await until(()=>document.querySelectorAll('.card').length===3,'three cards');await document.fonts.ready;
   const names=[...document.querySelectorAll('.card .name')].map(e=>e.textContent.trim()),games=[...document.querySelectorAll('.games .game-name')].map(e=>e.textContent),count=document.querySelector('.page-count').textContent;
   const font=document.fonts.check('600 14px "Hanken Grotesk"');
   const thumb=document.querySelector('.thumb');thumb.focus();thumb.dispatchEvent(new MouseEvent('click',{bubbles:true,ctrlKey:true}));thumb.dispatchEvent(new KeyboardEvent('keydown',{key:'f',bubbles:true}));
   await until(()=>document.querySelector('.fav-mark')||document.querySelector('.card-tools'),'favourite mark');
   return{names,games,count,font,title:document.querySelector('.page-title').textContent,rec:document.querySelector('.rec-title').textContent,favouriteName:thumb.getAttribute('aria-label')};
  })()`;
  await fs.writeFile(fixture,`const {app,BrowserWindow}=require('electron'),fs=require('fs');app.disableHardwareAcceleration();app.setPath('appData',${JSON.stringify(appData)});app.setPath('videos',${JSON.stringify(videos)});process.argv.push('--startup','--new-ui');require(${JSON.stringify(path.join(app,'src/updates.js'))}).Updates.prototype.check=async function(){return this.state();};require(${JSON.stringify(path.join(app,'src/main.js'))});const wait=ms=>new Promise(r=>setTimeout(r,ms)),problems=[];app.on('web-contents-created',(_e,contents)=>contents.on('console-message',event=>{if(event.level==='error'||event.level==='warning')problems.push(event.message);}));app.whenReady().then(async()=>{try{let w;for(let i=0;i<200;i++){w=BrowserWindow.getAllWindows()[0];if(w&&await w.webContents.executeJavaScript("document.documentElement.dataset.nativeReady==='true'"))break;await wait(30);}if(!w)throw Error('No main window');const result=await w.webContents.executeJavaScript(${JSON.stringify(inspect)});result.page=w.webContents.getURL();result.visible=w.isVisible();result.problems=problems;const shots=${JSON.stringify(shots)};if(shots){for(const [width,height]of [[1280,800],[1920,1080]]){w.setContentSize(width,height);await wait(500);const image=await w.webContents.capturePage();fs.writeFileSync(require('path').join(shots,'new-ui-'+width+'.png'),image.toPNG());}}fs.writeFileSync(${JSON.stringify(out)},JSON.stringify(result));}catch(e){fs.writeFileSync(${JSON.stringify(out)},JSON.stringify({error:e.stack,problems}));}finally{app.quit();}});`);
  const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;const child=spawnSync(require('electron'),[fixture],{env,windowsHide:true,encoding:'utf8',timeout:60000});assert.equal(child.status,0,child.stderr);
  const result=JSON.parse(await fs.readFile(out));assert(!result.error,result.error+'\n'+JSON.stringify(result.problems));
  assert.match(result.page,/\/src\/ui\/index\.html$/);assert.equal(result.visible,false);assert.equal(result.font,true);assert.equal(result.title,'Tüm klipler');assert.equal(result.rec,'Kayıt kapalı');
  assert.deepEqual([...result.names].sort(),['Havada çifte vuruş','Köprüde üç kişi','Son saniye savunması']);assert.deepEqual(result.games,['Team Fortress 2','Quake Live']);assert.match(result.count,/^3 klip, /);
  assert.deepEqual(result.problems.filter(message=>!/Electron Security Warning/.test(message)),[]);
  const metadata=JSON.parse(await fs.readFile(path.join(profile,'clip-metadata.json'),'utf8'));assert.equal(Object.values(metadata.entries).filter(entry=>entry.favorite).length,1);
  console.log(JSON.stringify({page:'src/ui/index.html',clips:result.names.length,games:result.games,font:result.font,favouriteSaved:true,consoleProblems:0,screenshots:shots?2:0}));
 }finally{await fs.rm(dir,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1;});
