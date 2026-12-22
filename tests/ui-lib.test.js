// The new interface's pure logic (src/ui/lib): formatting, clip lists, grid
// geometry, the interface text and the action layer against a fake bridge.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const ui=name=>import(pathToFileURL(path.join(__dirname,'../src/ui/lib',name)).href);
const at=(y,m,d,h=12,min=0)=>new Date(y,m-1,d,h,min).getTime();

test('durations, sizes and buffer lengths read the way the design writes them',async()=>{
 const {duration,size,lengthWords}=await ui('format.js');
 assert.equal(duration(0),'0:00');assert.equal(duration(45),'0:45');assert.equal(duration(90),'1:30');assert.equal(duration(120.4),'2:00');assert.equal(duration(3725),'1:02:05');
 assert.equal(size(3.7e9,'tr'),'3,7 GB');assert.equal(size(3.7e9,'en'),'3.7 GB');assert.equal(size(31.6e9),'31,6 GB');assert.equal(size(152e6),'152 MB');assert.equal(size(9.6e6),'9,6 MB');assert.equal(size(5e5),'500 KB');assert.equal(size(0),'0 KB');
 assert.equal(lengthWords(120),'2 dakika');assert.equal(lengthWords(90),'90 saniye');assert.equal(lengthWords(30),'30 saniye');assert.equal(lengthWords(60,'en'),'1 minute');assert.equal(lengthWords(300,'en'),'5 minutes');
});

test('clips fall into today, yesterday, this week and then one group per month',async()=>{
 const {dayGroup,clipTime,monthName}=await ui('format.js'),now=at(2026,12,22,21,0);
 assert.equal(dayGroup(at(2026,12,22,0,5),now).key,'today');assert.equal(dayGroup(at(2026,12,21,23,59),now).key,'yesterday');
 assert.equal(dayGroup(at(2026,12,16,9),now).key,'week');assert.deepEqual(dayGroup(at(2026,12,15,9),now),{key:'month:2026-12',year:2026,month:11});
 assert.equal(clipTime(at(2026,12,22,21,10),'tr',now),'21:10');assert.equal(clipTime(at(2026,12,20,21,30),'tr',now),'Pazar 21:30');assert.equal(clipTime(at(2026,11,3,9),'tr',now),'3 Kasım');assert.equal(clipTime(at(2025,11,3,9),'tr',now),'3 Kasım 2025');
 assert.equal(monthName(2026,10,'tr',now),'Kasım');assert.equal(monthName(2025,10,'en',now),'November 2025');
});

test('search, game, favourite and tag filters narrow the list and order stays by time',async()=>{
 const {visibleClips,groupByDay,gameList,tagList,totals,matches}=await ui('library.js'),now=at(2026,12,22,21);
 const clips=[{id:'a',name:'Havada çifte vuruş',game:'Team Fortress 2',mtime:at(2026,12,22,20),size:2e9,favorite:true,tags:['Duel'],thumbnail:'t:a'},{id:'b',name:'Köprüde üç kişi',game:'Quake Live',mtime:at(2026,12,22,19),size:1e9,tags:[]},{id:'c',name:'Köy baskını',game:'Minecraft',mtime:at(2026,12,21,22),size:3e9,favorite:true,tags:['Duel','Gece']},{id:'d',name:'Ray serisi',game:'Quake Live',mtime:at(2026,11,2,10),size:1e9,tags:[]}];
 assert.deepEqual(visibleClips(clips).map(c=>c.id),['a','b','c','d']);assert.deepEqual(visibleClips(clips,{sort:'oldest'}).map(c=>c.id),['d','c','b','a']);
 assert.deepEqual(visibleClips(clips,{query:'kopru'}).map(c=>c.id),['b'],'Turkish letters fold for search');assert.deepEqual(visibleClips(clips,{query:'QUAKE ray'}).map(c=>c.id),['d']);assert.deepEqual(visibleClips(clips,{query:'gece'}).map(c=>c.id),['c'],'tags are searched');
 assert.deepEqual(visibleClips(clips,{game:'Quake Live'}).map(c=>c.id),['b','d']);assert.deepEqual(visibleClips(clips,{favorites:true}).map(c=>c.id),['a','c']);assert.deepEqual(visibleClips(clips,{tag:'Duel'}).map(c=>c.id),['a','c']);
 assert.equal(matches({name:'İstanbul'},'istanbul'),true);
 assert.deepEqual(groupByDay(visibleClips(clips),now).map(g=>[g.key,g.clips.length]),[['today',2],['yesterday',1],['month:2026-11',1]]);
 assert.deepEqual(gameList(clips),[{name:'Quake Live',count:2,thumbnail:undefined},{name:'Minecraft',count:1,thumbnail:undefined},{name:'Team Fortress 2',count:1,thumbnail:'t:a'}]);
 assert.deepEqual(tagList(clips),[{name:'Duel',count:2},{name:'Gece',count:1}]);assert.deepEqual(totals(clips),{count:4,bytes:7e9});
});

test('the grid matches the design at 1280 and 1920 wide and draws only the rows in view',async()=>{
 const {columns,gridRows,visibleRows,neighbour}=await ui('layout.js');
 assert.equal(columns(984),3);assert.equal(columns(1600),5);assert.equal(columns(984,'small'),4);assert.equal(columns(984,'large'),2);assert.equal(columns(200),1);
 const clips=Array.from({length:1000},(_,i)=>({id:'c'+i}));
 const layout=gridRows([{key:'today',clips:clips.slice(0,3)},{key:'yesterday',clips:clips.slice(3)}],984);
 assert.equal(layout.cols,3);assert.equal(layout.rows[0].top,6);assert.equal(layout.rows[1].top,52,'first cards start under the day heading');assert.equal(layout.rows[1].height,Math.round(314.67*9/16)+49);
 const shown=visibleRows(layout.rows,20000,800,600);assert(shown.length>0&&shown.length<12);assert(shown.every(row=>row.top+row.height>=19400&&row.top<=21400));
 assert.equal(neighbour(layout.rows,'c0','right'),'c1');assert.equal(neighbour(layout.rows,'c2','right'),'c3','moves across groups');assert.equal(neighbour(layout.rows,'c1','down'),'c4');assert.equal(neighbour(layout.rows,'c4','up'),'c1');assert.equal(neighbour(layout.rows,'c0','left'),'c0');
});

test('every interface text exists in Turkish and English and fills its values',async()=>{
 const {t,setLanguage,keysOf}=await ui('i18n.js');
 assert.deepEqual(keysOf('en').sort(),keysOf('tr').sort());
 const placeholders=lang=>Object.fromEntries(keysOf(lang).map(key=>{setLanguage(lang);return[key,(t(key).match(/\{\w+\}/g)||[]).sort().join()];}));
 setLanguage('tr');const tr=placeholders('tr'),en=placeholders('en');for(const key of keysOf('tr'))assert.equal(en[key],tr[key],key);
 setLanguage('tr');assert.equal(t('clips.count',{count:27,size:'31,6 GB'}),'27 klip, 31,6 GB');setLanguage('en');assert.equal(t('select.count',{count:3}),'3 clips selected');setLanguage('xx');assert.equal(t('nav.trash'),'Çöp kutusu');
 const used=new Set();for(const dir of ['components','screens','lib']){for(const file of fs.readdirSync(path.join(__dirname,'../src/ui',dir)))for(const match of fs.readFileSync(path.join(__dirname,'../src/ui',dir,file),'utf8').matchAll(/\bt\('([a-z][\w.]*\w)'/g))used.add(match[1]);}
 for(const key of used)assert(keysOf('tr').includes(key),'missing text '+key);
});

test('actions show a notice with undo after deleting and restore through the Recycle Bin',async()=>{
 const calls=[];let trash=[];const clips=[{id:'a',file:'C:/K/Game/a.mp4',name:'A',game:'Game',mtime:2,size:5},{id:'b',file:'C:/K/Game/b.mp4',name:'B',game:'Game',mtime:1,size:5}];
 const answers={delete:({ids})=>{trash=ids.map(id=>({id:'t'+id,originalPath:clips.find(c=>c.id===id).file.replace(/\//g,'\\')}));return{deleted:ids,failed:[],clips:clips.filter(c=>!ids.includes(c.id))};},'trash-list':()=>trash,'trash-restore':({ids})=>({restored:ids.map(id=>({file:id})),failed:[],entries:[],clips}),'clip-metadata':({ids,patch})=>({clips:clips.map(c=>ids.includes(c.id)?{...c,...patch}:c)})};
 globalThis.klip={call:async(name,...args)=>{calls.push([name,...args]);return answers[name](...args);},onState:()=>()=>{}};
 const {deleteClips,setFavorite}=await ui('actions.js'),{getState,setState}=await ui('store.js');
 setState({clips,clipsLoaded:true});
 await setFavorite(['a'],true);assert.equal(getState().clips.find(c=>c.id==='a').favorite,true);
 await deleteClips(['a']);assert.deepEqual(getState().clips.map(c=>c.id),['b']);const notice=getState().toasts.at(-1);assert.equal(notice.actions[0].label,'Geri al');
 await notice.actions[0].run();await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(calls.find(call=>call[0]==='trash-restore')[1],{ids:['ta']},'undo restores the matching Recycle Bin entry');assert.deepEqual(getState().clips.map(c=>c.id),['a','b']);
 assert.equal(getState().fresh.size,0,'restored clips are not marked new');
 delete globalThis.klip;
});

test('the new interface opens only with the development switch and its page allows nothing remote',()=>{
 const {interfacePage}=require('../src/main/window');
 assert.match(interfacePage({argv:[],env:{}}),/src[\\/]index\.html$/);assert.match(interfacePage({argv:['--new-ui'],env:{}}),/src[\\/]ui[\\/]index\.html$/);assert.match(interfacePage({argv:[],env:{EMBER_NEW_UI:'1'}}),/src[\\/]ui[\\/]index\.html$/);
 const page=fs.readFileSync(path.join(__dirname,'../src/ui/index.html'),'utf8'),csp=page.match(/Content-Security-Policy" content="([^"]+)"/)[1];
 assert.match(csp,/script-src 'self';/);assert.match(csp,/connect-src 'none'/);assert.doesNotMatch(csp,/https?:|unsafe-eval/);
 for(const file of ['vendor/preact.module.js','vendor/hooks.module.js','vendor/htm.module.js'])assert.doesNotMatch(fs.readFileSync(path.join(__dirname,'../src/ui',file),'utf8'),/from"(?!\.\/)/,file+' imports only local files');
});
