(function(global){
 'use strict';
 // Settings layout: a category list on the left and one category of cards on the right.
 // Existing sections are moved, never rebuilt, so every control keeps its handlers.
 // Sections are recognised by the controls they contain, not by translated headings.
 const ICON={
  record:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/>',
  quality:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m8 15 3-4 2 3 2-2 3 3"/>',
  audio:'<path d="M11 5 6 9H3v6h3l5 4Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  keys:'<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
  general:'<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  status:'<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  updates:'<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>'};
 const CATEGORIES=[
  {id:'record',tab:'capture',tr:['Kayıt','Kaynak, tampon, ekran ve oyun profilleri'],en:['Recording','Source, buffer, display and game profiles'],match:['[data-setting=mode]','#sk-display-settings','#sk-game-profiles']},
  {id:'quality',tr:['Kalite','Çözünürlük, FPS, bit hızı ve görünüm'],en:['Quality','Resolution, FPS, bitrate and appearance'],match:['[data-setting=resolution]','[data-setting=cursor]']},
  {id:'audio',tab:'audio',tr:['Ses','Uygulama sesleri ve mikrofon'],en:['Audio','Application audio and microphone'],match:['#sk-audio-section']},
  {id:'keys',tr:['Kısayollar ve Bildirim','Klip tuşu, klip sesi ve klavye kısayolları'],en:['Shortcuts & Alerts','Clip key, clip sound and keyboard shortcuts'],match:['#sk-hotkey','#sk-open-shortcuts']},
  {id:'general',tab:'general',tr:['Genel','Dil, başlangıç, kayıt klasörü ve editör'],en:['General','Language, startup, folder and editor'],match:['[data-setting=language]','[data-setting=folder]','#sk-project-editor-path']},
  {id:'status',tr:['Durum','Kayıt sağlığı göstergesi'],en:['Status','Recording health indicator'],match:['#sk-health-enabled']},
  {id:'updates',tab:'updates',tr:['Güncellemeler','Ember sürümü ve güncellemeler'],en:['Updates','Ember version and updates'],match:['.sk-update-card']}];
 const svg=p=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
 function attach({root,getConfig,storage=global.localStorage}){
  const doc=root.ownerDocument,$=id=>root.querySelector('#'+id),page=$('sk-page-settings');if(!page)return{render(){},select(){}};
  const en=()=>getConfig().language==='en',t=(tr,eng)=>en()?eng:tr;
  const make=(tag,cls,text)=>{const el=doc.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;el.dataset.i18n='off';return el;};
  const container=(tag,cls)=>{const el=make(tag,cls);delete el.dataset.i18n;return el;};
  const style=doc.createElement('style');style.textContent=`
   #sunset-klip-organized #sk-page-settings.sk-set-ready{display:flex;flex-direction:column;gap:18px;overflow:hidden}
   #sunset-klip-organized #sk-page-settings.sk-set-ready[hidden]{display:none}
   #sunset-klip-organized #sk-page-settings.sk-set-ready .sk-settings-layout{display:flex;flex-direction:column;gap:18px;flex:1;min-height:0;width:100%;max-width:none;margin:0}
   #sunset-klip-organized #sk-page-settings.sk-set-ready .sk-settings-layout>[role=tablist],#sunset-klip-organized #sk-page-settings.sk-set-ready .sk-settings-layout>[role=tabpanel],#sunset-klip-organized #sk-page-settings.sk-set-ready>[role=tablist],#sunset-klip-organized #sk-page-settings.sk-set-ready>[role=tabpanel]{display:none!important}
   .sk-set-head{display:flex;align-items:flex-end;gap:16px}.sk-set-head h1{margin:0;font-size:26px;font-weight:800}
   .sk-set-search{margin-left:auto;display:flex;align-items:center;gap:8px;width:280px;height:36px;padding:0 12px;border:1px solid #3a343f;border-radius:10px;background:var(--sk-panel);color:var(--sk-muted)}
   .sk-set-search svg{width:16px;height:16px;flex:none}.sk-set-search input{flex:1;min-width:0;background:none;border:0;outline:none;color:var(--sk-text);font:inherit;font-size:13px;padding:0}
   .sk-set-layout{display:grid;grid-template-columns:220px minmax(0,1fr);gap:22px;flex:1;min-height:0}
   .sk-set-nav{display:flex;flex-direction:column;gap:4px;overflow:auto;scrollbar-width:thin}
   .sk-set-nav button{display:flex;align-items:center;gap:11px;width:100%;padding:10px 12px;border:1px solid transparent;border-radius:11px;background:none;color:var(--sk-muted);font:inherit;font-size:13px;font-weight:700;text-align:left;cursor:pointer;transition:background .15s ease,color .15s ease,border-color .15s ease}
   .sk-set-nav button svg{width:17px;height:17px;flex:none}
   .sk-set-nav button:hover{background:var(--sk-panel);color:var(--sk-text)}
   .sk-set-nav button[aria-selected=true]{background:#ffb32e14;border-color:#ffb32e40;color:var(--sk-amber)}
   .sk-set-nav button:focus-visible{outline:2px solid var(--sk-amber);outline-offset:2px}
   .sk-set-nav .sk-set-dot{margin-left:auto;width:7px;height:7px;border-radius:50%;background:var(--sk-orange)}.sk-set-nav .sk-set-dot[hidden]{display:none}
   .sk-set-content{overflow:auto;min-height:0;padding-right:6px;scrollbar-width:thin}
   .sk-set-pane{display:flex;flex-direction:column;gap:14px;max-width:820px;padding-bottom:24px}.sk-set-pane[hidden]{display:none}
   .sk-set-pane>header h2{margin:0;font-size:19px;font-weight:800}.sk-set-pane>header p{margin:4px 0 0;color:var(--sk-muted);font-size:12.5px}
   #sunset-klip-organized .sk-set-pane .sk-setting-section,#sunset-klip-organized .sk-set-pane .sk-update-card{margin:0;padding:18px 20px;border:1px solid var(--sk-line);border-radius:14px;background:var(--sk-panel);animation:sk-fade-up .3s cubic-bezier(.2,.8,.2,1) both}
   #sunset-klip-organized .sk-set-pane .sk-setting-section h2{font-size:14px;font-weight:800;margin:0 0 12px}
   #sunset-klip-organized .sk-set-pane .sk-setting-section:nth-child(3){animation-delay:40ms}#sunset-klip-organized .sk-set-pane .sk-setting-section:nth-child(4){animation-delay:80ms}
   .sk-set-empty{color:var(--sk-muted);font-size:13px;padding:30px 0;text-align:center}
   .sk-set-search-hit{display:block}.sk-set-searching .sk-set-pane>header{display:none}
   @media(max-width:1000px){.sk-set-layout{grid-template-columns:180px minmax(0,1fr);gap:16px}.sk-set-search{width:200px}}
   @media(max-width:900px){.sk-set-layout{grid-template-columns:52px minmax(0,1fr)}.sk-set-nav button span{display:none}.sk-set-nav button{justify-content:center;padding:10px 0}}
  `;doc.head.append(style);
  const h1=page.querySelector('h1'),head=container('div','sk-set-head'),search=make('label','sk-set-search'),query=make('input');query.type='search';search.innerHTML=svg(ICON.search);search.append(query);
  const layout=container('div','sk-set-layout'),nav=container('nav','sk-set-nav'),content=container('div','sk-set-content');nav.setAttribute('role','tablist');nav.setAttribute('aria-orientation','vertical');
  layout.append(nav,content);
  if(h1){h1.before(head);head.append(h1,search);}else page.prepend(head);
  head.after(layout);
  const panes=new Map(),buttons=new Map();
  for(const cat of CATEGORIES){
   const b=make('button');b.type='button';b.setAttribute('role','tab');b.id='sk-set-tab-'+cat.id;b.innerHTML=svg(ICON[cat.id]);b.append(make('span'));const dot=make('i','sk-set-dot');dot.hidden=true;b.append(dot);
   const pane=container('section','sk-set-pane');pane.id='sk-set-pane-'+cat.id;pane.setAttribute('role','tabpanel');pane.setAttribute('aria-labelledby',b.id);const header=make('header');header.append(make('h2'),make('p'));pane.append(header);pane.hidden=true;
   b.setAttribute('aria-controls',pane.id);b.addEventListener('click',()=>select(cat.id,true));
   nav.append(b);content.append(pane);panes.set(cat.id,pane);buttons.set(cat.id,b);
  }
  nav.addEventListener('keydown',e=>{if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;e.preventDefault();const list=[...buttons.values()],i=list.indexOf(doc.activeElement);const n=e.key==='Home'?0:e.key==='End'?list.length-1:(i+(e.key==='ArrowDown'?1:-1)+list.length)%list.length;list[n].focus();list[n].click();});
  // The audio tab is a loose set of controls: wrap it once so it moves like a section.
  function wrapAudio(){const panel=$('sk-settings-audio');if(!panel||$('sk-audio-section'))return;const s=container('section','sk-setting-section');s.id='sk-audio-section';const h=make('h2');h.dataset.role='audio-title';s.append(h,...panel.childNodes);panel.append(s);}
  function categoryFor(section){
   for(const cat of CATEGORIES)for(const sel of cat.match){if(section.matches(sel)||section.querySelector(sel))return cat.id;}
   const original=section.closest('[role=tabpanel]')?.id||'';return original.includes('general')?'general':original.includes('updates')?'updates':original.includes('audio')?'audio':'record';
  }
  function organize(){
   wrapAudio();
   const sections=[...page.querySelectorAll('[role=tabpanel]:not(.sk-set-pane) .sk-setting-section,[role=tabpanel]:not(.sk-set-pane) .sk-update-card')].filter(s=>!s.parentElement.closest('.sk-setting-section'));
   for(const s of sections){const pane=panes.get(categoryFor(s));if(pane&&s.parentElement!==pane)pane.append(s);}
   for(const [id,pane]of panes){const has=pane.querySelector('.sk-setting-section,.sk-update-card');buttons.get(id).hidden=!has;}
   page.classList.add('sk-set-ready');renderDots();
  }
  let current='record';try{const saved=storage?.getItem('ember-settings-category');if(CATEGORIES.some(c=>c.id===saved))current=saved;}catch{}
  function select(id,remember){
   if(!panes.has(id))return;current=id;query.value='';content.classList.remove('sk-set-searching');
   for(const [key,pane]of panes){const on=key===id;pane.hidden=!on;buttons.get(key).setAttribute('aria-selected',String(on));buttons.get(key).tabIndex=on?0:-1;pane.querySelectorAll('.sk-setting-section,.sk-update-card').forEach(s=>s.hidden=false);}
   content.scrollTop=0;if(remember)try{storage?.setItem('ember-settings-category',id);}catch{}
  }
  function filter(){
   const q=query.value.trim().toLocaleLowerCase(en()?'en':'tr-TR');if(!q){select(current,false);return;}
   content.classList.add('sk-set-searching');let hits=0;
   for(const [key,pane]of panes){let paneHits=0;for(const s of pane.querySelectorAll('.sk-setting-section,.sk-update-card')){const ok=s.textContent.toLocaleLowerCase(en()?'en':'tr-TR').includes(q);s.hidden=!ok;if(ok)paneHits++;}pane.hidden=!paneHits;buttons.get(key).setAttribute('aria-selected','false');hits+=paneHits;}
   let empty=content.querySelector('.sk-set-empty');if(!hits){if(!empty){empty=make('p','sk-set-empty');content.append(empty);}empty.textContent=t('Eşleşen ayar bulunamadı.','No matching settings.');empty.hidden=false;}else if(empty)empty.hidden=true;
  }
  query.addEventListener('input',filter);query.addEventListener('keydown',e=>{if(e.key==='Escape'&&query.value){e.stopPropagation();query.value='';filter();}});
  // Attention dots: pending recovery and available updates surface on their categories.
  function renderDots(){const recovery=$('sk-recovery-panel');buttons.get('record').querySelector('.sk-set-dot').hidden=!recovery||recovery.hidden;const badge=$('sk-update-badge');buttons.get('updates').querySelector('.sk-set-dot').hidden=!badge||badge.hidden;}
  for(const id of ['sk-recovery-panel','sk-update-badge']){const el=$(id);if(el)new MutationObserver(renderDots).observe(el,{attributes:true,attributeFilter:['hidden']});}
  // Keep existing callers of setSettingsTab('capture'|'audio'|'general'|'updates') working.
  for(const cat of CATEGORIES)if(cat.tab){const tab=$('sk-settings-'+cat.tab+'-tab');if(tab)new MutationObserver(()=>{if(tab.getAttribute('aria-selected')==='true'&&!query.value)select(cat.id,false);}).observe(tab,{attributes:true,attributeFilter:['aria-selected']});}
  for(const panel of page.querySelectorAll('[role=tabpanel]:not(.sk-set-pane)')){const grid=panel.querySelector('.sk-settings-grid')||panel;new MutationObserver(()=>queueMicrotask(organize)).observe(grid,{childList:true});}
  new MutationObserver(()=>{if(!page.hidden){organize();}}).observe(page,{attributes:true,attributeFilter:['hidden']});
  doc.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key===','){e.preventDefault();$('sk-tab-settings')?.click();setTimeout(()=>query.focus(),50);}});
  function render(){
   query.placeholder=t('Ayarlarda ara','Search settings');query.setAttribute('aria-label',query.placeholder);
   for(const cat of CATEGORIES){const [title,desc]=en()?cat.en:cat.tr;buttons.get(cat.id).querySelector('span').textContent=title;buttons.get(cat.id).title=title;const header=panes.get(cat.id).querySelector('header');header.querySelector('h2').textContent=title;header.querySelector('p').textContent=desc;}
   const recovery=$('sk-recovery-panel');if(recovery){let note=recovery.querySelector('.sk-recovery-independent');if(!note){note=make('p','sk-setting-note sk-recovery-independent');recovery.append(note);}note.textContent=t('Bu kayıtlar tamponu engellemez. Ember en yeni 3 kaydı saklar; daha fazlası olursa tampon başlarken en eskisi silinir.','These recordings never block the buffer. Ember keeps the newest 3; when there are more, the oldest is deleted as the buffer starts.');}
   const audioTitle=root.querySelector('[data-role=audio-title]');if(audioTitle)audioTitle.textContent=t('Uygulama Sesleri','Application Audio');
   if(query.value)filter();
  }
  organize();render();select(current,false);
  return{render,select,organize};
 }
 global.EmberUISettings={attach,CATEGORIES};
})(typeof window!=='undefined'?window:globalThis);
