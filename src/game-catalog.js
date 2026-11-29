const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {execFile}=require('node:child_process'),{promisify}=require('node:util');
const execute=promisify(execFile);
const known=/^(VALORANT.*|cs2|tf_win64|tf|quakelive.*|ddnet.*|r5apex|FortniteClient.*|Overwatch|dota2|RocketLeague|RainbowSix.*)\.exe$/i;
const helpers=/^(steam.*|crash.*|unitycrash.*|.*launcher|.*updater|unins\d*|setup|cef.*|.*helper)\.exe$/i;
const java=/^javaw?\.exe$/i;
const canonical=value=>String(value||'').replaceAll('/','\\').replace(/\\+$/,'').toLowerCase();
const gameName=exe=>/VALORANT/i.test(exe)?'Valorant':/^cs2/i.test(exe)?'Counter-Strike 2':/^(tf_win64|tf)\.exe$/i.test(exe)?'Team Fortress 2':/quakelive/i.test(exe)?'Quake Live':exe.replace(/\.exe$/i,'');
function resolveGame(window,catalog={},target=''){
 const exe=window?.exe||'';if(target&&exe.toLowerCase()!==target.toLowerCase())return null;
 const profile=catalog.profiles?.find(p=>canonical(p.exePath)===canonical(window.exePath)&&p.class===(window.class||''));
 if(profile)return{...profile};
 if(target||known.test(exe))return{name:gameName(exe),captureMethod:'auto'};
 if(java.test(exe))return /^(GLFW\d*|LWJGL)$/i.test(window.class||'')&&/minecraft|lunar client|badlion|feather client/i.test(window.title||'')?{name:'Minecraft',captureMethod:'auto'}:null;
 if(helpers.test(exe)||!window.title)return null;
 const file=canonical(window.exePath),steam=catalog.steam?.find(game=>file.startsWith(canonical(game.root)+'\\'));
 return steam?{name:steam.name,appId:steam.appId,captureMethod:'auto'}:null;
}
// Valve KeyValues: no recursive executable scans or process command-line inspection.
function keyValues(text){
 const tokens=text.match(/"(?:\\.|[^"\\])*"|[{}]|[^\s{}"]+/g)||[];let i=0;
 const read=token=>token?.startsWith('"')?token.slice(1,-1).replace(/\\([\\"])/g,'$1'):token;
 function object(){const out={};while(i<tokens.length){if(tokens[i]==='}'){i++;break;}const key=read(tokens[i++]);if(tokens[i]==='{'){i++;out[key]=object();}else out[key]=read(tokens[i++]);}return out;}
 return object();
}
async function defaultSteamRoots(){
 const roots=[path.join(process.env['ProgramFiles(x86)']||'C:/Program Files (x86)','Steam')];
 // Native registry strings stay Unicode; reg.exe's OEM output can corrupt Turkish paths.
 if(process.platform==='win32')try{const {stdout}=await execute(path.join(__dirname,'../tools/window-watcher.exe'),['--steam-roots'],{windowsHide:true,timeout:5000,maxBuffer:32768});const paths=JSON.parse(stdout);if(Array.isArray(paths))roots.unshift(...paths.filter(p=>typeof p==='string'&&path.isAbsolute(p)));}catch{}
 return roots;
}
async function discoverSteamGames(roots){
 const libraries=new Map();const add=async root=>{const resolved=await fs.realpath(path.resolve(root)).catch(()=>path.resolve(root));libraries.set(canonical(resolved),resolved);};for(const root of roots)await add(root);
 for(const root of [...libraries.values()])try{const vdf=keyValues(await fs.readFile(path.join(root,'steamapps','libraryfolders.vdf'),'utf8'));for(const value of Object.values(vdf.libraryfolders||{}))if(value&&typeof value.path==='string')await add(value.path);}catch{}
 const games=[];
 for(const library of libraries.values()){const apps=path.join(library,'steamapps'),names=await fs.readdir(apps).catch(()=>[]);for(const name of names.filter(name=>/^appmanifest_\d+\.acf$/i.test(name))){try{
  const state=keyValues(await fs.readFile(path.join(apps,name),'utf8')).AppState;
  if(!state||!/^\d+$/.test(state.appid)||state.appid==='228980'||typeof state.name!=='string'||!state.name.trim()||typeof state.installdir!=='string'||!state.installdir||/[\\/:]/.test(state.installdir)||/^\.{1,2}$/.test(state.installdir))continue;
  games.push({root:path.join(apps,'common',state.installdir),name:state.name,appId:state.appid});
 }catch{}}}
 return games;
}
class GameCatalog{
 constructor(file,{steamRoots=defaultSteamRoots}={}){this.file=file;this.steamRoots=steamRoots;this.data={version:1,profiles:[],steam:[]};this.queue=Promise.resolve();}
 serialize(work){const task=this.queue.catch(()=>{}).then(work);this.queue=task;return task;}
 async write(data){await fs.mkdir(path.dirname(this.file),{recursive:true});const temp=this.file+'.'+crypto.randomUUID()+'.tmp';try{await fs.writeFile(temp,JSON.stringify(data,null,2));await fs.rename(temp,this.file);}finally{await fs.rm(temp,{force:true}).catch(()=>{});}this.data=data;return data;}
 async load(){try{const value=JSON.parse(await fs.readFile(this.file,'utf8'));if(value.version!==1||!Array.isArray(value.profiles))throw new Error('Invalid game catalogue');this.data={version:1,profiles:value.profiles.filter(validProfile),steam:Array.isArray(value.steam)?value.steam.filter(g=>typeof g.root==='string'&&typeof g.name==='string'&&typeof g.appId==='string'):[]};}catch(error){if(error.code!=='ENOENT')throw error;}return this.refresh();}
 refresh(){return this.serialize(async()=>this.write({...this.data,steam:await discoverSteamGames(await this.steamRoots())}));}
 saveProfile(profile){return this.serialize(async()=>{if(!validProfile(profile))throw new Error('Invalid game profile');const entry={id:crypto.createHash('sha256').update(canonical(profile.exePath)+'|'+profile.class).digest('hex').slice(0,24),exePath:profile.exePath,class:profile.class,name:profile.name.trim(),captureMethod:profile.captureMethod};return this.write({...this.data,profiles:[...this.data.profiles.filter(p=>p.id!==entry.id),entry]});});}
 removeProfile(id){return this.serialize(()=>this.write({...this.data,profiles:this.data.profiles.filter(p=>p.id!==id)}));}
 resolve(window,target){return resolveGame(window,this.data,target);}
}
function validProfile(p){return p&&typeof p.exePath==='string'&&path.win32.isAbsolute(p.exePath)&&p.exePath.length<=32767&&!/[\x00-\x1f]/.test(p.exePath)&&typeof p.class==='string'&&p.class.length<=256&&typeof p.name==='string'&&!!p.name.trim()&&p.name.length<=100&&!/[\x00-\x1f]/.test(p.name)&&['auto','game','window'].includes(p.captureMethod);}
async function listGameWindows(executable){const {stdout}=await execute(executable,['--list-windows'],{windowsHide:true,timeout:10000,maxBuffer:2*1024*1024});const windows=JSON.parse(stdout);if(!Array.isArray(windows))throw new Error('Invalid window inventory');return windows.filter(w=>w.title&&w.exePath&&w.hwnd>0);}
module.exports={GameCatalog,resolveGame,discoverSteamGames,keyValues,listGameWindows};
