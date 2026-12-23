// The tray window (src/main/tray.js): the record block from the main window
// and Ember's rows, opened by a right-click on the tray icon. It reads the
// state each time it opens, reports its height so the window fits it, and
// hides when it loses focus or Escape is pressed.
import {html} from './lib/html.js';
import {render} from './vendor/preact.module.js';
import {useEffect,useRef} from './vendor/hooks.module.js';
import {Icon} from './lib/icons.js';
import {t,setLanguage} from './lib/i18n.js';
import {useStore,setState,getState} from './lib/store.js';
import {call,onState} from './lib/bridge.js';
import {duration} from './lib/format.js';
import {nativeText} from './lib/actions.js';
import {Button} from './components/common.js';
import {RecordBlock} from './components/sidebar.js';

const ROWS=[['clips','Film','tray.clips'],['settings','Settings','tray.settings'],['restart','RotateCw','tray.restart'],['quit','X','tray.quit']];
const NATIVE_KEYS=['running','buffered','saving','engineRecovery','recordingHealth','recovery','captureHealth','focus'];
const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
const hide=()=>call('tray-hide').catch(()=>{});

function measure(){const card=document.querySelector('.tray');if(card)call('tray-size',{height:Math.ceil(card.getBoundingClientRect().height)}).catch(()=>{});}
function failed(error){setState({trayError:nativeText(error?.message||String(error))});}

async function refresh(){
 try{
  const init=await call('tray-init');
  setLanguage(init.settings?.language);
  setState(state=>({ready:true,settings:init.settings||{},trayConfirm:false,trayError:'',trayOpened:(state.trayOpened||0)+1,native:{...state.native,running:!!init.running,buffered:Number(init.buffered)||0,focus:init.focus,engineRecovery:init.engineRecovery,recovery:init.recovery,recordingHealth:init.recordingHealth}}));
 }catch(error){setState({ready:true});failed(error);}
 await document.fonts.ready;await frame();measure();
}
function receive(message){
 if(message.trayOpen){refresh();return;}
 const native={...getState().native};
 for(const key of NATIVE_KEYS)if(key in message)native[key]=message[key];
 setState({native});
}

async function takeClip(){
 setState({trayError:''});
 try{await call('save');setTimeout(hide,700);}catch(error){failed(error);}
}
async function toggle(){
 const {native}=getState();
 // Stopping throws away what is held, so the window asks first, as the main window does.
 if(native.running&&native.buffered>0){setState({trayConfirm:true});return;}
 try{await call('toggle');}catch(error){failed(error);}
}
async function stop({clipFirst=false}={}){
 setState({trayConfirm:false,trayError:''});
 try{if(clipFirst)await call('save');await call('toggle');}catch(error){failed(error);}
}
async function retry(){
 try{const result=await call('capture-retry');setState(state=>({native:{...state.native,recordingHealth:result.recordingHealth}}));}catch(error){failed(error);}
}

function Confirm(){
 const buffered=useStore(state=>state.native.buffered||0);
 return html`<section class="tray-confirm" role="alertdialog" aria-labelledby="tray-stop-title" aria-describedby="tray-stop-body">
  <h2 id="tray-stop-title">${t('stop.title')}</h2>
  <p id="tray-stop-body">${t('stop.body',{time:duration(buffered)})}</p>
  <${Button} kind="pri" size="lg" wide onClick=${()=>stop({clipFirst:true})}>${t('stop.clipFirst')}<//>
  <div class="pair"><${Button} kind="ghost" onClick=${()=>setState({trayConfirm:false})}>${t('common.cancel')}<//><${Button} onClick=${()=>stop()}>${t('stop.confirm')}<//></div>
 </section>`;
}

function Tray(){
 const {ready,confirm,error,language,opened}=useStore(state=>({ready:state.ready,confirm:!!state.trayConfirm,error:state.trayError||'',language:state.settings.language,opened:state.trayOpened||0}));
 const card=useRef(null);
 // The card's height can change while open (the stop question, an error).
 useEffect(()=>{if(!card.current||typeof ResizeObserver!=='function')return;const observer=new ResizeObserver(()=>measure());observer.observe(card.current);return()=>observer.disconnect();},[ready,language,opened]);
 if(!ready)return null;
 return html`<div class="tray" ref=${card} key=${language+':'+opened} role="dialog" aria-label=${t('tray.label')}>
  ${confirm?html`<${Confirm}/>`:html`<${RecordBlock} width=${258} onClip=${takeClip} onToggle=${toggle} onRetry=${retry}/>`}
  ${error&&html`<p class="tray-error" role="alert">${error}</p>`}
  <div class="tray-rows" role="menu" aria-label=${t('tray.label')}>
   ${ROWS.map(([name,icon,key])=>html`<button type="button" role="menuitem" class="menu-item" key=${name} onClick=${()=>call('tray-action',name).catch(failed)}><${Icon} name=${icon} size=${16}/><span>${t(key)}</span></button>`)}
  </div>
 </div>`;
}

addEventListener('keydown',event=>{if(event.key==='Escape'){if(getState().trayConfirm)setState({trayConfirm:false});else hide();}});
// The window is a little larger than the card, for its shadow; a click there closes it.
addEventListener('mousedown',event=>{if(!event.target.closest?.('.tray'))hide();});
render(html`<${Tray}/>`,document.getElementById('app'));
onState(receive);
refresh();
