const {test}=require('node:test'),assert=require('node:assert/strict');
const {Capture}=require('../src/capture');
test('Minecraft and Steam windows bind game capture and a changed profile rebinds the same window',async()=>{
 const catalog={data:{steam:[{root:'D:\\Steam\\steamapps\\common\\An Unknown Game',name:'An Unknown Game'}],profiles:[]}},c=new Capture('unused',{gameCatalog:catalog}),targets=[],focuses=[];
 c.running=true;c.config={mode:'auto'};c.refreshAudio=async()=>{};c.video={setTarget:async(...args)=>targets.push(args),setFocus:async f=>focuses.push(f)};
 const minecraft={hwnd:1,exe:'javaw.exe',exePath:'C:\\Java\\javaw.exe',class:'GLFW30',title:'Minecraft 1.21'};
 await c.onFocus(minecraft);assert.equal(c.lastGame,'Minecraft');assert.equal(focuses.at(-1),true);
 catalog.data.profiles=[{...minecraft,name:'My Minecraft',captureMethod:'window'}];await c.onFocus(minecraft);assert.equal(targets.at(-1)[1].captureMethod,'window');assert.equal(c.lastGame,'My Minecraft');
 await c.onFocus({hwnd:2,exe:'game.exe',exePath:'D:\\Steam\\steamapps\\common\\An Unknown Game\\game.exe',class:'Game',title:'A Game'});assert.equal(c.lastGame,'An Unknown Game');assert.equal(targets.length,3);
});
