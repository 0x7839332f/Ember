const {test}=require('node:test'),assert=require('node:assert/strict');
const {GameProfileActions}=require('../src/game-profile-actions');
test('profile creation uses a currently observed window identity and rejects stale windows',async()=>{
 const saved=[],catalog={data:{profiles:[],steam:[]},saveProfile:async value=>saved.push(value)},actions=new GameProfileActions(catalog,{listWindows:async()=>[{hwnd:12,exe:'game.exe',exePath:'C:\\Real Game\\game.exe',class:'Game',title:'Game'}]});
 await actions.save({hwnd:12,exePath:'C:\\Untrusted\\other.exe',name:'Game',captureMethod:'auto'});assert.equal(saved[0].exePath,'C:\\Real Game\\game.exe');
 await assert.rejects(actions.save({hwnd:99,name:'Gone',captureMethod:'auto'}),/no longer/);assert.equal(saved.length,1);
});
