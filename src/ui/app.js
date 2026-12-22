// Ember's new interface. Opened only with the development switch for now
// (see src/main/window.js); the old interface stays the default.
import {html} from './lib/html.js';
import {render} from './vendor/preact.module.js';
import {useEffect} from './vendor/hooks.module.js';
import {Icon} from './lib/icons.js';
import {t} from './lib/i18n.js';
import {useStore,setState,getState} from './lib/store.js';
import {start,windowAction,rename,addTag,stopRecording} from './lib/actions.js';
import {Sidebar} from './components/sidebar.js';
import {Menu,TextDialog,ConfirmDialog,Toasts} from './components/overlays.js';
import {ClipsScreen} from './screens/clips.js';
import {TrashScreen} from './screens/trash.js';
import {SoonScreen} from './screens/soon.js';
import {PlayerScreen} from './screens/player.js';
import {duration} from './lib/format.js';

function TitleBar(){
 return html`<div class="titlebar">
  <button type="button" aria-label=${t('window.minimize')} title=${t('window.minimize')} onClick=${()=>windowAction('minimize')}><${Icon} name="Minus" size=${15}/></button>
  <button type="button" aria-label=${t('window.maximize')} title=${t('window.maximize')} onClick=${()=>windowAction('maximize')}><${Icon} name="Square" size=${12}/></button>
  <button type="button" class="close" aria-label=${t('window.close')} title=${t('window.close')} onClick=${()=>windowAction('close')}><${Icon} name="X" size=${15}/></button>
 </div>`;
}

function Overlay(){
 const {overlay,clips,native}=useStore(state=>({overlay:state.overlay,clips:state.clips,native:state.native}));
 if(!overlay)return null;
 const close=()=>setState({overlay:null});
 if(overlay.type==='menu')return html`<${Menu} key=${overlay.x+':'+overlay.y} x=${overlay.x} y=${overlay.y} items=${overlay.items} label=${overlay.label} onClose=${close}/>`;
 if(overlay.type==='rename'){const clip=clips.find(item=>item.id===overlay.id);if(!clip)return null;return html`<${TextDialog} title=${t('rename.title')} value=${clip.name} submit=${t('rename.save')} onSubmit=${name=>rename(clip.id,name)} onClose=${close}/>`;}
 if(overlay.type==='tag')return html`<${TextDialog} title=${t('tag.title')} placeholder=${t('tag.placeholder')} submit=${t('tag.add')} maxLength=${40} onSubmit=${tag=>addTag(overlay.ids,tag)} onClose=${close}/>`;
 if(overlay.type==='stop')return html`<${ConfirmDialog} title=${t('stop.title')} body=${t('stop.body',{time:duration(native.buffered||0)})} onClose=${close} actions=${[
  {label:t('common.cancel'),kind:'ghost',run:close},
  {label:t('stop.confirm'),run:()=>stopRecording()},
  {label:t('stop.clipFirst'),kind:'pri',run:()=>stopRecording({clipFirst:true})}
 ]}/>`;
 return null;
}

function App(){
 const {ready,screen,toasts,language}=useStore(state=>({ready:state.ready,screen:state.screen,toasts:state.toasts,language:state.settings.language}));
 useEffect(()=>{
  const keys=event=>{if(event.key==='Escape'&&!event.defaultPrevented){const state=getState();if(state.overlay)setState({overlay:null});else if(state.selection.size)setState({selection:new Set()});}};
  addEventListener('keydown',keys);return()=>removeEventListener('keydown',keys);
 },[]);
 if(!ready)return html`<div class="shell"></div>`;
 return html`<div class="shell" key=${language}>
  <${Sidebar}/>
  <main class="main">
   <${TitleBar}/>
   ${screen==='clips'?html`<${ClipsScreen}/>`:screen==='trash'?html`<${TrashScreen}/>`:screen==='player'?html`<${PlayerScreen}/>`:html`<${SoonScreen} screen=${screen}/>`}
  </main>
  <${Overlay}/>
  <${Toasts} toasts=${toasts}/>
 </div>`;
}

render(html`<${App}/>`,document.getElementById('app'));
start();
