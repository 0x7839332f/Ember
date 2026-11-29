const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process');

test('built UI wires the polish module without changing capture controls',async()=>{
 const html=await fs.readFile(path.join(__dirname,'../src/index.html'),'utf8');
 assert.match(html,/EmberUIPolish=/,'ui-polish.js must be bundled');
 assert.match(html,/card\.dataset\.clipId=clip\.id/);assert.match(html,/row\.dataset\.clipId=clip\.id/);
 assert.match(html,/uiPolish\?\.toastFor\(message\)/);
 assert.match(html,/if\(game!=='all'&&game!==gameFolder&&!clips\.some/);
 for(const setting of ['mode','duration','resolution','fps','customFps'])assert.match(html,new RegExp('data-setting="'+setting+'"'),setting+' control must remain');
});

test('quick capture summary, new clip badge, toast actions, keyboard and editor size',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'ember-ui-polish-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const moduleFile=path.join(__dirname,'../src/ui-polish.js');
 const html=`<!doctype html><meta charset="utf-8"><div id="root">
  <header class="sk-topbar"><button id="sk-recording-health">Kayıt Sağlıklı</button></header>
  <section class="sk-dock"><div class="sk-dock-fields"><select data-setting="mode"><option value="auto">Ekran + oyun</option><option value="game">Yalnız oyun</option></select><select data-setting="duration"><option value="120">Son 2 dakika</option><option value="30">Son 30 saniye</option></select><select data-setting="resolution"><option value="1920x1080">1080p</option></select><select data-setting="fps"><option value="60">60 FPS</option></select><label class="sk-custom-fps" hidden><input data-setting="customFps"></label></div>
  <div class="sk-buffer"><span id="sk-buffer-dot" data-on="false"></span><span id="sk-buffer-status">Tampon kapalı</span><span id="sk-buffer-time">00:00 / 02:00</span></div><button id="sk-buffer-toggle">Başlat</button></section>
  <div id="sk-library-body"></div><div id="sk-toast" hidden><span id="sk-toast-text"></span></div><p id="sk-health-details">Kayıt Sağlıklı</p>
  <div id="sk-settings-general"><div class="sk-settings-grid"></div></div><span><output id="sk-trim-duration">10 sn</output></span></div>
 <script>${await fs.readFile(moduleFile,'utf8')}</script>
 <script>
  window.config={language:'tr',mode:'auto',duration:120,resolution:'1920x1080',fps:'60',hotkey:'F8'};window.clips=[];window.opened=[];window.changes=[];
  document.querySelector('.sk-dock-fields').addEventListener('change',e=>{config[e.target.dataset.setting]=e.target.value;changes.push(e.target.dataset.setting);});
  window.polish=EmberUIPolish.attach({root:document.querySelector('#root'),getConfig:()=>config,getClips:()=>clips,getSelected:()=>({id:'a',size:600*1048576,seconds:60}),getTrim:()=>({start:0,end:10}),openClip:(c,d)=>opened.push(d+':'+c.id),showExplorer:c=>opened.push('explorer:'+c.id),openSettings:()=>opened.push('settings')});
  window.renderLibrary=()=>{const body=document.querySelector('#sk-library-body');body.replaceChildren(...clips.map(c=>{const a=document.createElement('article');a.dataset.clipId=c.id;a.style.cssText='display:inline-block;width:100px;height:80px';const b=document.createElement('button');b.className='sk-card-open';const th=document.createElement('span');th.className='sk-thumb';b.append(th);a.append(b);return a;}));};
 </script>`;
 await fs.writeFile(path.join(dir,'index.html'),html);const resultFile=path.join(dir,'out.json'),script=path.join(dir,'electron.js');
 const inspect=`(async()=>{const $=id=>document.getElementById(id),wait=()=>new Promise(r=>setTimeout(r,30)),out={};
  out.summary=$('sk-capture-summary').textContent.replace(/\\s+/g,' ').trim();out.selectsInPanel=$('sk-capture-panel').querySelectorAll('select').length;
  const mode=$('sk-capture-panel').querySelector('select[data-setting=mode]');mode.value='game';mode.dispatchEvent(new Event('change',{bubbles:true}));await wait();out.changes=changes.slice();out.summaryAfter=$('sk-capture-summary').textContent;
  await wait();out.emptyShown=!!$('sk-library-empty');out.emptyStart=!!$('sk-library-empty')?.querySelector('button');
  clips=[{id:'old',mtime:Date.now()-86400000},{id:'new',mtime:Date.now()},{id:'other',mtime:Date.now()-86400000}];clips.unshift(clips.splice(1,1)[0]);renderLibrary();await wait();
  out.emptyGone=!$('sk-library-empty');out.badges=[...document.querySelectorAll('[data-clip-id] .sk-new-badge')].map(b=>b.closest('[data-clip-id]').dataset.clipId);
  out.holdSaved=polish.toastFor('Klip kaydedildi.');out.actions=[...document.querySelectorAll('#sk-toast .sk-toast-actions button')].map(b=>b.textContent);document.querySelector('#sk-toast .sk-toast-actions button').click();out.opened=opened.slice();
  out.holdOther=polish.toastFor('Ayarlar kaydedildi.');out.actionsHidden=document.querySelector('#sk-toast .sk-toast-actions').hidden;
  const cards=[...document.querySelectorAll('.sk-card-open')];cards[0].focus();cards[0].dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));out.arrow=document.activeElement===cards[1];
  document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'?',bubbles:true}));out.shortcuts=$('sk-shortcuts-dialog').open&&/F8/.test($('sk-shortcuts-dialog').textContent);$('sk-shortcuts-dialog').close();
  $('sk-trim-duration').textContent='10,0 sn';await wait();out.size=$('sk-trim-size').textContent;
  config.language='en';polish.render();out.english=$('sk-capture-summary').textContent.replace(/\\s+/g,' ').trim();out.settingsButton=!!$('sk-open-shortcuts');
  return out;})()`;
 await fs.writeFile(script,`const {app,BrowserWindow}=require('electron'),fs=require('node:fs');app.setPath('userData',${JSON.stringify(path.join(dir,'profile'))});app.disableHardwareAcceleration();app.whenReady().then(async()=>{let w;try{w=new BrowserWindow({show:false,width:1000,height:700,webPreferences:{offscreen:true,sandbox:true,contextIsolation:true}});await w.loadFile(${JSON.stringify(path.join(dir,'index.html'))});fs.writeFileSync(${JSON.stringify(resultFile)},JSON.stringify(await w.webContents.executeJavaScript(${JSON.stringify(inspect)},true)));}catch(e){fs.writeFileSync(${JSON.stringify(resultFile)},JSON.stringify({error:e.stack}));}finally{w?.destroy();app.quit();}});`);
 const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;const child=spawnSync(require('electron'),[script],{env,windowsHide:true,encoding:'utf8',timeout:20000});assert.equal(child.status,0,child.stderr);
 const out=JSON.parse(await fs.readFile(resultFile));assert(!out.error,out.error);
 assert.equal(out.summary,'Ekran + Oyun · 2 dk · 1080p · 60 FPS');assert.equal(out.selectsInPanel,4);
 assert.deepEqual(out.changes,['mode'],'moved selects keep their existing change handlers');assert.match(out.summaryAfter,/Oyun/);
 assert.equal(out.emptyShown,true);assert.equal(out.emptyStart,true);assert.equal(out.emptyGone,true);
 assert.deepEqual(out.badges,['new'],'only clips saved during this session are marked new');
 assert.equal(out.holdSaved,8000);assert.deepEqual(out.actions,['İzle','Düzenle','Klasörde Göster']);assert.deepEqual(out.opened,['viewer:new']);
 assert.equal(out.holdOther,4000);assert.equal(out.actionsHidden,true);
 assert.equal(out.arrow,true);assert.equal(out.shortcuts,true);assert.equal(out.size,'Tahmini Boyut · ≈ 100 MB');
 assert.equal(out.english,'Game · 2 min · 1080p · 60 FPS');assert.equal(out.settingsButton,true);
});
