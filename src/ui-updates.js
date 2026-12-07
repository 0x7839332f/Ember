(function(global){
 'use strict';
 // Update surfaces (Settings card and the startup offer dialog). The template keeps all
 // update logic and button handlers; this module only restyles and decides visibility,
 // and is called at the end of every renderUpdateUI() through window.EmberUpdateView.
 function attach({root,getConfig}){
  const doc=root.ownerDocument,$=id=>doc.getElementById(id);
  const en=()=>getConfig()?.language==='en',t=(tr,english)=>en()?english:tr;
  const make=(tag,cls,text)=>{const el=doc.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;return el;};
  const style=make('style');style.textContent=`
  #sunset-klip-organized .sk-update-card .sk-up-head{display:flex;align-items:center;gap:14px}
  #sunset-klip-organized .sk-update-card .sk-up-logo{width:46px;height:46px;flex:none;display:grid;place-items:center}
  #sunset-klip-organized .sk-update-card .sk-up-logo svg{width:46px;height:46px;display:block}
  #sunset-klip-organized .sk-update-card .sk-up-title{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}
  #sunset-klip-organized .sk-update-card .sk-up-title b{font-size:16px;font-weight:800}
  #sunset-klip-organized .sk-update-card .sk-up-title span{font-size:12px;color:var(--sk-muted)}
  #sunset-klip-organized .sk-up-pill{flex:none;display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 11px;border-radius:99px;font-size:11.5px;font-weight:800;border:1px solid var(--sk-line);background:var(--sk-soft);color:var(--sk-muted);transition:background .2s ease,color .2s ease,border-color .2s ease}
  #sunset-klip-organized .sk-up-pill i{width:7px;height:7px;border-radius:50%;background:currentColor}
  #sunset-klip-organized .sk-up-pill[data-tone=ok]{color:#6fdc8c;border-color:#6fdc8c40;background:#6fdc8c14}
  #sunset-klip-organized .sk-up-pill[data-tone=new]{color:#ffb32e;border-color:#ffb32e55;background:#ffb32e17}
  #sunset-klip-organized .sk-up-pill[data-tone=bad]{color:#ff7a6b;border-color:#ff7a6b55;background:#ff7a6b14}
  #sunset-klip-organized .sk-update-card>h2,#sunset-klip-organized .sk-update-card>#sk-update-version{display:none}
  #sunset-klip-organized .sk-update-card .sk-update-status{margin:16px 0 2px;font-size:13.5px}
  #sunset-klip-organized .sk-update-card #sk-update-checked{margin-top:2px}
  #sunset-klip-organized .sk-update-result.sk-up-ok{border-left-color:#6fdc8c;color:#cfe9d6}
  #sunset-klip-organized .sk-update-progress-row{position:relative}
  #sunset-klip-organized .sk-update-progress-row progress{position:absolute!important;width:1px!important;height:1px!important;opacity:0;pointer-events:none}
  #sunset-klip-organized .sk-up-bar{position:relative;flex:1;min-width:0;height:8px;border-radius:99px;background:#ffffff14;overflow:hidden}
  #sunset-klip-organized .sk-up-bar i{position:absolute;left:0;top:0;bottom:0;width:0;border-radius:inherit;background:linear-gradient(90deg,#ffc94a,#ff873d);box-shadow:0 0 12px #ff873d66;transition:width .45s cubic-bezier(.2,.8,.2,1)}
  #sunset-klip-organized .sk-up-bar.sk-up-busy i{width:34%!important;animation:sk-up-slide 1.1s ease-in-out infinite alternate;transition:none}
  @keyframes sk-up-slide{from{left:-10%}to{left:76%}}
  #sunset-klip-organized .sk-update-progress-row>span{min-width:40px;text-align:right;font-variant-numeric:tabular-nums;font-weight:800;color:var(--sk-text)}
  #sunset-klip-organized .sk-update-actions [hidden]{display:none!important}
  #sunset-klip-organized #sk-update-dialog .sk-up-dialog-head{display:flex;align-items:center;gap:12px;margin-bottom:4px}
  #sunset-klip-organized #sk-update-dialog .sk-up-dialog-head svg{width:40px;height:40px;flex:none}
  #sunset-klip-organized #sk-update-dialog .sk-up-dialog-head h2{margin:0}
  #sunset-klip-organized #sk-update-dialog .sk-update-progress-row{margin-top:16px}
  `;
  root.append(style);
  const logo=size=>global.EmberLogo?.icon?global.EmberLogo.icon(size):'';
  // Settings card header
  const card=root.querySelector('.sk-update-card');let title,sub,pill;
  if(card&&!card.querySelector('.sk-up-head')){
   const head=make('div','sk-up-head'),mark=make('span','sk-up-logo'),text=make('div','sk-up-title');mark.innerHTML=logo(46);mark.setAttribute('aria-hidden','true');
   title=make('b');sub=make('span');pill=make('span','sk-up-pill');pill.append(make('i'),make('span'));text.append(title,sub);head.append(mark,text,pill);card.prepend(head);
  }
  // Dialog header gets the logo next to its title.
  const dialog=$('sk-update-dialog'),dialogTitle=$('sk-update-dialog-title');
  if(dialog&&dialogTitle&&!dialog.querySelector('.sk-up-dialog-head')){const head=make('div','sk-up-dialog-head'),mark=make('span');mark.innerHTML=logo(40);mark.setAttribute('aria-hidden','true');dialogTitle.before(head);head.append(mark,dialogTitle);}
  // Custom bars mirror the native <progress>, which stays in the DOM for assistive tech.
  const bars={};
  for(const prefix of ['sk-update','sk-update-dialog']){const row=$(prefix+'-progress-row');if(!row)continue;let bar=row.querySelector('.sk-up-bar');if(!bar){bar=make('span','sk-up-bar');bar.append(make('i'));row.querySelector('progress')?.after(bar);}bars[prefix]=bar;}
  let last=null;
  function view(state){
   last=state||last;if(!last)return;const s=last,status=s.status,current=String(s.currentVersion||''),latest=String(s.latestVersion||'');
   const newer=!!latest&&latest!==current,progress=Math.max(0,Math.min(1,Number(s.progress)||0));
   for(const bar of Object.values(bars)){const busy=status==='installing';bar.classList.toggle('sk-up-busy',busy);if(!busy)bar.firstChild.style.width=(progress*100).toFixed(1)+'%';}
   // The version line never repeats the current version as "new".
   const versionText=t('Mevcut sürüm: ','Current version: ')+(current||'—')+(newer?t(' · Yeni sürüm: ',' · New version: ')+latest:'');
   for(const id of ['sk-update-version','sk-update-dialog-version']){const el=$(id);if(el&&el.textContent!==versionText)el.textContent=versionText;}
   if(title){
    title.textContent='Ember '+(current||'');sub.textContent=t('Güncellemeler GitHub üzerinden imzalı olarak gelir.','Updates arrive signed from GitHub.');
    const pct=Math.round(progress*100)+'%';
    const map={current:['ok',t('Güncel','Up to date')],available:['new',t('Yeni sürüm ','New version ')+latest],downloading:['new',t('İndiriliyor ','Downloading ')+pct],ready:['new',t('Uygulamaya hazır','Ready to apply')],installing:['new',t('Uygulanıyor','Applying')],checking:['',t('Denetleniyor…','Checking…')],error:['bad',t('Hata','Error')],'auth-required':['bad',t('Bağlantı gerekli','Sign-in needed')]};
    const [tone,label]=map[status]||['',t('Denetlenmedi','Not checked')];pill.dataset.tone=tone;pill.lastChild.textContent=label;
   }
   // Only the action that fits the current state is shown.
   const download=$('sk-update-download'),install=$('sk-update-install');
   if(download)download.hidden=!['available','downloading'].includes(status);
   if(install)install.hidden=!['ready','installing'].includes(status);
   const result=$('sk-update-result');
   if(result){const inst=s.installation,ok=inst?.status==='installed';result.classList.toggle('sk-up-ok',ok);if(ok&&String(inst.version||'')!==current)result.hidden=true;}
  }
  global.EmberUpdateView=view;
  function render(){view(null);}
  return{render,view};
 }
 global.EmberUIUpdates={attach};
})(typeof window!=='undefined'?window:globalThis);
