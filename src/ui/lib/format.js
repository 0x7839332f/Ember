// Numbers, sizes, times and day groups as the interface shows them.
// Everything takes the language, so Turkish gets "3,7 GB" and English "3.7 GB".

const LOCALE={tr:'tr-TR',en:'en-GB'};
const locale=lang=>LOCALE[lang]||LOCALE.tr;
const DAY=86400000;

export function duration(seconds){
 const total=Math.max(0,Math.round(Number(seconds)||0)),h=Math.floor(total/3600),m=Math.floor(total%3600/60),s=total%60;
 return h?`${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`:`${m}:${String(s).padStart(2,'0')}`;
}

export function size(bytes,lang='tr'){
 const value=Math.max(0,Number(bytes)||0),gb=value/1e9;
 const number=(n,digits)=>n.toLocaleString(locale(lang),{minimumFractionDigits:digits,maximumFractionDigits:digits});
 if(gb>=1)return number(gb,gb>=100?0:1)+' GB';
 const mb=value/1e6;if(mb>=1)return number(mb,mb>=10?0:1)+' MB';
 return number(Math.max(value?1:0,Math.round(value/1e3)),0)+' KB';
}

export function startOfDay(time){const d=new Date(time);d.setHours(0,0,0,0);return d.getTime();}

// Today, yesterday, the rest of the last week, then one group per month.
export function dayGroup(mtime,now=Date.now()){
 const today=startOfDay(now),day=startOfDay(mtime);
 if(day>=today)return{key:'today'};
 if(day>=today-DAY)return{key:'yesterday'};
 if(day>=today-6*DAY)return{key:'week'};
 const d=new Date(mtime);return{key:'month:'+d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'),year:d.getFullYear(),month:d.getMonth()};
}

export function monthName(year,month,lang='tr',now=Date.now()){
 const text=new Date(year,month,1).toLocaleDateString(locale(lang),{month:'long',...(new Date(now).getFullYear()===year?{}:{year:'numeric'})});
 return text.charAt(0).toLocaleUpperCase(locale(lang))+text.slice(1);
}

// The time under a clip: the clock for today and yesterday, weekday and clock
// within a week, the date before that.
export function clipTime(mtime,lang='tr',now=Date.now()){
 const d=new Date(mtime),clock=d.toLocaleTimeString(locale(lang),{hour:'2-digit',minute:'2-digit'}),group=dayGroup(mtime,now).key;
 if(group==='today'||group==='yesterday')return clock;
 if(group==='week'){const day=d.toLocaleDateString(locale(lang),{weekday:'long'});return day.charAt(0).toLocaleUpperCase(locale(lang))+day.slice(1)+' '+clock;}
 return d.toLocaleDateString(locale(lang),{day:'numeric',month:'long',...(new Date(now).getFullYear()===d.getFullYear()?{}:{year:'numeric'})});
}

// A buffer length in words: "2 dakika", "90 saniye" / "2 minutes", "90 seconds".
export function lengthWords(seconds,lang='tr'){
 const total=Math.max(1,Math.round(Number(seconds)||0)),minutes=total/60,en=lang==='en';
 if(total>=60&&Number.isInteger(minutes))return minutes+(en?(minutes===1?' minute':' minutes'):' dakika');
 return total+(en?(total===1?' second':' seconds'):' saniye');
}
