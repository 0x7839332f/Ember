const test=require('node:test'),assert=require('node:assert/strict'),{use,commands,part}=require('./helpers/main-parts');
function trayFixture({allowed=true,running=true}={}){
 let beforeQuit;
 const events=[];
 const h={
  restartRequested:false,quitting:false,quitReady:false,quitAttempt:null,updating:false,
  STARTUP_ARG:'--startup',RESTART_BUFFER_ARG:'--restart-buffer',
  process:{argv:['Ember.exe','--startup','--restart-buffer','--update-health=old','--update-version=0.8.6','--resume-buffer','--show-after-update']},
  tray:{},Menu:{buildFromTemplate:value=>value},
  state:{language:'tr'},translate:require('../src/i18n').translate,showMainWindow(){},status(){},
  operations:new Set(),waitForOperations:async()=>events.push('wait'),
  recoveryExit:{request:async()=>({allowed,discardRecovery:false})},
  capture:{running,stop:async()=>events.push('stop')},
  previewQueue:{close(){},wake(){}},clearInterval(){},timer:1,updateTimer:2,globalShortcut:{unregisterAll(){}},
  app:{on:(event,handler)=>{if(event==='before-quit')beforeQuit=handler;},quit(){events.push('quit');beforeQuit({preventDefault(){}});},relaunch:({args})=>events.push({args:Array.from(args)})}
 };
 h.performanceJournal??={close:async()=>{}};h.engineRecovery??={state:()=>({pending:false,canRetry:false})};
 use(h,'tray','fallbackMenu');use(h,'lifecycle','requestRestart','beforeQuit');part('lifecycle').register(h);
 // The Windows menu that stands in when the tray window cannot open.
 return{h,events,menu:()=>h.fallbackMenu()};
}
test('tray restart waits for capture shutdown and carries only the active buffer into the new process',async()=>{
 for(const running of [true,false]){
  const {h,events,menu}=trayFixture({running});
  assert(menu().some(item=>item.label==='Yeniden Başlat'));
  h.state.language='en';
  const restart=menu().find(item=>item.label==='Restart');
  restart.click();restart.click();
  await h.quitAttempt;
  assert.deepEqual(events,['quit','wait','stop','wait',{args:running?['--restart-buffer']:[]},'quit']);
 }
});
test('canceling the recovery confirmation cancels the pending tray restart',async()=>{
 const {h,events,menu}=trayFixture({allowed:false});
 menu().find(item=>item.label==='Yeniden Başlat').click();
 await h.quitAttempt;
 assert.deepEqual(events,['quit']);
 assert.equal(h.restartRequested,false);
 assert.equal(h.quitting,false);
});
test('successful shutdown waits for the diagnostic journal to flush before exiting',async()=>{
 const {h,events}=trayFixture();let release,flushing=false;h.performanceJournal.close=()=>{flushing=true;return new Promise(resolve=>release=resolve);};h.app.quit();await new Promise(resolve=>setImmediate(resolve));assert(flushing);assert(events.includes('stop'));assert.equal(events.filter(event=>event==='quit').length,1);release();await h.quitAttempt;assert.equal(h.quitReady,true);assert.equal(events.filter(event=>event==='quit').length,2);
});
test('recovery IPC returns backend state and routes retries through the tracked native action',async()=>{let count=1;const controller={state:()=>({count,live:count>0}),recover:async()=>{count=0;}},h={recovery:controller,librarySnapshot:[{id:'verified'}]};h.performanceJournal??={close:async()=>{}};h.engineRecovery??={state:()=>({pending:false,canRetry:false})};use(h,'recording','recoverReplays');const handlers=commands(h,'recording');for(const name of ['recovery-state','recover-replays'])assert.equal(typeof handlers[name],'function',name+' IPC is implemented');assert.equal((await handlers['recovery-state']()).count,1);const result=await handlers['recover-replays']({manifest:'C:/untrusted.json'});assert.equal(result.recovery.count,0);assert.equal(result.clips[0].id,'verified');});
test('canceling the quit gate keeps shutdown flags, timers and process alive',async()=>{let handler,closed=0,stopped=0,exited=0;const h={quitReady:false,quitting:false,quitAttempt:null,restartRequested:false,app:{on:(name,fn)=>{if(name==='before-quit')handler=fn;},quit:()=>exited++},recoveryExit:{request:async()=>({allowed:false,discardRecovery:false})},previewQueue:{close:()=>closed++,wake(){}},clearInterval:()=>closed++,globalShortcut:{unregisterAll:()=>closed++},operations:new Set(),status(){},capture:{stop:async()=>stopped++},waitForOperations:async()=>{},timer:1,updateTimer:2};h.performanceJournal??={close:async()=>{}};h.engineRecovery??={state:()=>({pending:false,canRetry:false})};use(h,'lifecycle','beforeQuit');part('lifecycle').register(h);handler({preventDefault(){}});await new Promise(resolve=>setImmediate(resolve));assert.equal(h.quitting,false);assert.equal(h.quitReady,false);assert.equal(closed,0);assert.equal(stopped,0);assert.equal(exited,0);});
test('exit confirmation defaults to cancel and requires the explicit destructive button',async()=>{const shown=[];let response=0;const h={dialog:{showMessageBox:async(_win,options)=>{shown.push(options);return{response};}},win:{isVisible:()=>true,isMinimized:()=>false,isDestroyed:()=>false},state:{language:'tr'}};use(h,'window','confirmRecoveryDiscard');assert.equal(await h.confirmRecoveryDiscard(),false);response=1;assert.equal(await h.confirmRecoveryDiscard(),true);assert.equal(shown[0].defaultId,0);assert.equal(shown[0].cancelId,0);assert.deepEqual(Array.from(shown[0].buttons),['Vazgeç','Tamponu Sil Ve Çık']);});
test('shutdown waiting includes work added behind an already queued save',async()=>{const h=use({operations:new Set()},'lifecycle','trackOperation','waitForOperations');let first,second,finished=false;const a=h.trackOperation(()=>new Promise(resolve=>first=resolve));await new Promise(resolve=>setImmediate(resolve));const waiting=h.waitForOperations().then(()=>finished=true);const b=h.trackOperation(()=>new Promise(resolve=>second=resolve));await new Promise(resolve=>setImmediate(resolve));first();await a;await new Promise(resolve=>setImmediate(resolve));assert.equal(finished,false);second();await b;await waiting;assert.equal(finished,true);assert.equal(h.operations.size,0);});
test('explicit exit waits for operations before stopping with the discard permission',async()=>{let handler,finish,exited=0,options,waits=0;const h={quitReady:false,quitting:false,quitAttempt:null,restartRequested:false,app:{on:(name,fn)=>{if(name==='before-quit')handler=fn;},quit:()=>exited++},recoveryExit:{request:async()=>({allowed:true,discardRecovery:true})},previewQueue:{close(){}},clearInterval(){},globalShortcut:{unregisterAll(){}},operations:new Set(),status(){},capture:{stop:async value=>options=value},waitForOperations:()=>++waits===1?new Promise(resolve=>finish=resolve):Promise.resolve(),timer:1,updateTimer:2};h.performanceJournal??={close:async()=>{}};h.engineRecovery??={state:()=>({pending:false,canRetry:false})};use(h,'lifecycle','beforeQuit');part('lifecycle').register(h);handler({preventDefault(){}});handler({preventDefault(){}});await new Promise(resolve=>setImmediate(resolve));assert.equal(options,undefined);assert.equal(exited,0);finish();await new Promise(resolve=>setImmediate(resolve));assert.equal(options.discardRecovery,true);assert.equal(exited,1);assert.equal(h.quitReady,true);});
test('the ordinary save action clears live recovery only after verified publication',async()=>{let finish;const detail={keepAlive:true},h={updating:false,deviceChanging:false,quitting:false,capture:{recoveryRequired:detail},trackOperation:fn=>fn(),saveClipFile:()=>new Promise(resolve=>finish=resolve)};h.engineRecovery??={state:()=>({pending:false,canRetry:false})};use(h,'recording','save');const pending=h.save();assert.equal(h.capture.recoveryRequired,detail);finish(['verified']);await pending;assert.equal(h.capture.recoveryRequired,null);h.capture.recoveryRequired=detail;h.saveClipFile=async()=>{throw Error('failed verification');};await assert.rejects(h.save(),/verification/);assert.equal(h.capture.recoveryRequired,detail);});
test('a stop refusal keeps RAM recovery and the application controls alive',async()=>{let handler,closed=0,exited=0;const h={quitReady:false,quitting:false,quitAttempt:null,restartRequested:false,app:{on:(name,fn)=>{if(name==='before-quit')handler=fn;},quit:()=>exited++},recoveryExit:{request:async()=>({allowed:true,discardRecovery:false})},previewQueue:{close:()=>closed++,wake(){}},clearInterval:()=>closed++,globalShortcut:{unregisterAll:()=>closed++},operations:new Set(),status(){},capture:{stop:async()=>{h.capture.recoveryRequired={keepAlive:true};throw Error('RAM korunuyor');}},waitForOperations:async()=>{},timer:1,updateTimer:2};h.performanceJournal??={close:async()=>{}};h.engineRecovery??={state:()=>({pending:false,canRetry:false})};use(h,'lifecycle','beforeQuit');part('lifecycle').register(h);handler({preventDefault(){}});await new Promise(resolve=>setImmediate(resolve));assert.equal(h.quitting,false);assert.equal(h.quitReady,false);assert.equal(h.capture.recoveryRequired.keepAlive,true);assert.equal(closed,0);assert.equal(exited,0);});
test('RAM recovery discovered after the exit gate cannot reach native stop without discard permission',async()=>{let handler,stopped=0,closed=0;const h={quitReady:false,quitting:false,quitAttempt:null,restartRequested:false,app:{on:(name,fn)=>{if(name==='before-quit')handler=fn;},quit:()=>closed++},recoveryExit:{request:async()=>({allowed:true,discardRecovery:false})},previewQueue:{close:()=>closed++,wake(){}},clearInterval:()=>closed++,globalShortcut:{unregisterAll:()=>closed++},operations:new Set(),status(){},capture:{stop:async()=>stopped++},waitForOperations:async()=>{h.capture.recoveryRequired={keepAlive:true};},timer:1,updateTimer:2};h.performanceJournal??={close:async()=>{}};h.engineRecovery??={state:()=>({pending:false,canRetry:false})};use(h,'lifecycle','beforeQuit');part('lifecycle').register(h);handler({preventDefault(){}});await new Promise(resolve=>setImmediate(resolve));assert.equal(stopped,0);assert.equal(closed,0);assert.equal(h.quitting,false);});
