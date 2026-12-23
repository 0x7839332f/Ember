'use strict';
// Running the bundled ffmpeg/ffprobe, and the klipmedia:// addresses the
// window uses to play clip files without seeing their paths.
const path=require('node:path'),crypto=require('node:crypto');
const {AsyncLocalStorage}=require('node:async_hooks');
const {fileResponse}=require('../media');
const {PreviewQueue,mediaArguments,lowerMediaPriority}=require('../media-work');

function functions(ctx){
 // Media work is refused while an update is being prepared, except the work
 // the update itself runs inside updateMediaScope.
 function run(name,args){
  if(ctx.updating&&!ctx.updateMediaScope.getStore())return Promise.reject(new Error('Güncelleme hazırlanıyor.'));
  return ctx.trackOperation(()=>new Promise((resolve,reject)=>{
   const p=ctx.spawn(path.join(ctx.toolDir,name+'.exe'),mediaArguments(name,args),{windowsHide:true,stdio:['ignore','pipe','pipe']});
   lowerMediaPriority(p);
   const job={args,closed:new Promise(done=>p.once('close',done).once('error',done)),kill:()=>{try{p.kill();}catch{}}};ctx.mediaJobs.add(job);job.closed.then(()=>ctx.mediaJobs.delete(job));
   let out='',err='';
   p.stdout.on('data',b=>out+=b);
   p.stderr.on('data',b=>err=(err+b).slice(-10000));
   p.on('error',reject);
   p.on('close',c=>c===0?resolve(out):reject(new Error(err||name+' başarısız')));
  }));
 }
 // Windows will not move a file to the Recycle Bin while ffmpeg reads it,
 // so deleting a clip first stops the work reading it (previews, audio, waveform).
 async function stopMediaFor(files){
  const wanted=new Set(files.map(file=>path.resolve(file).toLowerCase())),jobs=[...ctx.mediaJobs].filter(job=>job.args.some(arg=>typeof arg==='string'&&wanted.has(path.resolve(arg).toLowerCase())));
  if(!jobs.length)return;
  for(const job of jobs)job.kill();
  let timer;await Promise.race([Promise.all(jobs.map(job=>job.closed)),new Promise(done=>{timer=setTimeout(done,3000);})]);clearTimeout(timer);
 }
 async function probe(file){return JSON.parse(await ctx.run('ffprobe',['-v','error','-show_streams','-show_format','-of','json',file]));}
 // A file, or a function that produces one when the window first asks for it.
 function asset(file){const id=crypto.randomUUID();ctx.assets.set(id,file);return 'klipmedia://local/'+id;}
 function revokeAsset(url){ctx.assets.delete(new URL(url).pathname.slice(1));}
 async function serveMedia(req){
  if(ctx.quitting||ctx.updating)return new Response(null,{status:404});
  try{const value=ctx.assets.get(new URL(req.url).pathname.slice(1)),file=typeof value==='function'?await value():value;return file?fileResponse(file,req):new Response('Not found',{status:404});}
  catch{return new Response('Not found',{status:404});}
 }
 return{run,stopMediaFor,probe,asset,revokeAsset,serveMedia};
}

function create(ctx){
 ctx.updateMediaScope=new AsyncLocalStorage();
 ctx.mediaJobs=new Set();
 // Thumbnails and previews wait until the window is in front and nothing
 // more important is happening.
 ctx.previewQueue=new PreviewQueue(()=>{const win=ctx.win;return !!win&&!win.isDestroyed()&&win.isVisible()&&!win.isMinimized()&&win.isFocused()&&!ctx.saving&&!ctx.quitting&&!ctx.updating&&!ctx.deviceChanging;});
}

module.exports={functions,create};
