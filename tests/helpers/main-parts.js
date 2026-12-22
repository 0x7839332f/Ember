'use strict';
// Loads parts of the main process (src/main/*) against a plain test object
// that stands in for the shared context. Only the named functions are added,
// so everything else the part calls can be a fake on that object.
const path=require('node:path');
const part=name=>require(path.join(__dirname,'../../src/main',name));
function use(ctx,name,...functions){
 const all=part(name).functions(ctx);
 for(const fn of functions){if(typeof all[fn]!=='function')throw new Error(name+' has no function '+fn);ctx[fn]=all[fn];}
 return ctx;
}
function commands(ctx,name){
 const handlers={},previous=ctx.handle;ctx.handle=(command,fn)=>{handlers[command]=fn;};
 try{part(name).register(ctx);}finally{if(previous===undefined)delete ctx.handle;else ctx.handle=previous;}
 return handlers;
}
module.exports={part,use,commands};
