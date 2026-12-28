'use strict';const assert=require('assert'),fs=require('fs');const M=require('./macro14-core');const app=require('./app');let n=0;const t=(name,fn)=>{fn();n++;console.log('ok',name)};
const stay={title:'SINTETICO B&B Test',city:'Molfetta',country:'Italia',type:'bnb',guests:2,bedrooms:1,beds:1,bathrooms:1,priceNight:80,currency:'EUR',services:['wifi'],availabilityDeclared:true,consent:true,truthful:true,privacyRead:true,marketingConsent:false,synthetic:true};
t('stay sintetico valido',()=>assert.equal(M.validateRecord('stay',stay).ok,true));
t('consenso obbligatorio',()=>assert.equal(M.validateRecord('stay',{...stay,consent:false}).ok,false));
t('xss respinto',()=>assert.equal(M.validateRecord('estate',{title:'<script>x</script>',city:'Bari',country:'Italia',operation:'vendita',type:'residenziale',price:1,currency:'EUR',consent:true,truthful:true,privacyRead:true,marketingConsent:false}).ok,false));
t('sei schemi',()=>assert.deepEqual(Object.keys(M.SCHEMAS),['stay','estate','professional','company','product','seller']));
t('dedupe',()=>assert.equal(M.findDuplicates('stay',[stay,{...stay}]).length,1));
t('onboarding cinque ruoli',()=>assert.equal(Object.keys(M.ONBOARDING).length,5));
t('i18n completo onboarding',()=>assert.deepEqual(M.i18nStatus().missing,[]));
t('readiness no produzione/pagamenti',()=>{const r=M.readiness();assert.equal(r.productionChanged,false);assert.equal(r.paymentsEnabled,false);assert.equal(r.realInventory,0)});
t('index onboarding e script',()=>{const h=fs.readFileSync(__dirname+'/index.html','utf8');assert(h.includes('id="onboarding"'));assert(fs.readFileSync(__dirname+'/app.js','utf8').includes('/api/macro14/readiness'));assert(h.includes('Molfetta'));assert(h.includes('Trani'))});
(async()=>{async function call(method,path,body){let code,out;const req={method,headers:{'content-type':'application/json'},socket:{remoteAddress:'127.0.0.1'},on(ev,cb){if(ev==='data'&&body)cb(Buffer.from(JSON.stringify(body)));if(ev==='end')cb()}};const res={writeHead(c){code=c},end(x){out=JSON.parse(x)}};await app.handle(req,res,new URL('http://x'+path));return{code,out}}
 let r=await call('GET','/api/macro14/readiness');assert.equal(r.code,200);assert.equal(r.out.divisions.length,4);n++;
 r=await call('POST','/api/onboarding/validate',{kind:'stay',record:stay});assert.equal(r.code,200);assert.equal(r.out.synthetic,true);n++;
 r=await call('POST','/api/onboarding/validate',{kind:'stay',record:{privacyRead:true}});assert.equal(r.code,422);n++;
 console.log('MACROFASE14',n,'passati 0 falliti')})().catch(e=>{console.error(e);process.exit(1)});
