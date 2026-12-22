// Opt-in smoke of the new interface in real Electron: node tests/new-ui-smoke.js [app root] [screenshot folder]
// Isolated app data, the actual main process, preload and media tools, real clip files, no capture session.
// The window stays hidden; it checks the page loads under its CSP, shows the real library, that a
// favourite set from the keyboard reaches clip-metadata.json, and that every Settings page opens,
// a switch saves to settings.json and the licences show. A second run with no settings file at all
// checks the first-start questions appear and recording waits for them (that window is shown).
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
(async()=>{
 const app=path.resolve(process.argv[2]||path.join(__dirname,'..')),shots=process.argv[3]?path.resolve(process.argv[3]):null,dir=await fs.mkdtemp(path.join(os.tmpdir(),'ember-new-ui-'));
 try{
  const appData=path.join(dir,'AppData'),profile=path.join(appData,'Ember'),videos=path.join(dir,'Klipler');await fs.mkdir(profile,{recursive:true});
  const files=[['Team Fortress 2','Havada çifte vuruş.mp4','testsrc2'],['Team Fortress 2','Son saniye savunması.mp4','smptebars'],['Quake Live','Köprüde üç kişi.mp4','rgbtestsrc']];
  for(const [game,name,source]of files){await fs.mkdir(path.join(videos,game),{recursive:true});const ff=spawnSync(path.join(app,'tools/ffmpeg.exe'),['-v','error','-n','-f','lavfi','-i',source+'=size=640x360:rate=30','-t','2','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p',path.join(videos,game,name)],{windowsHide:true,encoding:'utf8',timeout:20000});assert.equal(ff.status,0,ff.stderr);}
  await fs.writeFile(path.join(profile,'settings.json'),JSON.stringify({launch:true,autoBuffer:false,launchMinimized:true,hotkey:'Ctrl+Alt+Shift+F10',folder:videos,language:'tr'}));
  const out=path.join(dir,'result.json'),fixture=path.join(dir,'fixture.js');
  const inspect=`(async()=>{
   const wait=ms=>new Promise(r=>setTimeout(r,ms)),until=async(check,label)=>{for(let i=0;i<600;i++){const v=check();if(v)return v;await wait(25);}throw Error('timed out: '+label);};
   await until(()=>document.querySelectorAll('.card').length===3,'three cards');await document.fonts.ready;
   const names=[...document.querySelectorAll('.card .name')].map(e=>e.textContent.trim()),games=[...document.querySelectorAll('.games .game-name')].map(e=>e.textContent),count=document.querySelector('.page-count').textContent;
   const font=document.fonts.check('600 14px "Hanken Grotesk"');
   const thumb=document.querySelector('.thumb');thumb.focus();thumb.dispatchEvent(new MouseEvent('click',{bubbles:true,ctrlKey:true}));thumb.dispatchEvent(new KeyboardEvent('keydown',{key:'f',bubbles:true}));
   await until(()=>document.querySelector('.fav-mark')||document.querySelector('.card-tools'),'favourite mark');
   const title=document.querySelector('.page-title').textContent,rec=document.querySelector('.rec-title').textContent;
   document.querySelectorAll('.nav .row')[2].click();await until(()=>document.querySelector('.set-tabs'),'settings');
   const tabs=[...document.querySelectorAll('.set-tabs [role=tab]')].map(e=>e.textContent),rows={};
   for(const id of ['recording','audio','general','advanced']){document.getElementById('set-tab-'+id).click();await until(()=>document.querySelector('#set-panel .set-row'),id);await wait(300);rows[id]=document.querySelectorAll('#set-panel .set-row').length;}
   document.getElementById('set-tab-audio').click();const sound=()=>document.querySelector('[role=switch][aria-label="Ses çal"]');await until(sound,'sound switch');
   const soundBefore=sound().getAttribute('aria-checked');sound().click();await until(()=>sound().getAttribute('aria-checked')!==soundBefore,'sound saved');
   await until(()=>document.querySelector('[aria-label^="Mikrofon aygıtı"]'),'microphone choice');await wait(1500);
   document.getElementById('set-tab-recording').click();const free=await until(()=>[...document.querySelectorAll('#set-panel .set-hint')].map(e=>e.textContent).find(text=>/GB boş|MB boş/.test(text)),'free space');
   document.getElementById('set-tab-general').click();(await until(()=>[...document.querySelectorAll('#set-panel button')].find(b=>b.textContent==='Göster'),'licence button')).click();
   const licences=await until(()=>document.querySelector('.license-text')?.textContent.includes('Preact'),'licences');
   document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));document.activeElement?.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
   document.querySelectorAll('.nav .row')[0].click();await until(()=>document.querySelectorAll('.card').length===3,'back to clips');
   return{names,games,count,font,title,rec,favouriteName:thumb.getAttribute('aria-label'),tabs,rows,soundBefore,free,licences};
  })()`;
  await fs.writeFile(fixture,`const {app,BrowserWindow}=require('electron'),fs=require('fs');app.disableHardwareAcceleration();app.setPath('appData',${JSON.stringify(appData)});app.setPath('videos',${JSON.stringify(videos)});process.argv.push('--startup','--new-ui');require(${JSON.stringify(path.join(app,'src/updates.js'))}).Updates.prototype.check=async function(){return this.state();};require(${JSON.stringify(path.join(app,'src/main.js'))});const wait=ms=>new Promise(r=>setTimeout(r,ms)),problems=[];app.on('web-contents-created',(_e,contents)=>contents.on('console-message',event=>{if(event.level==='error'||event.level==='warning')problems.push(event.message);}));app.whenReady().then(async()=>{try{let w;for(let i=0;i<200;i++){w=BrowserWindow.getAllWindows()[0];if(w&&await w.webContents.executeJavaScript("document.documentElement.dataset.nativeReady==='true'"))break;await wait(30);}if(!w)throw Error('No main window');const startedVisible=w.isVisible();w.show();await wait(300);const result=await w.webContents.executeJavaScript(${JSON.stringify(inspect)});result.page=w.webContents.getURL();result.visible=startedVisible;result.problems=problems;const shots=${JSON.stringify(shots)};if(shots){for(const [width,height]of [[1280,800],[1920,1080]]){w.setContentSize(width,height);await wait(500);const image=await w.webContents.capturePage();fs.writeFileSync(require('path').join(shots,'new-ui-'+width+'.png'),image.toPNG());}}fs.writeFileSync(${JSON.stringify(out)},JSON.stringify(result));}catch(e){fs.writeFileSync(${JSON.stringify(out)},JSON.stringify({error:e.stack,problems}));}finally{app.quit();}});`);
  const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;const child=spawnSync(require('electron'),[fixture],{env,windowsHide:true,encoding:'utf8',timeout:60000});assert.equal(child.status,0,child.stderr);
  const result=JSON.parse(await fs.readFile(out));assert(!result.error,result.error+'\n'+JSON.stringify(result.problems));
  assert.match(result.page,/\/src\/ui\/index\.html$/);assert.equal(result.visible,false);assert.equal(result.font,true);assert.equal(result.title,'Tüm klipler');assert.equal(result.rec,'Kayıt kapalı');
  assert.deepEqual([...result.names].sort(),['Havada çifte vuruş','Köprüde üç kişi','Son saniye savunması']);assert.deepEqual(result.games,['Team Fortress 2','Quake Live']);assert.match(result.count,/^3 klip, /);
  assert.deepEqual(result.problems.filter(message=>!/Electron Security Warning/.test(message)),[]);
  const metadata=JSON.parse(await fs.readFile(path.join(profile,'clip-metadata.json'),'utf8'));assert.equal(Object.values(metadata.entries).filter(entry=>entry.favorite).length,1);
  assert.deepEqual(result.tabs,['Kayıt','Ses','Genel','Gelişmiş']);for(const [tab,rows]of Object.entries(result.rows))assert(rows>=4,tab+' has its rows');
  const saved=JSON.parse(await fs.readFile(path.join(profile,'settings.json'),'utf8'));assert.equal(String(saved.sound),result.soundBefore==='true'?'false':'true','the switch reached settings.json');
  assert.equal(saved.welcomeDone,true,'an existing settings file never asks the first-start questions');assert.equal(result.licences,true);assert.match(result.free,/boş/);
  // A first start: no settings file. The questions show, and recording waits for them.
  const fresh=path.join(dir,'Fresh'),freshOut=path.join(dir,'fresh.json'),freshFixture=path.join(dir,'fresh.js');await fs.mkdir(fresh,{recursive:true});
  const welcome=`(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms));for(let i=0;i<200&&!document.querySelector('.welcome');i++)await wait(25);await wait(500);return{welcome:!!document.querySelector('.welcome'),title:document.getElementById('welcome-title')?.textContent,start:document.querySelector('.welcome .btn.pri')?.textContent,rec:document.querySelector('.rec-title')?.textContent};})()`;
  await fs.writeFile(freshFixture,`const {app,BrowserWindow}=require('electron'),fs=require('fs');app.disableHardwareAcceleration();app.setPath('appData',${JSON.stringify(fresh)});app.setPath('videos',${JSON.stringify(path.join(fresh,'Videos'))});process.argv.push('--new-ui');require(${JSON.stringify(path.join(app,'src/updates.js'))}).Updates.prototype.check=async function(){return this.state();};require(${JSON.stringify(path.join(app,'src/main.js'))});const wait=ms=>new Promise(r=>setTimeout(r,ms));app.whenReady().then(async()=>{try{let w;for(let i=0;i<200;i++){w=BrowserWindow.getAllWindows()[0];if(w&&await w.webContents.executeJavaScript("document.documentElement.dataset.nativeReady==='true'"))break;await wait(30);}const result=await w.webContents.executeJavaScript(${JSON.stringify(welcome)});result.visible=w.isVisible();await w.webContents.executeJavaScript("klip.call('overlay-preview')");await wait(600);const notice=BrowserWindow.getAllWindows().find(other=>other!==w);result.notice=notice?{url:notice.webContents.getURL(),visible:notice.isVisible(),focused:notice.isFocused(),text:await notice.webContents.executeJavaScript("document.querySelector('.notice').innerText")}:null;if(notice&&${JSON.stringify(shots)})fs.writeFileSync(require('path').join(${JSON.stringify(shots||'')},'notice.png'),(await notice.webContents.capturePage()).toPNG());await wait(3600);result.windowsAfter=BrowserWindow.getAllWindows().length;fs.writeFileSync(${JSON.stringify(freshOut)},JSON.stringify(result));}catch(e){fs.writeFileSync(${JSON.stringify(freshOut)},JSON.stringify({error:e.stack}));}finally{app.quit();}});`);
  // Not hidden: Windows would apply a hidden start to the first window shown.
  const second=spawnSync(require('electron'),[freshFixture],{env,encoding:'utf8',timeout:60000});assert.equal(second.status,0,second.stderr);
  const first=JSON.parse(await fs.readFile(freshOut));assert(!first.error,first.error);
  assert.equal(first.welcome,true);assert.equal(first.title,'Üç şey seç, gerisi hazır');assert.equal(first.start,'Kayda başla');assert.equal(first.rec,'Kayıt kapalı','recording waits for the questions');assert.equal(first.visible,true);
  assert.equal(JSON.parse(await fs.readFile(path.join(fresh,'Ember','settings.json'),'utf8')).welcomeDone,false);
  // The in-game notice trial: opens without focus, shows its text, closes itself.
  assert.match(first.notice?.url||'',/src\/ui\/overlay\.html#/);assert.equal(first.notice.visible,true);assert.equal(first.notice.focused,false);assert.match(first.notice.text,/Klip kaydedildi\s+Son 2:00/);assert.equal(first.windowsAfter,1);
  console.log(JSON.stringify({page:'src/ui/index.html',clips:result.names.length,games:result.games,font:result.font,favouriteSaved:true,settingsPages:result.rows,soundSaved:true,licences:true,firstStart:'questions shown, recording waits',consoleProblems:0,screenshots:shots?2:0}));
 }finally{await fs.rm(dir,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1;});
