const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events'),path=require('node:path');
const media=require('../src/main/media');

// Windows will not recycle a file ffmpeg has open: a delete stops that work first.
test('stopping media work for a file kills only the ffmpeg jobs reading it',async()=>{
 const children=[],ctx={toolDir:'C:\\tools',updating:false,updateMediaScope:{getStore:()=>false},trackOperation:fn=>fn(),
  spawn:(command,args)=>{const child=new EventEmitter();child.stdout=new EventEmitter();child.stderr=new EventEmitter();child.args=args;child.killed=false;child.kill=()=>{child.killed=true;setImmediate(()=>child.emit('close',1));};children.push(child);return child;}};
 media.create(ctx);Object.assign(ctx,media.functions(ctx));
 const clip=path.join('C:\\Videos','Game','a.mp4'),other=path.join('C:\\Videos','Game','b.mp4');
 const reading=ctx.run('ffmpeg',['-v','error','-i',clip,'-c:a','flac','out.flac']).catch(error=>error);
 const unrelated=ctx.run('ffmpeg',['-v','error','-i',other,'out2.flac']);
 assert.equal(ctx.mediaJobs.size,2);
 await ctx.stopMediaFor([clip.toUpperCase()]);
 assert.equal(children[0].killed,true);assert.equal(children[1].killed,false);
 assert(await reading instanceof Error);assert.equal(ctx.mediaJobs.size,1);
 children[1].emit('close',0);await unrelated;assert.equal(ctx.mediaJobs.size,0);
 await ctx.stopMediaFor([clip]);
});
