// Opt-in smoke of the new player on a real clip: node tests/player-smoke.js <clip.mp4> [app root]
// Copies the clip into an isolated profile, opens it from the new interface and measures how long
// the picture and the separate audio tracks take; then trims 3 s for Discord. The clipboard is not
// touched (the copy command is recorded instead) and the original clip is only read.
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
(async()=>{
 const source=path.resolve(process.argv[2]||''),app=path.resolve(process.argv[3]||path.join(__dirname,'..')),dir=await fs.mkdtemp(path.join(os.tmpdir(),'ember-player-'));
 try{
  assert((await fs.stat(source)).isFile(),'pass a real clip');
  const appData=path.join(dir,'AppData'),profile=path.join(appData,'Ember'),videos=path.join(dir,'Klipler'),game=path.join(videos,'Oyun');await fs.mkdir(profile,{recursive:true});await fs.mkdir(game,{recursive:true});
  const copy=path.join(game,'Gerçek klip.mp4');await fs.copyFile(source,copy);
  await fs.writeFile(path.join(profile,'settings.json'),JSON.stringify({launch:false,autoBuffer:false,launchMinimized:true,hotkey:'Ctrl+Alt+Shift+F10',folder:videos,language:'tr'}));
  const out=path.join(dir,'result.json'),fixture=path.join(dir,'fixture.js');
  const inspect=`(async()=>{
   const wait=ms=>new Promise(r=>setTimeout(r,ms)),until=async(check,label,limit=60000)=>{const end=performance.now()+limit;while(performance.now()<end){const v=check();if(v)return v;await wait(10);}throw Error('timed out: '+label);};
   await until(()=>document.querySelector('.thumb'),'clip card');
   const opened=performance.now();document.querySelector('.thumb').click();
   const video=await until(()=>document.querySelector('video'),'video');
   await until(()=>video.currentTime>0.2,'picture playing');const picture=performance.now()-opened;
   await until(()=>video.muted,'separate audio',30000);const audio=performance.now()-opened;
   video.pause();
   const edit=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Düzenle');edit.click();
   await until(()=>document.querySelector('.timeline'),'editor');video.currentTime=10;await wait(200);
   dispatchEvent(new KeyboardEvent('keydown',{key:'i',bubbles:true}));video.currentTime=13;await wait(200);dispatchEvent(new KeyboardEvent('keydown',{key:'o',bubbles:true}));
   [...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Paylaş').click();
   await until(()=>document.querySelector('.share-panel'),'share panel');
   const started=performance.now();[...document.querySelectorAll('.share-panel button')].find(b=>b.textContent.includes('Hazırla')).click();
   await until(()=>document.querySelector('.share-done'),'discord file',180000);
   return{picture:Math.round(picture),audio:Math.round(audio),exportMs:Math.round(performance.now()-started),panel:document.querySelector('.share-panel').innerText,tracks:document.querySelectorAll('.track').length};
  })()`;
  await fs.writeFile(fixture,`const cp=require('child_process'),realExec=cp.execFile,copies=[];cp.execFile=(file,args,options,callback)=>{if(/powershell\\.exe$/i.test(file)){copies.push(options.env.EMBER_CLIPBOARD_FILE);setImmediate(()=>callback(null,'',''));return{};}return realExec(file,args,options,callback);};
const {app,BrowserWindow}=require('electron'),fs=require('fs');app.setPath('appData',${JSON.stringify(appData)});app.setPath('videos',${JSON.stringify(videos)});process.argv.push('--startup','--new-ui');require(${JSON.stringify(path.join(app,'src/updates.js'))}).Updates.prototype.check=async function(){return this.state();};require(${JSON.stringify(path.join(app,'src/main.js'))});const wait=ms=>new Promise(r=>setTimeout(r,ms)),problems=[];app.on('web-contents-created',(_e,c)=>c.on('console-message',e=>{if(e.level==='error')problems.push(e.message);}));app.whenReady().then(async()=>{try{let w;for(let i=0;i<300;i++){w=BrowserWindow.getAllWindows()[0];if(w&&await w.webContents.executeJavaScript("document.documentElement.dataset.nativeReady==='true'"))break;await wait(30);}w.webContents.setBackgroundThrottling(false);const result=await w.webContents.executeJavaScript(${JSON.stringify(inspect)});result.copies=copies;result.problems=problems;fs.writeFileSync(${JSON.stringify(out)},JSON.stringify(result));}catch(e){fs.writeFileSync(${JSON.stringify(out)},JSON.stringify({error:e.stack,problems}));}finally{app.quit();}});`);
  const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;const child=spawnSync(require('electron'),[fixture],{env,windowsHide:true,encoding:'utf8',timeout:300000});
  const result=JSON.parse(await fs.readFile(out));assert(!result.error,result.error+'\n'+JSON.stringify(result.problems)+'\n'+child.stderr);
  const made=(await fs.readdir(game)).filter(name=>name!=='Gerçek klip.mp4');
  assert.equal(result.copies.length,1);assert(made.some(name=>result.copies[0].endsWith(name)),'the new Discord file went to the clipboard');
  const stat=await fs.stat(path.join(game,made[0]));assert(stat.size<10*1024*1024,'Discord file under 10 MB');
  console.log(JSON.stringify({pictureMs:result.picture,separateAudioMs:result.audio,discordExportMs:result.exportMs,discordFileMB:+(stat.size/1e6).toFixed(1),tracks:result.tracks,consoleErrors:result.problems.length}));
 }finally{await fs.rm(dir,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1;});
