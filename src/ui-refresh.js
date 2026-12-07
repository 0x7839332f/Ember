(function(global){
 'use strict';
 // Visual refresh layered on the existing UI. Existing controls are moved or restyled,
 // never re-implemented, so their handlers and tests keep working. Nothing here changes
 // capture, quality or storage settings. Animations are CSS only and finite (no loops),
 // and they deliberately do not depend on the Windows "animation effects" preference.
 const svg=(path,cls='')=>'<svg class="'+cls+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
 const ICON={
  play:'<path d="M7 4v16l13-8Z" fill="currentColor" stroke="none"/>',cut:'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>',
  folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',dots:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  share:'<path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>',trash:'<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  monitor:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',disk:'<rect x="3" y="12" width="18" height="8" rx="2"/><path d="M6 12 8 5h8l2 7M7 16h.01"/>',
  pad:'<rect x="2" y="6" width="20" height="12" rx="6"/><path d="M6 11h4M8 9v4M15 12h.01M18 10h.01"/>',chat:'<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/>',
  mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',app:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 12h8"/>',
  left:'<path d="m15 18-6-6 6-6"/>',right:'<path d="m9 18 6-6-6-6"/>',logo:'<path d="M8 5v14l11-7Z" fill="currentColor" stroke="none"/>'};
 function attach({root,getConfig,getClips,getVisibleClips,getSelected,getCaptureHealth,openClip,showExplorer,setSelection,deleteSelection,call,polish,video,setClips=()=>{},notify=()=>{}}){
  const doc=root.ownerDocument,$=id=>root.querySelector('#'+id);
  const make=(tag,cls,text)=>{const el=doc.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;el.dataset.i18n='off';return el;};
  const en=()=>getConfig().language==='en',t=(tr,eng)=>en()?eng:tr;
  const size=n=>{if(!Number.isFinite(n)||n<0)return'—';const gb=n/1073741824;const s=gb>=1?(gb>=100?gb.toFixed(0):gb.toFixed(1))+' GB':Math.max(1,Math.round(n/1048576))+' MB';return en()?s:s.replace('.',',');};
  const clock=s=>{s=Math.max(0,Math.round(Number(s)||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
  const iconButton=(label,icon,cls='')=>{const b=make('button',cls);b.type='button';b.setAttribute('aria-label',label);b.title=label;b.innerHTML=svg(ICON[icon]);return b;};
  const textButton=(label,icon,cls='sk-button')=>{const b=make('button',cls);b.type='button';b.innerHTML=icon?svg(ICON[icon]):'';b.append(make('span','',label));return b;};
  // Language-neutral uppercase so 'Minecraft' becomes MI, not the Turkish dotted İ.
  const initials=name=>{const words=String(name||'?').split(/\s+/).filter(Boolean),up=v=>v.toLocaleUpperCase('en-US');if(words.length===1)return up(words[0].slice(0,2));return up(words.map(w=>/^\d+$/.test(w)?w:w[0]).join('').slice(0,3));};
  const hue=name=>{let h=0;for(const c of String(name))h=(h*31+c.charCodeAt(0))>>>0;return h%360;};
  const gameColor=name=>name==='Masaüstü'||name==='Desktop'?'hsl(230 12% 38%)':'hsl('+hue(name)+' 48% 40%)';
  const methodLabel=m=>({game:t('Oyun yakalama','Game capture'),window:t('Pencere yakalama','Window capture'),display:t('Ekran yakalama','Display capture')})[m]||'';
  // Containers that receive existing controls must stay translatable; only our own leaf text opts out.
  const container=(tag,cls)=>{const el=make(tag,cls);delete el.dataset.i18n;return el;};
  root.classList.add('sk-refresh');

  const style=doc.createElement('style');style.textContent=`
  #sunset-klip-organized.sk-refresh{grid-template-rows:56px 0 minmax(0,1fr) 30px!important;--sk-r:12px;--sk-grad:linear-gradient(135deg,#ffb32e,#ff873d)}
  #sunset-klip-organized.sk-refresh>.sk-dock{display:none!important}
  #sunset-klip-organized.sk-refresh{background:#141217}
  #sunset-klip-organized.sk-refresh .sk-topbar{grid-column:1/-1!important;grid-row:1;gap:14px!important;padding:0 0 0 20px!important;background:#141217;border-bottom:0!important}
  #sunset-klip-organized.sk-refresh .sk-brand{font-size:21px!important}
  #sunset-klip-organized.sk-refresh .sk-brand svg{display:none}
  #sunset-klip-organized.sk-refresh{--sk-toast-top:72px}
  #sunset-klip-organized.sk-refresh .sk-toast{top:72px!important;border-radius:10px;box-shadow:0 14px 40px #000a}
  #sunset-klip-organized.sk-refresh .sk-sidebar{grid-column:1!important;grid-row:2/-1!important;background:#141217;border-right:0!important}
  /* Content sits on its own panel: one hairline on top/left with a rounded corner, no full-width rules. */
  #sunset-klip-organized.sk-refresh .sk-main{background:var(--sk-bg);border-top:1px solid var(--sk-line);border-left:1px solid var(--sk-line);border-top-left-radius:14px}
  #sunset-klip-organized.sk-refresh .sk-brand{font-weight:700;letter-spacing:-.5px;min-width:0}
  #sunset-klip-organized.sk-refresh .sk-main{grid-row:3}
  #sk-capsule{display:flex;align-items:center;height:38px;min-width:0;border:1px solid #3a343f;border-radius:11px;background:var(--sk-panel);-webkit-app-region:no-drag;overflow:hidden;flex:0 1 auto}
  #sk-capsule>*{display:flex;align-items:center;gap:8px;height:100%;padding:0 12px;border-right:1px solid var(--sk-line);font-size:12.5px;white-space:nowrap;min-width:0}
  #sk-capsule>*:last-child{border-right:0}#sk-capsule>[hidden]{display:none}
  #sunset-klip-organized #sk-capsule #sk-recording-health{margin:0;border:0;border-radius:0;background:none;max-width:none;font-size:12.5px;font-weight:700;height:100%;padding:0 12px;color:var(--sk-text)}
  #sunset-klip-organized #sk-capsule #sk-recording-health:before{width:8px;height:8px;box-shadow:0 0 0 4px #ffffff10}
  #sunset-klip-organized #sk-capsule #sk-recording-health[data-state=healthy],#sunset-klip-organized #sk-capsule #sk-recording-health[data-state=recording]{color:#7fd9b1}
  #sunset-klip-organized #sk-capsule .sk-buffer{width:auto!important;max-width:none!important;grid-column:auto!important;font-size:12.5px}
  #sunset-klip-organized #sk-capsule .sk-buffer .sk-meter,#sunset-klip-organized #sk-capsule .sk-buffer #sk-buffer-dot{display:none}
  #sunset-klip-organized #sk-capsule .sk-buffer-line{display:flex;align-items:center;gap:7px}
  #sunset-klip-organized #sk-capsule #sk-buffer-status{display:none}
  #sunset-klip-organized #sk-capsule:has(#sk-recording-health[hidden]) #sk-buffer-status{display:inline}
  #sunset-klip-organized #sk-capsule #sk-buffer-time{display:inline!important;color:var(--sk-muted);font-variant-numeric:tabular-nums}
  #sk-ring{width:22px;height:22px;flex:none;transform:rotate(-90deg)}#sk-ring circle{fill:none;stroke-width:3}#sk-ring .bg{stroke:#3a343f}#sk-ring .fg{stroke:var(--sk-amber);stroke-linecap:round;transition:stroke-dashoffset .45s ease}
  #sk-capsule-game{color:var(--sk-muted)}#sk-capsule-game b{color:var(--sk-text);font-weight:700;overflow:hidden;text-overflow:ellipsis;max-width:180px}#sk-capsule-game svg{width:16px;height:16px;flex:none}
  #sunset-klip-organized #sk-capsule #sk-capture-summary{border:0;border-radius:0;height:100%;background:none}
  #sk-top-actions{display:flex;align-items:center;gap:2px;height:38px;padding:3px;box-sizing:border-box;margin-left:8px;border:1px solid #3a343f;border-radius:11px;background:var(--sk-panel);-webkit-app-region:no-drag;flex:none}
  #sunset-klip-organized.sk-refresh #sk-top-actions .sk-button,#sunset-klip-organized.sk-refresh #sk-top-actions .sk-icon-button{height:30px;min-height:30px;border-radius:8px}
  #sunset-klip-organized.sk-refresh #sk-buffer-toggle{border:0;background:none;padding:0 11px;color:var(--sk-muted);font-weight:700;gap:7px}
  #sunset-klip-organized.sk-refresh #sk-buffer-toggle:hover{background:var(--sk-raised);color:var(--sk-text)}
  #sunset-klip-organized.sk-refresh #sk-buffer-toggle[data-running=false]{color:var(--sk-amber)}
  #sunset-klip-organized.sk-refresh #sk-top-actions #sk-update-badge{width:30px;min-width:30px;padding:0;border:0;background:#ffb32e17}
  #sunset-klip-organized.sk-refresh #sk-top-actions #sk-update-badge:hover{background:#ffb32e2e}
  #sunset-klip-organized.sk-refresh #sk-save{border:0;margin-left:3px;padding:0 6px 0 14px;background:var(--sk-grad);box-shadow:0 4px 14px #ff873d38;font-weight:800;transition:filter .15s ease,transform .12s ease}
  #sunset-klip-organized.sk-refresh #sk-save:hover{filter:brightness(1.06)}#sunset-klip-organized.sk-refresh #sk-save:active{transform:scale(.97)}
  #sunset-klip-organized.sk-refresh #sk-save kbd{height:20px;line-height:20px;padding:0 6px;border-radius:5px}
  /* Open popovers and dialogs must never sit under the draggable title bar. */
  #sk-capture-panel,[popover]{-webkit-app-region:no-drag}
  #sunset-klip-organized:has(dialog[open]) .sk-topbar,#sunset-klip-organized:has([popover]:popover-open) .sk-topbar{-webkit-app-region:no-drag}
  #sunset-klip-organized.sk-refresh .sk-title-actions{height:100%;display:flex;align-items:center}
  .sk-rail-logo{height:56px;flex:none;display:grid;place-items:center;-webkit-app-region:drag;pointer-events:none}
  .sk-rail-logo svg{width:30px;height:30px}
  #sunset-klip-organized.sk-refresh #sk-tab-settings{margin-top:0!important}
  #sunset-klip-organized.sk-refresh .sk-sidebar{display:flex;flex-direction:column;padding-top:6px}
  #sunset-klip-organized.sk-refresh .sk-sidebar .sk-nav{flex:1;height:auto;padding-top:0}
  #sunset-klip-organized.sk-refresh .sk-sidebar .sk-nav button{border-radius:12px;transition:background .18s ease,color .18s ease}
  #sunset-klip-organized.sk-refresh .sk-sidebar .sk-nav button[aria-selected=true]{background:#ffb32e1a}
  .sk-nav-badge{position:absolute;right:3px;top:3px;min-width:16px;height:16px;padding:0 4px;border-radius:8px;background:#ff873d;color:#241800;font-size:9px;font-weight:900;display:grid;place-items:center;pointer-events:none}
  .sk-nav-badge[hidden]{display:none}
  #sk-statusbar{grid-column:2;grid-row:4;display:flex;align-items:center;gap:16px;padding:0 24px;border-top:1px solid var(--sk-line);border-left:1px solid var(--sk-line);background:var(--sk-bg);font-size:11.5px;color:var(--sk-muted);min-width:0;overflow:hidden;white-space:nowrap}
  #sk-statusbar b{color:var(--sk-text);font-weight:700}#sk-statusbar svg{width:13px;height:13px;vertical-align:-2px;margin-right:4px}
  #sk-statusbar .sk-sb-bar{display:inline-flex;width:110px;height:5px;border-radius:3px;background:#3a343f;overflow:hidden;vertical-align:middle;margin:0 6px}
  #sk-statusbar .sk-sb-bar i{display:block;height:100%;transition:width .5s ease}
  #sk-statusbar .sp{flex:1}#sk-statusbar [hidden]{display:none}
  #sunset-klip-organized.sk-refresh .sk-library-foot{display:none}
  #sunset-klip-organized.sk-refresh .sk-library .sk-page-head{align-items:flex-end;gap:14px}
  .sk-head-main{display:flex;flex-direction:column;gap:3px;min-width:0;margin-right:auto}
  #sunset-klip-organized.sk-refresh .sk-library .sk-page-head h1{font-size:26px;font-weight:800;margin:0}
  #sk-library-stats{margin:0;color:var(--sk-muted);font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #sunset-klip-organized.sk-refresh .sk-page-head #sk-library-tools{flex:0 1 auto}
  #sunset-klip-organized.sk-refresh .sk-page-head .sk-library-search{width:260px;flex:0 1 260px;border-radius:10px}
  #sunset-klip-organized.sk-refresh .sk-page-head #sk-clip-count{display:none}
  #sunset-klip-organized.sk-refresh .sk-folder{border-radius:11px;padding-left:6px;transition:border-color .18s ease,background .18s ease,transform .12s ease}
  .sk-avatar{width:24px;height:24px;border-radius:7px;display:grid;place-items:center;font-size:9.5px;font-weight:900;color:#fff;flex:none;letter-spacing:.02em}
  .sk-avatar.all{background:linear-gradient(135deg,#ffb32e,#ff873d);color:#241800}
  #sk-featured{display:grid;grid-template-columns:minmax(0,380px) minmax(0,1fr);border:1px solid var(--sk-line);border-radius:16px;background:var(--sk-panel);overflow:hidden;margin-bottom:22px}
  #sk-featured .sk-f-shot{position:relative;aspect-ratio:16/9;background:#0d0c0f;border:0;padding:0;cursor:pointer;display:block;width:100%}
  #sk-featured .sk-f-shot img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .35s ease,filter .35s ease}
  #sk-featured .sk-f-shot:hover img{transform:scale(1.03);filter:brightness(1.08)}
  #sk-featured .sk-f-shot:after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,transparent 55%,#0009)}
  .sk-f-play{position:absolute;left:50%;top:50%;z-index:2;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;background:#000a;border:1px solid #fff3;display:grid;place-items:center;color:#fff;transition:transform .2s ease,background .2s ease}
  .sk-f-play svg{width:22px;height:22px;margin-left:3px}#sk-featured .sk-f-shot:hover .sk-f-play{transform:scale(1.08);background:#ff873dcc;color:#241800}
  .sk-f-dur{position:absolute;right:10px;bottom:10px;z-index:2;font-size:11px;font-weight:800;padding:3px 7px;border-radius:6px;background:#000b;color:#fff}
  .sk-f-new{position:absolute;left:10px;top:10px;z-index:2;font-size:10px;font-weight:900;padding:3px 8px;border-radius:6px;background:var(--sk-amber);color:#241800}
  #sk-featured .sk-f-info{padding:18px 22px;display:flex;flex-direction:column;gap:9px;min-width:0}
  .sk-eyebrow{font-size:11px;font-weight:800;letter-spacing:.08em;color:var(--sk-amber);text-transform:uppercase;display:flex;align-items:center;gap:7px}.sk-eyebrow svg{width:14px;height:14px}
  #sk-featured h2{margin:0;font-size:21px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .sk-meta{display:flex;flex-wrap:wrap;gap:6px 14px;color:var(--sk-muted);font-size:12.5px}.sk-meta span{display:flex;align-items:center;gap:6px}.sk-meta svg{width:14px;height:14px}
  .sk-chips{display:flex;flex-wrap:wrap;gap:6px}.sk-chips span{font-size:11px;padding:3px 9px;border-radius:999px;background:var(--sk-raised);color:#d8d0d7;border:1px solid #3a343f;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .sk-f-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:auto}.sk-f-actions .sk-button{border-radius:10px}.sk-f-actions svg{width:16px;height:16px}
  #sunset-klip-organized.sk-refresh .sk-button.sk-grad{background:var(--sk-grad);border-color:transparent;color:#241800;font-weight:800}
  #sunset-klip-organized.sk-refresh .sk-grid{grid-template-columns:repeat(auto-fill,minmax(260px,1fr))!important;gap:22px 18px!important}
  #sunset-klip-organized.sk-refresh .sk-card .sk-select-check,#sunset-klip-organized.sk-refresh .sk-card .sk-clip-favorite,.sk-card-actions button{width:32px;height:32px;min-width:32px;min-height:32px;padding:0;border:1px solid #ffffff24;border-radius:9px;background:#17141be0;color:#fff;display:grid;place-items:center;box-sizing:border-box}
  #sunset-klip-organized.sk-refresh .sk-card .sk-select-check{top:8px;left:8px;z-index:4}#sunset-klip-organized.sk-refresh .sk-card .sk-clip-favorite{top:8px;right:8px;z-index:4}
  #sunset-klip-organized.sk-refresh .sk-card .sk-select-check svg,#sunset-klip-organized.sk-refresh .sk-card .sk-clip-favorite svg{width:15px;height:15px}
  #sunset-klip-organized.sk-refresh .sk-card .sk-select-check[aria-checked=true],#sunset-klip-organized.sk-refresh .sk-card .sk-select-check[aria-checked=true]:hover{background:var(--sk-amber);border-color:transparent;color:#241800}
  #sunset-klip-organized.sk-refresh .sk-card .sk-select-check[aria-checked=true]:hover{filter:brightness(1.08)}
  #sunset-klip-organized.sk-refresh .sk-card .sk-clip-favorite[aria-pressed=true]{color:var(--sk-amber);border-color:var(--sk-amber)}
  #sunset-klip-organized.sk-refresh .sk-group h2{font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--sk-muted);display:flex;align-items:center;gap:10px}
  #sunset-klip-organized.sk-refresh .sk-group h2:after{content:'';flex:1;height:1px;background:var(--sk-line)}
  #sunset-klip-organized.sk-refresh .sk-thumb{border-radius:var(--sk-r);border:1px solid var(--sk-line);transition:transform .2s ease,box-shadow .2s ease,border-color .2s ease}
  #sunset-klip-organized.sk-refresh .sk-thumb img{transition:transform .35s ease,filter .25s ease}
  #sunset-klip-organized.sk-refresh .sk-card:hover .sk-thumb{transform:translateY(-3px);border-color:#ffb32e88;box-shadow:0 12px 28px #0009}
  #sunset-klip-organized.sk-refresh .sk-card:hover .sk-thumb img{transform:scale(1.04)}
  #sunset-klip-organized.sk-refresh .sk-card[data-selected=true] .sk-thumb:after{border-radius:var(--sk-r)}
  #sunset-klip-organized.sk-refresh .sk-card-name{font-weight:800}
  .sk-game-tag{position:absolute;left:7px;bottom:7px;z-index:1;display:flex;align-items:center;gap:5px;max-width:60%;font-size:10.5px;font-weight:800;padding:3px 7px;border-radius:6px;background:#000b;color:#fff;transition:opacity .18s ease}
  .sk-game-tag i{width:7px;height:7px;border-radius:2px;flex:none}.sk-game-tag span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .sk-card-actions{position:absolute;left:0;right:0;top:0;aspect-ratio:16/9;z-index:3;display:flex;align-items:flex-start;justify-content:center;gap:6px;padding-top:8px;pointer-events:none;opacity:0;transform:translateY(-3px) translateY(-6px);transition:opacity .18s ease,transform .2s ease}
  .sk-card:hover .sk-card-actions,.sk-card:focus-within .sk-card-actions{opacity:1;transform:translateY(-3px)}
  .sk-card-actions button{pointer-events:auto;cursor:pointer;transition:transform .12s ease,background .15s ease}
  .sk-card-actions button:hover,#sunset-klip-organized.sk-refresh .sk-card .sk-select-check:hover,#sunset-klip-organized.sk-refresh .sk-card .sk-clip-favorite:hover{background:#2c2731}.sk-card-actions button.p{background:var(--sk-amber);color:#241800}
  .sk-card-actions button:active{transform:scale(.92)}.sk-card-actions svg{width:15px;height:15px}
  #sunset-klip-organized.sk-refresh .sk-card:hover .sk-duration,#sunset-klip-organized.sk-refresh .sk-card:hover .sk-game-tag,.sk-card:focus-within .sk-game-tag{opacity:0}
  #sunset-klip-organized.sk-refresh .sk-duration{transition:opacity .18s ease;border-radius:6px}
  .sk-card-size{color:var(--sk-muted)}
  .sk-scrub{position:absolute;inset:0;z-index:1;pointer-events:none;opacity:0;transition:opacity .15s ease}
  .sk-scrub img,.sk-scrub video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#0d0c0f}
  .sk-scrub-bar{position:absolute;left:0;right:0;bottom:0;height:3px;background:#ffffff26}
  .sk-scrub-bar i{position:absolute;left:0;top:0;bottom:0;width:0;background:linear-gradient(90deg,#ffc94a,#ff6b2c)}
  .sk-scrub-time{position:absolute;right:7px;bottom:9px;z-index:2;font-size:11px;font-weight:800;padding:2px 6px;border-radius:6px;background:#000c;color:#fff}
  .sk-card.sk-scrubbing .sk-scrub,#sk-featured.sk-scrubbing .sk-scrub{opacity:1}
  #sk-featured .sk-scrub{z-index:1}#sk-featured.sk-scrubbing .sk-f-play,#sk-featured.sk-scrubbing .sk-f-dur{opacity:0;transition:opacity .15s ease}
  #sk-featured.sk-scrubbing .sk-f-shot img{transform:none;filter:none}
  .sk-card.sk-scrubbing .sk-duration{opacity:0}
  #sunset-klip-organized.sk-selecting .sk-card-open{cursor:pointer}
  #sunset-klip-organized.sk-selecting .sk-card .sk-card-actions{display:none}
  #sunset-klip-organized.sk-selecting .sk-card:not([data-selected=true]) .sk-thumb{opacity:.82}
  #sk-selection-size{color:var(--sk-muted);font-weight:700;margin-left:6px}
  #sunset-klip-organized.sk-refresh .sk-card .sk-new-badge{top:15px;left:8px;transition:translate .2s cubic-bezier(.2,.8,.2,1)}
  #sunset-klip-organized.sk-refresh .sk-card:hover .sk-new-badge,#sunset-klip-organized.sk-refresh .sk-card:focus-within .sk-new-badge,#sunset-klip-organized.sk-refresh .sk-card[data-selected=true] .sk-new-badge,#sunset-klip-organized.sk-refresh.sk-selecting .sk-card .sk-new-badge{translate:40px 0}
  #sk-featured{transition:opacity .25s ease,filter .25s ease}
  #sunset-klip-organized.sk-selecting #sk-featured{opacity:.4;filter:saturate(.4);pointer-events:none}
  #sk-statusbar .sk-sb-low b{color:var(--sk-amber)}
  #sk-storage-cleanup .row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:8px}#sk-storage-cleanup select{min-width:140px}
  #sk-cleanup-summary{margin:10px 0 0;font-size:12.5px;color:var(--sk-muted)}#sk-cleanup-summary b{color:var(--sk-text)}
  #sk-bulk-tag-panel{position:fixed;inset:auto;margin:0;width:280px;padding:14px;border:1px solid var(--sk-line);border-radius:12px;background:var(--sk-raised);color:var(--sk-text);box-shadow:0 14px 40px #0008}
  #sk-bulk-tag-panel h3{margin:0 0 8px;font-size:13px}#sk-bulk-tag-panel p{margin:6px 0 10px;font-size:11.5px;color:var(--sk-muted)}
  #sk-bulk-tag-panel input{width:100%;box-sizing:border-box}#sk-bulk-tag-panel .row{display:flex;justify-content:flex-end;gap:8px}
  /* viewer */
  .sk-viewer-body{display:grid;grid-template-columns:minmax(0,1fr) 290px;gap:16px;flex:1;min-height:0}
  .sk-viewer-body>#sk-viewer-mount{min-width:0}
  .sk-viewer-side{display:flex;flex-direction:column;gap:12px;min-height:0;overflow:auto;scrollbar-width:thin}
  .sk-vpanel{border:1px solid var(--sk-line);border-radius:14px;background:var(--sk-panel);padding:13px 15px;flex:none}
  .sk-vpanel.fill{flex:1 0 auto;display:flex;flex-direction:column}
  .sk-vpanel h4{margin:0 0 9px;font-size:11px;font-weight:800;color:var(--sk-muted);letter-spacing:.07em;text-transform:uppercase}
  .sk-kv{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;margin:0;font-size:12.5px}.sk-kv dt{color:var(--sk-muted)}.sk-kv dd{margin:0;text-align:right;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .sk-kv dd .sk-chips{justify-content:flex-end}
  .sk-vtrack{display:flex;align-items:center;gap:10px;font-size:12.5px;padding:4px 0;min-width:0}.sk-vtrack span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .sk-vtrack .ico{width:26px;height:26px;border-radius:7px;background:var(--sk-raised);display:grid;place-items:center;color:var(--sk-muted);flex:none}.sk-vtrack .ico svg{width:14px;height:14px}
  .sk-wave{flex:1;display:flex;flex-direction:column;gap:8px;margin-top:10px;padding-top:10px;border-top:1px solid var(--sk-line);min-height:70px}
  .sk-wave-head{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;font-weight:800;color:var(--sk-muted)}
  #sunset-klip-organized .sk-wave-head select{height:26px;padding:2px 6px;font-size:11px;max-width:140px;background:var(--sk-raised)}
  .sk-bars{flex:1;display:flex;align-items:center;gap:2px;position:relative;min-height:44px;cursor:pointer}
  .sk-bars b{flex:1;min-width:1px;border-radius:2px;background:#5a4f58;transition:background .15s ease;transform-origin:center;animation:sk-bar-in .45s cubic-bezier(.2,.8,.2,1) both}
  .sk-bars b.on{background:var(--sk-amber)}
  .sk-bars .cur{position:absolute;top:0;bottom:0;width:2px;background:#fff;border-radius:1px;left:0;pointer-events:none}
  .sk-wave-note{margin:0;font-size:11px;color:#756c75;min-height:14px}
  .sk-vactions{display:flex;flex-direction:column;gap:8px}.sk-vactions .row{display:flex;gap:8px}.sk-vactions .sk-button{border-radius:10px;justify-content:center}.sk-vactions .row .sk-button:first-child{flex:1}.sk-vactions svg{width:16px;height:16px}
.sk-speed{min-width:46px;height:32px;padding:0 8px;border:1px solid var(--sk-line);border-radius:8px;background:var(--sk-panel);color:var(--sk-text);font:inherit;font-size:12px;font-weight:800;cursor:pointer;font-variant-numeric:tabular-nums}
  .sk-speed:hover{border-color:#ffb32e88}.sk-speed[data-changed=true]{color:var(--sk-amber);border-color:#ffb32e66}
  .sk-viewer-nav{display:flex;gap:8px}.sk-viewer-nav .sk-button{border-radius:10px}.sk-viewer-nav svg{width:16px;height:16px}
  #sk-viewer-crumbs{color:var(--sk-muted);font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:260px}
  #sunset-klip-organized.sk-refresh #sk-viewer-explorer,#sunset-klip-organized.sk-refresh #sk-edit-clip{display:none}
  #sunset-klip-organized.sk-refresh #sk-page-viewer .sk-media-label{display:none}
  /* motion: finite, compositor-friendly, independent of OS animation settings */
  @keyframes sk-fade-up{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
  @keyframes sk-pop{from{opacity:0;transform:translateY(-4px) scale(.97)}to{opacity:1;transform:none}}
  @keyframes sk-toast-in{from{opacity:0;transform:translate(-50%,-10px)}to{opacity:1;transform:translate(-50%,0)}}
  @keyframes sk-bar-in{from{transform:scaleY(.15);opacity:.3}to{transform:none;opacity:1}}
  @keyframes sk-flash{0%{box-shadow:0 0 0 0 #ffb32eaa}100%{box-shadow:0 0 0 14px #ffb32e00}}
  @keyframes sk-badge-pop{0%{transform:scale(.4);opacity:0}70%{transform:scale(1.15)}100%{transform:none;opacity:1}}
  #sunset-klip-organized.sk-refresh .sk-page:not([hidden]){animation:sk-fade-up .24s cubic-bezier(.2,.8,.2,1) both}
  #sunset-klip-organized.sk-refresh .sk-settings-grid>*{animation:sk-fade-up .3s cubic-bezier(.2,.8,.2,1) both}
  .sk-enter{animation:sk-fade-up .34s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i,0) * 28ms)}
  #sk-featured.sk-enter{animation-duration:.4s}
  #sunset-klip-organized.sk-refresh .sk-toast:not([hidden]){animation:sk-toast-in .26s cubic-bezier(.2,.8,.2,1) both}
  #sunset-klip-organized.sk-refresh [popover]:popover-open{animation:sk-pop .16s ease-out both}
  #sunset-klip-organized.sk-refresh dialog[open]{animation:sk-pop .2s ease-out both}
  #sunset-klip-organized.sk-refresh .sk-button,#sunset-klip-organized.sk-refresh .sk-icon-button{transition:background-color .15s ease,border-color .15s ease,color .15s ease,transform .12s ease,filter .15s ease}
  #sunset-klip-organized.sk-refresh .sk-button:not(:disabled):active,#sunset-klip-organized.sk-refresh .sk-icon-button:not(:disabled):active,#sunset-klip-organized.sk-refresh .sk-folder:active{transform:scale(.97)}
  #sunset-klip-organized.sk-refresh #sk-save:not(:disabled):hover{filter:brightness(1.07)}
  #sunset-klip-organized.sk-refresh #sk-save.sk-flash{animation:sk-flash .7s ease-out}
  .sk-nav-badge:not([hidden]),.sk-new-badge,.sk-f-new{animation:sk-badge-pop .35s cubic-bezier(.2,.8,.2,1) both}
  @media(max-width:1180px){#sk-capsule-game{display:none!important}}
  @media(max-width:1000px){#sk-featured{grid-template-columns:minmax(0,300px) minmax(0,1fr)}.sk-viewer-body{grid-template-columns:minmax(0,1fr) 250px}#sunset-klip-organized.sk-refresh .sk-page-head .sk-library-search{width:180px;flex-basis:180px}#sk-statusbar .sk-sb-cache{display:none}}
  @media(max-width:920px){#sunset-klip-organized #sk-capsule #sk-capture-summary .sk-summary-text{max-width:150px}#sk-statusbar .sk-sb-health{display:none}#sk-library-stats{display:none}}
  `;doc.head.append(style);

  // ---- shell: top capsule, actions, rail logo, status bar ----
  const topbar=root.querySelector('.sk-topbar'),titleActions=root.querySelector('.sk-title-actions'),brand=root.querySelector('.sk-brand');
  const capsule=container('div');capsule.id='sk-capsule';capsule.setAttribute('role','group');
  const chip=$('sk-recording-health'),buffer=root.querySelector('.sk-buffer'),summary=$('sk-capture-summary'),panel=$('sk-capture-panel');
  const ringWrap=doc.createElementNS('http://www.w3.org/2000/svg','svg');ringWrap.id='sk-ring';ringWrap.setAttribute('viewBox','0 0 24 24');ringWrap.setAttribute('aria-hidden','true');ringWrap.innerHTML='<circle class="bg" cx="12" cy="12" r="9"/><circle class="fg" cx="12" cy="12" r="9" stroke-dasharray="56.55" stroke-dashoffset="56.55"/>';
  const game=make('div');game.id='sk-capsule-game';
  if(chip)capsule.append(chip);if(buffer){buffer.querySelector('.sk-buffer-line')?.prepend(ringWrap);capsule.append(buffer);}capsule.append(game);if(summary)capsule.append(summary);
  brand.after(capsule);if(panel)root.append(panel);
  const actions=container('div');actions.id='sk-top-actions';actions.setAttribute('role','group');const toggle=$('sk-buffer-toggle'),save=$('sk-save'),updateBadge=$('sk-update-badge');if(updateBadge)actions.append(updateBadge);if(toggle)actions.append(toggle);if(save)actions.append(save);capsule.after(actions);
  // The wordmark alone identifies the app; the rail holds only working buttons.
  const badge=make('span','sk-nav-badge');badge.hidden=true;$('sk-tab-clips')?.append(badge);
  const bar=container('footer');bar.id='sk-statusbar';bar.dataset.i18n='off';root.append(bar);
  const sb={folder:make('span'),disk:make('span'),clips:make('span'),cache:make('span','sk-sb-cache'),sp:make('span','sp'),ram:make('span'),health:make('span','sk-sb-health')};bar.append(...Object.values(sb));
  let storage=null,focus={game:'',isGame:false},health={state:'stopped'},storageTimer=null,warnedLowDisk=false;
  const meter=$('sk-buffer-meter'),ringFg=ringWrap.querySelector('.fg');
  function renderRing(){const max=Number(meter?.getAttribute('aria-valuemax'))||1,now=Number(meter?.getAttribute('aria-valuenow'))||0;ringFg.setAttribute('stroke-dashoffset',String(56.55*(1-Math.max(0,Math.min(1,now/max)))));}
  if(meter)new MutationObserver(renderRing).observe(meter,{attributes:true,attributeFilter:['aria-valuenow','aria-valuemax']});
  function renderCapsule(){
   const running=health.state&&health.state!=='stopped';game.hidden=!running;
   const name=focus.isGame&&focus.game?focus.game:t('Masaüstü','Desktop'),method=methodLabel(health.method||(focus.isGame?'game':'display'));
   game.innerHTML=svg(focus.isGame?ICON.pad:ICON.monitor);const b=make('b','',name);game.append(b,make('span','','· '+method));game.title=name+' · '+method;
   renderRing();
  }
  function renderStatus(){
   bar.setAttribute('aria-label',t('Depolama ve kayıt durumu','Storage and recording status'));
   const label=$('sk-folder-label')?.textContent||'';sb.folder.textContent=label;sb.folder.title=label;
   const h=getCaptureHealth?.();
   if(storage){sb.disk.replaceChildren();sb.disk.insertAdjacentHTML('afterbegin',svg(ICON.disk));sb.disk.append(make('span','',(storage.root||'')+' '),make('b','',size(storage.freeBytes)+t(' boş',' free')));sb.disk.hidden=!Number.isFinite(storage.freeBytes);
    const low=Number.isFinite(storage.freeBytes)&&(storage.freeBytes<20*1073741824||storage.totalBytes>0&&storage.freeBytes/storage.totalBytes<.1);sb.disk.classList.toggle('sk-sb-low',low);sb.disk.title=low?t('Diskte yer azaldı. Ayarlar → Genel → Depolama Temizliği ile eski klipleri Çöp Kutusu’na taşıyabilirsin.','Disk space is low. Use Settings → General → Storage Cleanup to move old clips to the Recycle Bin.'):'';
    if(low&&!warnedLowDisk){warnedLowDisk=true;notify(t('Diskte yer azaldı: ','Disk space is low: ')+size(storage.freeBytes)+t(' boş.',' free.'));}
    sb.clips.replaceChildren(make('span','',t('Klipler ','Clips ')),make('b','',size(storage.clipsBytes)));
    const total=(storage.clipsBytes||0)+(storage.cacheBytes||0)+(storage.freeBytes||0),barEl=make('span','sk-sb-bar'),a=make('i'),c=make('i');a.style.background='var(--sk-amber)';c.style.background='#8d6bd9';
    if(total>0){a.style.width=Math.max(1,100*(storage.clipsBytes||0)/total)+'%';c.style.width=Math.max(storage.cacheBytes?1:0,100*(storage.cacheBytes||0)/total)+'%';}barEl.append(a,c);sb.clips.append(barEl);
    sb.cache.replaceChildren(make('span','',t('Önizleme önbelleği ','Preview cache ')),make('b','',size(storage.cacheBytes)));sb.cache.title=t('Önizlemeler ve dalga formları için ayrılan alan. Klipler bundan etkilenmez.','Space used by previews and waveforms. Clips are not affected.');}
   sb.ram.textContent=h?.limitBytes?((h.storage==='disk'?t('Disk tamponu ','Disk buffer '):t('RAM tamponu ','RAM buffer '))+size(h.liveBytes||0)+' / '+size(h.limitBytes)):'';sb.ram.hidden=!h?.limitBytes;
   sb.health.textContent=chip&&!chip.hidden?chip.textContent:'';sb.health.hidden=!sb.health.textContent;
  }
  async function refreshStorage(){if(doc.visibilityState==='hidden')return;try{storage=await call('storage-info');}catch{storage=null;}renderStatus();}
  function scheduleStorage(){clearInterval(storageTimer);storageTimer=setInterval(refreshStorage,60000);}
  doc.addEventListener('visibilitychange',()=>{if(doc.visibilityState==='visible')refreshStorage();});
  if(chip)new MutationObserver(()=>{renderStatus();}).observe(chip,{attributes:true,childList:true,characterData:true,subtree:true});

  // ---- library: head, stats, game avatars, featured clip, card extras ----
  const page=$('sk-page-clips'),head=page.querySelector('.sk-page-head'),h1=head.querySelector('h1'),headMain=container('div','sk-head-main'),stats=make('p');stats.id='sk-library-stats';
  h1.before(headMain);headMain.append(h1,stats);
  const tools=$('sk-library-tools');if(tools)headMain.after(tools);
  const body=$('sk-library-body'),folders=$('sk-game-folders');
  function renderStats(){const list=getVisibleClips(),week=Date.now()-7*86400000,bytes=list.reduce((s,c)=>s+(c.size>0?c.size:0),0),recent=list.filter(c=>Number(c.mtime)>=week).length;
   stats.textContent=en()?`${list.length} clip${list.length===1?'':'s'} · ${size(bytes)} · ${recent} new this week`:`${list.length} klip · ${size(bytes)} · bu hafta ${recent} yeni`;}
  // The first chip is always "all games" (renderFolders lists it first), whatever language its label is in.
  function decorateFolders(){for(const [index,b]of [...folders.querySelectorAll('.sk-folder')].entries()){if(b.querySelector('.sk-avatar'))continue;const all=index===0;const name=b.querySelector('span')?.textContent||'';const av=make('span','sk-avatar'+(all?' all':''),all?'★':initials(name));if(!all)av.style.background=gameColor(name);const icon=b.querySelector('svg,i');if(icon)icon.replaceWith(av);else b.prepend(av);}}
  new MutationObserver(decorateFolders).observe(folders,{childList:true});
  const seen=new Set();let firstPaint=true,featuredKey='';
  const isGrid=()=>$('sk-view-grid')?.getAttribute('aria-pressed')==='true';
  const relative=ms=>{const m=Math.max(0,Math.round((Date.now()-ms)/60000));if(m<1)return t('az önce','just now');if(m<60)return en()?m+' min ago':m+' dakika önce';const h=Math.round(m/60);if(h<24)return en()?h+' h ago':h+' saat önce';const d=Math.round(h/24);return en()?d+' days ago':d+' gün önce';};
  const trackIcon=name=>/mic|mikrofon/i.test(name)?'mic':/discord|teamspeak|chat/i.test(name)?'chat':/\.exe$|game|oyun|tf_|hl2|quake|minecraft|java/i.test(name)?'pad':'app';
  function featured(){
   const old=$('sk-featured'),list=getVisibleClips();
   if(!isGrid()||!list.length||$('sk-library-empty')){old?.remove();featuredKey='';return;}
   const clip=list[0],fresh=polish?.isFresh?.(clip.id),key=[clip.id,clip.name,clip.thumbnail,fresh,getConfig().language].join('|');
   if(old&&featuredKey===key){if(body.firstElementChild!==old)body.prepend(old);return;}
   const box=old||make('section');box.id='sk-featured';box.dataset.previewId=clip.id;box.setAttribute('aria-label',t('Son klip','Latest clip'));box.replaceChildren();featuredKey=key;
   const shot=make('button','sk-f-shot');shot.type='button';shot.setAttribute('aria-label',t('Son klibi izle','Watch the latest clip'));const img=make('img');img.alt='';img.draggable=false;if(clip.thumbnail)img.src=clip.thumbnail;shot.append(img);
   const play=make('span','sk-f-play');play.innerHTML=svg(ICON.play);shot.append(play,make('span','sk-f-dur',clock(clip.seconds)));if(fresh)shot.append(make('span','sk-f-new',t('YENİ','NEW')));shot.addEventListener('click',()=>openClip(clip,'viewer'));
   const info=make('div','sk-f-info'),eyebrow=make('div','sk-eyebrow');eyebrow.innerHTML=svg(ICON.clock);eyebrow.append(make('span','',t('Son klip · ','Latest clip · ')+relative(Number(clip.mtime)||Date.now())));
   const meta=make('div','sk-meta');const res=String(clip.resolution||'').replace('x','×');
   for(const [icon,text]of [['monitor',res+(clip.fps?' · '+Math.round(clip.fps)+' FPS':'')],['disk',size(clip.size)],['clock',clock(clip.seconds)]]){const s=make('span');s.innerHTML=svg(ICON[icon]);s.append(make('span','',text));meta.append(s);}
   const chips=make('div','sk-chips');for(const track of (clip.audio||[]).slice(0,5))chips.append(make('span','',track.name));
   const acts=make('div','sk-f-actions'),watch=textButton(t('İzle','Watch'),'play','sk-button sk-grad'),edit=textButton(t('Kes ve Dışa Aktar','Trim & Export'),'cut'),transfer=textButton(t('Projeye Aktar','Send to Project'),'share'),folder=iconButton(t('Klasörde Göster','Show In Folder'),'folder','sk-button');
   watch.addEventListener('click',()=>openClip(clip,'viewer'));edit.addEventListener('click',()=>openClip(clip,'editor'));folder.addEventListener('click',()=>showExplorer(clip));
   transfer.addEventListener('click',()=>{setSelection([clip.id]);$('sk-project-transfer')?.click();});transfer.hidden=!$('sk-project-transfer');
   acts.append(watch,edit,transfer,folder);info.append(eyebrow,make('h2','',clip.name),meta);if(chips.childElementCount)info.append(chips);info.append(acts);box.append(shot,info);
   if(!old){box.classList.add('sk-enter');box.addEventListener('animationend',()=>box.classList.remove('sk-enter'),{once:true});}
   body.prepend(box);
  }
  function decorateCards(){
   const byId=new Map(getClips().map(c=>[c.id,c]));let index=0;
   for(const card of body.querySelectorAll('.sk-card[data-clip-id]')){
    const clip=byId.get(card.dataset.clipId);if(!clip)continue;
    if(!seen.has(clip.id)){seen.add(clip.id);if(index<24){card.classList.add('sk-enter');card.style.setProperty('--i',String(firstPaint?index:0));card.addEventListener('animationend',()=>card.classList.remove('sk-enter'),{once:true});}}index++;
    if(card.dataset.refresh==='1')continue;card.dataset.refresh='1';
    const thumb=card.querySelector('.sk-thumb');if(thumb&&!thumb.querySelector('.sk-game-tag')){const tag=make('span','sk-game-tag'),dot=make('i');dot.style.background=gameColor(clip.game);tag.append(dot,make('span','',clip.game||''));thumb.append(tag);}
    const date=card.querySelector('.sk-card-date');if(date&&clip.size>0&&!date.querySelector('.sk-card-size'))date.append(make('span','sk-card-size',' · '+size(clip.size)));
    const acts=make('div','sk-card-actions'),p=iconButton(t('İzle','Watch'),'play','p'),c=iconButton(t('Düzenle','Edit'),'cut'),f=iconButton(t('Klasörde Göster','Show In Folder'),'folder'),m=iconButton(t('Diğer','More'),'dots');
    p.addEventListener('click',e=>{e.stopPropagation();openClip(clip,'viewer');});c.addEventListener('click',e=>{e.stopPropagation();openClip(clip,'editor');});f.addEventListener('click',e=>{e.stopPropagation();showExplorer(clip);});m.addEventListener('click',e=>{e.stopPropagation();card.querySelector('.sk-more')?.click();});
    for(const b of [p,c,f,m])b.tabIndex=-1;acts.append(p,c,f,m);card.append(acts);
   }
   if(index)firstPaint=false;
  }
  // Selection mode: once anything is selected, a click on a card or row toggles it.
  const selectionBar=$('sk-selection-actions'),selectionCount=$('sk-selection-count'),selectionSize=make('span');selectionSize.id='sk-selection-size';selectionCount?.after(selectionSize);
  const selecting=()=>!!selectionBar&&!selectionBar.hidden;
  function renderSelection(){
   root.classList.toggle('sk-selecting',selecting());
   const byId=new Map(getClips().map(c=>[c.id,c]));let bytes=0,count=0;
   for(const check of body.querySelectorAll('.sk-select-check[aria-checked=true]')){const id=check.closest('[data-clip-id]')?.dataset.clipId,clip=byId.get(id);if(clip){count++;bytes+=clip.size>0?clip.size:0;}}
   selectionSize.textContent=count?'· '+size(bytes):'';
  }
  body.addEventListener('click',event=>{
   if(!selecting())return;const open=event.target.closest('.sk-card-open,.sk-row-open');if(!open||event.ctrlKey||event.shiftKey||event.metaKey)return;
   const item=open.closest('[data-clip-id]'),check=item?.querySelector('.sk-select-check');if(!check)return;
   event.preventDefault();event.stopImmediatePropagation();check.click();
  },true);
  if(selectionBar)new MutationObserver(()=>queueMicrotask(renderSelection)).observe(selectionBar,{attributes:true,attributeFilter:['hidden']});
  if(selectionCount)new MutationObserver(()=>queueMicrotask(renderSelection)).observe(selectionCount,{childList:true,characterData:true,subtree:true});
  body.addEventListener('click',()=>setTimeout(renderSelection),false);
  // Bulk tagging adds tags to every selected clip while keeping their existing ones.
  const tagButton=make('button','sk-button');tagButton.type='button';tagButton.id='sk-bulk-tag';tagButton.innerHTML=svg('<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.5"/>');tagButton.append(make('span'));
  const tagPanel=make('div');tagPanel.id='sk-bulk-tag-panel';tagPanel.setAttribute('popover','auto');tagPanel.setAttribute('role','dialog');
  const tagTitle=make('h3'),tagInput=make('input'),tagNote=make('p'),tagRow=make('div','row'),tagCancel=make('button','sk-button'),tagSave=make('button','sk-button sk-grad');tagInput.type='text';tagInput.maxLength=300;tagCancel.type=tagSave.type='button';
  tagRow.append(tagCancel,tagSave);tagPanel.append(tagTitle,tagInput,tagNote,tagRow);root.append(tagPanel);
  const selectionDelete=$('sk-delete-selected');if(selectionDelete)selectionDelete.before(tagButton);else selectionBar?.append(tagButton);
  const selectedIds=()=>[...body.querySelectorAll('.sk-select-check[aria-checked=true]')].map(c=>c.closest('[data-clip-id]')?.dataset.clipId).filter(Boolean);
  tagButton.addEventListener('click',()=>{const r=tagButton.getBoundingClientRect();tagPanel.style.left=Math.max(12,Math.min(r.left,doc.documentElement.clientWidth-292))+'px';tagPanel.style.top=(r.bottom+8)+'px';tagInput.value='';tagPanel.showPopover();tagInput.focus();});
  tagCancel.addEventListener('click',()=>tagPanel.hidePopover());
  async function applyTags(){
   const ids=selectedIds(),tags=tagInput.value.split(',').map(v=>v.trim()).filter(Boolean);if(!ids.length||!tags.length){tagPanel.hidePopover();return;}
   tagSave.disabled=true;try{const result=await call('clip-metadata',{ids,patch:{addTags:tags}});if(Array.isArray(result?.clips))setClips(result.clips);tagPanel.hidePopover();notify(t(ids.length+' klibe etiket eklendi.','Tags added to '+ids.length+' clips.'));}
   catch(error){notify(error.message);}finally{tagSave.disabled=false;}
  }
  tagSave.addEventListener('click',applyTags);tagInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();applyTags();}});
  // Ctrl+A selects every clip in the current view (folder, search and filters applied).
  doc.addEventListener('keydown',e=>{
   if(!(e.ctrlKey||e.metaKey)||e.altKey||e.shiftKey||e.key.toLowerCase()!=='a'||page.hidden)return;
   if(e.target.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false])')||doc.querySelector('dialog[open]'))return;
   e.preventDefault();setSelection(getVisibleClips().map(c=>c.id));setTimeout(renderSelection);
  });
  function renderBulk(){tagButton.querySelector('span').textContent=t('Etiket Ekle','Add Tags');tagButton.title=tagButton.querySelector('span').textContent;tagTitle.textContent=t('Seçili Kliplere Etiket Ekle','Tag Selected Clips');tagInput.placeholder=t('örn. airshot, turnuva','e.g. airshot, tournament');tagNote.textContent=t('Virgülle ayır. Mevcut etiketler korunur.','Separate with commas. Existing tags are kept.');tagCancel.textContent=t('Vazgeç','Cancel');tagSave.textContent=t('Ekle','Add');}
  // Hover preview: a muted video from the clip's prepared single-stream file (no audio
  // mixing, no transcoding). Pointer position seeks; leaving the card releases the decoder.
  // Older backends without previewUrl fall back to cached filmstrip frames.
  const frames=new Map();let hoverTimer=null,hoverCard=null,lastSeekAt=0;
  function scrubLayer(card){let layer=card.querySelector('.sk-scrub');if(layer)return layer;const thumb=card.querySelector('.sk-thumb,.sk-f-shot');if(!thumb)return null;layer=make('span','sk-scrub');const bar=make('span','sk-scrub-bar'),fill=make('i');bar.append(fill);layer.append(bar,make('span','sk-scrub-time'));thumb.append(layer);return layer;}
  const idOf=card=>card.dataset.clipId||card.dataset.previewId,clipOf=card=>getClips().find(c=>c.id===idOf(card));
  function paintProgress(card,frac,seconds){const layer=card.querySelector('.sk-scrub');if(!layer)return;frac=Math.max(0,Math.min(1,frac||0));layer.querySelector('.sk-scrub-bar i').style.width=(frac*100)+'%';layer.querySelector('.sk-scrub-time').textContent=clock(frac*(seconds||0));}
  function fracAt(card,x){const r=card.querySelector('.sk-thumb,.sk-f-shot').getBoundingClientRect();return Math.max(0,Math.min(1,(x-r.left)/Math.max(1,r.width)));}
  function stopHover(){
   const card=hoverCard;hoverCard=null;clearTimeout(hoverTimer);if(!card)return;card.classList.remove('sk-scrubbing');
   const video=card.querySelector('.sk-scrub video');if(video){video.pause();video.removeAttribute('src');video.load();video.remove();}
  }
  function startHover(card){
   const clip=clipOf(card),layer=scrubLayer(card);if(!clip||!layer)return;
   if(clip.previewUrl){
    const video=make('video');video.muted=true;video.defaultMuted=true;video.playsInline=true;video.loop=true;video.preload='auto';video.disablePictureInPicture=true;video.setAttribute('aria-hidden','true');
    video.addEventListener('timeupdate',()=>{if(hoverCard===card&&video.duration>0)paintProgress(card,video.currentTime/video.duration,video.duration);});
    video.addEventListener('playing',()=>{if(hoverCard===card)card.classList.add('sk-scrubbing');},{once:true});
    video.addEventListener('error',()=>{if(hoverCard===card)card.classList.remove('sk-scrubbing');},{once:true});
    layer.prepend(video);video.src=clip.previewUrl;const x=Number(card.dataset.lastX);
    video.addEventListener('loadedmetadata',()=>{if(hoverCard!==card)return;if(Number.isFinite(x)&&fracAt(card,x)>.08)video.currentTime=fracAt(card,x)*video.duration;video.play().catch(()=>{});},{once:true});
    return;
   }
   loadFrames(card);
  }
  function showFrame(card,x){
   const clip=clipOf(card),data=frames.get(idOf(card));if(!clip||!data||!data.frames?.length)return;
   const layer=scrubLayer(card);if(!layer)return;let img=layer.querySelector('img');if(!img){img=make('img');img.alt='';img.draggable=false;layer.prepend(img);}
   const frac=fracAt(card,x),index=Math.min(data.frames.length-1,Math.round(frac*(data.frames.length-1)));if(img.dataset.index!==String(index)){img.src=data.frames[index].url;img.dataset.index=String(index);}
   paintProgress(card,frac,Number(clip.seconds)||data.seconds||0);card.classList.add('sk-scrubbing');
  }
  async function loadFrames(card){
   const id=idOf(card);if(!frames.has(id)){try{const result=await call('editor-timeline',{id});if(result&&Array.isArray(result.frames)&&result.frames.every(f=>typeof f.url==='string'))frames.set(id,{seconds:Number(result.seconds)||0,frames:result.frames});}catch{return;}}
   if(hoverCard===card&&card.isConnected&&card.dataset.lastX)showFrame(card,Number(card.dataset.lastX));
  }
  body.addEventListener('pointermove',event=>{
   if(selecting()||event.pointerType==='touch')return;const card=event.target.closest('.sk-card[data-clip-id],#sk-featured[data-preview-id]');
   if(!card||!event.target.closest('.sk-thumb,.sk-f-shot')||event.target.closest('.sk-card-actions,.sk-select-check,.sk-clip-favorite')){if(hoverCard&&hoverCard!==card)stopHover();return;}
   card.dataset.lastX=String(event.clientX);
   if(hoverCard!==card){stopHover();hoverCard=card;hoverTimer=setTimeout(()=>{if(hoverCard===card)startHover(card);},140);return;}
   const video=card.querySelector('.sk-scrub video');
   if(video){const now=performance.now();if(video.duration>0&&now-lastSeekAt>110){const target=fracAt(card,event.clientX)*video.duration;if(Math.abs(target-video.currentTime)>.35){video.currentTime=target;lastSeekAt=now;paintProgress(card,target/video.duration,video.duration);}}}
   else if(frames.has(idOf(card)))showFrame(card,event.clientX);
  });
  body.addEventListener('pointerleave',stopHover);
  new MutationObserver(()=>{if(hoverCard&&!hoverCard.isConnected)stopHover();}).observe(body,{childList:true});
  doc.addEventListener('visibilitychange',()=>{if(doc.visibilityState==='hidden')stopHover();});
  // Storage cleanup: preview, then move old non-favourite clips to the Recycle Bin (restorable).
  const general=root.querySelector('#sk-settings-general .sk-settings-grid'),cleanup=container('section','sk-setting-section');cleanup.id='sk-storage-cleanup';
  const cleanupTitle=make('h2'),cleanupNote=make('p','sk-setting-note'),cleanupRow=make('div','row'),age=make('select'),cleanupButton=make('button','sk-button'),cleanupSummary=make('p');cleanupSummary.id='sk-cleanup-summary';cleanupButton.type='button';age.id='sk-cleanup-age';
  for(const days of [14,30,60,90,180]){const o=make('option');o.value=String(days);age.append(o);}age.value='30';
  cleanupRow.append(age,cleanupButton);cleanup.append(cleanupTitle,cleanupNote,cleanupRow,cleanupSummary);general?.append(cleanup);
  let cleanupArmed=false;
  const cleanupCandidates=()=>{const cutoff=Date.now()-Number(age.value)*86400000;return getClips().filter(c=>!c.favorite&&Number(c.mtime)>0&&Number(c.mtime)<cutoff);};
  function renderCleanup(){
   const list=cleanupCandidates(),bytes=list.reduce((n,c)=>n+(c.size>0?c.size:0),0);
   cleanupTitle.textContent=t('Depolama Temizliği','Storage Cleanup');cleanupNote.textContent=t('Seçilen süreden eski ve favori olmayan klipleri Çöp Kutusu’na taşır. Favoriler hiçbir zaman taşınmaz; taşınanlar Çöp Kutusu’ndan geri yüklenebilir.','Moves clips older than the chosen age that are not favourites to the Recycle Bin. Favourites are never moved; moved clips can be restored from the Recycle Bin.');
   for(const o of age.options)o.textContent=en()?o.value+' days or older':o.value+' gün ve daha eski';age.setAttribute('aria-label',cleanupTitle.textContent);
   cleanupSummary.replaceChildren();if(!list.length){cleanupSummary.textContent=t('Bu süreden eski, favori olmayan klip yok.','No non-favourite clips are that old.');cleanupButton.disabled=true;cleanupArmed=false;}
   else{cleanupSummary.append(make('b','',list.length+(en()?(list.length===1?' clip':' clips'):' klip')+' · '+size(bytes)),make('span','',t(' taşınabilir.',' can be moved.')));cleanupButton.disabled=false;}
   cleanupButton.textContent=cleanupArmed?t('Onayla: Çöp Kutusu’na Taşı','Confirm: Move To Recycle Bin'):t('Çöp Kutusu’na Taşı…','Move To Recycle Bin…');cleanupButton.classList.toggle('sk-grad',cleanupArmed);
  }
  age.addEventListener('change',()=>{cleanupArmed=false;renderCleanup();});
  cleanupButton.addEventListener('click',async()=>{
   if(!cleanupArmed){cleanupArmed=true;renderCleanup();return;}
   const ids=cleanupCandidates().map(c=>c.id);cleanupArmed=false;if(!ids.length){renderCleanup();return;}
   cleanupButton.disabled=true;try{const result=await call('delete',{ids});if(Array.isArray(result?.clips))setClips(result.clips);notify(t((result?.deleted?.length??ids.length)+' klip Çöp Kutusu’na taşındı.',(result?.deleted?.length??ids.length)+' clips moved to the Recycle Bin.'));refreshStorage();}
   catch(error){notify(error.message);}finally{cleanupButton.disabled=false;renderCleanup();}
  });
  function renderBadge(){const n=polish?.freshCount?.()||0;badge.hidden=!n;badge.textContent=n>9?'9+':String(n);}
  let decorating=false;
  function decorateLibrary(){if(decorating)return;decorating=true;try{featured();decorateCards();renderStats();renderBadge();renderStatus();renderSelection();renderCleanup();}finally{decorating=false;}}
  new MutationObserver(()=>queueMicrotask(decorateLibrary)).observe(body,{childList:true});
  body.addEventListener('click',()=>setTimeout(renderBadge),true);
  if(selectionBar)new MutationObserver(()=>queueMicrotask(decorateLibrary)).observe(selectionBar,{attributes:true,attributeFilter:['hidden']});
  for(const id of ['sk-view-grid','sk-view-list'])$(id)?.addEventListener('click',()=>setTimeout(decorateLibrary));
  const toastActions=()=>$('sk-toast')?.querySelector('.sk-toast-actions');
  const toastText=$('sk-toast-text');if(toastText)new MutationObserver(()=>{const a=toastActions();if(a&&!a.hidden&&save){save.classList.remove('sk-flash');void save.offsetWidth;save.classList.add('sk-flash');}setTimeout(renderBadge);}).observe(toastText,{childList:true,characterData:true,subtree:true});
  save?.addEventListener('animationend',()=>save.classList.remove('sk-flash'));

  // ---- viewer: crumbs, prev/next, side panel with info, tracks, waveform, actions ----
  const viewer=$('sk-page-viewer'),mount=$('sk-viewer-mount'),top=viewer.querySelector('.sk-media-top'),title=$('sk-viewer-title');
  const crumbs=make('span');crumbs.id='sk-viewer-crumbs';title.before(crumbs);
  const nav=container('div','sk-viewer-nav'),prev=textButton(t('Önceki','Previous'),'left'),next=make('button','sk-button');next.type='button';next.dataset.i18n='off';
  nav.append(prev,next);top.querySelector('.sk-media-actions')?.prepend(nav);
  const vbody=container('div','sk-viewer-body');mount.before(vbody);vbody.append(mount);const side=container('aside','sk-viewer-side');side.setAttribute('aria-label',t('Klip ayrıntıları','Clip details'));vbody.append(side);
  let current=null,waveToken=0,peaks=[],waveIndex=0;
  const mediaDuration=()=>Number.isFinite(video?.duration)&&video.duration>0?video.duration:Number(current?.seconds)||0;
  function neighbours(){const list=getVisibleClips(),i=current?list.findIndex(c=>c.id===current.id):-1;return{prev:i>0?list[i-1]:null,next:i>=0&&i<list.length-1?list[i+1]:null};}
  prev.addEventListener('click',()=>{const n=neighbours().prev;if(n)openClip(n,'viewer');});next.addEventListener('click',()=>{const n=neighbours().next;if(n)openClip(n,'viewer');});
  function drawWave(holder,cursor){
   holder.querySelectorAll('b').forEach(b=>b.remove());const count=Math.min(peaks.length,90);if(!count)return;
   const step=peaks.length/count,max=Math.max(.05,...peaks);
   for(let i=0;i<count;i++){let v=0;for(let k=Math.floor(i*step);k<Math.floor((i+1)*step);k++)v=Math.max(v,peaks[k]||0);const b=doc.createElement('b');b.style.height=Math.max(6,Math.round(100*v/max))+'%';b.style.animationDelay=Math.min(400,i*4)+'ms';holder.insertBefore(b,cursor);}
   syncCursor();
  }
  function syncCursor(){const holder=side.querySelector('.sk-bars');if(!holder||!current)return;const dur=mediaDuration(),frac=dur>0?Math.max(0,Math.min(1,(video?.currentTime||0)/dur)):0;const cur=holder.querySelector('.cur');if(cur)cur.style.left='calc('+(frac*100)+'% - 1px)';const bars=holder.querySelectorAll('b');const lit=Math.round(frac*bars.length);bars.forEach((b,i)=>b.classList.toggle('on',i<lit));}
  async function loadWave(clip,index,holder,note){
   const token=++waveToken;peaks=[];drawWave(holder,holder.querySelector('.cur'));note.textContent=t('Ses dalgası hazırlanıyor…','Preparing waveform…');
   try{const value=await call('editor-audio-waveform',{id:clip.id,index,bins:360});if(token!==waveToken||current?.id!==clip.id)return;
    if(!value||!Array.isArray(value.peaks)||!value.peaks.length||value.peaks.some(p=>!Number.isFinite(p)||p<0||p>1))throw new Error('invalid');peaks=value.peaks;drawWave(holder,holder.querySelector('.cur'));note.textContent=t('İzlerken karışım; dosya değişmez.','Playback mix only; the file is unchanged.');}
   catch{if(token!==waveToken)return;note.textContent=t('Ses dalgası alınamadı.','The waveform is unavailable.');}
  }
  function renderViewer(){
   const clip=getSelected();if(!clip){side.replaceChildren();current=null;return;}
   const changed=current?.id!==clip.id;current=clip;
   crumbs.textContent=t('Kliplerim','My Clips')+' / '+(clip.game||'')+' /';
   const n=neighbours();prev.disabled=!n.prev;next.disabled=!n.next;prev.querySelector('span').textContent=t('Önceki','Previous');next.replaceChildren(make('span','',t('Sonraki','Next')));next.insertAdjacentHTML('beforeend',svg(ICON.right));
   if(!changed&&side.childElementCount)return;
   side.replaceChildren();
   const info=make('section','sk-vpanel');info.append(make('h4','',t('Klip Bilgisi','Clip Details')));const dl=make('dl','sk-kv');
   const when=new Date(Number(clip.mtime)||Date.now()).toLocaleString(en()?'en-GB':'tr-TR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
   const rows=[[t('Oyun','Game'),clip.game||'—'],[t('Tarih','Date'),when],[t('Süre','Length'),clock(clip.seconds)],[t('Görüntü','Video'),String(clip.resolution||'').replace('x','×')+(clip.fps?' · '+Math.round(clip.fps)+' FPS':'')],[t('Boyut','Size'),size(clip.size)]];
   for(const [k,v]of rows){dl.append(make('dt','',k));const dd=make('dd','',v);dd.title=v;dl.append(dd);}
   if(clip.tags?.length){dl.append(make('dt','',t('Etiketler','Tags')));const dd=make('dd'),chips=make('div','sk-chips');for(const tag of clip.tags.slice(0,4))chips.append(make('span','',tag));dd.append(chips);dl.append(dd);}
   info.append(dl);
   const audio=make('section','sk-vpanel fill');audio.append(make('h4','',t('Ses İzleri','Audio Tracks')));const tracks=clip.audio||[];
   for(const track of tracks.slice(0,6)){const row=make('div','sk-vtrack'),ico=make('span','ico');ico.innerHTML=svg(ICON[trackIcon(track.name)]);row.append(ico,make('span','',track.name));audio.append(row);}
   if(!tracks.length)audio.append(make('p','sk-wave-note',t('Bu klipte ses izi yok.','This clip has no audio tracks.')));
   if(tracks.length){
    const wave=make('div','sk-wave'),headRow=make('div','sk-wave-head'),select=make('select');select.setAttribute('aria-label',t('Ses dalgası kaynağı','Waveform source'));
    for(const track of tracks){const o=make('option','',track.name);o.value=String(track.index);select.append(o);}
    waveIndex=tracks.some(tr=>tr.index===waveIndex)&&!changed?waveIndex:tracks[0].index;select.value=String(waveIndex);
    headRow.append(make('span','',t('Ses Dalgası','Waveform')),select);const holder=make('div','sk-bars'),cur=make('i','cur');holder.append(cur);holder.setAttribute('role','slider');holder.setAttribute('aria-label',t('Klipte konuma git','Seek in clip'));holder.tabIndex=-1;
    const note=make('p','sk-wave-note');wave.append(headRow,holder,note);audio.append(wave);
    holder.addEventListener('click',e=>{const r=holder.getBoundingClientRect(),dur=mediaDuration();if(!video||!(dur>0))return;video.currentTime=Math.max(0,Math.min(dur,(e.clientX-r.left)/r.width*dur));syncCursor();});
    select.addEventListener('change',()=>{waveIndex=Number(select.value);loadWave(clip,waveIndex,holder,note);});
    loadWave(clip,waveIndex,holder,note);
   }
   const acts=make('section','sk-vpanel sk-vactions'),edit=textButton(t('Düzenleyicide Aç','Open In Editor'),'cut','sk-button sk-grad'),row=make('div','row'),transfer=textButton(t('Projeye Aktar','Send to Project'),'share'),folder=iconButton(t('Klasörde Göster','Show In Folder'),'folder','sk-button'),del=iconButton(t('Çöp Kutusu’na Taşı','Move To Recycle Bin'),'trash','sk-button');
   edit.addEventListener('click',()=>$('sk-edit-clip')?.click());folder.addEventListener('click',()=>showExplorer(clip));transfer.addEventListener('click',()=>{setSelection([clip.id]);$('sk-project-transfer')?.click();});transfer.hidden=!$('sk-project-transfer');
   del.addEventListener('click',()=>{setSelection([clip.id]);deleteSelection();});
   row.append(transfer,folder,del);acts.append(edit,row);
   side.append(info,audio,acts);
   for(const [i,el]of [...side.children].entries()){el.classList.add('sk-enter');el.style.setProperty('--i',String(i+1));el.addEventListener('animationend',()=>el.classList.remove('sk-enter'),{once:true});}
  }
  new MutationObserver(()=>{if(!viewer.hidden)renderViewer();}).observe(title,{childList:true,characterData:true,subtree:true});
  new MutationObserver(()=>{if(!viewer.hidden)renderViewer();}).observe(viewer,{attributes:true,attributeFilter:['hidden']});
  video?.addEventListener('timeupdate',()=>{if(!viewer.hidden)syncCursor();});
  // Playback speed and frame stepping for the shared player (viewer and editor).
  const SPEEDS=[.25,.5,1,1.5,2],speed=make('button','sk-speed');speed.type='button';speed.id='sk-speed';
  const playButtons=root.querySelector('#sk-player .sk-play-buttons');if(playButtons){const volume=playButtons.querySelector('.sk-volume');if(volume)volume.before(speed);else playButtons.append(speed);}
  const speedLabel=v=>(en()?String(v):String(v).replace('.',','))+'×';
  function renderSpeed(){const rate=video?.playbackRate||1;speed.textContent=speedLabel(rate);speed.dataset.changed=String(rate!==1);speed.title=t('Oynatma hızı · tıkla','Playback speed · click');speed.setAttribute('aria-label',speed.title+': '+speed.textContent);}
  speed.addEventListener('click',e=>{if(!video)return;const i=SPEEDS.indexOf(video.playbackRate),next=SPEEDS[(i<0?2:i+1)%SPEEDS.length]*(e.shiftKey?1:1);video.playbackRate=next;video.defaultPlaybackRate=next;renderSpeed();});
  video?.addEventListener('ratechange',renderSpeed);
  const playerVisible=()=>!!video&&!!video.closest('.sk-page:not([hidden])')&&!$('sk-page-clips')?.contains(video);
  doc.addEventListener('keydown',e=>{
   if(!video||e.ctrlKey||e.metaKey||e.altKey||!playerVisible())return;if(e.target.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false])')||doc.querySelector('dialog[open]'))return;
   if(e.key===','||e.key==='.'){e.preventDefault();video.pause();const fps=Number(getSelected()?.fps)||60,step=1/Math.max(1,fps);video.currentTime=Math.max(0,Math.min(video.duration||Infinity,video.currentTime+(e.key===','?-step:step)));}
  });video?.addEventListener('seeked',()=>{if(!viewer.hidden)syncCursor();});

  function receive(state){
   if(!state||typeof state!=='object')return;let dirty=false;
   if(state.focus&&typeof state.focus==='object'){focus={game:String(state.focus.game||''),isGame:!!state.focus.isGame};dirty=true;}
   if(state.recordingHealth&&typeof state.recordingHealth==='object'){health=state.recordingHealth;dirty=true;}
   if('captureHealth' in state)dirty=true;
   if(dirty){renderCapsule();renderStatus();}
  }
  // These headings are protected from translation because they normally show clip names;
  // only their built-in placeholder text (seen before a clip loads) follows the language.
  const PLACEHOLDERS=[['sk-trash-preview-title','Silinmiş klip','Deleted Clip'],['sk-media-label','Video önizlemesi','Video Preview'],['sk-details-title','Klip ayrıntıları','Clip Details'],['sk-viewer-title','Klip izleme','Clip Viewer']];
  function localizePlaceholders(){for(const [id,tr,eng]of PLACEHOLDERS){const el=$(id);if(el&&(el.textContent===tr||el.textContent===eng))el.textContent=t(tr,eng);}}
  // The wordmark starts exactly at the left edge of the rail buttons.
  function alignBrand(){const tab=$('sk-tab-clips');if(!tab||!topbar)return;const left=Math.round(tab.getBoundingClientRect().left-root.getBoundingClientRect().left);if(left>0)topbar.style.setProperty('padding-left',left+'px','important');}
  global.addEventListener?.('resize',()=>requestAnimationFrame(alignBrand));
  function render(){alignBrand();renderBulk();renderSpeed();renderCleanup();renderCapsule();renderStatus();renderStats();localizePlaceholders();featuredKey='';decorateLibrary();if(!viewer.hidden){current=null;renderViewer();}}
  render();refreshStorage();scheduleStorage();
  return{render,receive,refreshStorage};
 }
 global.EmberUIRefresh={attach};
})(typeof window!=='undefined'?window:globalThis);
