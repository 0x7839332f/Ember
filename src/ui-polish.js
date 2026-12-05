(function(global){
 'use strict';
 // Presentation-only helpers. Nothing here changes capture, quality or storage settings by itself:
 // the quick capture panel reuses the existing setting controls, which keep their own handlers.
 const FRESH_MS=120000;
 function attach({root,getConfig,getClips,getSelected,getTrim,openClip,showExplorer,openSettings}){
  const doc=root.ownerDocument,$=id=>root.querySelector('#'+id);
  const make=(tag,cls,text)=>{const el=doc.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;el.dataset.i18n='off';return el;};
  const svg=path=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
  const en=()=>getConfig().language==='en',t=(tr,eng)=>en()?eng:tr;
  const style=doc.createElement('style');style.textContent=`
   #sk-capture-summary{justify-self:start;display:inline-flex;align-items:center;gap:9px;min-width:0;max-width:100%;height:36px;padding:0 12px;border:1px solid var(--sk-line);border-radius:7px;background:var(--sk-panel);color:var(--sk-text);font:inherit;font-size:12px;cursor:pointer;-webkit-app-region:no-drag}
   #sk-capture-summary:hover,#sk-capture-summary[aria-expanded=true]{border-color:#5a4d4a;background:var(--sk-raised)}
   #sk-capture-summary:focus-visible{outline:2px solid var(--sk-amber);outline-offset:2px}
   #sk-capture-summary svg{width:15px;height:15px;flex:none;color:var(--sk-muted)}#sk-capture-summary .sk-summary-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
   #sk-capture-summary .sk-summary-sep{color:#6f646d;margin:0 1px}
   #sk-capture-panel{position:fixed;inset:auto;margin:0;width:340px;max-width:calc(100vw - 24px);box-sizing:border-box;padding:14px;border:1px solid var(--sk-line);border-radius:9px;background:var(--sk-raised);color:var(--sk-text);box-shadow:0 14px 40px #0007}
   #sk-capture-panel h3{margin:0 0 10px;font-size:13px;font-weight:700}
   #sunset-klip-organized #sk-capture-panel .sk-dock-fields{display:grid!important;grid-template-columns:1fr 1fr;gap:10px;width:auto!important;min-width:0;grid-column:auto}
   #sunset-klip-organized #sk-capture-panel .sk-quick-field{display:flex!important;flex-direction:column;gap:5px;min-width:0;font-size:11px;color:var(--sk-muted)}
   #sunset-klip-organized #sk-capture-panel .sk-dock-fields select{display:block!important;flex:none!important;width:100%!important;min-width:0!important;max-width:none!important;height:36px!important;min-height:36px;padding:7px 9px!important;font-size:12px!important}
   #sunset-klip-organized #sk-capture-panel .sk-custom-fps{grid-column:1/-1;display:flex!important}#sunset-klip-organized #sk-capture-panel .sk-custom-fps[hidden]{display:none!important}
   #sk-capture-panel .sk-quick-note{margin:10px 0 0;font-size:11px;line-height:1.5;color:var(--sk-muted)}
   #sk-capture-panel .sk-quick-more{margin-top:10px;padding:0;border:0;background:none;color:var(--sk-amber);font:inherit;font-size:12px;cursor:pointer}
   #sk-health-popover{position:fixed;inset:auto;margin:0;width:300px;box-sizing:border-box;padding:12px 14px;border:1px solid var(--sk-line);border-radius:9px;background:var(--sk-raised);color:var(--sk-text);box-shadow:0 14px 40px #0007;font-size:12px;line-height:1.6;pointer-events:none}
   #sk-health-popover p{margin:0;white-space:pre-line;color:#d8d0dc}#sk-health-popover small{display:block;margin-top:8px;color:var(--sk-muted);font-size:11px}
   #sk-health-popover .sk-health-meta{margin-top:8px;padding-top:8px;border-top:1px solid var(--sk-line);color:var(--sk-muted)}
   #sk-toast .sk-toast-actions{display:flex;gap:6px;margin-left:6px}#sk-toast .sk-toast-actions[hidden]{display:none}
   #sk-toast .sk-toast-actions button{height:26px;padding:0 10px;border:1px solid var(--sk-line);border-radius:5px;background:var(--sk-panel);color:var(--sk-text);font:inherit;font-size:11px;cursor:pointer}
   #sk-toast .sk-toast-actions button:hover,#sk-toast .sk-toast-actions button:focus-visible{border-color:var(--sk-amber);color:var(--sk-amber);outline:none}
   #sunset-klip-organized .sk-new-badge{position:absolute;top:7px;left:7px;z-index:2;padding:2px 7px;border-radius:4px;background:var(--sk-amber);color:var(--sk-ink);font-size:10px;font-weight:800;letter-spacing:.02em;pointer-events:none}
   #sunset-klip-organized .sk-row-new{display:inline-block;margin-left:8px;padding:1px 6px;border-radius:4px;background:var(--sk-amber);color:var(--sk-ink);font-size:10px;font-weight:800;vertical-align:middle}
   #sunset-klip-organized .sk-card-open:focus-visible,#sunset-klip-organized .sk-row-open:focus-visible{outline:2px solid var(--sk-amber);outline-offset:3px;border-radius:6px}
   #sk-library-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;min-height:260px;padding:30px;text-align:center;color:var(--sk-muted);font-size:13px}
   #sk-library-empty svg{width:34px;height:34px;color:var(--sk-amber)}#sk-library-empty strong{color:var(--sk-text);font-size:16px}
   #sk-library-empty kbd{padding:1px 6px;border:1px solid var(--sk-line);border-bottom-width:2px;border-radius:4px;background:var(--sk-panel);color:var(--sk-text);font:inherit;font-size:12px}
   #sk-library-empty button{margin-top:4px}
   #sk-trim-size{margin-left:10px}
   #sk-shortcuts-dialog{width:min(460px,calc(100vw - 40px))}#sk-shortcuts-dialog h2{margin-top:0}
   #sk-shortcuts-dialog dl{display:grid;grid-template-columns:auto 1fr;gap:9px 16px;margin:0 0 18px;font-size:13px;align-items:center}
   #sk-shortcuts-dialog dt{white-space:nowrap}#sk-shortcuts-dialog dd{margin:0;color:var(--sk-muted)}
   #sk-shortcuts-dialog kbd{display:inline-block;min-width:16px;padding:2px 7px;border:1px solid var(--sk-line);border-bottom-width:2px;border-radius:4px;background:var(--sk-panel);color:var(--sk-text);font:inherit;font-size:12px;text-align:center}
   #sk-shortcuts-dialog .sk-dialog-actions{display:flex;justify-content:flex-end}
  `;doc.head.append(style);

  // 1. Quick capture summary: one compact button replaces four always-visible selects.
  const dock=root.querySelector('.sk-dock'),fields=root.querySelector('.sk-dock-fields');
  const summary=make('button');summary.type='button';summary.id='sk-capture-summary';summary.setAttribute('aria-haspopup','dialog');summary.setAttribute('aria-expanded','false');summary.setAttribute('aria-controls','sk-capture-panel');
  summary.innerHTML=svg('<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>');const summaryText=make('span','sk-summary-text');summary.append(summaryText);summary.insertAdjacentHTML('beforeend',svg('<path d="m6 9 6 6 6-6"/>'));
  const panel=make('div');panel.id='sk-capture-panel';panel.setAttribute('popover','auto');panel.setAttribute('role','dialog');const panelTitle=make('h3');panelTitle.id='sk-capture-panel-title';panel.setAttribute('aria-labelledby',panelTitle.id);
  const captions={};
  for(const select of fields.querySelectorAll('select')){const label=make('label','sk-quick-field'),caption=make('span');captions[select.dataset.setting]=caption;select.replaceWith(label);label.append(caption,select);}
  const note=make('p','sk-quick-note'),more=make('button','sk-quick-more');more.type='button';
  fields.replaceWith(summary);panel.append(panelTitle,fields,note,more);dock.append(panel);
  const place=(el,anchor,align='left')=>{const r=anchor.getBoundingClientRect(),w=el.offsetWidth,vw=doc.documentElement.clientWidth;let left=align==='right'?r.right-w:r.left;left=Math.max(12,Math.min(left,vw-w-12));el.style.left=left+'px';el.style.top=(r.bottom+8)+'px';};
  panel.addEventListener('toggle',event=>{const open=event.newState==='open';summary.setAttribute('aria-expanded',String(open));if(open){place(panel,summary);panel.querySelector('select')?.focus();}});
  summary.addEventListener('click',()=>panel.togglePopover());
  more.addEventListener('click',()=>{panel.hidePopover();openSettings();});
  fields.addEventListener('change',()=>setTimeout(renderSummary));fields.addEventListener('input',()=>setTimeout(renderSummary));
  function durationLabel(seconds){const n=Number(seconds)||0;if(n<60)return n+(en()?' s':' sn');const m=n/60;return (Number.isInteger(m)?m:m.toFixed(1))+(en()?' min':' dk');}
  function renderSummary(){
   const c=getConfig(),mode={screen:t('Ekran','Display'),game:t('Oyun','Game'),auto:t('Ekran + Oyun','Display + Game')}[c.mode]||c.mode;
   const fps=c.fps==='custom'?c.customFps:c.fps,height=String(c.resolution||'').split('x')[1];
   const parts=[mode,durationLabel(c.duration),height?height+'p':'',fps?fps+' FPS':''].filter(Boolean);
   summaryText.replaceChildren();parts.forEach((part,i)=>{if(i)summaryText.append(make('span','sk-summary-sep','·'));summaryText.append(doc.createTextNode(' '+part+' '));});
   const label=t('Hızlı Kayıt Ayarları','Quick Capture Settings');summary.setAttribute('aria-label',label+': '+parts.join(', '));summary.dataset.tooltip=label;panelTitle.textContent=label;
   const names={mode:t('Kayıt Modu','Capture Mode'),duration:t('Klip Süresi','Clip Length'),resolution:t('Çözünürlük','Resolution'),fps:'FPS'};for(const [key,el]of Object.entries(captions))el.textContent=names[key]||key;
   note.textContent=t('Kalite, bit hızı ve depolama Ayarlar’da kalır.','Quality, bitrate and storage stay in Settings.');more.textContent=t('Tüm Kayıt Ayarları →','All Capture Settings →');
  }

  // 2. Recording health popover: details on hover/focus, click still opens Settings.
  const chip=$('sk-recording-health'),healthPop=make('div');healthPop.id='sk-health-popover';healthPop.setAttribute('popover','manual');healthPop.setAttribute('role','tooltip');
  const healthText=make('p'),healthMeta=make('p','sk-health-meta'),healthHint=make('small');healthPop.append(healthText,healthMeta,healthHint);root.append(healthPop);
  function showHealth(){
   if(!chip||chip.hidden)return;healthText.textContent=$('sk-health-details')?.textContent||chip.textContent;
   const meta=[($('sk-buffer-status')?.textContent||'')+' · '+($('sk-buffer-time')?.textContent||''),$('sk-storage-health')?.textContent||''].filter(s=>s.trim()&&!/RAM kullanımını azaltır|reduces RAM use/.test(s));
   healthMeta.textContent=meta.join('\n');healthMeta.hidden=!meta.length;healthHint.textContent=t('Ayrıntılar ve ayar için tıkla.','Click for details and settings.');
   if(!healthPop.matches(':popover-open'))healthPop.showPopover();place(healthPop,chip);
  }
  const hideHealth=()=>{if(healthPop.matches(':popover-open'))healthPop.hidePopover();};
  if(chip){chip.setAttribute('aria-describedby',healthPop.id);chip.addEventListener('mouseenter',showHealth);chip.addEventListener('focus',showHealth);chip.addEventListener('mouseleave',hideHealth);chip.addEventListener('blur',hideHealth);chip.addEventListener('click',hideHealth);}

  // 3. New clips: badge for clips saved during this session, cleared when opened.
  const attachedAt=Date.now(),known=new Set(getClips().map(c=>c.id)),fresh=new Set();let lastSaved=null;
  function sync(){
   const list=getClips();for(const clip of list){if(known.has(clip.id))continue;known.add(clip.id);if(Number(clip.mtime)>=attachedAt-FRESH_MS){fresh.add(clip.id);if(!lastSaved||Number(clip.mtime)>=Number(lastSaved.clip.mtime))lastSaved={clip,at:Date.now()};}}
   for(const id of [...fresh])if(!list.some(c=>c.id===id))fresh.delete(id);
  }
  const body=$('sk-library-body');
  function decorateLibrary(){
   sync();for(const el of body.querySelectorAll('[data-clip-id]')){const isNew=fresh.has(el.dataset.clipId),thumb=el.querySelector('.sk-thumb'),name=el.querySelector('.sk-row-name');
    const badge=el.querySelector('.sk-new-badge,.sk-row-new');if(!isNew){badge?.remove();continue;}if(badge)continue;
    if(thumb)thumb.append(make('span','sk-new-badge',t('YENİ','NEW')));else if(name)name.after(make('span','sk-row-new',t('Yeni','New')));}
   renderEmpty();
  }
  body.addEventListener('click',event=>{const item=event.target.closest('[data-clip-id]');if(item&&event.target.closest('.sk-card-open,.sk-row-open,.sk-icon-button')&&fresh.delete(item.dataset.clipId))item.querySelector('.sk-new-badge,.sk-row-new')?.remove();},true);

  // 4. Empty library: one clear next step instead of a blank page.
  function renderEmpty(){
   const old=$('sk-library-empty');if(getClips().length){old?.remove();return;}if(body.querySelector('[data-clip-id]'))return;
   const running=$('sk-buffer-dot')?.dataset.on==='true',hotkey=getConfig().hotkey||'F8';const box=old||make('div');box.id='sk-library-empty';box.replaceChildren();
   box.insertAdjacentHTML('afterbegin',svg('<path d="m22 8-6 4 6 4V8Z"/><rect x="2" y="6" width="14" height="12" rx="2"/>'));
   const lead=make('p');lead.style.margin='0';lead.append(doc.createTextNode(t('Bir an yakaladığında ','When something happens, press ')),make('kbd','',hotkey),doc.createTextNode(t(' tuşuna bas.',' to save it.')));
   box.append(make('strong','',t('Henüz Klip Yok','No Clips Yet')),lead);
   if(!running){const start=make('button','sk-button sk-primary',t('Tamponu Başlat','Start Buffer'));start.type='button';start.addEventListener('click',()=>$('sk-buffer-toggle')?.click());box.append(make('p','',t('Önce tamponu başlat; Ember son anları hazırda tutar.','Start the buffer first; Ember keeps the last moments ready.')),start);}
   else box.append(make('p','',t('Tampon açık. Son anlar hazırda tutuluyor.','The buffer is on. The last moments are ready to save.')));
   if(!old){body.replaceChildren(box);}
  }
  new MutationObserver(decorateLibrary).observe(body,{childList:true});
  const dot=$('sk-buffer-dot');if(dot)new MutationObserver(()=>{if($('sk-library-empty'))renderEmpty();}).observe(dot,{attributes:true,attributeFilter:['data-on']});

  // 5. Saved-clip toast with quick actions. notify() asks how long to hold and whether actions apply.
  const toast=$('sk-toast'),actions=make('div','sk-toast-actions');actions.hidden=true;toast?.append(actions);
  function toastFor(message){
   sync();actions.replaceChildren();const saved=/^(Klip kaydedildi|Kesit kaydedildi)/.test(String(message||''))&&lastSaved&&Date.now()-lastSaved.at<15000?lastSaved.clip:null;actions.hidden=!saved;if(!saved)return 4000;
   const clip=getClips().find(c=>c.id===saved.id)||saved;
   for(const [label,run]of [[t('İzle','Watch'),()=>openClip(clip,'viewer')],[t('Düzenle','Edit'),()=>openClip(clip,'editor')],[t('Klasörde Göster','Show In Folder'),()=>showExplorer(clip)]]){const b=make('button','',label);b.type='button';b.addEventListener('click',()=>{toast.hidden=true;fresh.delete(clip.id);run();});actions.append(b);}
   return 8000;
  }

  // 6. Keyboard: arrow keys move between clips; "?" lists shortcuts.
  body.addEventListener('keydown',event=>{
   if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)||event.ctrlKey||event.altKey||event.metaKey||event.shiftKey)return;
   const current=event.target.closest('.sk-card-open,.sk-row-open');if(!current)return;const items=[...body.querySelectorAll('.sk-card-open,.sk-row-open')].filter(el=>el.offsetParent);const index=items.indexOf(current);if(index<0)return;
   let next=null;
   if(event.key==='Home')next=items[0];else if(event.key==='End')next=items[items.length-1];
   else if(event.key==='ArrowLeft')next=items[index-1];else if(event.key==='ArrowRight')next=items[index+1];
   else{const r=current.getBoundingClientRect(),down=event.key==='ArrowDown',cx=r.left+r.width/2;let best=null,bestScore=Infinity;
    for(const el of items){const b=el.getBoundingClientRect();const dy=down?b.top-r.bottom:r.top-b.bottom;if(dy<-2)continue;const score=dy*4+Math.abs(b.left+b.width/2-cx);if(score<bestScore){bestScore=score;best=el;}}next=best;}
   if(!next)return;event.preventDefault();next.focus();next.scrollIntoView({block:'nearest'});
  });
  const dialog=make('dialog','sk-dialog');dialog.id='sk-shortcuts-dialog';dialog.setAttribute('aria-labelledby','sk-shortcuts-title');root.append(dialog);
  function openShortcuts(){
   const rows=[[[getConfig().hotkey||'F8'],t('Klip al (oyun içindeyken de çalışır)','Save a clip (works in game too)')],[['←','→','↑','↓'],t('Klipler arasında gezin','Move between clips')],[['Enter'],t('Seçili klibi izle','Watch the selected clip')],[['Delete'],t('Seçili klipleri Çöp Kutusu’na taşı','Move selected clips to the Recycle Bin')],[['Esc'],t('Seçimi temizle','Clear the selection')],[['Shift','F10'],t('Klip menüsünü aç','Open the clip menu')],[['F'],t('İzlerken tam ekran','Fullscreen while watching')],[[',','.'],t('Bir kare geri / ileri','One frame back / forward')],[['Ctrl','A'],t('Görünen tüm klipleri seç','Select all visible clips')],[['Ctrl',','],t('Ayarları aç','Open settings')],[['I','O'],t('Düzenleyicide başlangıç / bitiş','Set start / end in the editor')],[['?'],t('Bu listeyi aç','Open this list')]];
   dialog.replaceChildren();const title=make('h2','',t('Klavye Kısayolları','Keyboard Shortcuts'));title.id='sk-shortcuts-title';const list=make('dl');
   for(const [keys,text]of rows){const dt=make('dt');keys.forEach((k,i)=>{if(i)dt.append(doc.createTextNode(keys.length===2&&['Shift','Ctrl'].includes(keys[0])?' + ':' '));dt.append(make('kbd','',k));});list.append(dt,make('dd','',text));}
   const close=make('button','sk-button sk-primary',t('Kapat','Close'));close.type='button';close.addEventListener('click',()=>dialog.close());const footer=make('div','sk-dialog-actions');footer.append(close);
   dialog.append(title,list,footer);if(!dialog.open)dialog.showModal();close.focus();
  }
  doc.addEventListener('keydown',event=>{if(event.key!=='?'||event.ctrlKey||event.altKey||event.metaKey||event.repeat)return;if(event.target.closest?.('input,select,textarea,[contenteditable]:not([contenteditable=false])')||doc.querySelector('dialog[open]')||doc.fullscreenElement)return;event.preventDefault();openShortcuts();});
  const general=root.querySelector('#sk-settings-general .sk-settings-grid'),shortcutSection=make('section','sk-setting-section'),shortcutTitle=make('h2'),shortcutText=make('p','sk-setting-note'),shortcutButton=make('button','sk-button');shortcutButton.type='button';shortcutButton.id='sk-open-shortcuts';shortcutButton.addEventListener('click',openShortcuts);shortcutSection.append(shortcutTitle,shortcutText,shortcutButton);general?.append(shortcutSection);

  // 7. Editor: approximate output size next to the selected length.
  const duration=$('sk-trim-duration'),size=make('span','sk-muted');size.id='sk-trim-size';duration?.parentElement?.after(size);
  function renderSize(){const clip=getSelected(),trim=getTrim();if(!clip||!(clip.size>0)||!(clip.seconds>0)||!trim){size.textContent='';return;}const bytes=clip.size*Math.max(0,Math.min(1,(trim.end-trim.start)/clip.seconds)),mb=bytes/1048576;size.textContent=t('Tahmini Boyut','Estimated Size')+' · ≈ '+(mb>=1024?(mb/1024).toFixed(2)+' GB':Math.max(1,Math.round(mb))+' MB');size.title=t('Hızlı dışa aktarmada yaklaşık boyut. Hassas dışa aktarma farklı olabilir.','Approximate size for fast export. Precise export may differ.');}
  if(duration)new MutationObserver(renderSize).observe(duration,{childList:true,characterData:true,subtree:true});

  function render(){renderSummary();renderSize();shortcutTitle.textContent=t('Klavye Kısayolları','Keyboard Shortcuts');shortcutText.textContent=t('Kliplerde ok tuşlarıyla gezinebilirsin. Listeyi her yerden ? ile aç.','Use arrow keys to move between clips. Press ? anywhere to open the list.');shortcutButton.textContent=t('Kısayolları Göster','Show Shortcuts');decorateLibrary();if(dialog.open)openShortcuts();}
  render();
  return{render,toastFor,sync,openShortcuts,isFresh:id=>fresh.has(id),freshCount:()=>{sync();return fresh.size;}};
 }
 global.EmberUIPolish={attach,FRESH_MS};
})(typeof window!=='undefined'?window:globalThis);
