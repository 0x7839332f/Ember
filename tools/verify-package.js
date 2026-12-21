const fs=require('node:fs/promises'),path=require('node:path');
// The engine loads exactly these OBS modules by name (tools/native-capture/main.cpp).
const MODULES=['obs-ffmpeg','obs-nvenc','win-capture','win-wasapi'];
const DATA={'data':['libobs','obs-studio'],'data/obs-studio':['authors','license']};
const REQUIRED=['data/libobs/default.effect','data/obs-studio/license/gplv2.txt','bin/64bit/obs.dll','bin/64bit/libobs-d3d11.dll','bin/64bit/libobs-winrt.dll'];
const MAX_BYTES=750*1024*1024;
async function measure(directory,prefix=''){
 let bytes=0;const symbols=[];
 for(const item of await fs.readdir(path.join(directory,prefix),{withFileTypes:true})){
  const name=path.posix.join(prefix,item.name);
  if(item.isDirectory()){const inner=await measure(directory,name);bytes+=inner.bytes;symbols.push(...inner.symbols);}
  else{bytes+=(await fs.stat(path.join(directory,name))).size;if(/\.pdb$/i.test(name))symbols.push(name);}
 }
 return{bytes,symbols};
}
async function verifyPackage(packaged,{maxBytes=MAX_BYTES}={}){
 const engine=path.join(packaged,'resources/app/engine/obs'),problems=[];
 const names=relative=>fs.readdir(path.join(engine,relative)).then(list=>list.sort(),()=>[]);
 const compare=async(relative,expected)=>{
  const found=await names(relative);
  for(const name of found)if(!expected.includes(name))problems.push(`Unused OBS component in package: ${relative}/${name}`);
  for(const name of expected)if(!found.includes(name))problems.push(`Missing OBS component: ${relative}/${name}`);
 };
 await compare('core',MODULES);
 for(const [relative,expected]of Object.entries(DATA))await compare(relative,expected);
 if((await names('obs-plugins')).length)problems.push('Unused OBS component in package: obs-plugins');
 for(const file of REQUIRED)if(!await fs.access(path.join(engine,file)).then(()=>true,()=>false))problems.push('Missing engine file: '+file);
 const {bytes,symbols}=await measure(packaged);
 for(const file of symbols)problems.push('Debug symbols in package: '+file);
 if(bytes>maxBytes)problems.push(`Package is ${Math.round(bytes/1048576)} MB; the limit is ${Math.round(maxBytes/1048576)} MB`);
 return{bytes,problems};
}
if(require.main===module)(async()=>{
 if(!process.argv[2])throw new Error('Expected the packaged application directory');
 const {bytes,problems}=await verifyPackage(path.resolve(process.argv[2]));
 if(problems.length)throw new Error(problems.join('\n'));
 console.log(`Package verified: ${Math.round(bytes/1048576)} MB`);
})().catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports={verifyPackage,MODULES};
