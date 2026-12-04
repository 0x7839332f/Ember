(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.EmberLogo=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 // Vector Ember mark. One source for the UI, tray, window/installer icons and the updater,
 // rendered at each size so nothing is upscaled from a small bitmap.
 const GRAD='<linearGradient id="emberG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFC94A"/><stop offset=".55" stop-color="#FF9A36"/><stop offset="1" stop-color="#FF6B2C"/></linearGradient>';
 const BG='<linearGradient id="emberBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A2330"/><stop offset="1" stop-color="#141117"/></linearGradient>';
 // Variants share a 64-unit design grid.
 const MARKS={
  // A: rounded play with a curved inner cut that reads as a flame tongue.
  ember:'<path d="M20 12.6c0-3.1 3.4-5 6.1-3.4l25.3 15.4c2.6 1.6 2.6 5.3 0 6.9L26.1 46.9C23.4 48.5 20 46.6 20 43.5Z" fill="url(#emberG)" transform="translate(0 4)"/><path d="M29.5 39.5c-3.6-3.2-3.9-8.4-.6-12.6 1 3 3 4.6 5.2 4.9-.6-3.2.6-6.6 3.4-8.8-.4 3.6 1.4 6.6 3.6 8.4 2 1.6 2.2 4.6.4 6.8-2.6 3.2-8.3 4.2-12 1.3Z" fill="#141117" opacity=".9"/>',
  // B: rounded play with a small spark.
  spark:'<path d="M18 16.6c0-3.1 3.4-5 6.1-3.4l25.3 15.4c2.6 1.6 2.6 5.3 0 6.9L24.1 50.9c-2.7 1.6-6.1-.3-6.1-3.4Z" fill="url(#emberG)"/><path d="M50 7l1.8 4.6L56.4 13.4 51.8 15.2 50 19.8 48.2 15.2 43.6 13.4 48.2 11.6Z" fill="#FFD36B"/>',
  // C: play inside an open replay ring.
  ring:'<path d="M32 9.5A22.5 22.5 0 1 1 13.2 19.6" fill="none" stroke="url(#emberG)" stroke-width="5.2" stroke-linecap="round"/><path d="M9.6 11.6l4.3 9.6 9.9-3.6" fill="none" stroke="url(#emberG)" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M27 23.4c0-1.9 2.1-3.1 3.7-2.1l11 6.6c1.6 1 1.6 3.3 0 4.2l-11 6.6c-1.6 1-3.7-.2-3.7-2.1Z" fill="url(#emberG)"/>'};
 let variant='spark';
 const uid=(()=>{let n=0;return()=>'e'+(++n);})();
 function scoped(markup){const id=uid();return markup.replace(/emberG/g,id+'G').replace(/emberBg/g,id+'Bg');}
 // The bare mark is cropped to its artwork so it reads at small sizes without a tile.
 function mark(size=24,which=variant){return scoped('<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="8 5 50 50" aria-hidden="true"><defs>'+GRAD+'</defs>'+MARKS[which]+'</svg>');}
 function icon(size=256,which=variant){return scoped('<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="0 0 64 64"><defs>'+GRAD+BG+'</defs><rect x="2" y="2" width="60" height="60" rx="15" fill="url(#emberBg)"/><rect x="2.5" y="2.5" width="59" height="59" rx="14.5" fill="none" stroke="#FFFFFF" stroke-opacity=".07"/><g transform="translate(6.4 6.4) scale(.8)">'+MARKS[which]+'</g></svg>');}
 return{mark,icon,variants:Object.keys(MARKS),use(which){if(MARKS[which])variant=which;return variant;},get variant(){return variant;}};
});
