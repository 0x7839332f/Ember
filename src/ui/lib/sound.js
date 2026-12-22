// The short sound played the moment a clip is asked for.
let player=null;
const SOUNDS=['ember','soft','glass','arcade','medal'];
export function chime(settings){
 try{
  player?.pause();
  const volume=Number.isInteger(settings.notificationVolume)?Math.max(0,Math.min(100,settings.notificationVolume)):75;if(!volume)return;
  const sound=SOUNDS.includes(settings.notificationSound)?settings.notificationSound:'ember',custom=settings.notificationCustom;
  const url=settings.notificationSound==='custom'&&custom?.available&&/^klipmedia:\/\/local\/[A-Za-z0-9-]+$/.test(custom.url)?custom.url:'../sounds/'+sound+'.wav';
  player=new Audio(url);player.volume=volume/100;player.play()?.catch?.(()=>{});
 }catch{}
}
