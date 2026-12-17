const fs=require('fs'),assert=require('assert'),S=require('./server.js');
let p=0,f=0;const ok=(n,c)=>{try{assert(c);p++;console.log('ok -',n)}catch(e){f++;console.log('FAIL -',n)}};
const html=fs.readFileSync('index.html','utf8'),om=fs.readFileSync('om-app.js','utf8');
ok('mobile modal nav 2 colonne leggibili 360px',/@media\(max-width:700px\)\{\.modalNav\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(html)&&html.includes('white-space:normal')&&html.includes('min-width:0;width:100%;overflow:visible'));
ok('onboarding inventario zero agenzia host',html.includes('id="omOnboarding"')&&html.includes('Scegli ruolo Agenzia o Host B&amp;B')&&html.includes('senza annunci inventati'));
ok('categoria Roma plurale fuori',S.isStayListing({title:'Bed and Breakfast, Affittacamere e Ostelli a Roma',url:'https://example.com/roma',description:'Bed and Breakfast Roma'},'Roma','Italia')===false);
ok('singolo Roma resta',S.isStayListing({title:'B&B Trastevere Roma',url:'https://www.booking.com/hotel/it/trastevere.html',description:'B&B a Roma'},'Roma','Italia')===true);
const d=S.dedupeStayResults([
 {title:'B&B Atupertu Molfetta',url:'https://a.example/1',source:'a.example',description:'x',pricePerNight:0},
 {title:'Atupertu - Bed and Breakfast a Molfetta',url:'https://b.example/2',source:'b.example',description:'lunga '.repeat(30),pricePerNight:70,image:'x.jpg'},
 {title:'Regina Rooms Molfetta',url:'https://c.example/3',source:'c.example',description:'x',pricePerNight:80},
 {title:'Samarelle Rooms camera 1 Molfetta',url:'https://d.example/4',source:'d.example',description:'x'},
 {title:'Samarelle Rooms camera 2 Molfetta',url:'https://e.example/5',source:'e.example',description:'x'}],'Molfetta');
ok('dedupe stessa struttura fonti diverse tiene prezzo',d.length===4&&d[0].pricePerNight===70&&d[0].alsoSources.includes('a.example'));
ok('camere diverse non fuse',d.filter(x=>x.title.includes('Samarelle')).length===2);
ok('prezzo a notte da euro',S.nightlyPrice('Tariffa notturna da €67').pricePerNight===67);
ok('prezzo la notte',S.nightlyPrice('€54 la notte').pricePerNight===54);
ok('extra non prezzo',S.nightlyPrice('pulizie extra €40 la notte').pricePerNight===0);
ok('alternative click handler',om.includes('data-stay-alt')&&om.includes('applyStayAlternative')&&om.includes("action==='shift-dates-7'")&&om.includes("action==='clear-services'"));
ok('alsoSources in scheda',om.includes('stessa struttura anche su'));
(async()=>{
 const q=new URLSearchParams({city:'Roma',country:'Italia',guests:'2',budgetMax:'100',type:'bnb',amenities:'wifi'});
 const r=await S.searchStays(q,{fetchItems:async()=>[]});
 ok('alternative action server',r.alternatives.length>=4&&r.alternatives.every(a=>a.action));
 const r2=await S.searchStays(new URLSearchParams({city:'Molfetta',country:'Italia'}),{fetchItems:async()=>[
  {title:'B&B Atupertu Molfetta',url:'https://www.booking.com/hotel/it/atupertu.html',description:'B&B Molfetta senza prezzo'},
  {title:'Atupertu Bed and Breakfast Molfetta',url:'https://www.airbnb.it/rooms/123456',description:'B&B Molfetta 70 euro a notte'}]});
 ok('diagnostica prezzi duplicati',r2.count===1&&r2.diagnostics.pricedExternal===1&&r2.diagnostics.priceCoverage===100&&r2.diagnostics.duplicatesRemoved===1);
 console.log('\n'+p+' passati, '+f+' falliti');process.exit(f?1:0);
})();
