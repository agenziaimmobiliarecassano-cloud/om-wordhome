// Regressione live hotfix 1ee7159: Milano 0 / Londra 0 ripetuti,
// Molfetta/Roma OK. Cause: BAD scartava titoli singoli portale
// "in vendita a Milano - ..." / "for sale in London - ...", e
// cityMismatch trattava alias London != Londra come comune diverso.
process.env.EXA_API_KEY='test-key';
const S=require('./server.js');
let pass=0,fail=0;
const t=(name,cond)=>{if(cond){pass++;console.log('ok',name)}else{fail++;console.log('FAIL',name)}};

const singles=[
 ['Milano','Italia',{title:'Trilocale in vendita a Milano - Via Giovanni Rasori 12',url:'https://www.immobiliare.it/annunci/12345678/',description:'Trilocale 88 mq 2 locali prezzo 460.000 € Milano'}],
 ['Milano','Italia',{title:'Bilocale in vendita a Milano - Via Padova 217',url:'https://www.casa.it/immobile/12345679/',description:'Bilocale Milano 75 mq 215.000 €'}],
 ['Milano','Italia',{title:'Apartment for sale in Milan - Via Roma 10',url:'https://www.idealista.it/immobile/12345680/',description:'Apartment Milan 90 mq 500.000 €'}],
 ['Londra','Regno Unito',{title:'2 bedroom flat for sale in London - Camden Road',url:'https://www.rightmove.co.uk/properties/123456789',description:'2 bedroom flat London 70 sqm £650,000'}],
 ['Londra','Regno Unito',{title:'Flat for sale in London - Islington, 2 bedroom',url:'https://www.zoopla.co.uk/for-sale/details/12345678/',description:'Flat London 2 bedroom £700,000'}],
 ['London','Regno Unito',{title:'2 bedroom flat for sale in London - Camden Road',url:'https://www.rightmove.co.uk/properties/123456790',description:'2 bedroom flat London £650,000'}],
 ['Roma','Italia',{title:'Trilocale in vendita a Roma - Via Tuscolana 100',url:'https://www.immobiliare.it/annunci/87654321/',description:'Trilocale Roma 90 mq 350.000 €'}],
 ['Parigi','Francia',{title:'Appartement a vendre a Paris - Rue de Rivoli 10, 3 pieces',url:'https://www.seloger.com/annonces/12345678.htm',description:'Appartement Paris 80 mq 900.000 €'}],
];
for(const [c,co,x] of singles)t('singolo resta '+x.title,S.isListing(x,c,co,{})===true);
t('London non mismatch per Londra',S.cityMismatch(singles[3][2],'Londra')===false);
t('Milan non mismatch per Milano',S.cityMismatch(singles[2][2],'Milano')===false);

const aggregates=[
 ['Milano','Italia',{title:'Appartamenti in vendita a Milano',url:'https://www.immobiliare.it/vendita-case/milano/',description:'1234 annunci appartamenti Milano'}],
 ['Milano','Italia',{title:'Case in vendita a Milano - Immobiliare.it',url:'https://www.immobiliare.it/vendita-case/milano/',description:'Case Milano annunci'}],
 ['Londra','Regno Unito',{title:'Flats for sale in London',url:'https://www.rightmove.co.uk/property-for-sale/London.html',description:'10000 properties London'}],
 ['Londra','Regno Unito',{title:'Properties for sale in London - Rightmove',url:'https://www.rightmove.co.uk/property-for-sale/in-London.html',description:'Properties London'}],
 ['Milano','Italia',{title:'Trilocale in vendita a Monza - Via Roma 10',url:'https://www.immobiliare.it/annunci/11111111/',description:'Trilocale Monza 90 mq 300.000 €'}],
 ['Verona','Italia',{title:'Trilocale in vendita a Isola della Scala - Via Roma 10',url:'https://www.immobiliare.it/annunci/22222222/',description:'Trilocale Isola della Scala 90 mq 180.000 €'}],
];
for(const [c,co,x] of aggregates)t('aggregato/fuori resta fuori '+x.title,S.isListing(x,c,co,{})===false);

// Integrazione search() con Exa stub: Milano e Londra devono dare >0,
// includeDomains estratto da site:, query senza site: intatta.
(async()=>{
 const calls=[];
 global.fetch=async(url,opts)=>{
  if(String(url).includes('api.exa.ai')){
   const body=JSON.parse(opts.body);calls.push(body);
   const isLondon=/london/i.test(body.query);
   const results=isLondon?[
     {title:'2 bedroom flat for sale in London - Camden Road',url:'https://www.rightmove.co.uk/properties/123456789',highlights:['2 bedroom flat London 70 sqm £650,000'],image:'https://media.rightmove.co.uk/x.jpg'},
     {title:'Flats for sale in London',url:'https://www.rightmove.co.uk/property-for-sale/London.html',highlights:['10000 properties London']},
   ]:[
     {title:'Trilocale in vendita a Milano - Via Giovanni Rasori 12',url:'https://www.immobiliare.it/annunci/12345678/',highlights:['Trilocale Milano 88 mq 460.000 €'],image:'https://images.immobiliare.it/x.jpg'},
     {title:'Appartamenti in vendita a Milano',url:'https://www.immobiliare.it/vendita-case/milano/',highlights:['1234 annunci Milano']},
   ];
   return{ok:true,status:200,json:async()=>({results}),text:async()=>''};
  }
  throw new Error('no page fetch in test');
 };
 S._searchCache.clear();
 const mi=await S.search(new URLSearchParams({city:'Milano',country:'Italia',mode:'sale'}));
 t('search Milano >0',mi.count>=1&&mi.results.some(r=>/Rasori/.test(r.title)));
 t('search Milano aggregato fuori',!mi.results.some(r=>/^Appartamenti in vendita/.test(r.title)));
 t('Exa includeDomains immobiliare',calls.some(c=>(c.includeDomains||[]).includes('immobiliare.it')));
 t('Exa query senza site:',calls.every(c=>!/site:/.test(c.query)));
 t('Exa tutte 8 query Italia',calls.length===8);
 const mi2=await S.search(new URLSearchParams({city:'Milano',country:'Italia',mode:'sale'}));
 t('cache hit valida',mi2.cache==='hit'&&mi2.count===mi.count);
 const lo=await S.search(new URLSearchParams({city:'Londra',country:'Regno Unito',mode:'sale'}));
 t('search Londra >0',lo.count>=1&&lo.results.some(r=>/Camden/.test(r.title)));
 t('search Londra aggregato fuori',!lo.results.some(r=>/^Flats for sale/.test(r.title)));
 t('cache negativa corta 60s',S.NEGATIVE_CACHE_SHORT_MS===60000&&S.NEGATIVE_CACHE_MS===300000);
 console.log(`\n${pass} passati, ${fail} falliti`);
 process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
