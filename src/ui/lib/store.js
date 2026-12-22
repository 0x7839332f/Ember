// One state object for the whole interface. Components read slices of it with
// useStore(select) and redraw only when their slice changes.
import {useEffect,useState,useRef} from '../vendor/hooks.module.js';

const PREFERENCES='ember.ui.preferences';
function savedPreferences(){try{const value=JSON.parse(globalThis.localStorage?.getItem(PREFERENCES)||'{}');return{density:['small','medium','large'].includes(value.density)?value.density:'medium',sort:value.sort==='oldest'?'oldest':'newest'};}catch{return{density:'medium',sort:'newest'};}}

let state={
 ready:false,
 settings:{},
 native:{running:false,buffered:0,saving:false},
 clips:[],clipsLoaded:false,
 fresh:new Set(),// clips saved in this session and not yet looked at
 screen:'clips',
 filter:{game:'',query:'',favorites:false,tag:'',...savedPreferences()},
 selection:new Set(),
 trash:{entries:[],loaded:false,busy:false},
 toasts:[],
 overlay:null,// {type:'menu'|'rename'|'tag'|'stop'|'hotkey'|'notes'|'install'|'licenses'|'games', ...}
 menu:null,// a drop-down's menu, above dialogs
 settingsTab:'recording',disk:null,gameProfiles:null
};
const listeners=new Set();

export function getState(){return state;}
export function setState(patch){
 const next=typeof patch==='function'?patch(state):patch;
 state={...state,...next};
 if(next.filter)try{globalThis.localStorage?.setItem(PREFERENCES,JSON.stringify({density:state.filter.density,sort:state.filter.sort}));}catch{}
 for(const listener of listeners)listener(state);
}
export function subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);}

const same=(a,b)=>{
 if(Object.is(a,b))return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 const keys=Object.keys(a);if(keys.length!==Object.keys(b).length)return false;
 return keys.every(key=>Object.is(a[key],b[key]));
};
export function useStore(select){
 const [value,setValue]=useState(()=>select(state)),selector=useRef(select);selector.current=select;
 useEffect(()=>subscribe(next=>{const picked=selector.current(next);setValue(previous=>same(previous,picked)?previous:picked);}),[]);
 return value;
}
