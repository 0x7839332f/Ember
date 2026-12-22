// Pure clip-list logic: which clips show, in what order and under which day.
import {dayGroup} from './format.js';

export const IMPORTED='İçe aktarılanlar';

const fold=text=>String(text||'').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i');

export function matches(clip,query){
 const words=fold(query).split(/\s+/).filter(Boolean);if(!words.length)return true;
 const text=fold([clip.name,clip.game,...(clip.tags||[])].join(' '));
 return words.every(word=>text.includes(word));
}

// olderThan: days; offered when the disk is low, so favourites never show there.
export function visibleClips(clips,{game='',query='',favorites=false,tag='',sort='newest',olderThan=0}={},now=Date.now()){
 const limit=olderThan?now-olderThan*86400000:0;
 const list=clips.filter(clip=>(!game||clip.game===game)&&(!favorites||clip.favorite)&&(!tag||(clip.tags||[]).includes(tag))&&(!limit||!clip.favorite&&clip.mtime<limit)&&matches(clip,query));
 return list.sort(sort==='oldest'?(a,b)=>a.mtime-b.mtime:(a,b)=>b.mtime-a.mtime);
}

// Consecutive clips that share a day group; the order of the list is kept.
export function groupByDay(clips,now=Date.now()){
 const groups=[];
 for(const clip of clips){const group=dayGroup(clip.mtime,now),last=groups.at(-1);if(last?.key===group.key)last.clips.push(clip);else groups.push({...group,clips:[clip]});}
 return groups;
}

// Games in the sidebar: most clips first; the first clip gives the picture.
export function gameList(clips){
 const games=new Map();
 for(const clip of [...clips].sort((a,b)=>b.mtime-a.mtime)){const game=games.get(clip.game);if(game)game.count++;else games.set(clip.game,{name:clip.game,count:1,thumbnail:clip.thumbnail});}
 return [...games.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'tr'));
}

export function tagList(clips){
 const tags=new Map();for(const clip of clips)for(const tag of clip.tags||[])tags.set(tag,(tags.get(tag)||0)+1);
 return [...tags.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'tr')).map(([name,count])=>({name,count}));
}

export function totals(clips){return{count:clips.length,bytes:clips.reduce((sum,clip)=>sum+(Number(clip.size)>0?Number(clip.size):0),0)};}

export const combinedTrack=name=>/birle[şs]ik|combined|\bmix(ed)?\b/i.test(String(name||''));
// Tracks with their own level in the editor: the separate tracks, without a combined mix.
export function editableTracks(clip){
 const audio=clip.audio?.length?clip.audio:Array.from({length:clip.tracks||0},(_,index)=>({index,name:'Ses '+(index+1)}));
 const separate=audio.filter(track=>!combinedTrack(track.name));
 return separate.length?separate:audio;
}
