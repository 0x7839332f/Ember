(function(global){
 'use strict';
 function attach({root,getConfig,call,notify}){
  const grid=root.querySelector('#sk-settings-capture .sk-settings-grid');
  if(!grid)return{render(){},receive(){}};
  const doc=root.ownerDocument,text=(tr,en)=>getConfig().language==='en'?en:tr;
  let data={profiles:[],windows:[],steamCount:0},loaded=false,busy=false,activeGame='',active=false,method='game',resultCode='';
  const make=(tag,cls)=>{const el=doc.createElement(tag);if(cls)el.className=cls;return el;};
  const section=make('section','sk-setting-section');section.dataset.i18n='off';section.id='sk-game-profiles';
  section.innerHTML='<h2></h2><p class="sk-setting-note" id="sk-game-current" role="status"></p><label class="sk-field"><span id="sk-game-choice-label"></span><select id="sk-game-choice"></select></label><label class="sk-field"><span id="sk-game-name-label"></span><input id="sk-game-name" type="text" maxlength="100"></label><label class="sk-field"><span id="sk-game-method-label"></span><select id="sk-game-method"></select></label><p class="sk-setting-note" id="sk-game-help"></p><div class="sk-game-actions"><button type="button" class="sk-button" id="sk-game-save"></button><button type="button" class="sk-button sk-ghost" id="sk-game-remove"></button><button type="button" class="sk-button sk-ghost" id="sk-game-refresh"></button></div><p class="sk-setting-note" id="sk-game-result" role="status" aria-live="polite"></p>';
  const style=make('style');style.textContent='#sunset-klip-organized .sk-game-actions{display:flex;gap:8px;flex-wrap:wrap}#sunset-klip-organized #sk-game-profiles{min-width:0}#sunset-klip-organized #sk-game-profiles select,#sunset-klip-organized #sk-game-profiles input{min-width:0;width:100%;box-sizing:border-box}';section.append(style);grid.append(section);
  const $=id=>section.querySelector('#'+id),choice=$('sk-game-choice'),name=$('sk-game-name'),capture=$('sk-game-method'),result=$('sk-game-result');
  function selected(){const value=choice.value;if(value.startsWith('profile:'))return data.profiles.find(p=>p.id===value.slice(8));if(value.startsWith('window:'))return data.windows.find(w=>String(w.hwnd)===value.slice(7));return null;}
  function populate(){const previous=choice.value;choice.replaceChildren();const option=(value,label)=>{const el=make('option');el.value=value;el.textContent=label;choice.append(el);};option('',text('Bir Oyun Penceresi Seç','Choose A Game Window'));for(const p of data.profiles)option('profile:'+p.id,text('Kayıtlı: ','Saved: ')+p.name);for(const w of data.windows)option('window:'+w.hwnd,(w.detectedName||w.title)+' · '+w.exe);if([...choice.options].some(o=>o.value===previous))choice.value=previous;setFields();}
  function setFields(){const value=selected();name.value=value?.name||value?.detectedName||value?.title||'';capture.value=value?.captureMethod||'auto';render();}
  function render(){
   section.querySelector('h2').textContent=text('Oyun Profilleri','Game Profiles');
   $('sk-game-choice-label').textContent=text('Oyun Penceresi','Game Window');choice.setAttribute('aria-label',$('sk-game-choice-label').textContent);
   $('sk-game-name-label').textContent=text('Görünen Ad','Display Name');name.setAttribute('aria-label',$('sk-game-name-label').textContent);
   $('sk-game-method-label').textContent=text('Yakalama Tercihi','Capture Preference');capture.setAttribute('aria-label',$('sk-game-method-label').textContent);
   const current=capture.value||'auto';capture.replaceChildren();for(const [value,label]of [['auto',text('Otomatik · Önerilen','Automatic · Recommended')],['game',text('Oyun Yakalama · Uyumluluk','Game Capture · Compatibility')],['window',text('Windows Pencere Yakalama','Windows Window Capture')]]){const option=make('option');option.value=value;option.textContent=label;capture.append(option);}capture.value=current;
   $('sk-game-help').textContent=text('Steam oyunları ve Minecraft otomatik algılanır. Tercihler oyun başına kaydedilir. Uyumluluk seçeneği paylaşımlı bellek kullanır; gerekirse pencere yakalamaya geçilir. Pencere yakalamada Steam bildirimleri görünebilir.','Steam games and Minecraft are detected automatically. Preferences are saved per game. Compatibility uses shared memory and keeps window capture as a fallback. Window capture may include Steam notifications.');
   const capturingGame=getConfig().mode==='game'?!!activeGame:getConfig().mode!=='screen'&&active;
   $('sk-game-current').textContent=(capturingGame?text('Oyun: ','Game: ')+activeGame+' · '+(method==='window'?text('Pencere Yakalama','Window Capture'):text('Oyun Yakalama','Game Capture')):text('Masaüstü İzleniyor','Following Desktop'))+' · '+data.steamCount+text(' Steam Oyunu Tanındı',' Steam Games Found');
   result.textContent=resultCode==='loaded'?text('Oyun Listesi Güncellendi.','Game List Updated.'):resultCode==='saved'?text('Oyun Profili Kaydedildi.','Game Profile Saved.'):resultCode==='removed'?text('Oyun Profili Kaldırıldı.','Game Profile Removed.'):resultCode==='error'?text('Oyun Listesi veya Profil Güncellenemedi. Listeyi Yenileyip Tekrar Dene.','Could Not Update The Game List Or Profile. Refresh The List And Retry.'):'';
   $('sk-game-save').textContent=text('Profili Kaydet','Save Profile');$('sk-game-remove').textContent=text('Profili Kaldır','Remove Profile');$('sk-game-refresh').textContent=busy?text('Yükleniyor…','Loading…'):text('Oyunları Yenile','Refresh Games');
   choice.disabled=busy;name.disabled=capture.disabled=busy||!selected();$('sk-game-save').disabled=busy||!selected()||!name.value.trim();$('sk-game-remove').hidden=!choice.value.startsWith('profile:');$('sk-game-remove').disabled=busy;$('sk-game-refresh').disabled=busy;
  }
  async function perform(command,payload){if(busy)return;busy=true;render();try{data=await call(command,payload);loaded=true;populate();resultCode=command==='game-profiles'||command==='game-catalog-refresh'?'loaded':command==='game-profile-remove'?'removed':'saved';}catch(error){resultCode='error';render();notify(result.textContent);}finally{busy=false;render();}}
  choice.addEventListener('change',setFields);name.addEventListener('input',render);
  $('sk-game-save').addEventListener('click',()=>{const value=selected();if(value)perform('game-profile-save',{...choice.value.startsWith('profile:')?{id:value.id}:{hwnd:value.hwnd},name:name.value.trim(),captureMethod:capture.value});});
  $('sk-game-remove').addEventListener('click',()=>perform('game-profile-remove',{id:selected()?.id}));
  $('sk-game-refresh').addEventListener('click',()=>perform('game-catalog-refresh'));
  // Enumeration is user-driven; hidden tray operation never polls process windows.
  const observer=new MutationObserver(()=>{if(!loaded&&!root.querySelector('#sk-page-settings')?.hidden&&!root.querySelector('#sk-settings-capture')?.hidden)perform('game-profiles');});observer.observe(root.querySelector('#sk-page-settings'),{attributes:true,attributeFilter:['hidden']});observer.observe(root.querySelector('#sk-settings-capture'),{attributes:true,attributeFilter:['hidden']});
  function receive(state){if(!state.focus&&!state.captureSource)return;if(state.focus){active=state.focus.isGame;activeGame=state.focus.game||'';}if(state.captureSource)method=state.captureSource;render();}
  render();return{render,receive};
 }
 global.EmberGameProfiles={attach};
})(typeof window==='undefined'?globalThis:window);
