(function(global){
 'use strict';
 function attach({root,getLanguage,call,restore=()=>{},notify=()=>{}}){
  const doc=root.ownerDocument,find=id=>root.querySelector('#'+id),text=(tr,en)=>getLanguage()==='en'?en:tr;
  let state={phase:'idle',pending:false},busy=false,wasPending=false;
  const note=doc.createElement('p');note.className='sk-setting-note';note.id='sk-engine-recovery-note';note.dataset.i18n='off';note.setAttribute('role','status');note.setAttribute('aria-live','polite');note.hidden=true;find('sk-recovery-panel')?.parentElement.append(note);
  function label(){return{waiting:text('Kurtarma Bekleniyor','Recovery Pending'),preserving:text('Tampon Korunuyor','Preserving Replay'),closing:text('Motor Yenileniyor','Refreshing Engine'),recovering:text('Tampon Kurtarılıyor','Recovering Replay'),restarting:text('Tampon Başlatılıyor','Starting Replay'),failed:text('Kurtarma Bekleniyor','Recovery Pending'),paused:text('Kayıt Duraklatıldı','Recording Paused')}[state.phase]||'';}
  function render(){
   if(!state.pending){note.hidden=true;if(wasPending){wasPending=false;find('sk-buffer-toggle').removeAttribute('aria-busy');delete find('sk-buffer-toggle').dataset.running;restore();}return;}
   wasPending=true;const caption=label(),description=state.phase==='paused'?text('Tampon Klip Olarak Korundu. Tekrarlanan Hatalar Nedeniyle Kayıt Duraklatıldı.','Replay Saved As A Clip. Recording Paused After Repeated Errors.'):state.phase==='failed'?text('Otomatik Kurtarma Tamamlanamadı. Mevcut Veriler Silinmedi. Yeniden Deneyebilirsin.','Automatic Recovery Could Not Finish. Existing Data Was Retained. You Can Retry.'):text('Önceki Tampon Korunup Kayıt Motoru Yenileniyor.','Preserving The Previous Replay And Refreshing The Capture Engine.');
   note.hidden=false;note.textContent=caption+' · '+description;
   find('sk-buffer-status').textContent=caption;find('sk-buffer-dot').dataset.on='false';const holder=root.querySelector('.sk-buffer');holder.setAttribute('aria-label',caption);holder.dataset.tooltip=description;
   const button=find('sk-buffer-toggle');button.disabled=busy||!state.canRetry;button.setAttribute('aria-busy',String(busy||state.active));button.setAttribute('aria-label',state.canRetry?text('Kurtarmayı Yeniden Dene','Retry Recovery'):caption);button.dataset.tooltip=button.getAttribute('aria-label');
   const span=button.querySelector('.sk-toggle-text');if(span)span.textContent=state.canRetry?text('Yeniden Dene','Retry'):text('Bekle','Wait');
   find('sk-save').disabled=true;
  }
  function receive(incoming){if(incoming?.engineRecovery)state={...incoming.engineRecovery};else if(incoming?.phase)state={...incoming};render();}
  function handleToggle(){if(!state.pending)return false;if(state.canRetry&&!busy){busy=true;render();call('engine-recovery-retry').then(receive).catch(()=>notify(text('Kurtarma Tamamlanamadı; Mevcut Veriler Korunuyor.','Recovery Could Not Finish; Existing Data Is Retained.'))).finally(()=>{busy=false;render();});}return true;}
  return{render,receive,handleToggle};
 }
 global.EmberEngineRecoveryUI={attach};
})(typeof window==='undefined'?globalThis:window);
