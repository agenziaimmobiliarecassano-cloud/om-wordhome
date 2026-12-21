'use strict';
const assert=require('assert');
process.env.EXA_API_KEY='TEST-EXA';delete process.env.BRAVE_API_KEY;delete process.env.TAVILY_API_KEY;
const S=require('./server.js');
const resp=(status,body,text)=>({status,ok:status>=200&&status<300,json:async()=>body||{},text:async()=>text||''});
const mk=(prefix,n)=>Array.from({length:n},(_,i)=>({title:`Casa ${prefix} ${i} Milano via Roma prezzo`,url:`https://www.immobiliare.it/annunci/${prefix}${i}/`,summary:'Milano via Roma 90 mq 450000 euro'}));
(async()=>{
 // Search-like: 8 query, 12 risultati utili ciascuna, target 30, batch 2
 // Prima: 8 chiamate Exa. Ora: stop dopo 3 lotti = 6? 2*12=24 <30, 4*12=48 -> 4 chiamate.
 let calls=0;
 let items=await S.fetchExternalItems(Array.from({length:8},(_,i)=>'Milano vendita annuncio site:d'+i+'.it'),
  {maxQueries:8,batchSize:2,targetUsable:30,numResults:12,includeDomains:true,validator:()=>true,
   fetchImpl:async()=>{calls++;return resp(200,{results:mk('a'+calls,12)})}});
 assert.strictEqual(calls,4,'search Exa calls '+calls);
 assert.strictEqual(items.diagnostics.budget.providerCalls,4);
 assert.strictEqual(items.diagnostics.budget.queriesUsed,4);
 assert.strictEqual(items.diagnostics.budget.stoppedEarly,true);
 assert.strictEqual(items.diagnostics.sources.exa.keptCount,48);
 // Stay-like: 5 query, 10 utili ciascuna, target 12 -> 2 chiamate invece di 5
 calls=0;
 items=await S.fetchExternalItems(Array.from({length:5},(_,i)=>'Roma b&b site:s'+i+'.com'),
  {maxQueries:5,batchSize:2,targetUsable:12,numResults:10,includeDomains:true,validator:()=>true,
   fetchImpl:async()=>{calls++;return resp(200,{results:mk('b'+calls,10)})}});
 assert.strictEqual(calls,2,'stay Exa calls '+calls);
 assert.strictEqual(items.diagnostics.budget.stoppedEarly,true);
 // Risultati insufficienti: usa tutte le query, nessun taglio qualità
 calls=0;
 items=await S.fetchExternalItems(['q1','q2','q3','q4'],
  {maxQueries:4,batchSize:2,targetUsable:30,validator:()=>true,
   fetchImpl:async()=>{calls++;return resp(200,{results:mk('c'+calls,2)})}});
 assert.strictEqual(calls,4);assert.strictEqual(items.diagnostics.budget.stoppedEarly,false);
 // Duplicati non contano verso target: stessi URL ripetuti -> continua
 calls=0;
 items=await S.fetchExternalItems(['q1','q2','q3','q4'],
  {maxQueries:4,batchSize:2,targetUsable:12,validator:()=>true,
   fetchImpl:async()=>{calls++;return resp(200,{results:mk('same',10)})}});
 assert.strictEqual(calls,4,'duplicates must not stop early');
 // Query duplicate identiche: una sola chiamata
 calls=0;
 items=await S.fetchExternalItems(['Milano vendita','Milano vendita','Milano vendita'],
  {maxQueries:3,batchSize:2,targetUsable:30,validator:()=>true,
   fetchImpl:async()=>{calls++;return resp(200,{results:mk('d',3)})}});
 assert.strictEqual(calls,1);
 // Exa zero -> fallback Bing resta, Tavily assente: Bing capped maxQueries
 delete process.env.EXA_API_KEY;calls=0;let bing=0;
 const rss='<rss><channel><item><title>Casa Milano via Roma</title><link>https://www.immobiliare.it/annunci/999/</link><description>Milano 90 mq</description></item></channel></rss>';
 items=await S.fetchExternalItems(['q1','q2','q3','q4','q5','q6'],
  {maxQueries:4,batchSize:2,targetUsable:30,validator:()=>true,
   fetchImpl:async(url)=>{if(String(url).includes('bing.com')){bing++;return resp(200,{},rss)}throw new Error('unexpected '+url)}});
 assert.strictEqual(bing,4,'Bing capped to maxQueries, got '+bing);
 assert.strictEqual(items.diagnostics.sources.bing.state,'ok');
 console.log('search provider budget OK: search 8->4, stays 5->2 (mock), fallback Bing cap 4');
})().catch(e=>{console.error(e);process.exit(1)});
