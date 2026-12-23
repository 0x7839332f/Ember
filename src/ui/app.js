// Ember's main window (src/main/window.js loads it).
import {html} from './lib/html.js';
import {render} from './vendor/preact.module.js';
import {useEffect} from './vendor/hooks.module.js';
import {Icon} from './lib/icons.js';
import {t} from './lib/i18n.js';
import {useStore,setState,getState} from './lib/store.js';
import {start,windowAction,rename,addTag,stopRecording} from './lib/actions.js';
import {Sidebar,go} from './components/sidebar.js';
import {onState} from './lib/bridge.js';
import {Menu,TextDialog,ConfirmDialog,Toasts} from './components/overlays.js';
import {HotkeyDialog,NotesDialog,LicensesDialog,GamesDialog} from './components/settings-dialogs.js';
import {UpdateDialog} from './components/update-dialog.js';
import {Welcome} from './components/welcome.js';
import {SettingsScreen} from './screens/settings.js';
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
 if(overlay.type==='hotkey')return html`<${HotkeyDialog} onSave=${overlay.onSave} onClose=${close}/>`;
 if(overlay.type==='notes')return html`<${NotesDialog} version=${overlay.version} notes=${overlay.notes} onClose=${close}/>`;
 if(overlay.type==='update')return html`<${UpdateDialog} onClose=${close}/>`;
 if(overlay.type==='licenses')return html`<${LicensesDialog} license=${overlay.license} notices=${overlay.notices} onClose=${close}/>`;
 if(overlay.type==='games')return html`<${GamesDialog} onClose=${close}/>`;
 if(overlay.type==='stop')return html`<${ConfirmDialog} title=${t('stop.title')} body=${t('stop.body',{time:duration(native.buffered||0)})} onClose=${close} actions=${[
  {label:t('common.cancel'),kind:'ghost',run:close},
  {label:t('stop.confirm'),run:()=>stopRecording()},
  {label:t('stop.clipFirst'),kind:'pri',run:()=>stopRecording({clipFirst:true})}
 ]}/>`;
 return null;
}

// Drop-down menus sit above dialogs, so a drop-down works inside one too.
function MenuLayer(){
 const menu=useStore(state=>state.menu);if(!menu)return null;
 return html`<${Menu} key=${menu.x+':'+menu.y} x=${menu.x} y=${menu.y} width=${menu.width} items=${menu.items} label=${menu.label} layer="top" onClose=${()=>setState({menu:null})}/>`;
}

function App(){
 const {ready,screen,toasts,language,welcome}=useStore(state=>({ready:state.ready,screen:state.screen,toasts:state.toasts,language:state.settings.language,welcome:state.settings.welcomeDone===false}));
 useEffect(()=>{
  const keys=event=>{if(event.key==='Escape'&&!event.defaultPrevented){const state=getState();if(state.menu)setState({menu:null});else if(state.overlay)setState({overlay:null});else if(state.selection.size)setState({selection:new Set()});}};
  addEventListener('keydown',keys);return()=>removeEventListener('keydown',keys);
 },[]);
 if(!ready)return html`<div class="shell"></div>`;
 return html`<div class="shell" key=${language}>
  <${Sidebar}/>
  <main class="main">
   <${TitleBar}/>
   ${screen==='clips'?html`<${ClipsScreen}/>`:screen==='trash'?html`<${TrashScreen}/>`:screen==='player'?html`<${PlayerScreen}/>`:screen==='settings'?html`<${SettingsScreen}/>`:html`<${SoonScreen} screen=${screen}/>`}
  </main>
  ${welcome&&html`<${Welcome}/>`}
  <${Overlay}/>
  <${MenuLayer}/>
  <${Toasts} toasts=${toasts}/>
 </div>`;
}

render(html`<${App}/>`,document.getElementById('app'));
// "Open clips" and "Settings" from the tray window.
onState(message=>{if(message.navigate==='clips'||message.navigate==='settings')go(message.navigate);});
start();
