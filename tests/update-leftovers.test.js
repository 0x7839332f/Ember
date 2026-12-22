const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {findLeftovers,cleanLeftovers}=require('../src/update-leftovers');
const hex=(n,c)=>c.repeat(n);
async function app(folder,version){await fs.mkdir(path.join(folder,'resources','app'),{recursive:true});await fs.writeFile(path.join(folder,'resources','app','package.json'),JSON.stringify({version}));}

test('update leftovers: the newest backup stays, older backups and unfinished folders go, nothing else is touched',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'ember-leftovers-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const root=path.join(dir,'Ember');await app(root,'1.0.0');
 const older=path.join(dir,'.Ember-backup-'+hex(64,'a')),newer=path.join(dir,'.Ember-backup-'+hex(64,'b'));
 await app(older,'0.8.21');await app(newer,'0.8.22');
 const past=new Date(Date.now()-86400000);await fs.utimes(older,past,past);
 const stage=path.join(dir,'.Ember-stage-'+hex(64,'c')),failed=path.join(dir,'.Ember-failed-'+hex(64,'d')),setup=path.join(dir,'.Ember-setup-'+hex(32,'e')),old=path.join(dir,'.Ember-old-'+hex(32,'f'));
 for(const folder of [stage,failed,setup,old])await fs.mkdir(folder,{recursive:true});
 // Things that only look similar stay.
 const keep=[path.join(dir,'.Ember-backup-short'),path.join(dir,'.Other-backup-'+hex(64,'a')),path.join(dir,'Ember-stage-'+hex(64,'c')),path.join(dir,'.Ember-backup-'+hex(64,'9'))];
 for(const folder of keep)await fs.mkdir(folder,{recursive:true});
 const plan=await findLeftovers(root);
 assert.deepEqual(plan.kept,[newer]);
 assert.deepEqual(new Set(plan.remove),new Set([stage,failed,setup,old,older]));
 const result=await cleanLeftovers(root);
 assert.equal(result.failed.length,0);
 for(const folder of [stage,failed,setup,old,older])assert.equal(await fs.access(folder).then(()=>true,()=>false),false,folder);
 for(const folder of [root,newer,...keep])assert.equal(await fs.access(folder).then(()=>true,()=>false),true,folder);
});
