const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'om-save-')),file=path.join(dir,'data.json');
process.env.OM_DATA_FILE=file;delete process.env.SUPABASE_URL;delete process.env.SUPABASE_SERVICE_KEY;
const app=require('./app.js');
(async()=>{
 const start=Date.now();let calls=0,writtenAt=0;
 const timer=setInterval(()=>{calls++;app.save();if(!writtenAt&&fs.existsSync(file))writtenAt=Date.now()-start},25);
 app.save();
 await new Promise(r=>setTimeout(r,1400));clearInterval(timer);
 assert(writtenAt>0&&writtenAt<=1300,'scrittura entro attesa massima, osservata '+writtenAt+'ms');
 assert(calls>20,'salvataggi continui durante attesa: '+calls);
 await app.flushSave();assert(fs.existsSync(file));
 fs.rmSync(dir,{recursive:true,force:true});console.log('save max wait OK',writtenAt+'ms');
})().catch(e=>{console.error(e);process.exit(1)});
