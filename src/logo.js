(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.EmberLogo=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 // The Ember mark: a burning ember with the last minutes cut away. One source for
 // the window, tray, installer and updater icons, drawn at each size so nothing is
 // scaled up from a small bitmap.
 const ASH='#ECEEE9',EMBER='#F25C2E',TILE='#232523';
 const PATHS=(a,b)=>'<path d="M37 8.53A24 24 0 1 0 37 55.47Z" fill="'+a+'"/><path d="M42 10.18A24 24 0 0 1 42 53.82Z" fill="'+b+'"/>';
 // The bare mark, cropped to its artwork, for places that already have a background.
 function mark(size=24,{ash=ASH,ember=EMBER}={}){return '<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="6 6 52 52" aria-hidden="true">'+PATHS(ash,ember)+'</svg>';}
 // The app icon: the mark on a graphite tile. Small sizes give the mark more of the
 // tile so it still reads in the taskbar and the tray.
 function icon(size=256){
  const small=size<=24,share=small?.8:.64,radius=small?.18:.22,inner=64*share,offset=(64-inner)/2,scale=inner/52;
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="0 0 64 64"><rect width="64" height="64" rx="'+(64*radius).toFixed(2)+'" fill="'+TILE+'"/><g transform="translate('+offset.toFixed(3)+' '+offset.toFixed(3)+') scale('+scale.toFixed(5)+') translate(-6 -6)">'+PATHS(ASH,EMBER)+'</g></svg>';
 }
 return{mark,icon,colors:{ash:ASH,ember:EMBER,tile:TILE}};
});
