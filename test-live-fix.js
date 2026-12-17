const fs=require('fs'),assert=require('assert'),S=require('./server.js');
let p=0,f=0;const ok=(n,c)=>{try{assert(c);p++;console.log('ok -',n)}catch(e){f++;console.log('FAIL -',n,e.message)}};
const html=fs.readFileSync('index.html','utf8');
ok('mobile titolo modale non tagliato',html.includes('scroll-padding-top:224px')&&html.includes('.authCard h2{font-size:24px'));
ok('etichette focus non coperte',html.includes('.field label{line-height:1.35')&&html.includes('background:transparent'));
ok('assistente non copre modali/contenuti',html.includes('body:has(.authOverlay.open) #omAssistant{display:none!important}')&&html.includes('body{padding-bottom:104px}'));
ok('categoria Elenco B&B provincia fuori',S.isStayListing({title:'Elenco B&B in provincia di Roma',url:'https://www.bedandbreakfast.it/it/provincia/roma',description:'B&B Roma'},'Roma','Italia')===false);
ok('Visit Molfetta fuori',S.isStayListing({title:'Visit Molfetta: turismo e vacanze a Molfetta',url:'http://www.visitmolfetta.it/visitmolfetta/strutture.asp?id_tipo_struttura=1',description:'B&B Molfetta'},'Molfetta','Italia')===false);
ok('città inesistente scheda altro luogo fuori',S.isStayListing({title:'Luxury Glamping Tent in Hildale, Utah',url:'https://www.airbnb.com/rooms/123456',description:'glamping'},'Zzxqvville','')===false);
ok('spazio a Molfetta da titolo incollato',S.cleanListingTitle('Trilocale aMolfetta vicino al mare')==='Trilocale a Molfetta vicino al mare');
ok('spazio in Milano, nomi propri non spezzati',S.cleanListingText('Casa inMilano, zona Navigli')==='Casa in Milano, zona Navigli'&&S.cleanListingTitle('Villa Ambra con giardino')==='Villa Ambra con giardino');
ok('assistente X e contenimento mobile',html.includes('id="asstClose"')&&html.includes('max-width:calc(100vw - 20px)')&&html.includes('aria-expanded="false"'));
const d=S.dedupeStayResults([
 {title:'Atupertu B&B - Bed and breakfasts in affitto in Molfetta, Puglia, Italy - Airbnb',url:'https://www.airbnb.com/rooms/13088282',source:'airbnb.com',description:'x'},
 {title:'Atupertu B&B - Pernottamento e colazione in affitto a Molfetta, Puglia, Italia - Airbnb',url:'https://www.airbnb.it/rooms/13088282',source:'airbnb.it',description:'y'},
 {title:'[B&B Samarelle] Exclusive Villa con giardino - Villas in affitto in Molfetta - Airbnb',url:'https://www.airbnb.com/rooms/8027804',source:'airbnb.com',description:'x'},
 {title:'B&B Samarelle - Exclusive Villa con giardino and Panoramic Terrace - Molfetta (updated prices 2027)',url:'https://www.booking.com/hotel/it/villa-lama-cupa.html',source:'booking.com',description:'y'},
 {title:'Affittacamere Rosa Termini, Roma: Prezzi senza commissioni',url:'https://www.bed-and-breakfast.it/it/lazio/bb-rosa-roma/52854',source:'bed-and-breakfast.it',description:'x'},
 {title:'Affittacamere Rosa Termini, Roma (updated prices 2027)',url:'https://www.booking.com/hotel/it/b-amp-b-rosa-roma.html',source:'booking.com',description:'y'},
 {title:'Il Mulino di Amleto - Bed and Breakfast letterario, Molfetta',url:'https://www.booking.com/hotel/it/il-mulino.html',source:'booking.com',description:'x'},
 {title:'Il Mulino di Amleto - Pernottamento in affitto a Molfetta - Airbnb',url:'https://www.airbnb.com/rooms/3141101',source:'airbnb.com',description:'y'}],'Molfetta');
ok('dedupe live Atupertu Samarelle Rosa Mulino',d.length===4);
(async()=>{
 const items=[
  {title:'B&B Uno Roma',url:'https://www.booking.com/hotel/it/uno.html',description:'B&B Roma 80 euro a notte'},
  {title:'Casa Due Roma',url:'https://www.booking.com/hotel/it/due.html',description:'Casa vacanza Roma 70 euro a notte'},
  {title:'Struttura Tre Roma',url:'https://www.booking.com/hotel/it/tre.html',description:'Soggiorno Roma senza prezzo'}];
 const fetchItems=async()=>items;
 let r=await S.searchStays(new URLSearchParams({city:'Roma',country:'Italia',type:'bnb'}),{fetchItems});
 ok('filtro tipo stretto ignoto fuori',r.count===1&&r.results[0].title.includes('Uno'));
 r=await S.searchStays(new URLSearchParams({city:'Roma',country:'Italia',budgetMax:'100'}),{fetchItems});
 ok('budget stretto prezzo ignoto fuori',r.count===2&&r.results.every(x=>x.pricePerNight>0&&x.pricePerNight<=100));
 console.log('\n'+p+' passati, '+f+' falliti');process.exit(f?1:0);
})();
