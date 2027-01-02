const assert=require('assert'),crypto=require('crypto'),fs=require('fs'),os=require('os'),path=require('path'),{spawn}=require('child_process');
const savedRender=process.env.RENDER,savedTrust=process.env.OM_TRUST_RENDER_PROXY;
process.env.OM_TRUST_RENDER_PROXY='1';delete process.env.RENDER;const {clientIp,rateLimitIp}=require('./client-ip');
const req=(cf,xff,remote='10.0.0.1')=>({headers:{'cf-connecting-ip':cf,'x-forwarded-for':xff},socket:{remoteAddress:remote}});
assert.equal(clientIp(req('203.0.113.9','1.1.1.1')),'203.0.113.9','usa cf-connecting-ip, ignora XFF');
assert.equal(clientIp(req('non-ip','203.0.113.9')),'10.0.0.1','cf invalido fallback socket');
assert.equal(rateLimitIp(req('2001:db8:abcd:12::1','')),'2001:db8:abcd:12::/64');
assert.equal(rateLimitIp(req('2001:0db8:abcd:0012:ffff::99','')),'2001:db8:abcd:12::/64','stesso /64 forme diverse');
assert.equal(rateLimitIp(req('::1','')),'0:0:0:0::/64','forma ::');
assert.equal(rateLimitIp(req('2001:db8::192.0.2.1','')),'2001:db8:0:0::/64','IPv4 embedded');
assert.equal(rateLimitIp(req('203.0.113.9','')),'203.0.113.9','IPv4 invariato');
delete process.env.OM_TRUST_RENDER_PROXY;assert.equal(clientIp(req('203.0.113.9','1.1.1.1')),'10.0.0.1','fuori Render header non fidato');
if(savedRender===undefined)delete process.env.RENDER;else process.env.RENDER=savedRender;
if(savedTrust===undefined)delete process.env.OM_TRUST_RENDER_PROXY;else process.env.OM_TRUST_RENDER_PROXY=savedTrust;
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'om-rate-')),port=18991;
 const hash=v=>crypto.createHash('sha256').update(v).digest('hex');
 const seedUser=(email,token)=>{const salt='0123456789abcdef0123456789abcdef';return{id:'usr_'+email.split('@')[0],name:'Rate Seed',email,role:'privato',salt,pwHash:crypto.scryptSync('password-seed-1',salt,64).toString('hex'),emailVerified:true,resetTokenHash:hash(token),resetTokenExp:Date.now()+3600000,createdAt:new Date().toISOString()}};
 fs.writeFileSync(path.join(dir,'data.json'),JSON.stringify({users:[seedUser('reset@example.it','reset-token-valido-1234567890123'),seedUser('invalid@example.it','reset-token-invalido-test-123')]}));
 // Whitelist only: no real keys, mail, database or cloud credentials reach the child.
 const env={PATH:process.env.PATH||'',PORT:String(port),OM_TRUST_RENDER_PROXY:'1',OM_DATA_FILE:path.join(dir,'data.json')};
 const child=spawn(process.execPath,['server.js'],{cwd:__dirname,env,stdio:['ignore','pipe','pipe']});
 let logs='';child.stdout.on('data',d=>logs+=d);child.stderr.on('data',d=>logs+=d);
 const post=async(p,body,ip)=>{const r=await fetch(`http://127.0.0.1:${port}${p}`,{method:'POST',headers:{'content-type':'application/json','cf-connecting-ip':ip,'x-forwarded-for':'198.51.100.99'},body:typeof body==='string'?body:JSON.stringify(body)});return r.status};
 try{
  for(let i=0;i<50;i++){try{const r=await fetch(`http://127.0.0.1:${port}/api/health`);if(r.ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
  assert.equal(await post('/api/auth/login','null','203.0.113.1'),401,'body null senza 500');
  assert.equal(await post('/api/auth/register',{name:'Rate',email:'rate@example.it',password:'password-rate-1',role:'privato',consent:true},'203.0.113.2'),201);
  for(let i=0;i<9;i++)assert.equal(await post('/api/auth/login',{email:'rate@example.it',password:'sbagliata'},'203.0.113.2'),401);
  assert.equal(await post('/api/auth/login',{email:'rate@example.it',password:'password-rate-1'},'203.0.113.2'),200,'successo azzera coppia email+IP');
  let statuses=[];for(let i=0;i<11;i++)statuses.push(await post('/api/auth/login',{email:'Rate@Example.it',password:'sbagliata'},'203.0.113.2'));
  assert.deepEqual(statuses.slice(0,10),Array(10).fill(401));assert.equal(statuses[10],429,'undicesimo fallimento stesso IP bloccato');
  assert.equal(await post('/api/auth/login',{email:'rate@example.it',password:'sbagliata'},'203.0.113.3'),401,'altro IP non bloccato dalla coppia');
  for(let ip=0;ip<10;ip++)for(let i=0;i<10;i++)assert.equal(await post('/api/auth/login',{email:'cento@example.it',password:'sbagliata'},`198.51.100.${ip+1}`),401);
  assert.equal(await post('/api/auth/login',{email:'cento@example.it',password:'sbagliata'},'198.51.100.99'),429,'100 fallimenti email bloccano IP nuovo');
  for(let i=0;i<10;i++)assert.equal(await post('/api/auth/login',{email:'reset@example.it',password:'sbagliata'},'203.0.113.40'),401);
  assert.equal(await post('/api/auth/login',{email:'reset@example.it',password:'password-seed-1'},'203.0.113.40'),429,'blocco prima reset');
  assert.equal(await post('/api/auth/reset-password',{token:'reset-token-valido-1234567890123',newPassword:'password-nuova-1',email:'altro@example.it'},'203.0.113.40'),200,'reset riuscito');
  assert.equal(await post('/api/auth/login',{email:'reset@example.it',password:'password-nuova-1'},'203.0.113.40'),200,'login nuova password stesso IP dopo reset');
  for(let i=0;i<10;i++)assert.equal(await post('/api/auth/login',{email:'invalid@example.it',password:'sbagliata'},'203.0.113.41'),401);
  assert.equal(await post('/api/auth/reset-password',{token:'token-sbagliato',newPassword:'password-nuova-2'},'203.0.113.41'),400,'reset invalido');
  assert.equal(await post('/api/auth/login',{email:'invalid@example.it',password:'password-seed-1'},'203.0.113.41'),429,'blocco resta dopo reset invalido');
  for(let i=0;i<10;i++)assert.equal(await post('/api/auth/login',{email:'v6@example.it',password:'sbagliata'},`2001:db8:abcd:12::${i+1}`),401);
  assert.equal(await post('/api/auth/login',{email:'v6@example.it',password:'sbagliata'},'2001:db8:abcd:12:ffff::99'),429,'stesso /64 bloccato');
  assert.equal(await post('/api/auth/login',{email:'v6@example.it',password:'sbagliata'},'2001:db8:abcd:13::1'),401,'altro /64 non bloccato');
  const cases=[['/api/auth/register',20,{name:'x',email:'bad',password:'x',consent:true}],['/api/auth/forgot-password',10,{email:'x@example.it'}],['/api/auth/reset-password',20,{token:'x',newPassword:'password-ok'}],['/api/contact',20,{name:'x',email:'x@example.it',message:'x',consent:true}]];
  let n=20;for(const [p,max,body] of cases){let last;for(let i=0;i<=max;i++)last=await post(p,body,`203.0.113.${n}`);assert.equal(last,429,p+' limite IP cf');n++}
  assert.equal((logs.match(/OM rate-limit temporaneo|cf-connecting-ip=/g)||[]).length,0,'nessun log IP login (A7)');
  console.log('rate limits OK');
 }finally{child.kill('SIGTERM');fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exit(1)});
