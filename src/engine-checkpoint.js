const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const integer=value=>typeof value==='string'&&/^\d{1,24}$/.test(value);
const inside=(root,file)=>{const relative=path.relative(root,file);return relative&&!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative);};
async function readEngineCheckpoint(file,owner,{allowUnsealed=false}={}){
 const root=await fs.realpath(owner.bufferDir),requested=path.resolve(file),stat=await fs.lstat(requested),resolved=await fs.realpath(requested);
 if(!inside(root,resolved)||stat.isSymbolicLink()||!stat.isFile()||stat.size>128*1048576||!/^Ember-Recovery-\d+-\d+-\d+\.json$/.test(path.basename(resolved)))throw Error('Recovery checkpoint is outside the buffer.');
 const data=JSON.parse(await fs.readFile(resolved,'utf8')),s=data.snapshot;
 if(data.version!==2||!s||s.periodic!==true||s.ownerProcessId!==owner.processId||!integer(s.ownerProcessCreatedAt)||owner.processCreatedAt&&s.ownerProcessCreatedAt!==owner.processCreatedAt)throw Error('Recovery checkpoint owner does not match this engine.');
 if(!owner.processCreatedAt&&owner.processStartedAt){const created=Number((BigInt(s.ownerProcessCreatedAt)-116444736000000000n)/10000n);if(Math.abs(created-owner.processStartedAt)>5000)throw Error('Recovery checkpoint owner creation time does not match.');}
 if(!integer(s.replayStartMonotonicNs)||!integer(s.replayEndMonotonicNs)||BigInt(s.replayEndMonotonicNs)<=BigInt(s.replayStartMonotonicNs)||BigInt(s.replayEndMonotonicNs)-BigInt(s.replayStartMonotonicNs)>301000000000n)throw Error('Invalid recovery window.');
 if(!allowUnsealed&&s.sealed!==true)throw Error('Recovery checkpoint is not sealed.');
 if(integer(owner.lastVideoEndNs)&&BigInt(s.replayEndMonotonicNs)<BigInt(owner.lastVideoEndNs))throw Error('Recovery checkpoint does not cover the encoded tail.');
 if(!Array.isArray(data.files)||!data.files.length||data.files.length>500000||!Array.isArray(data.packets)||!data.packets.length||data.packets.length>500000||data.packets[0][11]!==true||data.packets[0][12]!==true||!Array.isArray(data.codec?.headers)||!data.codec.headers.length)throw Error('Invalid recovery packet index.');
 for(const payload of data.files){
  if(typeof payload.path!=='string'||path.isAbsolute(payload.path)||path.win32.isAbsolute(payload.path)||/^[a-z]:/i.test(payload.path)||payload.path.split(/[\\/]/).some(p=>p==='..'||p==='.')||!Number.isSafeInteger(payload.bytes)||payload.bytes<0)throw Error('Recovery payload is outside the buffer.');
  let target=root;for(const part of payload.path.split(/[\\/]/)){if(!part)throw Error('Invalid recovery payload path.');target=path.join(target,part);const info=await fs.lstat(target);if(info.isSymbolicLink())throw Error('Recovery payload is outside the buffer.');}
  const info=await fs.stat(target);if(!inside(root,target)||!info.isFile()||info.size<payload.bytes)throw Error('Recovery payload is truncated.');
 }
 return{manifest:resolved,identity:s,bytes:data.bytes||0,sealed:s.sealed===true};
}
async function findEngineCheckpoint(owner,options={}){
 const names=await fs.readdir(owner.bufferDir),found=[];let failure;
 for(const name of names.filter(n=>n.startsWith('Ember-Recovery-'+owner.processId+'-')&&n.endsWith('.json'))){try{found.push(await readEngineCheckpoint(path.join(owner.bufferDir,name),owner,options));}catch(error){failure=error;}}
 found.sort((a,b)=>BigInt(a.identity.replayEndMonotonicNs)>BigInt(b.identity.replayEndMonotonicNs)?-1:1);if(found.length)return found[0];if(failure)throw failure;return null;
}
async function requestCheckpointSeal(checkpoint){
 const file=checkpoint.manifest+'.seal',temporary=file+'.'+crypto.randomUUID()+'.tmp',s=checkpoint.identity;
 const body={version:1,ownerProcessId:s.ownerProcessId,ownerProcessCreatedAt:s.ownerProcessCreatedAt,snapshotId:s.snapshotId};
 try{await fs.writeFile(temporary,JSON.stringify(body),{flag:'wx'});await fs.rename(temporary,file);}finally{await fs.rm(temporary,{force:true}).catch(()=>{});}
}
module.exports={readEngineCheckpoint,findEngineCheckpoint,requestCheckpointSeal};
