const {resolveGame}=require('./game-catalog');
class GameProfileActions{
 constructor(catalog,{listWindows,changed=async()=>{}}){this.catalog=catalog;this.listWindows=listWindows;this.changed=changed;}
 async list(){const windows=await this.listWindows();return{profiles:this.catalog.data.profiles,steamCount:new Set(this.catalog.data.steam.map(g=>g.appId)).size,windows:windows.filter(w=>!/^(Ember|window-watcher)\.exe$/i.test(w.exe)).map(w=>({...w,detectedName:resolveGame(w,this.catalog.data)?.name||''}))};}
 async save({id,hwnd,name,captureMethod}={}){
  // Paths and window classes come from the host's inventory, not renderer input.
  let identity=id?this.catalog.data.profiles.find(p=>p.id===id):null;
  if(id&&!identity)throw new Error('Game profile not found.');
  if(!identity){const windows=await this.listWindows();identity=windows.find(w=>w.hwnd===hwnd);if(!identity)throw new Error('Game window is no longer available.');}
  await this.catalog.saveProfile({exePath:identity.exePath,class:identity.class,name,captureMethod});await this.changed();return this.list();
 }
 async remove({id}={}){if(typeof id!=='string'||!this.catalog.data.profiles.some(p=>p.id===id))throw new Error('Game profile not found.');await this.catalog.removeProfile(id);await this.changed();return this.list();}
 async refresh(){await this.catalog.refresh();await this.changed();return this.list();}
}
module.exports={GameProfileActions};
