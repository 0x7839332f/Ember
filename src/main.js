// Ember's main process. The work lives in src/main/: every part adds its
// functions, services and commands to one shared context, so parts call each
// other through it and tests can run any part without Electron.
const electron=require('electron');
const {app,protocol}=electron;
const path=require('node:path'),{spawn,execFile}=require('node:child_process');
const files=require('./files');
const {saveReplay}=require('./replay-save');
const {reconcileStartup}=require('./startup');
const {userDataDirectory}=require('./brand-migration');
const {STARTUP_BLOCKED}=require('./main/settings');

const PARTS=['lifecycle','window','tray','media','commands','settings','recording','clips','update-flow','diagnostics','overlay'].map(name=>require('./main/'+name));

app.setName('Ember');app.setPath('userData',userDataDirectory(app.getPath('appData')));
if(process.platform==='win32')app.setAppUserModelId('Ember.Local');
protocol.registerSchemesAsPrivileged([{scheme:'klipmedia',privileges:{standard:true,secure:true,stream:true,supportFetchAPI:true}}]);
if(!app.requestSingleInstanceLock()){app.quit();process.exit(0);}

const root=path.join(__dirname,'..');
const ctx={
 electron,app,dialog:electron.dialog,shell:electron.shell,globalShortcut:electron.globalShortcut,Menu:electron.Menu,ipcMain:electron.ipcMain,
 process,console,spawn,execFile,files,saveReplay,
 root,toolDir:path.join(root,'tools'),stateFile:path.join(app.getPath('userData'),'settings.json'),
 // Window, tray, capture engine and settings, set once the app is ready.
 win:null,tray:null,capture:null,state:null,timer:null,updateTimer:null,
 // What is happening right now; commands, quitting and updating check these.
 quitting:false,quitReady:false,quitAttempt:null,restartRequested:false,revealRequested:false,
 busy:false,saving:false,deleting:false,updating:false,deviceChanging:false,
 operations:new Set(),
 // Clip library: media addresses, known clips, described files and clips
 // published by saves while a library scan may still be running.
 assets:new Map(),known:new Map(),cache:new Map(),publishedClips:new Map(),librarySnapshot:[],publicationRevision:0
};
for(const part of PARTS)if(part.functions)Object.assign(ctx,part.functions(ctx));
for(const part of PARTS)part.create?.(ctx);
for(const part of PARTS)part.register?.(ctx);

app.whenReady().then(async()=>{
 await ctx.gameCatalog.load().catch(error=>{console.warn('Game catalogue could not be loaded:',error.message);});
 await ctx.clipMetadata.initialize().catch(error=>console.error(error.message));
 await ctx.loadSettings();
 const startup=await reconcileStartup({app,settings:ctx.state});if(startup.status==='error')console.error(startup.message);
 await ctx.recycle.addRoot(ctx.state.folder).catch(error=>console.error(error.message));
 protocol.handle('klipmedia',ctx.serveMedia);
 await ctx.createCapture();
 await ctx.createWindow();
 try{ctx.bindHotkey(ctx.state.hotkey);}catch(e){ctx.status(e.message);}
 ctx.watchWindow();
 ctx.createTray();
 if(startup.status==='os-disabled')ctx.status(STARTUP_BLOCKED);
 if(startup.status==='error')ctx.status('Windows başlangıç kaydı onarılamadı: '+startup.message);
 ctx.performanceJournal.start();
 ctx.startBufferOnLaunch();
 await ctx.acknowledgeUpdate().catch(error=>ctx.status(error.message));
 ctx.startUpdateChecks();
 setTimeout(()=>ctx.cleanUpdateLeftovers().catch(error=>console.warn('Update leftovers:',error.message)),3*60*1000).unref?.();
});
