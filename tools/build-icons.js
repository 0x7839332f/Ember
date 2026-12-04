// Renders src/logo.js into crisp bitmaps: src/icon.ico (16–256 px, PNG entries) and
// src/icon.png (256 px) for the tray, packager, installer and updater splash.
// Run with Electron: electron tools/build-icons.js [variant]
const {app,BrowserWindow}=require('electron'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),logo=require(path.join(root,'src/logo.js'));
const variant=process.argv.find(a=>logo.variants.includes(a))||logo.variant;
const SIZES=[16,20,24,32,40,48,64,128,256];
function ico(images){
 const header=Buffer.alloc(6);header.writeUInt16LE(0,0);header.writeUInt16LE(1,2);header.writeUInt16LE(images.length,4);
 const entries=[],datas=[];let offset=6+16*images.length;
 for(const {size,png}of images){const e=Buffer.alloc(16);e.writeUInt8(size>=256?0:size,0);e.writeUInt8(size>=256?0:size,1);e.writeUInt8(0,2);e.writeUInt8(0,3);e.writeUInt16LE(1,4);e.writeUInt16LE(32,6);e.writeUInt32LE(png.length,8);e.writeUInt32LE(offset,12);offset+=png.length;entries.push(e);datas.push(png);}
 return Buffer.concat([header,...entries,...datas]);
}
app.disableHardwareAcceleration();
app.whenReady().then(async()=>{
 let code=0;
 try{
  const win=new BrowserWindow({show:false,width:256,height:256,transparent:true,frame:false,backgroundColor:'#00000000',webPreferences:{offscreen:true}});
  const images=[];
  for(const size of SIZES){
   const html='<!doctype html><html><body style="margin:0;background:transparent;overflow:hidden">'+logo.icon(size,variant)+'</body></html>';
   win.setContentSize(size,size);await win.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html));await new Promise(r=>setTimeout(r,120));
   const image=await win.webContents.capturePage({x:0,y:0,width:size,height:size});
   const png=image.resize({width:size,height:size,quality:'best'}).toPNG();images.push({size,png});
  }
  fs.writeFileSync(path.join(root,'src/icon.ico'),ico(images));
  fs.writeFileSync(path.join(root,'src/icon.png'),images.find(i=>i.size===256).png);
  console.log('icons written',variant,images.map(i=>i.size+':'+i.png.length).join(' '));
  win.destroy();
 }catch(error){console.error(error);code=1;}
 app.exit(code);
});
