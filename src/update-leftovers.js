'use strict';
// Folders left next to the app by updates and setup. The update helper keeps
// the previous version as a backup and leaves a half-unpacked folder when it is
// stopped; setup does the same with its own names. Nothing else ever removes
// them, so each update used to leave about a gigabyte behind.
//
// Kept: the newest backup, so the previous version can still be put back by
// hand. Removed: older backups and every unfinished or failed folder. Only
// exact names next to this app are touched, never links, never the app itself.
const fs=require('node:fs/promises'),path=require('node:path');

function escape(text){return text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}
function patterns(leaf){
 const name=escape(leaf);
 return{
  backup:new RegExp('^\\.'+name+'-backup-[a-f0-9]{64}$','i'),
  partial:[new RegExp('^\\.'+name+'-(stage|failed)-[a-f0-9]{64}$','i'),new RegExp('^\\.'+name+'-(setup|old)-[a-f0-9]{32}$','i')]
 };
}
async function isApp(folder){return fs.stat(path.join(folder,'resources','app','package.json')).then(stat=>stat.isFile(),()=>false);}

async function findLeftovers(appRoot,{keepBackups=1}={}){
 const root=path.resolve(appRoot),parent=path.dirname(root),leaf=path.basename(root),{backup,partial}=patterns(leaf),backups=[],remove=[];
 for(const entry of await fs.readdir(parent,{withFileTypes:true}).catch(()=>[])){
  if(!entry.isDirectory()||entry.isSymbolicLink())continue;
  const folder=path.join(parent,entry.name);if(folder.toLowerCase()===root.toLowerCase())continue;
  if(backup.test(entry.name)){if(await isApp(folder))backups.push({folder,mtime:(await fs.stat(folder)).mtimeMs});}
  else if(partial.some(pattern=>pattern.test(entry.name)))remove.push(folder);
 }
 backups.sort((a,b)=>b.mtime-a.mtime);
 return{remove:[...remove,...backups.slice(keepBackups).map(item=>item.folder)],kept:backups.slice(0,keepBackups).map(item=>item.folder)};
}

async function cleanLeftovers(appRoot,options={}){
 const {remove,kept}=await findLeftovers(appRoot,options),removed=[],failed=[];
 for(const folder of remove){try{await fs.rm(folder,{recursive:true,force:true,maxRetries:2});removed.push(folder);}catch(error){failed.push({folder,error:error.message});}}
 return{removed,kept,failed};
}

module.exports={findLeftovers,cleanLeftovers};
