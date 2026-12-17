const http=require('http'),fs=require('fs'),path=require('path');
const AI=require('./ai.js');
const APP=require('./app.js');
const dec=s=>(s||'').replace(/<!\[CDATA\[|\]\]>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
const norm=s=>(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
const escRe=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const wordIn=(text,word)=>!!word&&new RegExp('(^|[^a-z0-9])'+escRe(norm(word))+'([^a-z0-9]|$)').test(norm(text));
// Nomi locali/inglesi delle città: la ricerca deve accettare entrambe le forme.
const ALIAS={parigi:'paris',berlino:'berlin','san pietroburgo':'saint petersburg',salonicco:'thessaloniki',lipsia:'leipzig',dresda:'dresden',brema:'bremen',norimberga:'nuremberg',londra:'london',milano:'milan',roma:'rome',napoli:'naples',torino:'turin',firenze:'florence',venezia:'venice',genova:'genoa',monaco:'munich',vienna:'wien',praga:'praha',varsavia:'warszawa',lisbona:'lisboa',atene:'athina',mosca:'moscow',pechino:'beijing','citta del messico':'mexico city','san paolo':'sao paulo','citta del capo':'cape town','nuova york':'new york',tokio:'tokyo',ginevra:'geneve',zurigo:'zurich',bruxelles:'brussels',copenaghen:'copenhagen',stoccolma:'stockholm',oslo:'oslo',helsinki:'helsinki',dublino:'dublin',edimburgo:'edinburgh',siviglia:'sevilla',valencia:'valencia',barcellona:'barcelona',marsiglia:'marseille',lione:'lyon',amburgo:'hamburg',colonia:'koln',francoforte:'frankfurt',stoccarda:'stuttgart',dusseldorf:'dusseldorf',cracovia:'krakow',budapest:'budapest',bucarest:'bucharest',sofia:'sofia',zagabria:'zagreb',belgrado:'beograd',istanbul:'istanbul','il cairo':'cairo',gerusalemme:'jerusalem',bangkok:'bangkok',seul:'seoul',shanghai:'shanghai','hong kong':'hong kong',sydney:'sydney',melbourne:'melbourne',auckland:'auckland',toronto:'toronto',vancouver:'vancouver',montreal:'montreal','los angeles':'los angeles',miami:'miami',chicago:'chicago',houston:'houston',dallas:'dallas',boston:'boston',seattle:'seattle',denver:'denver',phoenix:'phoenix',atlanta:'atlanta','buenos aires':'buenos aires',santiago:'santiago',lima:'lima',bogota:'bogota',cali:'cali',medellin:'medellin',quito:'quito',caracas:'caracas',montevideo:'montevideo',asuncion:'asuncion','la paz':'la paz','san jose':'san jose','panama city':'panama','citta di panama':'panama',havana:'la habana','l avana':'la habana',kingston:'kingston',nairobi:'nairobi',lagos:'lagos',accra:'accra',johannesburg:'johannesburg',durban:'durban',pretoria:'pretoria',marrakech:'marrakech',casablanca:'casablanca',tunisi:'tunis',algeri:'algiers',tripoli:'tripoli','addis abeba':'addis ababa','dar es salaam':'dar es salaam',kampala:'kampala',lusaka:'lusaka',harare:'harare',maputo:'maputo',luanda:'luanda',kinshasa:'kinshasa',dakar:'dakar',abidjan:'abidjan',mumbai:'mumbai',delhi:'delhi','new delhi':'new delhi',bangalore:'bengaluru',chennai:'chennai',hyderabad:'hyderabad',kolkata:'kolkata',pune:'pune',ahmedabad:'ahmedabad',karachi:'karachi',lahore:'lahore',islamabad:'islamabad',dhaka:'dhaka',colombo:'colombo',kathmandu:'kathmandu',kabul:'kabul',teheran:'tehran',baghdad:'baghdad',riyadh:'riyadh',jeddah:'jeddah',doha:'doha','kuwait city':'kuwait city',mascate:'muscat',manama:'manama','abu dhabi':'abu dhabi',dubai:'dubai',sharjah:'sharjah',amman:'amman',beirut:'beirut',damasco:'damascus',ankara:'ankara',izmir:'izmir',antalya:'antalya',tbilisi:'tbilisi',yerevan:'yerevan',baku:'baku',almaty:'almaty',tashkent:'tashkent',bishkek:'bishkek',dushanbe:'dushanbe',ashgabat:'ashgabat',ulaanbaatar:'ulaanbaatar',hanoi:'hanoi','ho chi minh':'ho chi minh',giakarta:'jakarta','kuala lumpur':'kuala lumpur',singapore:'singapore',manila:'manila',taipei:'taipei',osaka:'osaka',kyoto:'kyoto',nagoya:'nagoya',fukuoka:'fukuoka',sapporo:'sapporo',busan:'busan',incheon:'incheon',guangzhou:'guangzhou',shenzhen:'shenzhen',chengdu:'chengdu',wuhan:'wuhan',"xi'an":'xian',nanchino:'nanjing',hangzhou:'hangzhou',tianjin:'tianjin',chongqing:'chongqing',suzhou:'suzhou',kiev:'kyiv',minsk:'minsk',riga:'riga',vilnius:'vilnius',tallinn:'tallinn',reykjavik:'reykjavik',amsterdam:'amsterdam',rotterdam:'rotterdam','l aia':'the hague',anversa:'antwerp',gand:'ghent',lussemburgo:'luxembourg',porto:'porto',braga:'braga',coimbra:'coimbra',faro:'faro',bilbao:'bilbao',saragozza:'zaragoza',malaga:'malaga',alicante:'alicante',palma:'palma',nizza:'nice',tolosa:'toulouse',nantes:'nantes',strasburgo:'strasbourg',bordeaux:'bordeaux',lilla:'lille',ginevra:'geneva',berna:'bern',basilea:'basel',salisburgo:'salzburg',graz:'graz',linz:'linz',bratislava:'bratislava',lubiana:'ljubljana',sarajevo:'sarajevo',skopje:'skopje',tirana:'tirana',podgorica:'podgorica',pristina:'pristina',nicosia:'nicosia','la valletta':'valletta',siviglia:'sevilla',granada:'granada',cordoba:'cordoba',salamanca:'salamanca',santander:'santander',vigo:'vigo','la coruna':'a coruna',oviedo:'oviedo',murcia:'murcia',almeria:'almeria',cadice:'cadiz',huelva:'huelva',jaen:'jaen',albacete:'albacete',cuenca:'cuenca',guadalajara:'guadalajara',toledo:'toledo','ciudad real':'ciudad real',badajoz:'badajoz',caceres:'caceres',leon:'leon',burgos:'burgos',palencia:'palencia',valladolid:'valladolid',zamora:'zamora',soria:'soria',segovia:'segovia',avila:'avila',teruel:'teruel',huesca:'huesca',lerida:'lleida',tarragona:'tarragona',gerona:'girona',castellon:'castellon de la plana',alicante:'alicante',elche:'elche',cartagena:'cartagena',lorca:'lorca',merida:'merida',plasencia:'plasencia',talavera:'talavera de la reina',puertollano:'puertollano',tomelloso:'tomelloso',alcazar:'alcazar de san juan',valdepenas:'valdepenas',manzanares:'manzanares',daimiel:'daimiel',almagro:'almagro',bola:'bolanos de calatrava'};
// Città note -> nazione (per non cercare Cali/Londra/Tokyo come città italiane se la nazione è vuota)
const CITY_COUNTRY={milano:'Italia',roma:'Italia',napoli:'Italia',torino:'Italia',firenze:'Italia',venezia:'Italia',genova:'Italia',bologna:'Italia',palermo:'Italia',bari:'Italia',catania:'Italia',verona:'Italia',padova:'Italia',trieste:'Italia',brescia:'Italia',parma:'Italia',modena:'Italia','reggio emilia':'Italia',perugia:'Italia',livorno:'Italia',ravenna:'Italia',cagliari:'Italia',foggia:'Italia',rimini:'Italia',salerno:'Italia',ferrara:'Italia',sassari:'Italia',latina:'Italia',giugliano:'Italia',monza:'Italia',siracusa:'Italia',pescara:'Italia',bergamo:'Italia',forli:'Italia',trento:'Italia',vicenza:'Italia',terni:'Italia',bolzano:'Italia',novara:'Italia',piacenza:'Italia',ancona:'Italia',andria:'Italia',arezzo:'Italia',udine:'Italia',cesena:'Italia',lecce:'Italia',pesaro:'Italia',alessandria:'Italia','la spezia':'Italia',pisa:'Italia',catanzaro:'Italia',pistoia:'Italia',lucca:'Italia',brindisi:'Italia',treviso:'Italia','busto arsizio':'Italia',como:'Italia',varese:'Italia',molfetta:'Italia',bisceglie:'Italia',bitonto:'Italia',giovinazzo:'Italia',trani:'Italia',terlizzi:'Italia',ruvo:'Italia',corato:'Italia',londra:'Regno Unito',london:'Regno Unito',manchester:'Regno Unito',birmingham:'Regno Unito',leeds:'Regno Unito',glasgow:'Regno Unito',liverpool:'Regno Unito',newcastle:'Regno Unito',sheffield:'Regno Unito',bristol:'Regno Unito',edimburgo:'Regno Unito',cardiff:'Regno Unito',belfast:'Regno Unito',parigi:'Francia',paris:'Francia',marsiglia:'Francia',lione:'Francia',tolosa:'Francia',nizza:'Francia',nantes:'Francia',strasburgo:'Francia',bordeaux:'Francia',lilla:'Francia',berlino:'Germania',berlin:'Germania',amburgo:'Germania',monaco:'Germania',colonia:'Germania',francoforte:'Germania',stoccarda:'Germania',dusseldorf:'Germania',dortmund:'Germania',essen:'Germania',lipsia:'Germania',brema:'Germania',dresda:'Germania',hannover:'Germania',norimberga:'Germania',madrid:'Spagna',barcellona:'Spagna',valencia:'Spagna',siviglia:'Spagna',saragozza:'Spagna',malaga:'Spagna',murcia:'Spagna',palma:'Spagna',bilbao:'Spagna',alicante:'Spagna',lisbona:'Portogallo',porto:'Portogallo',amsterdam:'Paesi Bassi',rotterdam:'Paesi Bassi',bruxelles:'Belgio',anversa:'Belgio',vienna:'Austria',salisburgo:'Austria',graz:'Austria',zurigo:'Svizzera',ginevra:'Svizzera',berna:'Svizzera',basilea:'Svizzera',praga:'Repubblica Ceca',varsavia:'Polonia',cracovia:'Polonia',budapest:'Ungheria',bucarest:'Romania',sofia:'Bulgaria',zagabria:'Croazia',belgrado:'Serbia',atene:'Grecia',salonicco:'Grecia',istanbul:'Turchia',ankara:'Turchia',mosca:'Russia',moscow:'Russia','san pietroburgo':'Russia',kiev:'Ucraina',minsk:'Bielorussia',stoccolma:'Svezia',oslo:'Norvegia',copenaghen:'Danimarca',helsinki:'Finlandia',dublino:'Irlanda',reykjavik:'Islanda',riga:'Lettonia',vilnius:'Lituania',tallinn:'Estonia',bratislava:'Slovacchia',lubiana:'Slovenia',sarajevo:'Bosnia',skopje:'Macedonia del Nord',tirana:'Albania',nicosia:'Cipro','la valletta':'Malta',dubai:'Emirati Arabi Uniti','abu dhabi':'Emirati Arabi Uniti',sharjah:'Emirati Arabi Uniti',doha:'Qatar',riyadh:'Arabia Saudita',jeddah:'Arabia Saudita','kuwait city':'Kuwait',mascate:'Oman',manama:'Bahrein',amman:'Giordania',beirut:'Libano','tel aviv':'Israele',gerusalemme:'Israele','il cairo':'Egitto',cairo:'Egitto',marrakech:'Marocco',casablanca:'Marocco',tunisi:'Tunisia',algeri:'Algeria',lagos:'Nigeria',accra:'Ghana',nairobi:'Kenya',johannesburg:'Sudafrica','citta del capo':'Sudafrica',durban:'Sudafrica',pretoria:'Sudafrica',tokyo:'Giappone',tokio:'Giappone',osaka:'Giappone',kyoto:'Giappone',nagoya:'Giappone',fukuoka:'Giappone',sapporo:'Giappone',seul:'Corea del Sud',seoul:'Corea del Sud',busan:'Corea del Sud',pechino:'Cina',beijing:'Cina',shanghai:'Cina',guangzhou:'Cina',shenzhen:'Cina',chengdu:'Cina','hong kong':'Cina',taipei:'Taiwan',bangkok:'Thailandia',hanoi:'Vietnam','ho chi minh':'Vietnam',giakarta:'Indonesia',jakarta:'Indonesia','kuala lumpur':'Malaysia',singapore:'Singapore',manila:'Filippine',mumbai:'India',delhi:'India','new delhi':'India',bangalore:'India',chennai:'India',hyderabad:'India',kolkata:'India',pune:'India',karachi:'Pakistan',lahore:'Pakistan',islamabad:'Pakistan',dhaka:'Bangladesh',colombo:'Sri Lanka',kathmandu:'Nepal',teheran:'Iran',baghdad:'Iraq',sydney:'Australia',melbourne:'Australia',brisbane:'Australia',perth:'Australia',adelaide:'Australia',auckland:'Nuova Zelanda',wellington:'Nuova Zelanda','new york':'Stati Uniti','nuova york':'Stati Uniti','los angeles':'Stati Uniti',chicago:'Stati Uniti',houston:'Stati Uniti',phoenix:'Stati Uniti',philadelphia:'Stati Uniti','san antonio':'Stati Uniti','san diego':'Stati Uniti',dallas:'Stati Uniti',miami:'Stati Uniti',atlanta:'Stati Uniti',boston:'Stati Uniti',seattle:'Stati Uniti',denver:'Stati Uniti',portland:'Stati Uniti','las vegas':'Stati Uniti',toronto:'Canada',vancouver:'Canada',montreal:'Canada',calgary:'Canada',ottawa:'Canada','citta del messico':'Messico','mexico city':'Messico',guadalajara:'Messico',monterrey:'Messico',cancun:'Messico','san paolo':'Brasile','sao paulo':'Brasile','rio de janeiro':'Brasile',brasilia:'Brasile',salvador:'Brasile',fortaleza:'Brasile','buenos aires':'Argentina',cordoba:'Argentina',rosario:'Argentina',santiago:'Cile',lima:'Peru',bogota:'Colombia',cali:'Colombia',medellin:'Colombia',barranquilla:'Colombia',cartagena:'Colombia',quito:'Ecuador',guayaquil:'Ecuador',caracas:'Venezuela',montevideo:'Uruguay',asuncion:'Paraguay','la paz':'Bolivia','san jose':'Costa Rica','citta di panama':'Panama',havana:'Cuba','l avana':'Cuba','santo domingo':'Repubblica Dominicana','san juan':'Porto Rico',kingston:'Giamaica'};
const COUNTRY_EN={italia:'Italy',francia:'France',spagna:'Spain',germania:'Germany','regno unito':'United Kingdom','stati uniti':'United States',emirati:'UAE','emirati arabi uniti':'UAE',giappone:'Japan',colombia:'Colombia',messico:'Mexico',brasile:'Brazil',argentina:'Argentina',cile:'Chile',peru:'Peru',ecuador:'Ecuador',venezuela:'Venezuela',uruguay:'Uruguay',paraguay:'Paraguay',bolivia:'Bolivia','costa rica':'Costa Rica',panama:'Panama',cuba:'Cuba',portogallo:'Portugal','paesi bassi':'Netherlands',olanda:'Netherlands',belgio:'Belgium',austria:'Austria',svizzera:'Switzerland','repubblica ceca':'Czech Republic',polonia:'Poland',ungheria:'Hungary',romania:'Romania',bulgaria:'Bulgaria',croazia:'Croatia',serbia:'Serbia',grecia:'Greece',turchia:'Turkey',russia:'Russia',ucraina:'Ukraine',svezia:'Sweden',norvegia:'Norway',danimarca:'Denmark',finlandia:'Finland',irlanda:'Ireland',islanda:'Iceland',qatar:'Qatar','arabia saudita':'Saudi Arabia',kuwait:'Kuwait',oman:'Oman',bahrein:'Bahrain',giordania:'Jordan',libano:'Lebanon',israele:'Israel',egitto:'Egypt',marocco:'Morocco',tunisia:'Tunisia',algeria:'Algeria',nigeria:'Nigeria',ghana:'Ghana',kenya:'Kenya',sudafrica:'South Africa','corea del sud':'South Korea',cina:'China',taiwan:'Taiwan',thailandia:'Thailand',vietnam:'Vietnam',indonesia:'Indonesia',malaysia:'Malaysia',singapore:'Singapore',filippine:'Philippines',india:'India',pakistan:'Pakistan',bangladesh:'Bangladesh','sri lanka':'Sri Lanka',nepal:'Nepal',iran:'Iran',iraq:'Iraq',australia:'Australia','nuova zelanda':'New Zealand',canada:'Canada'};
// Portali principali per nazione: query mirate site: invece dei soli portali anglosassoni.
const PORTALS_BY_COUNTRY={
 italia:['immobiliare.it','idealista.it','casa.it','wikicasa.it','tecnocasa.it','gabetti.it'],
 colombia:['fincaraiz.com.co','metrocuadrado.com','ciencuadras.com','properati.com.co','olx.com.co','zonaprop.com.co'],
 'regno unito':['rightmove.co.uk','zoopla.co.uk','onthemarket.com','primelocation.com'],
 giappone:['suumo.jp','athome.co.jp','homes.co.jp','realestate.co.jp'],
 russia:['cian.ru','avito.ru','domclick.ru','yandex.ru'],
 'emirati arabi uniti':['bayut.com','propertyfinder.ae','dubizzle.com'],
 francia:['seloger.com','leboncoin.fr','bienici.com','pap.fr','logic-immo.com'],
 spagna:['idealista.com','fotocasa.es','habitaclia.com','pisos.com'],
 germania:['immobilienscout24.de','immowelt.de','immonet.de','kleinanzeigen.de'],
 portogallo:['idealista.pt','imovirtual.com','supercasa.pt','casa.sapo.pt'],
 'paesi bassi':['funda.nl','pararius.com','jaap.nl'],
 belgio:['immoweb.be','zimmo.be'],
 austria:['willhaben.at','immobilienscout24.at'],
 svizzera:['homegate.ch','immoscout24.ch','newhome.ch'],
 polonia:['otodom.pl','gratka.pl','morizon.pl'],
 'repubblica ceca':['sreality.cz','bezrealitky.cz'],
 ungheria:['ingatlan.com','otthonterkep.hu'],
 romania:['imobiliare.ro','storia.ro','olx.ro'],
 grecia:['spitogatos.gr','xe.gr'],
 turchia:['sahibinden.com','hepsiemlak.com','emlakjet.com'],
 'stati uniti':['zillow.com','realtor.com','redfin.com','trulia.com','homes.com'],
 canada:['realtor.ca','rew.ca','point2homes.com','zolo.ca'],
 messico:['inmuebles24.com','lamudi.com.mx','vivanuncios.com.mx','propiedades.com'],
 brasile:['zapimoveis.com.br','vivareal.com.br','olx.com.br','quintoandar.com.br'],
 argentina:['zonaprop.com.ar','argenprop.com','mercadolibre.com.ar','properati.com.ar'],
 cile:['portalinmobiliario.com','yapo.cl','goplaceit.com','properati.cl'],
 peru:['urbania.pe','adondevivir.com','properati.com.pe'],
 ecuador:['plusvalia.com','properati.com.ec','olx.com.ec'],
 australia:['realestate.com.au','domain.com.au','realestateview.com.au'],
 'nuova zelanda':['realestate.co.nz','trademe.co.nz','homes.co.nz'],
 irlanda:['daft.ie','myhome.ie'],
 svezia:['hemnet.se','booli.se'],
 norvegia:['finn.no'],
 danimarca:['boligsiden.dk','home.dk'],
 finlandia:['oikotie.fi','etuovi.com'],
 india:['99acres.com','magicbricks.com','housing.com','squareyards.com'],
 singapore:['propertyguru.com.sg','99.co'],
 malaysia:['iproperty.com.my','propertyguru.com.my','mudah.my'],
 thailandia:['ddproperty.com','fazwaz.com','hipflat.co.th'],
 vietnam:['batdongsan.com.vn','mogi.vn'],
 indonesia:['rumah123.com','lamudi.co.id','olx.co.id'],
 filippine:['lamudi.com.ph','myproperty.ph'],
 'corea del sud':['zigbang.com','dabangapp.com','naver.com'],
 cina:['fang.com','anjuke.com','lianjia.com','ke.com'],
 sudafrica:['property24.com','privateproperty.co.za'],
 egitto:['propertyfinder.eg','aqarmap.com','olx.com.eg'],
 qatar:['propertyfinder.qa','bayut.qa'],
 bahrein:['propertyfinder.bh','bayut.bh'],
 'arabia saudita':['bayut.sa','aqar.fm','haraj.com.sa'],
};
const CUR=[[/\bCOP\b|pesos colombianos/i,'COP'],[/\bAED\b|dirham/i,'AED'],[/£|\bGBP\b/,'GBP'],[/¥|\bJPY\b|yen/i,'JPY'],[/₽|\bRUB\b/,'RUB'],[/\bCHF\b/,'CHF'],[/US\$|\bUSD\b|\$/,'USD'],[/€|\bEUR\b|euro/i,'EUR']];
function currencyOf(s){for(const[r,c]of CUR)if(r.test(s||''))return c;return''}
// Importi con separatore migliaia italiano/inglese, token stretto: il vecchio
// regex ingoiava i numeri seguenti ("€ 218.000 3 locali" -> 218, live Milano).
// Lo SPAZIO non e un separatore migliaia qui: negli highlights concatenati
// fondeva il numero precedente col prezzo (live Milano 2026-12-17, schede
// trovacasa: "Via Giovanni Rasori 12 460.000 €" -> EUR 12.460, perche il
// token "12 460.000" veniva letto 12460; idem "21 115.000" -> 21.115).
// Gli importi con spazi ("460 000") valgono solo con contesto forte, vedi
// il secondo passaggio in priceCandidates.
const AMOUNT_SRC=String.raw`\d{1,3}(?:[.'’]\d{3})+(?:,\d{1,2})?|\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:[.,]\d{1,2})?`;
const CUR_SRC=String.raw`€|EUR|euro|US\$|\$|£|¥|₽|AED|CHF|COP|USD|GBP|JPY|RUB|pesos`;
function parseAmountToken(v){
 v=String(v||'').replace(/[\s'’]/g,'');
 if(/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(v))v=v.replace(/\./g,'').replace(',','.');
 else if(/^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(v))v=v.replace(/,/g,'');
 else v=v.replace(',','.');
 const n=parseFloat(v);return Number.isFinite(n)?n:0;
}
function priceCandidates(s){
 s=String(s||'');const out=[];
 const re=new RegExp('('+CUR_SRC+')?\\s?('+AMOUNT_SRC+')\\s?(mila|milioni|million|k)?\\s?('+CUR_SRC+')?','gi');
 let m;while((m=re.exec(s))){
  if(!m[1]&&!m[4])continue;
  let n=parseAmountToken(m[2]);if(!n)continue;
  const mult=(m[3]||'').toLowerCase();
  if((mult==='mila'||mult==='k')&&n<10000)n*=1000;
  if((mult==='milioni'||mult==='million')&&n<10000)n*=1000000;
  const before=s.slice(Math.max(0,m.index-50),m.index),after=s.slice(m.index+m[0].length,m.index+m[0].length+35);
  // Codice valuta esplicito vince sul simbolo: "$ 1.800.000.000 COP" e pesos, non dollari.
  const curTok=[m[1],m[4]].find(t=>t&&/^(AED|CHF|COP|USD|GBP|JPY|RUB|EUR)$/i.test(t))||m[1]||m[4]||'';
  out.push({n,currency:currencyOf(curTok),before,after,index:m.index});
 }
 // Importi con spazi come separatore migliaia ("460 000", "1 250 000"):
 // ambigui negli highlights concatenati (civico/locali + prezzo), quindi
 // accettati solo con contesto forte: valuta subito prima dell'importo,
 // oppure etichetta prezzo/vendita subito prima; eccezione "460 000 €"
 // (testa a 3 cifre + coda 000: l'alternativa civico+prezzo e impossibile).
 // Altrimenti prezzo assente, mai un numero fuso sbagliato.
 const sre=new RegExp('('+CUR_SRC+')\\s?(\\d{1,3}(?: \\d{3}){1,3})(?![\\d.,])|\\b(?:prezzo|price|vendita|affitto|sale|rent|venta|alquiler)\\s*[:=]?\\s*('+CUR_SRC+')?\\s?(\\d{1,3}(?: \\d{3}){1,3})(?![\\d.,])\\s?('+CUR_SRC+')?|(?<!\\d\\s)(\\d{3} 000)\\s?('+CUR_SRC+')(?![\\d.,])','gi');
 while((m=sre.exec(s))){
  const tok=m[2]||m[4]||m[6],curTok=m[1]||m[5]||m[3]||m[7]||'';
  if(!tok||!curTok)continue;
  const n=parseAmountToken(tok);if(!n)continue;
  const before=s.slice(Math.max(0,m.index-50),m.index),after=s.slice(m.index+m[0].length,m.index+m[0].length+35);
  if(out.some(c=>c.n===n&&Math.abs(c.index-m.index)<40))continue;
  out.push({n,currency:currencyOf(curTok),before,after,index:m.index});
 }
 out.sort((a,b)=>a.index-b.index);
 return out;
}
// Prezzo annuncio compra/affitta: mai €/mq, spese, rata, caparra o (in vendita)
// importi mensili; sotto soglia vendita il prezzo è assente, non inventato.
function priceInfo(s,opts){
 const rent=!!(opts&&opts.rent);
 const cands=priceCandidates(s).filter(c=>{
  if(/^\s*(\/|al|per|a)?\s*(mq|m²|m2|sqm|sq\.?\s?ft)\b/i.test(c.after))return false;
  if(/^\s*(\/|a|per)\s*(notte|night)\b/i.test(c.after))return false;
  if(!rent&&/^\s*(\/|al|per|a)?\s*(mese|mensil\w*|month|monthly)\b/i.test(c.after))return false;
  if(/(spese|condominial\w*|rata|mutuo|caparra|cauzione|deposito|agenzia|notaio|tasse|imposte|sconto|ribasso|al mq|per mq|prezzo al|costo al)[^€$£¥₽\d]{0,25}$/i.test(c.before))return false;
  if(/(per sq\.?\s?ft|sq\.?\s?ft|price per|rate per|aed\/sq\.?\s?ft)\s*[:=]?\s*$/i.test(c.before))return false;
  if(/^\s*(di\s+)?(sconto|ribasso)\b/i.test(c.after))return false;
  return true;
 }).map(c=>({...c,explicit:/(prezzo(\s+(di\s+vendita|richiesto|totale|finale))?|in\s+vendita\s+a|vendita\s+a|asking\s+price|price)\s*[:=]?\s*$/i.test(c.before.trim()),score:(/(prezzo(\s+(di\s+vendita|richiesto|totale|finale))?|in\s+vendita\s+a|vendita\s+a|asking\s+price|price)\s*[:=]?\s*$/i.test(c.before.trim())?4:/\b(prezzo|price|vendita|affitto|sale|rent|venta|alquiler)\b[^€$£¥₽\d]{0,30}$/i.test(c.before)?2:0)-(/\b(da|a partire da|from|starting at)\s*$/i.test(c.before)?1:0)}));
 // Tetto e pavimento plausibilita per singolo annuncio, per valuta: una
 // pagina agenzia con "AED 500.000.000" non deve diventare il prezzo di una
 // scheda, e un valore al mq/al piede non deve diventare prezzo vendita
 // (live Dubai 2026-12-17: villa "Garden Homes Frond L" AED 10.853,
 // AED 22/mq, mentre la descrizione diceva 58,000,000).
 const CAP={EUR:1e8,USD:1.5e8,GBP:1e8,CHF:1e8,AED:2.5e8,JPY:2e10,RUB:1e10,COP:1e11};
 const FLOOR={EUR:10000,USD:20000,GBP:20000,CHF:20000,AED:100000,JPY:1000000,RUB:300000,COP:20000000};
 const plausible=cands.filter(c=>rent?(c.n>=50&&c.n<=100000):(c.n>=(FLOOR[c.currency]||10000)&&c.n<=(CAP[c.currency]||1e8)));
 plausible.sort((a,b)=>b.score-a.score||a.index-b.index);
 if(plausible[0])return{n:plausible[0].n,currency:plausible[0].currency,explicit:!!plausible[0].explicit};
 if(rent)return{n:0,currency:''};
 // Importo grande senza valuta accanto ("58,000,000 - Property Finder"):
 // vale solo se nel testo c'e una valuta di contesto e l'importo e da
 // prezzo vendita (separatori migliaia, sopra il pavimento di quella
 // valuta, non mq/locali/anno). Altrimenti prezzo assente, mai inventato.
 const ctxCur=(opts&&opts.currency)||currencyOf(s);
 if(!ctxCur)return{n:0,currency:''};
 const bare=[];const bre=/(?<![\d.,])(\d{1,3}(?:[.,'’]\d{3}){1,3})(?![\d.,])/g;let bm;
 while((bm=bre.exec(s))){
  const n=parseAmountToken(bm[1]);if(!n)continue;
  const before=s.slice(Math.max(0,bm.index-50),bm.index),after=s.slice(bm.index+bm[0].length,bm.index+bm[0].length+35);
  if(/^\s*(mq|m²|m2|sqm|sq\.?\s?ft|ft2|ft²|locali|camere|bedrooms?|bagni|bathrooms?|ospiti|guests)\b/i.test(after))continue;
  if(/^\s*(€|EUR|euro|\$|£|AED|USD)?\s*(\/|al|per|a)\s*(mese|mensil\w*|month|monthly|notte|night)\b/i.test(after))continue;
  if(/(mq|m²|sq\.?\s?ft|superficie|area|plot|locali|camere|bedrooms?|anno|year|telefono|phone|tel\.?|id|ref|codice)[^€$£¥₽\d]{0,20}$/i.test(before))continue;
  if(n<(FLOOR[ctxCur]||10000)||n>(CAP[ctxCur]||1e8))continue;
  bare.push({n,index:bm.index,score:/\b(prezzo|price|vendita|sale|venta|aed|eur|usd|dirham)\b[^€$£¥₽\d]{0,40}$/i.test(before)?2:0});
 }
 bare.sort((a,b)=>b.score-a.score||b.n-a.n);
 return bare[0]?{n:bare[0].n,currency:ctxCur}:{n:0,currency:''};
}
function priceNum(s,opts){return priceInfo(s,opts).n}
const CURSYM={EUR:'€',USD:'$',GBP:'£',CHF:'CHF',AED:'AED',JPY:'¥'};
const currencySymbol=cur=>CURSYM[cur]||cur||'';
const priceFmt=(n,cur)=>n?((cur?currencySymbol(cur)+' ':'')+Math.round(n).toLocaleString('it-IT')):'';
const groupNum=n=>String(Math.round(+n||0)).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
function priceStats(results,opts){
 opts=opts||{};const rows=(results||[]).filter(x=>x&&x.priceNum>0&&x.sqmNum>0&&(!opts.currency||x.currency===opts.currency));
 const vals=rows.map(x=>x.priceNum/x.sqmNum).filter(x=>x>300&&x<30000).sort((a,b)=>a-b);
 const prices=rows.map(x=>x.priceNum).sort((a,b)=>a-b);
 const pick=(a,q)=>a.length?a[Math.min(a.length-1,Math.floor(a.length*q))]:0;
 return {count:vals.length,medianEurMq:vals.length?Math.round(pick(vals,.5)):0,q1EurMq:vals.length?Math.round(pick(vals,.25)):0,q3EurMq:vals.length?Math.round(pick(vals,.75)):0,medianPrice:prices.length?Math.round(pick(prices,.5)):0,sources:[...new Set(rows.map(x=>x.source).filter(Boolean))],generatedAt:new Date().toISOString(),note:vals.length>=3?'Calcolato dagli annunci raccolti da OM, non dato ufficiale OMI.':'Comparabili insufficienti: OM non inventa prezzi.'};
}
// Superficie in mq: metrico diretto, imperiale convertito (1 ft2 = 0,092903 mq,
// es. Dubai "1,821 ft2" -> 169 mq). Numero intero con separatori, mai cifre
// parziali di un numero piu grande; balcone/terrazzo/giardino non sono la casa.
function sqmNum(s){
 s=String(s||'');
 const t=norm(s),rooms=roomsNum(s);
 // Sanita per tipologia (live Milano 2026-12-17: trilocale "3103 mq",
 // concatenazione "3" locali + "103 mq" negli highlights Exa): sopra il
 // tetto si riparsa la coda plausibile o si scarta, mai il valore assurdo.
 const large=/\b(villa|casale|rustico|terreno|capannone|magazzino|warehouse|mansion|castello|palazzo|hotel|resort|commerciale|ufficio|office|negozio|retail|industrial\w*)\b/.test(t);
 const cap=large?5000:/mono[\s-]?locale|studio apartment/.test(t)?180:/bi[\s-]?locale/.test(t)?350:/tri[\s-]?locale/.test(t)?600:/quadri[\s-]?locale/.test(t)?900
  :rooms?(rooms<=2?400:rooms*220):/\b(appartamento|apartment|flat|condo|penthouse|attico|townhouse|duplex)\b/.test(t)?1200:2500;
 const re=/(?<![\d.,])(\d{1,3}(?:[.,\s]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*(m²|m2|mq|sqm|sq\.?\s?m|square\s?(?:metres|meters)|ft²|ft2|sqft|sq\.?\s?ft|square\s?feet)(?![a-z])/gi;
 const vals=[];let m;while((m=re.exec(s))){
  const before=s.slice(Math.max(0,m.index-35),m.index),after=s.slice(m.index+m[0].length,m.index+m[0].length+25);
  if(/(balcon\w*|terrazz\w*|terrace|giardino|garden)(\s+(area|di|of))?\s*[:=]?\s*$/i.test(before))continue;
  const imperial=/^(ft|sqft|sq\.?\s?ft|square\s?feet)/i.test(m[2]);
  let n=parseAmountToken(m[1]);if(!n)continue;
  // Token con spazio ("1 337 mq", "3 103 mq"): negli highlights concatenati
  // la testa e quasi sempre un altro campo (locali/bagni/civico) e la coda
  // e la superficie vera (live Milano: villa 337 mq mostrata 1337, negozio
  // 118 mq mostrato 1118). Vale il valore intero solo con etichetta
  // superficie/area subito prima del token.
  if(!imperial&&/\s/.test(m[1].trim())&&!/(superficie|area|sqm|mq)\s*[:=]?\s*$/i.test(before)){
   const parts=m[1].trim().split(/\s+/),tail=parseAmountToken(parts[parts.length-1]);
   if(tail>=10&&tail<=cap){vals.push(Math.round(tail));continue}
  }
  if(imperial)n*=0.092903;
  n=Math.round(n);
  if(n<10||n>5000){
   // "12 337 mq" e simili: coda plausibile o candidato scartato.
   if(!imperial){const parts=m[1].trim().split(/\s+/);if(parts.length>1){const tail=parseAmountToken(parts[parts.length-1]);if(tail>=20&&tail<=cap)vals.push(Math.round(tail))}}
   continue;
  }
  if(n<=cap){vals.push(n);continue}
  // Concatenazione senza spazio: "3103 mq" -> 103 mq, solo se la testa e
  // il numero di locali noto e la coda e plausibile per la tipologia.
  if(!imperial&&rooms){
   const digits=m[1].replace(/[^\d]/g,'');
   if(digits.startsWith(String(rooms))&&digits.length>String(rooms).length){
    const tail=parseInt(digits.slice(String(rooms).length),10);
    if(tail>=20&&tail<=cap)vals.push(tail);
   }
  }
 }
 if(!vals.length)return 0;
 // Menzioni in conflitto da concatenazione ("1337 mq" e "337 mq" nello
 // stesso testo): vince la coda, non il numero fuso. Altrimenti la prima
 // menzione plausibile (di solito la superficie principale).
 for(const v of vals)for(const w of vals)if(v!==w&&String(v).endsWith(String(w))&&String(v).length>String(w).length)return w;
 return vals[0];
}
function roomsInfo(s){
 s=norm(s);
 // Vani decimali espliciti ("3,5 vani", live Milano via Monte di Pieta):
 // sono il dato principale nel titolo; un "5 locali" da campi concatenati
 // nella descrizione non deve vincerli. roomsNum resta 3.5 per i filtri.
 const dv=s.match(/\b(\d{1,2})[,.](5)\s*(vani|locali|stanze)\b/);
 if(dv){const n=parseInt(dv[1],10)+0.5;if(n>=1.5&&n<=20.5)return{n,label:String(n).replace('.',',')+' vani'}}
 const iv=s.match(/\b(\d{1,2})\s+vani\b/);
 if(iv&&iv.index<120){const n=parseInt(iv[1],10);if(n>=1&&n<=20)return{n,label:n+' vani'}}
 // Tipologia nominata (anche "tri-locale"): conta la PRIMA menzione, di
 // solito nel titolo. Prima vinceva sempre "monolocale" ovunque fosse nel
 // testo, anche in una dependance citata in descrizione (live Milano:
 // trilocale/villa mostrati "1 locali").
 const named=[];const nre=/\b(mono|bi|tri|quadri)[\s-]?local[ei]\b|\bstudio apartment\b/g;let m;
 while((m=nre.exec(s)))named.push({n:m[1]?{mono:1,bi:2,tri:3,quadri:4}[m[1]]:1,index:m.index});
 // Valori espliciti "N locali/camere" e formato etichetta "locali: N",
 // anche in lettere (due/tre/quattro... locali).
 const wordNum={uno:1,una:1,due:2,tre:3,quattro:4,cinque:5,sei:6,sette:7,otto:8,nove:9,dieci:10};
 const expl=[];const ere=/\b(\d{1,2}|uno|una|due|tre|quattro|cinque|sei|sette|otto|nove|dieci)\s?(locali|camere|bedrooms?|beds?|stanze|habitaciones|quartos|zimmer|pieces|pièces)\b|\b(locali|camere|bedrooms?|stanze)\s*[:=]\s*(\d{1,2})\b/g;
 while((m=ere.exec(s))){const n=m[4]?parseInt(m[4],10):(wordNum[m[1]]||parseInt(m[1],10));if(n>=1&&n<=20)expl.push({n,index:m.index})}
 const distinct=a=>[...new Set(a.map(x=>x.n))];
 const namedVals=distinct(named),explVals=distinct(expl);
 // Accordo tra tipologia ed esplicito: dato certo.
 const agree=namedVals.find(n=>explVals.includes(n));
 if(agree)return{n:agree,label:agree+' locali'};
 if(named.length&&!expl.length)return namedVals.length===1?{n:named[0].n,label:named[0].n+' locali'}:{n:0,label:''};
 if(expl.length&&!named.length){
  if(explVals.length===1)return{n:explVals[0],label:explVals[0]+' locali'};
  // Espliciti in conflitto ("1 locali ... 7 locali", concatenazione campi):
  // dato dubbio = assente, mai il primo numero capitato.
  return{n:0,label:''};
 }
 if(named.length&&expl.length){
  // Conflitto tipologia/esplicito: vince la tipologia se e nel titolo
  // (inizio testo, dove "all" mette il titolo per primo); altrimenti
  // l'esplicito solo se univoco, senno assente.
  if(expl[0].index<named[0].index)return explVals.length===1?{n:explVals[0],label:explVals[0]+' locali'}:{n:0,label:''};
  if(named[0].index<90)return{n:named[0].n,label:named[0].n+' locali'};
  return explVals.length===1?{n:explVals[0],label:explVals[0]+' locali'}:{n:0,label:''};
 }
 return{n:0,label:''};
}
function roomsNum(s){return roomsInfo(s).n}
// --- Pulizia testi schede esterne (audit Milano 2026-12-17) ---
// Gli highlights dei portali arrivano grezzi: suffissi del portale, "Vedi
// mappa", rate mensili in vendita, telefoni agenzia, cancelletti,
// ripetizioni e frasi troncate. Pulizia conservativa: si tolgono solo
// residui riconoscibili, mai informazioni utili (via, zona, caratteristiche)
// e non si inventa testo.
function stripPhones(t){
 return t
  .replace(/\b(?:tel(?:efono)?|cell(?:ulare)?|phone|whatsapp)\s*[:.]?\s*(?:\+?\d[\d\s./-]{6,}\d)/gi,' ')
  .replace(/(?:\+39|0039)[\s.-]?(?:3\d{2}|0\d{1,3})[\s.-]?\d{3,4}[\s.-]?\d{3,4}\b/g,' ')
  .replace(/\b3\d{2}[\s.-]\d{3}[\s.-]\d{4}\b/g,' ')
  .replace(/\b0\d{1,3}[\s.-]\d{6,8}\b/g,' ');
}
const PORTAL_SUFFIX=/\s*[-|–—]\s*(idealista(\.it|\.com)?(\s*,\s*n\.?\s*1\s+in\s+italia)?|casa\.it|immobiliare\.it|wikicasa\.it|trovacasa\.it|tecnocasa\.it|gabetti\.it|ioaffitto\.it|rightmove(\.co\.uk)?|zoopla(\.co\.uk)?|zillow(\.com)?|realtor\.com|fotocasa\.es|bayut(\.com|\.ae)?|propertyfinder(\.ae|\.qa|\.eg)?|dubizzle\.com)\b.*$/i;
function cleanCommon(t,opts){
 opts=opts||{};t=dec(t||'');
 t=t.replace(/#(\w)/g,'$1').replace(/#/g,' ');
 t=stripPhones(t);
 t=t.replace(/\bno\s+number\b/gi,' ');
 // Parola spezzata dallo scraping vistocasa (live 8df950d: "80 risultat i
 // Vendita / Affitto…"): ricomponi, anche se la scheda resta altrove.
 t=t.replace(/\brisultat\s+i\b/gi,m=>/^[A-ZÀ-Ö]/.test(m)?'Risultati':'risultati');
 t=t.replace(/\bvendita\s*\/\s*affitto\b/gi,'Vendita/Affitto').replace(/\baffitto\s*\/\s*vendita\b/gi,'Affitto/Vendita');
 t=t.replace(/\bvedi\s+(mappa|foto|annuncio|dettagli|planimetria)\b/gi,' ');
 t=t.replace(/\b(contatta\s+(l['’])?agenzia|richiedi\s+informazioni|mostra\s+(il\s+)?numero|chiama\s+ora)\b/gi,' ');
 t=t.replace(/servizio\s+erogato\s+tra[^.]*\.?/gi,' ');
 if(!opts.rent){
  // Rata mensile in una vendita ("tua da 724 €/mese", titolo ioaffitto
  // "1'100'000EUR/mese"): non e il prezzo, via dal testo pubblico.
  t=t.replace(/\b(?:tua|tuo|a\s+partire\s+da|da)?\s*(?:€|EUR)?\s?\d{1,3}(?:[.'’]\d{3})*(?:[.,]\d{1,2})?\s?(?:€|EUR)?\s*\/\s*mese\b/gi,' ');
  t=t.replace(/\brata\s+(?:mutuo\s+)?(?:da\s+)?(?:€|EUR)?\s?\d[\d.'’]*(?:[.,]\d{1,2})?\s?(?:€|EUR)?(?:\s*\/\s*mese)?/gi,' ');
 }
 // Pulizia profonda residui live Milano: UI portali, parole incollate,
 // frammenti rata, codici agenzia. Solo pattern riconoscibili.
 t=t.replace(/\b(\d+(?:[.,]\d+)?)\s*m\s+2\b/g,'$1 mq').replace(/\b(\d+(?:[.,]\d+)?)\s*m2\b/g,'$1 mq');
 t=t.replace(/\bnota\s*inserisci\s+una\s+nota[^.]*\.?/gi,' ');
 t=t.replace(/\binserisci\s+una\s+nota[^.]*\.?/gi,' ');
 t=t.replace(/\bcalcola\s*richiedi\s+il\s+mutuo[^.]*\.?/gi,' ');
 t=t.replace(/\bconfronta\s+e\s+richiedi\s+il\s+mutuo[^.]*\.?/gi,' ');
 t=t.replace(/\bmutuo\s+confronta\s+le\s+offerte[^.]*\.?/gi,' ');
 t=t.replace(/\bcalcola\s+la\s+tua\s+rata[^.]*\.?/gi,' ');
 t=t.replace(/\btim\s+wifi\s+casa[^.]*\.?/gi,' ');
 t=t.replace(/\bscopri\s+qui\b/gi,' ');
 t=t.replace(/\bdescrizione\s+dell['’]inserzionista\b/gi,' ');
 t=t.replace(/\bnota\s*annuncio\s+aggiornato\s+il\s+\d{2}\/\d{2}\/\d{4}/gi,' ');
 t=t.replace(/\bannuncio\s+aggiornato\s+il\s+\d{2}\/\d{2}\/\d{4}/gi,' ');
 t=t.replace(/\brif(?:erimento)?\.?\s*(?:annuncio)?\s*[:#]?\s*[A-Z0-9][A-Z0-9-]{2,}\b/gi,' ');
 t=t.replace(/\bpubblicato\s+da\b[^.,;]*/gi,' ');
 t=t.replace(/\bchiama\s+(?:ora\s+)?(?:\+?\d[\d\s./-]{6,}\d)?/gi,' ');
 t=t.replace(/\bcodice\s+(?:annuncio\s*)?[:#]?\s*[A-Z0-9-]*\b/gi,' ');
 // Codici agenzia isolati (TDUL-1877, PAL3NV, 13549463, 37200944-v.leMonza...)
 t=t.replace(/\b\d{7,}(?:-[A-Za-z][^\s]*)?\b/g,' ');
 t=t.replace(/\b[A-Z]{2,}-\d{3,}\b/g,' ');
 t=t.replace(/\b(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{5,}\b/g,' ');
 // Frammento rata casa.it: "€ 668.000 tua", inizio "e € 1.550.000 tua"
 t=t.replace(/(€|EUR)\s?(\d[\d.]*)(\s+)tua\b/gi,'$1 $2');
 t=t.replace(/^e\s+(?=(?:€|EUR)\s?\d)/i,'');
 t=t.replace(/\btua\s+da\b/gi,' ');
 // Parole incollate città/zona+via: MilanoCascina, PomiVia, SarpiVia
 t=t.replace(/([a-zàèéìòù])(Via|Viale|Corso|Piazza|Strada|Lungomare)\b/g,'$1 $2');
 if(opts.city)t=t.replace(new RegExp('\\b'+String(opts.city).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?=[A-ZÀ-Ö])','g'),opts.city+' ');
 t=t.replace(/\bPOSIZIONE\s*:/g,'Posizione:');
 // Vie minuscole: capitalizza nome dopo via/viale/corso/piazza (solo iniziale)
 t=t.replace(/\b(via|viale|corso|piazza|strada|lungomare)\s+([a-zàèéìòù])/g,(m,a,b)=>a+' '+b.toUpperCase());
 // Residui scraping Fase2: menu Tour/Foto/Planimetria, Agenzie/Pubblica,
 // contatori foto e sequenze di soli numeri (campi concatenati).
 // Menu scheda portale "Tour Foto Street View" e varianti: boilerplate,
 // non dichiara che tour/visita esistano davvero per quell'annuncio.
 t=t.replace(/\b(?:tour(?:\s+virtuale)?|foto|street\s*view|google\s+street\s*view|planimetria|video|mappa|galleria|gallery)(?:\s*[-|/·,]?\s*(?:tour(?:\s+virtuale)?|foto|street\s*view|google\s+street\s*view|planimetria|video|mappa|galleria|gallery)){1,}\b/gi,' ');
 t=t.replace(/\b(?:street\s*view|google\s+street\s*view)\b/gi,' ');
 t=t.replace(/\b(?:virtual\s+tour|tour\s+virtuale|tour|foto|planimetria|floor\s*plan|gallery|galleria)(?:\s*(?:[-|/·]\s*)?(?:virtual\s+tour|tour\s+virtuale|tour|foto|planimetria|floor\s*plan|gallery|galleria|video|mappa)){1,}\b/gi,' ');
 t=t.replace(/\bagenzie\s*[-|/·]?\s*pubblica\s+annuncio\b/gi,' ');
 t=t.replace(/\bpubblica\s+(?:il\s+tuo\s+)?annuncio\b/gi,' ');
 t=t.replace(/\b\d{1,3}\s*\/\s*\d{1,3}\s*(?:foto|photo|immagini)?\b/gi,' ');
 t=t.replace(/(?:\b\d{1,4}\b[\s,;|]+){4,}\b\d{1,4}\b/g,' ');
 t=t.replace(/\b(\d+(?:[.,]\d+)?)\s*mq\b/gi,'$1 mq');
 // Suffisso portale a fine titolo/frase e segmenti " - idealista, N.1..."
 t=t.replace(PORTAL_SUFFIX,' ');
 t=t.replace(/\s*[-|–—]\s*(idealista|casa\.it|immobiliare\.it|wikicasa\.it|trovacasa\.it)\b[^.|]*/gi,' ');
 t=t.replace(/\s+/g,' ').replace(/(\s*,\s*){2,}/g,', ').replace(/\s+([,.;:!?])/g,'$1').replace(/,\s*\./g,'.').replace(/([|–—-])\s*([|–—-])/g,'$1').trim();
 t=t.replace(/^[-|–—,.;:\s]+|[-|–—\s]+$/g,'').trim();
 return t;
}
function dedupeText(t){
 t=t.replace(/\b(\p{L}{3,})\s+\1\b/giu,'$1');
 const seen=new Set(),out=[];
 for(const part of t.split(/(?<=[.!?])\s+|\s*[|]\s*/)){
  const k=norm(part).replace(/[^a-z0-9 ]/g,'').replace(/\s+/g,' ').trim();
  if(k.length>14){
   // Segmento contenuto in uno già visto o che lo contiene: duplicato.
   let dup=false;
   for(const prev of seen){if(prev.includes(k)||k.includes(prev)){dup=true;break}}
   if(dup)continue;seen.add(k);
  }
  if(part.trim())out.push(part.trim());
 }
 return out.join(' ').replace(/\s+/g,' ').trim();
}
function stripDuplicateLead(t,opts){
 // Testa descrizione = titolo+indirizzo+prezzo ripetuti dagli highlights:
 // rimuovi segmenti iniziali che ripetono titolo o sono solo prezzo/dati.
 opts=opts||{};
 const titleK=norm(opts.title||'').replace(/[^a-z0-9 ]/g,'').trim();
 let parts=t.split(/(?<=[.!?])\s+/);
 parts=parts.filter((part,i)=>{
  const k=norm(part).replace(/[^a-z0-9 ]/g,'').replace(/\s+/g,' ').trim();
  if(i<3&&titleK.length>15&&(titleK.includes(k)&&k.length>14||k.startsWith(titleK.slice(0,50))))return false;
  if(i<3&&opts.priceNum&&part.replace(/(\d)\.(\d{3})\b/g,'$1$2').replace(/[^0-9]/g,' ').split(/\s+/).includes(String(Math.round(opts.priceNum)))&&part.length<170)return false;
  return true;
 });
 return parts.join(' ');
}
function cleanListingTitle(title,opts){
 let t=cleanCommon(title,opts);
 // Suffissi portale senza punto/spaziatura regolare e code generiche.
 t=t.replace(/\s*[-|–—·]\s*(?:wikicasa|trovacasa|idealista|casa|immobiliare|tecnocasa|gabetti|ioaffitto)(?:\s*\.\s*it)?\b.*$/i,' ');
 t=t.replace(/\s*[-|–—·]\s*(?:case\s+in\s+vendita|case\s+in\s+affitto|annunci\s+immobiliari|case|immobili)\s*$/i,' ');
 // Titoli inglesi frequenti dei portali: traduzione conservativa dei termini noti.
 const en=[[/\bfor sale\b/gi,'in vendita'],[/\bsale\b/gi,'Vendita'],[/\bfor rent\b/gi,'in affitto'],[/\brent\b/gi,'Affitto'],[/\bapartment\b/gi,'Appartamento'],[/\bflat\b/gi,'Appartamento'],[/\bhouse\b/gi,'Casa'],[/\b(\d+)\s*-?\s*room\b/gi,'$1 locali'],[/\bbedrooms?\b/gi,'camere'],[/\bbathrooms?\b/gi,'bagni'],[/\bgood condition\b/gi,'buono stato'],[/\bexcellent condition\b/gi,'ottimo stato'],[/\bto be renovated\b/gi,'da ristrutturare'],[/\bground floor\b/gi,'piano terra'],[/\bfirst floor\b/gi,'primo piano'],[/\bsecond floor\b/gi,'secondo piano'],[/\bthird floor\b/gi,'terzo piano'],[/\bfourth floor\b/gi,'quarto piano'],[/\bfifth floor\b/gi,'quinto piano'],[/\bwith balcony\b/gi,'con balcone'],[/\bwith terrace\b/gi,'con terrazzo'],[/\bwith garden\b/gi,'con giardino'],[/\bparking space\b/gi,'posto auto'],[/\bMilan\b/g,'Milano'],[/\bRome\b/g,'Roma'],[/\bNaples\b/g,'Napoli'],[/\bTurin\b/g,'Torino'],[/\bref\.?\s*\d*\b/gi,'']];
 for(const [re,rep] of en)t=t.replace(re,rep);
 t=dedupeText(t).replace(/\s+/g,' ').trim();
 // Titolo troncato dalla fonte con ellissi: via l'ultima parola spezzata.
 if(/(?:…|\.\.\.)$/.test(t)){
  t=t.replace(/(?:…|\.\.\.)$/,'').trim();
  const parts=t.split(/\s+/);
  if(parts.length>3)t=parts.slice(0,-1).join(' ')+' …';
 }
 return t.replace(/,\s*\./g,'.').replace(/\s+([,.;:!?])/g,'$1').replace(/^[-|–—,.;:\s]+|[-|–—\s]+$/g,'').trim();
}
function cleanListingText(text,opts){
 opts=opts||{};
 let t=cleanCommon(text,opts);
 // Titolo ripetuto in testa alla descrizione: via, resta il resto.
 if(opts.title){
  const tt=norm(opts.title);
  if(tt.length>15&&norm(t).startsWith(tt.slice(0,60)))t=t.slice(Math.min(t.length,opts.title.length)).replace(/^[-|–—:.,\s]+/,'');
 }
 t=stripDuplicateLead(t,opts);
 t=dedupeText(t);
 // Frammento troncato a fine testo ("... una s", "... ristr"): via
 // l'ultima parola incompleta riconoscibile, con ellissi onesta.
 if(t&&!/…$/.test(t)){
  const m=t.match(/\s(\p{L}{1,2}|ristr|commerci|appartament|bilocal|trilocal|quadrat|superfic|caratterist)$/iu);
  if(m&&!/[.!?]$/.test(t))t=t.slice(0,t.length-m[0].length).trim()+'…';
 }
 return t.replace(/\s+/g,' ').trim();
}
function truncateClean(t,max){
 t=String(t||'');if(t.length<=max)return t;
 let cut=t.slice(0,max);
 const sp=cut.lastIndexOf(' ');
 if(sp>max*0.6)cut=cut.slice(0,sp);
 return cut.replace(/[-|–—,.;:\s]+$/,'')+'…';
}
// --- Foto reale: mai inventata, mai logo/placeholder del portale ---
function cleanImageRaw(u){
 return String(u||'').trim()
  .replace(/\\\//g,'/').replace(/\\u002f/gi,'/').replace(/\\u0026/gi,'&')
  .replace(/&amp;/g,'&').replace(/^url\((.*)\)$/i,'$1')
  .replace(/^["']|["']$/g,'').trim();
}
function validImageUrl(u,base){
 if(!u||typeof u!=='string')return'';
 u=cleanImageRaw(u);
 if(!u||/^data:/i.test(u))return'';
 try{u=new URL(u,base||undefined).href}catch(e){return''}
 if(!/^https?:\/\//i.test(u))return'';
 if(/logo|footer|icon|sprite|avatar|placeholder|no[-_]?image|no[-_]?photo|blank|pixel|favicon|banner|advert|cookie/i.test(u))return'';
 if(/\.svg(?:[?#]|$)/i.test(u))return'';
 return u;
}
function pickImageUrl(v,base){
 if(!v)return'';
 if(Array.isArray(v)){for(const x of v){const u=pickImageUrl(x,base);if(u)return u}return''}
 if(typeof v==='object'){
  for(const k of ['url','src','href','contentUrl','image','imageUrl','image_url','photo','photoUrl','foto','thumbnail','thumbnailUrl','original','large','medium','full','dataSrc','data-src']){
   const u=pickImageUrl(v[k],base);if(u)return u;
  }
  return'';
 }
 const raw=cleanImageRaw(v);
 // Valore srcset passato come stringa: scegli la variante più larga.
 if(/\s\d+w\b|\s\d+(?:\.\d+)?x\b/.test(raw)&&raw.includes(',')){
  const parts=raw.split(',').map(p=>{const b=p.trim().split(/\s+/);const w=parseInt((b[1]||'').replace(/\D/g,''),10)||0;return{u:validImageUrl(dec(b[0]||''),base),w}}).filter(x=>x.u);
  parts.sort((a,b)=>b.w-a.w);return parts[0]?parts[0].u:'';
 }
 return validImageUrl(raw,base);
}
function extractPageImage(html,base){
 const h=String(html||'');
 const metas=[...h.matchAll(/<meta[^>]+>/gi)].map(m=>m[0]);
 const attrVal=(tag,name)=>{const m=tag.match(new RegExp(name+'\\s*=\\s*["\']([^"\']+)["\']','i'))||tag.match(new RegExp(name+'\\s*=\\s*([^\\s>]+)','i'));return m?dec(m[1]):''};
 for(const key of ['og:image:secure_url','og:image','twitter:image:src','twitter:image','image','thumbnail']){
  const tag=metas.find(x=>new RegExp('(?:property|name|itemprop)\\s*=\\s*["\']'+key.replace(/:/g,'\\:')+'["\']','i').test(x));
  const u=tag?validImageUrl(attrVal(tag,'content'),base):'';
  if(u)return u;
 }
 // <link rel="image_src" href="..."> / preload as=image
 for(const m of h.matchAll(/<link[^>]+>/gi)){
  const tag=m[0];
  if(/rel\s*=\s*["'][^"']*image_src/i.test(tag)||(/rel\s*=\s*["'][^"']*preload/i.test(tag)&&/as\s*=\s*["']image["']/i.test(tag))){
   const u=validImageUrl(attrVal(tag,'href'),base);if(u)return u;
  }
 }
 // JSON-LD / JSON incorporato (trovacasa e simili): chiavi foto comuni,
 // stringa, array, oggetto {url}, URL con slash escapati https:\/\/
 for(const m of h.matchAll(/"(?:image|images|photo|photos|foto|imageUrl|image_url|photoUrl|thumbnailUrl|contentUrl|ogImage)"\s*:\s*(?:"([^"]+)"|\[\s*"([^"]+)"|\[\s*\{\s*"(?:url|src)"\s*:\s*"([^"]+)"|\{\s*"(?:url|src)"\s*:\s*"([^"]+)")/gi)){
  const u=validImageUrl(dec(m[1]||m[2]||m[3]||m[4]||''),base);if(u)return u;
 }
 // Candidati da attributi lazy-load/srcset, background CSS e URL foto
 // incorporati in script JSON. Mai inventata: solo URL presenti in pagina,
 // scartati logo/placeholder/icone; preferite foto annuncio grandi.
 const cands=new Map();
 const addCand=(raw,width)=>{
  const u=validImageUrl(dec(cleanImageRaw(raw)),base);
  if(!u)return;
  const raster=/\.(?:jpg|jpeg|png|webp|avif)(?:[?#]|$)/i.test(u);
  const photoPath=/foto|photo|immobil|listing|annuncio|gallery|media|upload|images?\//i.test(u);
  if(!raster&&!photoPath)return;
  const prev=cands.get(u)||0;
  cands.set(u,Math.max(prev,width||0));
 };
 for(const m of h.matchAll(/(?:srcset|data-srcset|data-src|data-lazy-src|data-original|data-image|data-photo|data-bg|data-background|data-lazy|src)\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi)){
  const val=m[1]||m[2]||m[3]||'';
  for(const part of val.split(',')){
   const bits=part.trim().split(/\s+/);
   const width=parseInt(((bits[1]||'').match(/^(\d+)w$/)||[])[1],10)||0;
   addCand(bits[0],width);
  }
 }
 for(const m of h.matchAll(/background(?:-image)?\s*:\s*url\(([^)]+)\)/gi))addCand(m[1],0);
 for(const m of h.matchAll(/https?:\\?\/\\?\/[^\s"'<>\\]+/gi))addCand(m[0].replace(/[),.;]+$/,''),0);
 for(const m of h.matchAll(/["'](\/(?:foto|photo|immobil|media|upload|images?|gallery)[^"']+)["']/gi))addCand(m[1],0);
 let baseHost='';try{baseHost=new URL(base).hostname.toLowerCase()}catch(e){}
 const score=([u,width])=>{
  let s=0;
  if(/foto|photo|immobil|listing|annuncio|gallery/i.test(u))s+=4;
  if(/media|upload|images?\//i.test(u))s+=2;
  if(/1[0-9]{3}x[0-9]{3,4}|1200|1024|800x|large|big|full/i.test(u))s+=3;
  if(width>=800)s+=3;else if(width>=400)s+=1;
  if(/thumb|thumbnail|small|[-_/](?:50|75|100|150|200)x(?:50|75|100|150|200)\b/i.test(u))s-=3;
  if(/\/assets?\//i.test(u))s-=2;
  try{const host=new URL(u).hostname.toLowerCase();
   if(baseHost&&host===baseHost)s+=1;
   if(/trovacasa/.test(baseHost)&&/trovacasa|static|cdn|media|foto|images?/.test(host))s+=2;
  }catch(e){}
  return s+Math.min(2,u.length/160);
 };
 const sorted=[...cands.entries()].sort((a,b)=>score(b)-score(a));
 return sorted[0]?sorted[0][0]:'';
}
// --- Tipo scheda: commerciale separato dai residenziali ---
function listingKind(title,desc,url){
 const t=norm(title||''),all=norm((title||'')+' '+(desc||'')+' '+(url||''));
 const commercial=/\b(negozio|locale commerciale|locali commerciali|ufficio|uffici|capannone|magazzino|commerciale|industriale|retail|office|warehouse|showroom|laboratorio artigianale)\b/.test(t)
  ||/\/(negozi|uffici|commerciale|industriale|capannoni|magazzini)\//.test(all);
 const residential=/\b(appartamento|bilocale|trilocale|quadrilocale|monolocale|attico|villa|villetta|loft|apartment|flat|penthouse|townhouse|duplex|studio|house|home|condo)\b/.test(t);
 if(commercial&&!residential)return'commerciale';
 if(residential)return'residenziale';
 return'';
}
function rankSearchResults(results,type){
 const wanted=norm(type||'');
 const commercialWanted=/commercial|industri/.test(wanted);
 const score=r=>((r.zoneMatched?3:0)+(r.image?2:0)+(r.priceNum?2:0)+(r.sqmNum?1:0)+(r.roomsNum?1:0)
  +(r.kind==='commerciale'?(commercialWanted?4:-6):0));
 return [...(results||[])].sort((a,b)=>score(b)-score(a));
}

// --- Fase 1: dati presenti, mappa onesta, filtri su testo reale ---
function bathsNum(s){const m=norm(s).match(/\b(\d{1,2})\s*(bagni|bagno|bathrooms?|baths?)\b|\b(bagni|bathrooms?)\s*[:=]\s*(\d{1,2})\b/);const n=m?parseInt(m[1]||m[3],10):0;return n>=1&&n<=20?n:0}
function floorNum(s){const t=norm(s);if(/\bpiano\s+terra\b|\bground floor\b/.test(t))return 0;const m=t.match(/\b(\d{1,2})\s*(?:°|º)?\s*piano\b|\bpiano\s*[:=]?\s*(\d{1,2})\b|\b(primo|secondo|terzo|quarto|quinto|sesto|settimo|ottavo|nono|decimo)\s+piano\b/);if(!m)return null;const words={primo:1,secondo:2,terzo:3,quarto:4,quinto:5,sesto:6,settimo:7,ottavo:8,nono:9,decimo:10};const n=m[3]?words[m[3]]:parseInt(m[1]||m[2],10);return Number.isFinite(n)&&n>=0&&n<=60?n:null}
const FEATURE_RE={ascensore:/ascensore|elevator|lift/i,balcone:/balcone|balcony/i,terrazzo:/terrazzo|terrace/i,giardino:/giardino|garden/i,box:/\bbox\b|posto auto|garage|parking/i,arredato:/arredat|furnished/i,cantina:/cantina|cellar/i,climatizzazione:/climatizz|aria condizionata|air conditioning/i};
function filterSearchResults(results,f){
 f=f||{};let res=[...(results||[])];
 if(f.feature&&FEATURE_RE[f.feature])res=res.filter(x=>FEATURE_RE[f.feature].test((x.title||'')+' '+(x.description||'')));
 if(f.bathsMin)res=res.filter(x=>(x.bathsNum||bathsNum((x.title||'')+' '+(x.description||'')))>=f.bathsMin);
 if(f.floor==='terra')res=res.filter(x=>(x.floorNum!=null?x.floorNum:floorNum((x.title||'')+' '+(x.description||'')))===0);
 if(f.floor==='alto')res=res.filter(x=>{const n=x.floorNum!=null?x.floorNum:floorNum((x.title||'')+' '+(x.description||''));return n!=null&&n>=3});
 return res;
}
function haversineKm(a,b){if(!a||!b||a.lat==null||b.lat==null)return null;const R=6371,dLat=(b.lat-a.lat)*Math.PI/180,dLng=(b.lng-a.lng)*Math.PI/180;const h=Math.sin(dLat/2)**2+Math.cos(a.lat*Math.PI/180)*Math.cos(b.lat*Math.PI/180)*Math.sin(dLng/2)**2;return 2*R*Math.asin(Math.sqrt(h))}
function listingsInArea(results,center,radiusKm){
 const inside=[],unknown=[];
 for(const x of results||[]){
  if(x.lat==null||x.lng==null){unknown.push(x);continue}
  const d=haversineKm(center,{lat:x.lat,lng:x.lng});
  if(d!=null&&d<=radiusKm)inside.push({...x,distanceKm:Math.round(d*10)/10});
 }
 return {inside,unknown};
}
function extractGeo(html){
 const h=String(html||'');
 let m=h.match(/"geo"\s*:\s*\{[^}]*"latitude"\s*:\s*"?(-?\d+(?:\.\d+)?)"?[^}]*"longitude"\s*:\s*"?(-?\d+(?:\.\d+)?)"?/i)
   ||h.match(/"latitude"\s*:\s*"?(-?\d+(?:\.\d+)?)"?\s*,\s*"longitude"\s*:\s*"?(-?\d+(?:\.\d+)?)"?/i);
 if(!m)return{lat:null,lng:null};
 const lat=parseFloat(m[1]),lng=parseFloat(m[2]);
 return Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180&&(lat||lng)?{lat,lng}:{lat:null,lng:null};
}

const BAD=/(\/news|\/blog|\/valutazione|\/agenzia\b|vendita-case\/|vendita\/residenziale|\/categorie|[?&]pag=|property-for-sale|realestateandhomes-search|\/prezzi\b|guida|come acquistare|investire a|comprare casa a|piu costoso|area guide|\/agent\b|real estate agent|\/s\/properties|apartments for sale in|homes for sale in|properties for sale in|case in vendita a|appartamenti in vendita a|immobili in vendita a|in vendita a [a-z]+ -|for sale in [a-z]+ -|appartamenti costosi|servizi immobiliari|agenzia immobiliare|annunci immobiliari \||real estate for sale in|property for sale in|casas en venta en|inmuebles en venta en|imoveis a venda em|immobilier a vendre a|immobilien in .* kaufen)/i;
// Pagine categoria/lista dei portali (live Milano: "Quadrilocali in vendita
// a Milano", "Monolocali...", "Appartamenti in vendita a Milano" da Exa):
// mai schede singole, anche se la descrizione cita mq/locali/prezzi medi.
// Normalizzazione anti-scraping per i pattern aggregato: parole spezzate
// ("risultat i", live 8df950d vistocasa) e slash spaziato ("Vendita /
// Affitto") devono matchare come le forme intere. Solo parole note, mai
// fusione generica di token (rischierebbe di creare falsi aggregati).
function normCategoryText(s){
 return norm(s)
  .replace(/\brisultat\s+i\b/g,'risultati')
  .replace(/\bvendit\s+a\b/g,'vendita').replace(/\baffitt\s+o\b/g,'affitto')
  .replace(/\b(vendita|affitto)\s*\/\s*(vendita|affitto)\b/g,'$1/$2')
  .replace(/\s+/g,' ').trim();
}
function isCategoryPage(x,city){
 let u=null;try{u=new URL(x.url)}catch(e){}
 const path=u?norm(u.pathname):norm(x.url||'');
 const title=normCategoryText(x.title||'').replace(/\s*[-|]\s*(immobiliare\.it|idealista(\.it|\.com)?|casa\.it|wikicasa\.it|tecnocasa\.it|gabetti\.it|rightmove|zoopla|zillow|realtor\.com|fotocasa|bayut|propertyfinder).*$/,'').trim();
 const singleUrl=/\/(annunci|annuncio|immobile|listing|listings|inmueble|imovel|objekt|expose|homedetails|properties|property)\/[^/]*\d{4,}/.test(path)||/\/\d{6,}(\/|$|\.html)/.test(path)||/details-\d{4,}/.test(path);
 const hasAddress=/\b(via|corso|viale|piazza|strada|lungomare|contrada|street|road|avenue|calle|carrera|avenida|rua|strasse|platz)\b\s+[a-z]/.test(title);
 const desc=normCategoryText(x.description||'');
 // Aggregato vistocasa residuo live f312111/8df950d: titolo solo
 // "Molfetta", descrizione "80 risultat i Vendita / Affitto Molfetta
 // Centro Ponente - Appartamento 2 vani 60 mq…" (parola spezzata e slash
 // spaziato, normalizzati sopra; dopo il pattern può seguire un singolo
 // estratto dalla lista, resta aggregato). Il pattern può stare ovunque
 // nella descrizione (highlights concatenati), non solo nei primi 160
 // caratteri. Singolo vero con tipologia/indirizzo nel titolo resta anche
 // se la descrizione cita genericamente risultati.
 const cityNorm=norm(city||'');
 const singleSignals=hasAddress
  ||/\b(mono|bi|tri|quadri)[\s-]?local[ei]\b|\b(appartamento|villa|villetta|attico|loft|negozio|ufficio|capannone|terreno|box|apartment|flat|penthouse|townhouse|duplex|studio|house|home|condo)\b/.test(title)
  ||/\b\d+(?:[.,]\d+)?\s*(mq|m2|locali|vani)\b/.test(title);
 const descResultsSaleRent=/\b\d[\d.,]*\s+risultati\b[^.]{0,100}\b(vendita|affitto)\b/.test(desc)
  ||/\brisultati\b[^.]{0,100}\b(vendita|affitto)\b[^.]{0,100}\b\d[\d.,]*\b/.test(desc)
  ||(/\brisultati\b/.test(desc)&&/\bvendita\s*\/\s*affitto\b|\baffitto\s*\/\s*vendita\b/.test(desc));
 // Titolo = sola città + pattern risultati/vendita-affitto = aggregato,
 // anche se dopo il pattern la descrizione cita un singolo estratto.
 if(cityNorm&&title===cityNorm&&descResultsSaleRent)return true;
 if(!singleSignals&&descResultsSaleRent&&(!cityNorm||wordIn(desc,cityNorm)||title===cityNorm))return true;
 if(cityNorm&&title===cityNorm&&/\b\d[\d.,]*\s+risultati\b|\brisultati\s*[:\-]?\s*\d/.test(desc))return true;
 // Annuncio singolo esplicito (tipologia singolare, es. "3-Bedroom Apartment
 // for Sale in The Cove, Creek Beach, Dubai"): mai scartarlo come progetto.
 const explicitSingle=/\b(apartment|flat|villa|townhouse|penthouse|duplex|studio|house|home|condo|bungalow|mansion)\b[^|]{0,40}\b(for sale|for rent|to rent)\b/.test(title)
  ||/\b\d+\s*-?\s*(bed|bedroom|bath|bathroom)s?\b[^|]{0,50}\b(apartment|flat|villa|townhouse|penthouse|duplex|studio|house|home|condo)\b/.test(title);
 const pluralEn='apartments|flats|houses|homes|properties|condos|townhouses|villas|penthouses|residences|studios|duplexes|mansions|bungalows';
 // Sottodomini campagna (live Dubai: campaigns.dubizzle.com, "Al Habtoor
 // Tower"): landing marketing, mai scheda singola anche con id nell'URL.
 const host=u?u.hostname.toLowerCase():'';
 if(/(^|\.)campaigns?\./.test(host)||/^campaigns?[-.]/.test(host))return true;
 // Titolo solo nome progetto (live Dubai: "Costa Brava" con descrizione
 // "3 Bedroom Townhouses for Sale in Costa Brava", "Al Habtoor Tower"):
 // titolo corto senza tipologia singolare/vendita/camere/indirizzo, e
 // descrizione con tipologia plurale in vendita o suffisso da progetto.
 // Vale anche se l'URL sembra singolo: va prima del return singleUrl.
 const titleWords0=title.split(/\s+/).filter(Boolean);
 const descPlural=new RegExp('\\b('+pluralEn+')\\b[^|]{0,60}\\b(for sale|for rent|to rent)\\b').test(desc)
  ||new RegExp('\\b\\d+\\s*-?\\s*(bed|bedroom)s?\\s+('+pluralEn+')\\b').test(desc);
 if(!explicitSingle&&!hasAddress&&titleWords0.length>=1&&titleWords0.length<=6
   &&!/(for sale|for rent|to rent|in vendita|in affitto|bedroom|locali|mq|m2|\d)/.test(title)
   &&(descPlural||new RegExp('\\b('+pluralEn+'|city|tower|towers|heights|village|community|gardens|district|estate|residences?|developments?|properties)$').test(title)))return true;
 if(/^\d+\s+annunci\b/.test(title)||/\b\d{2,}\s+annunci\b/.test(title)||/\btutti gli annunci\b/.test(title))return true;
 // Generici collaudo conclusivo: "Annunci case in vendita (a Molfetta)",
 // "Molfetta - 80 risultati" anche con separatori/spazi diversi.
 if(/^annunci\b[^|]{0,60}\b(case|appartamenti|immobili|ville|in vendita|in affitto)\b/.test(title)&&!hasAddress)return true;
 if(/^(attivita commerciale|locali commerciali|immobili commerciali|negozi|uffici)(\s+(a|in)\s+[a-z ]+)?$/.test(title)&&!hasAddress&&!/(mq|m2|locali|vani)/.test(title))return true;
 if(/\b(risultati|annunci trovati|immobili trovati)\s*[:\-]?\s*\d+\b/.test(title)&&!hasAddress)return true;
 if(/\b\d[\d.,]*\s*(risultati|annunci trovati|immobili trovati)\b/.test(title)&&!hasAddress)return true;
 // Pagina agenzia brand: "Nova Domus Immobiliare" senza tipologia,
 // indirizzo, mq/locali nel titolo; URL /agenzia/... singolare incluso.
 // Singolo vero brandizzato ("Trilocale via Roma - Nova Domus Immobiliare") resta.
 const singleType=/\b(mono|bi|tri|quadri)[\s-]?local[ei]\b|\b(appartamento|villa|attico|loft|negozio|ufficio|capannone|terreno|box)\b/.test(title);
 if(/\/(agenzia|agenzie|agency|agencies|immobiliare|real-estate-agency)(\/|$|[-.])/.test(path)&&!singleType&&!hasAddress)return true;
 if(!singleType&&!hasAddress&&!/(mq|m2|locali|vani|\d{2,})/.test(title)
   &&/\b(immobiliare|real estate|properties|agenzia immobiliare|immobiliari)\s*$/.test(title))return true;
 if(/\b(pagina agenzia|annunci dell agenzia|immobili dell agenzia|tutti gli immobili|profilo agenzia)\b/.test(title+' '+desc.slice(0,200))&&!singleType&&!hasAddress)return true;
 // Aggregati collaudo finale: "80 risultati", "19 immobili", pagine
 // agenzie, "Vacanze a Milano" generico. Singolo vero con indirizzo resta.
 if(!hasAddress&&!singleSignals&&/\b\d[\d.,]*\s+(risultati|immobili|annunci|properties|results|homes|houses|case|appartamenti|soluzioni)\b/.test(title+' '+desc.slice(0,160)))return true;
 if(/\b(risultati|immobili|annunci)\s+(per|a|in)\b/.test(title)&&!hasAddress)return true;
 if(/\/(agenzie|agencies|agency|elenco-agenzie|agenzie-immobiliari)(\/|$|[-.])/.test(path)&&!singleUrl)return true;
 if(/^(agenzie( immobiliari)?|elenco agenzie|agenzie a|agenzie in|real estate agencies|agencies)\b/.test(title))return true;
 if(/\bpagina agenzie\b|\btutte le agenzie\b|\bagenzie partner\b/.test(title)&&!hasAddress)return true;
 if(/^(vacanze|soggiorni|hotel|bed and breakfast|b&b|case vacanza)\s+(a|in|near|vicino)\b/.test(title)&&!hasAddress)return true;
 if(/\b(houses|homes|properties|apartments|flats)\s+for\s+(sale|rent)\s+in\b/.test(title)&&!explicitSingle)return true;
 // Pagine agenzia/campagna/sviluppatore (live Dubai 2026-12-17): anche con
 // id numerico nell'URL non sono schede singole.
 if(/\bfind\s+\d[\d.,]*\s+properties\b/.test(title)||/\b\d[\d.,]*\s+properties\s+(for sale|for rent|in|available)\b/.test(title))return true;
 if(/\bstarting prices?\b|\bprices? starting\b/.test(title))return true;
 if(/\bcampaign\b/.test(title)&&!explicitSingle)return true;
 if(/\bdevelopments?\b/.test(title)&&(/\bcampaign\b|\bstarting\b|\blaunch\b|\boff[- ]plan\b/.test(title+' '+desc))&&!explicitSingle)return true;
 if(/\b(properties|real estate|realty|brokerage)\s*\|/.test(title)&&!explicitSingle)return true;
 if(/\/(projects?|developments?|off-plan|new-projects|communities|community|agency|agencies|developer|developers|campaigns?)(\/|$|[-.])/.test(path)&&!explicitSingle)return true;
 if(/\/(apartments|villas|townhouses|penthouses|properties|homes|houses|flats|condos)-for-(sale|rent)(\/|$|[-.])/.test(path))return true;
 const urlCat=/\/(vendita|affitto)-(case|appartamenti|immobili|ville|villette|uffici|locali|terreni|box|monolocali|bilocali|trilocali|quadrilocali|attici|stanze|negozi|capannoni|rustici|nuove-costruzioni)(\/|$)/.test(path)
  ||/\/(case|appartamenti|immobili|ville)-in-(vendita|affitto)(\/|$)/.test(path)
  ||/\/(vendita|affitto)\/(residenziale|commerciale|case|appartamenti)(\/|$)/.test(path)
  ||/\/(property|properties|homes|houses|apartments|flats|condos)-for-(sale|rent)(\/|$)/.test(path)
  ||/\/(en-venta|en-alquiler|a-venda|para-alugar|zu-verkaufen|zu-vermieten|a-vendre|a-louer)(\/|$)/.test(path)
  ||/[?&](pag|page|pagina|ordine|criterio|sort)=/.test(norm(x.url||''));
 if(urlCat&&!singleUrl)return true;
 // Plurale generico EN anche con aggettivo davanti ("Luxury Penthouses for
 // Sale in Dubai"): categoria anche se l'URL ha un id; il singolare con
 // progetto/zona ("Apartment for Sale in The Cove...") resta.
 if(!explicitSingle&&new RegExp('\\b('+pluralEn+')\\b[^|]{0,60}\\b(for sale|for rent|to rent)\\b').test(title))return true;
 if(singleUrl||hasAddress)return false;
 // Landing di progetto: titolo corto col solo nome ("Costa Brava Townhouses",
 // "Al Habtoor City"), senza tipologia singolare/camere/prezzo nel titolo.
 const titleWords=title.split(/\s+/).filter(Boolean);
 if(!explicitSingle&&titleWords.length<=5&&!/(for sale|for rent|bedroom|\d)/.test(title)
   &&new RegExp('\\b('+pluralEn+'|city|heights|towers|village|community|gardens|district|estate|developments?|properties)$').test(title))return true;
 const pluralIt='case|appartamenti|immobili|ville|villette|monolocali|bilocali|trilocali|quadrilocali|attici|loft|uffici|locali commerciali|negozi|capannoni|terreni|box|posti auto|stanze|camere|proprieta|residenze|nuove costruzioni|rustici|casali|palazzi|magazzini';
 if(new RegExp('^('+pluralIt+')\\b[^|]{0,70}\\b(in vendita|in affitto|vendita|affitto)\\b').test(title))return true;
 if(new RegExp('^(luxury|premium|exclusive|new|best|top|modern|spacious|beautiful|stunning|affordable)?\\s*(apartments|flats|houses|homes|properties|condos|townhouses|villas|penthouses|residences|real estate|property)\\b[^|]{0,70}\\b(for sale|for rent|to rent)\\b').test(title))return true;
 if(/^(casas|departamentos|apartamentos|inmuebles|propiedades|pisos)\b[^|]{0,70}\b(en venta|en alquiler)\b/.test(title))return true;
 if(/^(imoveis|casas|apartamentos)\b[^|]{0,70}\b(a venda|para alugar)\b/.test(title))return true;
 if(/^(appartements|maisons|biens immobiliers)\b[^|]{0,70}\b(a vendre|a louer)\b/.test(title))return true;
 if(/^(wohnungen|hauser|immobilien|eigentumswohnungen)\b[^|]{0,70}\b(zu verkaufen|zu vermieten|kaufen|mieten)\b/.test(title))return true;
 const c=norm(city||'');
 if(c&&new RegExp('^('+pluralIt+')\\s+(a\\s+|in\\s+)?'+escRe(c)+'(\\s+e provincia|\\s+centro)?$').test(title))return true;
 return false;
}
// Omonimi da escludere: Cali != California, Mosca (Russia) != Mosca, Colorado.
const HOMONYM={cali:/california|los angeles|san francisco|san diego/i,mosca:/colorado|\bmosca, co\b|kansas/i,moscow:/colorado|idaho|\bmoscow, id\b/i,cordoba:/argentina/i,cartagena:/espana|spain|murcia/i,santiago:/chile|compostela/i,leon:/mexico|guanajuato/i,merida:/mexico|yucatan|venezuela/i,guadalajara:/mexico|jalisco/i,valencia:/venezuela|carabobo/i,cambridge:/massachusetts|boston/i,oxford:/mississippi|ohio/i,perth:/scotland|scozia/i};
// Città stretta: comune diverso esplicito nel titolo (collaudo: Isola
// della Scala tra i risultati Verona) = fuori, anche se la provincia o
// "vicino a Verona" cita la città cercata. Dato ignoto non esclude:
// viene dichiarato cityMatch:'non dichiarata' nella scheda.
const EXTRA_COMUNI=['isola della scala','villafranca di verona','san giovanni lupatoto','bussolengo','pescantina','sommacampagna','sant ambrogio di valpolicella','san martino buon albergo','castelnuovo del garda','lazise','bardolino','peschiera del garda','valeggio sul mincio','nogara','cerea','legnago','san bonifacio','soave','monteforte d alpone','sesto san giovanni','cinisello balsamo','monza','rho','legnano','busto arsizio','gallarate','varese','como','pavia','lodi','cremona','mantova','bergamo','brescia','modugno','bitonto','giovinazzo','bisceglie','trani','barletta','andria','corato','ruvo di puglia','terlizzi','mola di bari','monopoli','polignano a mare','conversano','putignano','altamura','gravina in puglia'];
function cityMismatch(x,city){
 const c=norm(city||'');if(!c)return false;
 const title=norm(x.title||''),desc=norm(x.description||'');
 const known=[...Object.keys(CITY_COUNTRY),...EXTRA_COMUNI].filter(k=>k&&k!==c&&k.length>=4).sort((a,b)=>b.length-a.length);
 for(const k of known){
  if(!wordIn(title,k))continue;
  // Nome via, non comune: "via Roma 10 a Verona" resta Verona.
  if(new RegExp('\\b(via|corso|viale|piazza|strada|lungomare|contrada)\\s+'+escRe(k)+'\\b').test(title)
     &&!new RegExp('\\b(a|in|comune di)\\s+'+escRe(k)+'\\b').test(title))continue;
  // Il comune diverso è nel titolo: la città cercata vale solo se è
  // anch'essa luogo esplicito nel titolo (non provincia/vicino/zona).
  const otherExplicit=new RegExp('(^|[^a-z0-9])(a|in|di|comune di)?\\s*'+escRe(k)+'([^a-z0-9]|$)').test(title);
  if(!otherExplicit)continue;
  // Citta cercata luogo esplicito PRIMA dell'altro comune, e altro comune
  // solo come riferimento vicino/dintorni: singolo vero, resta.
  const searchedPlace=new RegExp('\\b(a|in)\\s+'+escRe(c)+'\\b').exec(title);
  const otherIdx=title.indexOf(k);
  const otherAsNearby=new RegExp('\\b(vicino a|near|dintorni di|a pochi minuti da)\\s+'+escRe(k)+'\\b').test(title);
  if(searchedPlace&&searchedPlace.index<otherIdx&&otherAsNearby)continue;
  // Altri formati collaudo: "Isola della Scala - trilocale", "trilocale -
  // Isola della Scala (VR)", "in vendita Isola della Scala, Verona":
  // Verona nuda dopo virgola/provincia non rende l'annuncio veronese.
  return k;
 }
 return false;
}
function cityMatchState(x,city){
 const hay=norm((x.title||'')+' '+(x.description||''));
 return wordIn(hay,norm(city||''))||(ALIAS[norm(city||'')]&&wordIn(hay,ALIAS[norm(city||'')]))?'confermata':'non dichiarata';
}
// Dedupe aggregati/duplicati: stesso titolo normalizzato + stesso prezzo,
// o URL canonico simile (host+path senza query/trailing). Tiene la scheda
// migliore (foto, descrizione più lunga); singoli veri diversi restano.
function dedupeSearchResults(results){
 const best=new Map(),order=[];
 const canonUrl=u=>{try{const x=new URL(u);return x.hostname.replace(/^www\./,'')+x.pathname.replace(/\/+$/,'').toLowerCase()}catch(e){return norm(u||'')}};
 const score=r=>(r.image?2:0)+Math.min(2,(r.description||'').length/200)+(r.priceNum?1:0);
 for(const r of results||[]){
  const tk=norm(r.title||'').replace(/[^a-z0-9 ]/g,'').replace(/\s+/g,' ').trim();
  const keys=[];
  if(tk.length>=12&&(r.priceNum||r.pricePerNight))keys.push('tp:'+tk+'|'+Math.round(r.priceNum||r.pricePerNight));
  // Stesso immobile fonti diverse (collaudo Molfetta Sant'Alfonso):
  // stesso prezzo + stessa via/zona nominata + stessi locali o mq.
  const hay=norm((r.title||'')+' '+(r.description||''));
  const loc=(hay.match(/\bsant\s*'?\s*([a-z]{3,})/)||[])[0]
    ||(hay.match(/\b(via|corso|viale|piazza|strada|lungomare|contrada)\s+([a-z]+(?:\s+[a-z]+)?)/)||[])[0]
    ||(hay.match(/\bzona\s+([a-z]+(?:\s+[a-z]+)?)/)||[])[0]||'';
  const price=Math.round(r.priceNum||r.pricePerNight||0);
  if(price&&loc&&(r.roomsNum||r.sqmNum))keys.push('loc:'+loc.replace(/[^a-z0-9]/g,'')+'|'+price+'|'+(r.roomsNum||'')+'|'+(r.sqmNum||''));
  if(price&&loc&&r.roomsNum&&r.sqmNum)keys.push('loc2:'+loc.replace(/[^a-z0-9]/g,'')+'|'+price+'|'+r.roomsNum);
  const cu=canonUrl(r.url);if(cu)keys.push('url:'+cu);
  let hit=null;for(const k of keys)if(best.has(k)){hit=best.get(k);break}
  if(!hit){const entry={r,keys};for(const k of keys)best.set(k,entry);order.push(entry);continue}
  if(score(r)>score(hit.r)){hit.r=r;for(const k of keys)best.set(k,hit)}
 }
 return order.map(e=>e.r);
}
function isListing(x,city,country,opts){
 const hay=norm(x.title+' '+x.url+' '+(x.description||'')),c=norm(city),alt=ALIAS[c]||'';
 const titleUrl=norm(x.title+' '+x.url);
 // La città deve comparire come parola intera in titolo/URL, oppure in descrizione se anche la nazione è citata.
 const inTitle=wordIn(titleUrl,c)||(alt&&wordIn(titleUrl,alt));
 const countryEn=COUNTRY_EN[norm(country)]||country||'';
 const inDesc=(wordIn(hay,c)||(alt&&wordIn(hay,alt)))&&(countryEn&&wordIn(hay,countryEn)||wordIn(hay,country));
 if(!inTitle&&!inDesc)return false;
 if(BAD.test(norm(x.url+' '+x.title)))return false;
 if(isCategoryPage(x,city))return false;
 if(cityMismatch(x,city))return false;
 const hom=HOMONYM[c];if(hom&&hom.test(hay)&&!(countryEn&&wordIn(hay,countryEn)))return false;
 if(hom&&hom.test(titleUrl))return false;
 const specific=/\b(via|corso|viale|piazza|strada|street|road|avenue|tower|residence|lungomare|contrada|calle|carrera|avenida|rua|avenue|strasse|platz)\b|\d+\s?(mq|m²|locali|bedroom|habitaciones)/i.test(x.title+' '+(x.description||''));
 return specific||priceNum(x.price||x.title+' '+(x.description||''),{rent:!!(opts&&opts.rent)})>=((opts&&opts.rent)?100:10000);
}

// Fonte esterna annunci/soggiorni, in ordine: Exa (piano Starter gratuito
// $10/mese, circa 2.500 ricerche Lite, nessuna carta: verificato su exa.ai
// il 2026-12-16), Brave (crediti gratuiti ma carta anti-abuso richiesta,
// Paolo non l'ha attivata), poi fallback Bing RSS + Tavily (prime 4 query).
// Tavily si è esaurita il 2026-12-16 sera (1000/1000, reset il 1° del mese)
// e Bing RSS da solo restituisce risultati generici che i filtri scartano:
// senza una fonte con chiave la ricerca torna a zero.
// Lo stato delle fonti viene esposto nelle risposte API: se i crediti
// finiscono, OM deve dirlo invece di mostrare 0 come se la città fosse vuota.
let tavilyStatus={state:process.env.TAVILY_API_KEY?'unknown':'missing',http:0,at:null};
let braveStatus={state:process.env.BRAVE_API_KEY?'unknown':'missing',http:0,at:null};
let exaStatus={state:process.env.EXA_API_KEY?'unknown':'missing',http:0,at:null};
function parseExaResults(j){
 return ((j&&j.results)||[]).map(it=>({
  title:dec(it.title||''),url:it.url||'',
  description:dec([it.summary||'',...((it.highlights)||[]),it.text||''].filter(Boolean).join(' ').slice(0,1200)),
  image:pickImageUrl(it.image||it.images||'',it.url||'')
 })).filter(it=>it.title&&it.url);
}
function parseBraveResults(j){
 return ((j&&j.web&&j.web.results)||[]).map(it=>({
  title:dec(it.title||''),url:it.url||'',
  description:dec([it.description||'',...((it.extra_snippets)||[])].filter(Boolean).join(' ')),
  image:pickImageUrl((it.thumbnail&&(it.thumbnail.src||it.thumbnail.original))||it.image||'',it.url||'')
 })).filter(it=>it.title&&it.url);
}
async function fetchExternalItems(queries,opts){
 opts=opts||{};const maxQueries=opts.maxQueries||4,numResults=opts.numResults||10;
 let items=[];
 if(process.env.EXA_API_KEY){
  let exaAnswered=false;
  await Promise.all(queries.slice(0,maxQueries).map(async x=>{
   // Compra/affitta: site:dominio diventa includeDomains Exa (mirato ai
   // portali, niente risultati fuori dominio); B&B resta com'era.
   let q=x,domains=null;
   if(opts.includeDomains){domains=[...x.matchAll(/site:([a-z0-9.-]+)/gi)].map(m=>m[1].replace(/\/$/,''));if(domains.length)q=x.replace(/\s*\bOR\b\s*site:[a-z0-9.-]+/gi,'').replace(/\s*site:[a-z0-9.-]+/gi,'').replace(/\s+/g,' ').trim();else domains=null}
   try{const r=await fetch('https://api.exa.ai/search',{method:'POST',
     headers:{'content-type':'application/json','x-api-key':process.env.EXA_API_KEY},
     body:JSON.stringify({query:q,type:'lite',numResults,contents:{highlights:true},...(domains?{includeDomains:domains}:{})}),
     signal:AbortSignal.timeout(10000)});
    const j=await r.json().catch(()=>({}));
    if(r.ok){exaAnswered=true;items.push(...parseExaResults(j))}
    else exaStatus={state:(r.status===401||r.status===403)?'auth':(r.status===402||r.status===429)?'quota':'error',http:r.status,at:new Date().toISOString()};
   }catch(e){exaStatus={state:'error',http:0,at:new Date().toISOString()}}
  }));
  if(exaAnswered){exaStatus={state:items.length?'ok':'empty',http:200,at:new Date().toISOString()};return items}
 }
 if(process.env.BRAVE_API_KEY){
  let braveAnswered=false;
  await Promise.all(queries.slice(0,maxQueries).map(async x=>{
   try{const r=await fetch('https://api.search.brave.com/res/v1/web/search?q='+encodeURIComponent(x)+'&count=20&extra_snippets=true',
     {headers:{accept:'application/json','x-subscription-token':process.env.BRAVE_API_KEY},signal:AbortSignal.timeout(10000)});
    const j=await r.json().catch(()=>({}));
    if(r.ok){braveAnswered=true;items.push(...parseBraveResults(j))}
    else braveStatus={state:(r.status===401||r.status===403)?'auth':(r.status===402||r.status===429)?'quota':'error',http:r.status,at:new Date().toISOString()};
   }catch(e){braveStatus={state:'error',http:0,at:new Date().toISOString()}}
  }));
  if(braveAnswered){braveStatus={state:items.length?'ok':'empty',http:200,at:new Date().toISOString()};return items}
 }
 await Promise.all(queries.map(async(x,qi)=>{
  try{const r=await fetch('https://www.bing.com/search?format=rss&count=20&q='+encodeURIComponent(x),{headers:{'user-agent':'Mozilla/5.0'},signal:AbortSignal.timeout(8000)});const xml=await r.text();
   for(const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)){const b=m[1],g=t=>dec((b.match(new RegExp('<'+t+'[^>]*>([\\s\\S]*?)</'+t+'>'))||[])[1]||'');items.push({title:g('title'),url:g('link'),description:g('description')})}
  }catch(e){}
  if(process.env.TAVILY_API_KEY&&qi<4){try{const r=await fetch('https://api.tavily.com/search',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+process.env.TAVILY_API_KEY},body:JSON.stringify({query:x,max_results:20,search_depth:'basic',include_images:false}),signal:AbortSignal.timeout(10000)});const j=await r.json().catch(()=>({}));
   if(r.ok&&(j.results||[]).length){tavilyStatus={state:'ok',http:r.status,at:new Date().toISOString()};(j.results||[]).forEach(it=>items.push({title:it.title,url:it.url,description:dec(it.content||'')}))}
   else if(!r.ok){tavilyStatus={state:(r.status===401||r.status===403)?'auth':(r.status===429||r.status===432||r.status===433)?'quota':'error',http:r.status,at:new Date().toISOString()}}
   else if(tavilyStatus.state!=='ok')tavilyStatus={state:'empty',http:r.status,at:new Date().toISOString()};
  }catch(e){tavilyStatus={state:'error',http:0,at:new Date().toISOString()}}}
 }));
 return items;
}
const externalSourceState=()=>exaStatus.state==='ok'||exaStatus.state==='empty'?'exa-'+exaStatus.state:braveStatus.state==='ok'||braveStatus.state==='empty'?'brave-'+braveStatus.state:tavilyStatus.state;
const externalNote=()=>['quota','missing'].includes(exaStatus.state)&&['quota','missing'].includes(braveStatus.state)&&['quota','missing'].includes(tavilyStatus.state)
 ?'Fonte esterna temporaneamente non disponibile: crediti di ricerca esauriti. Riprova più tardi o apri i portali collegati.'
 :[exaStatus,braveStatus,tavilyStatus].some(s=>s.state==='auth')&&![exaStatus,braveStatus,tavilyStatus].some(s=>s.state==='ok')
 ?'Fonte esterna temporaneamente non disponibile: chiave di ricerca non valida.'
 :'';
const cache=new Map();
const SEARCH_CACHE_MS=6*60*60*1000; // 6h: ogni ricerca nuova costa crediti (Brave/Tavily)
// Filtri utente stretti: se vani/mq/prezzo sono NOTI e violano il filtro
// l'annuncio esce sempre. Se il dato manca non si inventa nulla: l'annuncio
// resta (il client lo segnala come da verificare), ma nessuna violazione
// nota viene mai mostrata.
function applySearchFilters(out,f){
 f=f||{};const roomsMin=Math.max(0,parseInt(f.roomsMin)||0),sqmMin=Math.max(0,parseInt(f.sqmMin)||0),budgetMax=Math.max(0,parseFloat(f.budgetMax)||0);
 if(!roomsMin&&!sqmMin&&!budgetMax)return out;
 const all=out.results||[];
 const kept=all.filter(r=>
  !(roomsMin&&r.roomsNum>0&&r.roomsNum<roomsMin)&&
  !(sqmMin&&r.sqmNum>0&&r.sqmNum<sqmMin)&&
  !(budgetMax&&r.priceNum>0&&r.priceNum>budgetMax));
 const med=a=>a.length?a[Math.floor(a.length/2)]:0;
 const byCur={};kept.forEach(r=>{if(r.priceNum&&r.currency)(byCur[r.currency]=byCur[r.currency]||[]).push(r.priceNum)});
 const domCur=Object.keys(byCur).sort((a,b)=>byCur[b].length-byCur[a].length)[0]||out.currency||'';
 const prices=(byCur[domCur]||[]).sort((a,b)=>a-b);
 const emq=kept.map(r=>r.eurMq).filter(x=>x>300&&x<30000).sort((a,b)=>a-b);
 return {...out,count:kept.length,sources:[...new Set(kept.map(r=>r.source))],currency:domCur,
  medianPrice:med(prices),medianEurMq:med(emq),results:kept,
  filters:{roomsMin:roomsMin||null,sqmMin:sqmMin||null,budgetMax:budgetMax||null,excludedKnown:all.length-kept.length,unknownKept:kept.filter(r=>(roomsMin&&!r.roomsNum)||(sqmMin&&!r.sqmNum)||(budgetMax&&!r.priceNum)).length},
  note:kept.length?out.note:(out.note||'Nessun annuncio con vani/mq/prezzo noti dentro i filtri scelti: allarga i filtri o invia una richiesta a OM.')};
}
async function search(q){
 const city=(q.get('city')||'').slice(0,80).trim(),zone=(q.get('zone')||'').slice(0,80).trim(),rent=q.get('mode')==='rent',type=(q.get('type')||'').slice(0,30);
 let country=(q.get('country')||'').slice(0,60).trim();
 if(!country)country=CITY_COUNTRY[norm(city)]||'';
 const key=[norm(city),norm(zone),norm(country),rent?'r':'s',norm(type)].join('|');
 const filters={roomsMin:q.get('roomsMin')||q.get('vani')||'',sqmMin:q.get('sqmMin')||q.get('mq')||'',budgetMax:q.get('budgetMax')||q.get('budget')||''};
 const hit=cache.get(key);if(hit&&Date.now()-hit.t<SEARCH_CACHE_MS)return applySearchFilters(hit.v,filters);
 const countryEn=COUNTRY_EN[norm(country)]||country;
 const isItaly=norm(country)==='italia'||norm(country)==='italy';
 const cityEn=ALIAS[norm(city)]||city;
 const where=[cityEn,zone,countryEn].filter(Boolean).join(' ');
 const tp=type?(' '+type):'';
 const saleRent=rent?'rent':'sale';
 let queries;
 if(isItaly){
  const m=rent?'affitto':'vendita';
  queries=[
   `${city} ${zone} ${m}${tp} annuncio trilocale via prezzo mq locali site:immobiliare.it`,
   `${city} ${zone} ${m}${tp} annuncio bilocale quadrilocale via prezzo mq site:idealista.it`,
   `${city} ${zone} ${m}${tp} annuncio appartamento via prezzo mq site:casa.it OR site:wikicasa.it`,
   `${city} ${zone} ${m} annuncio attico villa prezzo mq locali`,
   `${city} ${zone} ${m} annuncio appartamento centro storico prezzo mq`,
   `${city} ${zone} ${m}${tp} annuncio prezzo mq locali via -news -blog`,
   `${city} ${zone} ${m} monolocale bilocale annuncio prezzo mq`,
   `${city} ${zone} ${m}${tp} prezzo mq locali -news -blog`,
  ];
 }else{
  const portals=PORTALS_BY_COUNTRY[norm(country)]||[];
  queries=[
   ...portals.slice(0,4).map(d=>`${where} property listing for ${saleRent}${tp} price bedrooms site:${d}`),
   `${where} property for ${saleRent}${tp} price`,
   `${where} apartment house for ${saleRent} price bedrooms`,
   `${where} villa penthouse for ${saleRent} price`,
   `${where} ${saleRent} apartment sqm price -news -blog`,
   `${city} ${zone} inmueble casa apartamento en ${rent?'alquiler':'venta'} precio ${countryEn}`,
  ];
 }
 // Escludi gli omonimi già nella query.
 if(norm(city)==='cali')queries=queries.map(x=>x+' -California -"Los Angeles"');
 if(norm(city)==='mosca'||norm(city)==='moscow')queries=queries.map(x=>x+' -Colorado -Kansas -Idaho');
 let items=await fetchExternalItems(queries,{maxQueries:6,numResults:12,includeDomains:true});
 const knownPortals=[...new Set(Object.values(PORTALS_BY_COUNTRY).flat())];
 const seen=new Set(),seenTitle=new Set();
 items=items.filter(it=>{try{const u=new URL(it.url),k=u.hostname+u.pathname;
   if(seen.has(k))return false;seen.add(k);
   const tk=norm(it.title).replace(/[^a-z0-9]/g,'').slice(0,90);
   if(tk.length>25&&seenTitle.has(tk))return false;seenTitle.add(tk);
   return (knownPortals.some(d=>u.hostname.endsWith(d))||/immobil|realestate|real-estate|property|properties|homes|house|casa|case|appart|villa|estate|mls|listing|rent|affitt|vendita|inmueble|imovel|logement|wohnung|makler|fincaraiz|metrocuadrado/.test(u.hostname))
    &&!/(facebook|instagram|youtube|tiktok|wikipedia|google|bing|linkedin|twitter|x\.com)/.test(u.hostname)
    &&(isItaly||!u.hostname.endsWith('.it'))
    &&/casa|immobil|appart|villa|property|home|house|apartment|vendita|affitto|sale|rent|prezzo|price|venta|alquiler|venda/i.test(it.title+' '+it.description)
 }catch(e){return false}});
 items=items.filter(it=>isListing(it,city,country,{rent})).slice(0,90);
 const results=[];let idx=0;
 async function worker(){while(idx<items.length){const it=items[idx++];
  let image=pickImageUrl(it.image||'',it.url),desc=it.description||'',ogDesc='',geo={lat:null,lng:null};
  const needFetch=!image||!priceNum(it.title+' '+desc,{rent});
  if(needFetch)try{const r=await fetch(it.url,{headers:{'user-agent':'Mozilla/5.0'},signal:AbortSignal.timeout(4000)});const h=(await r.text()).slice(0,400000);const metas=[...h.matchAll(/<meta[^>]+>/gi)].map(m=>m[0]);const meta=k=>{const m=metas.find(x=>new RegExp('(property|name)\\s*=\\s*["\']'+k+'["\']','i').test(x));return m?dec((m.match(/content\\s*=\\s*["\']([^"\']+)/i)||[])[1]||''):''};ogDesc=meta('og:description')||meta('description')||'';geo=extractGeo(h);if(!image)image=extractPageImage(h,it.url)}catch(e){}
  const all=it.title+' '+ogDesc+' '+desc;
  let pi=priceInfo(all,{rent});
  // Due prezzi plausibili (live Milano: scheda 410.000, descrizione
  // 395.000): vince solo il prezzo ESPLICITO etichettato in descrizione
  // ("prezzo: 395.000 €"), mai una scelta a intuito tra due numeri nudi.
  const piDesc=priceInfo(ogDesc+' '+desc,{rent});
  if(piDesc.explicit&&piDesc.n&&(piDesc.currency||pi.currency)===(pi.currency||piDesc.currency))pi=piDesc;
  const pn=pi.n,sn=sqmNum(all),ri=roomsInfo(all),rn=ri.n,cur=pi.currency||currencyOf(all)||(isItaly?'EUR':'');
  desc=ogDesc&&ogDesc.length>desc.length?ogDesc:desc;
  const cleanTitle=cleanListingTitle(it.title,{rent});
  desc=truncateClean(cleanListingText(desc,{rent,title:cleanTitle,city,priceNum:pn}),420);
  const kind=listingKind(cleanTitle,desc,it.url);
  // Prezzo/mq solo se coerente per valuta: fuori range (es. EUR 311 da mq
  // concatenati, AED 22 da prezzo al piede preso come prezzo villa) si
  // omette invece di mostrarlo come dato vero.
  let pps=(pn&&sn)?Math.round(pn/sn):0;
  const PPS={EUR:[300,30000],USD:[300,60000],GBP:[300,60000],CHF:[300,60000],AED:[1000,200000],JPY:[50000,10000000],RUB:[10000,3000000],COP:[500000,50000000]};
  if(!rent&&PPS[cur]&&(pps<=PPS[cur][0]||pps>=PPS[cur][1]))pps=0;
  results.push({title:cleanTitle,url:it.url,description:desc,image,kind,kindLabel:kind==='commerciale'?'Commerciale':'',cityMatch:cityMatchState({title:cleanTitle,description:desc},city),tour360Url:'',remoteVisit:null,contactAvailable:false,price:pn?priceFmt(pn,cur):'',priceNum:pn,currency:cur,sqm:sn?sn+' mq':'',sqmNum:sn,rooms:ri.label,roomsNum:rn,eurMq:(cur==='EUR')?pps:0,pricePerSqm:pps,bathsNum:bathsNum(all),floorNum:floorNum(all),lat:geo.lat,lng:geo.lng,zoneMatched:zone?wordIn(all,zone):false,source:new URL(it.url).hostname.replace(/^www\./,'')});
 }}
 await Promise.all(Array.from({length:12},worker));
 // Se la zona è scelta e ci sono abbastanza annunci di quella zona, mostra solo quelli; altrimenti tutti, con quelli di zona prima.
 let final=results;
 if(zone){const zm=results.filter(r=>r.zoneMatched);if(zm.length>=5)final=zm;}
 final=dedupeSearchResults(final);
 final=rankSearchResults(final,type);
 const med=a=>a.length?a[Math.floor(a.length/2)]:0;
 // Mediana solo nella valuta dominante: mai sommare euro, dollari e pesos.
 const byCur={};final.forEach(r=>{if(r.priceNum&&r.currency)(byCur[r.currency]=byCur[r.currency]||[]).push(r.priceNum)});
 const domCur=Object.keys(byCur).sort((a,b)=>byCur[b].length-byCur[a].length)[0]||'';
 const prices=(byCur[domCur]||[]).sort((a,b)=>a-b);
 const emq=final.map(r=>r.eurMq).filter(x=>x>300&&x<30000).sort((a,b)=>a-b);
 const out={city,zone,country,count:final.length,sources:[...new Set(final.map(r=>r.source))],currency:domCur,medianPrice:med(prices),medianEurMq:med(emq),results:final,priceStats:priceStats(final,{currency:domCur}),omi:{integrated:false,note:'Dati OMI Agenzia delle Entrate non integrati in questa stima: base solo annunci comparabili raccolti da OM.'},externalSource:externalSourceState(),note:final.length?'':externalNote(),updated:new Date().toISOString()};
 if(final.length)cache.set(key,{t:Date.now(),v:out});return applySearchFilters(out,filters);
}
// Zone suggerite per città (tendina in ricerca e valutazione).
const ZONES={
 milano:['Centro / Duomo','Brera','Navigli','Isola','Porta Romana','Porta Venezia','CityLife','San Siro','Bicocca / Niguarda','Lambrate','NoLo','Porta Nuova'],
 roma:['Centro Storico','Trastevere','Prati','EUR','San Giovanni','Monteverde','Parioli','Ostiense','Testaccio','Flaminio','Appio Latino','Tiburtina'],
 napoli:['Centro Storico','Chiaia','Vomero','Posillipo','Fuorigrotta','Mergellina','Arenella','Sanità'],
 torino:['Centro','Crocetta','San Salvario','Vanchiglia','Aurora','Santa Rita','Mirafiori','Borgo Po'],
 firenze:['Centro Storico','Oltrarno','Campo di Marte','Novoli','Isolotto','San Frediano'],
 venezia:['San Marco','Cannaregio','Dorsoduro','Castello','Santa Croce','Lido','Mestre'],
 bologna:['Centro','Santo Stefano','Saragozza','San Donato','Bolognina','Murri'],
 genova:['Centro','Carignano','Albaro','Foce','Sampierdarena','Nervi'],
 palermo:['Centro','Politeama','Mondello','Borgo Vecchio','Uditore'],
 bari:['Centro / Murat','Poggiofranco','San Pasquale','Japigia','Torre a Mare','Palese'],
 catania:['Centro','Borgo','Ognina','San Giovanni Galermo'],
 verona:['Centro Storico','Borgo Trento','Borgo Roma','San Zeno','Veronetta'],
 padova:['Centro','Arcella','Guizza','Forcellini'],
 trieste:['Centro','Barcola','San Giovanni','Opicina'],
 brescia:['Centro','San Polo','Mompiano','Brescia Due'],
 parma:['Centro','Oltretorrente','Cittadella'],
 modena:['Centro','Buon Pastore','San Faustino'],
 perugia:['Centro','Elce','San Sisto'],
 cagliari:['Centro','Poetto','Pirri','Is Mirrionis'],
 rimini:['Centro','Marina Centro','Viserbella','Rivabella'],
 salerno:['Centro','Pastena','Torrione'],
 sassari:['Centro','Latte Dolce','Li Punti'],
 latina:['Centro','Latina Scalo','Borgo Piave'],
 monza:['Centro','San Fruttuoso','Triante'],
 siracusa:['Ortigia','Centro','Tiche'],
 pescara:['Centro','Portanuova','Colli'],
 bergamo:['Città Alta','Città Bassa','Redona'],
 trento:['Centro','Cristo Re','Povo'],
 vicenza:['Centro','Laghetto','Pomari'],
 bolzano:['Centro','Gries','Oltrisarco'],
 novara:['Centro','Sant\'Agabio','Veveri'],
 ancona:['Centro','Posatora','Torrette'],
 arezzo:['Centro','Saione','Olmo'],
 udine:['Centro','San Gottardo','Cussignacco'],
 lecce:['Centro Storico','Santa Rosa','Leuca'],
 pesaro:['Centro','Baia Flaminia','Villa Fastiggi'],
 alessandria:['Centro','Cristo','Spinetta'],
 pisa:['Centro','Porta a Lucca','Cisanello'],
 catanzaro:['Centro','Lido','Sala'],
 pistoia:['Centro','Bottegone','Sant\'Agostino'],
 lucca:['Centro Storico','San Concordio','Sant\'Anna'],
 brindisi:['Centro','Casale','Commenda'],
 treviso:['Centro','San Paolo','Fiera'],
 como:['Centro','Camerlata','Breccia'],
 varese:['Centro','Biumo','Sant\'Ambrogio'],
 molfetta:['Centro','Lungomare','Madonna dei Martiri','Zona Industriale'],
 bisceglie:['Centro','Lungomare','Sant\'Andrea'],
 bitonto:['Centro Storico','Palombaio','Mariotto'],
 trani:['Centro','Lungomare','Colonna'],
 giovinazzo:['Centro','Lungomare','Terza Cala'],
 terlizzi:['Centro','Zona Industriale'],
 ruvo:['Centro Storico','Zona Industriale'],
 corato:['Centro','Zona Industriale'],
 londra:['Central London','Kensington','Chelsea','Notting Hill','Camden','Islington','Hackney','Greenwich','Richmond','Hampstead','Fulham','Clapham'],
 london:['Central London','Kensington','Chelsea','Notting Hill','Camden','Islington','Hackney','Greenwich','Richmond','Hampstead','Fulham','Clapham'],
 parigi:['Le Marais','Saint-Germain','Montmartre','Bastille','Latin Quarter','Canal Saint-Martin','Batignolles','Belleville'],
 paris:['Le Marais','Saint-Germain','Montmartre','Bastille','Latin Quarter','Canal Saint-Martin','Batignolles','Belleville'],
 berlino:['Mitte','Kreuzberg','Prenzlauer Berg','Charlottenburg','Friedrichshain','Neukölln','Schöneberg'],
 berlin:['Mitte','Kreuzberg','Prenzlauer Berg','Charlottenburg','Friedrichshain','Neukölln','Schöneberg'],
 madrid:['Centro','Salamanca','Chamberí','Malasaña','Chueca','Retiro','Arganzuela','Tetuán'],
 barcellona:['Eixample','Gràcia','Gothic Quarter','El Born','Sants','Les Corts','Sarrià','Poblenou'],
 barcelona:['Eixample','Gràcia','Gothic Quarter','El Born','Sants','Les Corts','Sarrià','Poblenou'],
 lisbona:['Baixa','Chiado','Alfama','Príncipe Real','Campo de Ourique','Avenidas Novas','Parque das Nações'],
 amsterdam:['Centrum','Jordaan','De Pijp','Oud-West','Oost','Noord','Zuid'],
 bruxelles:['Centre','Ixelles','Saint-Gilles','Etterbeek','Uccle','Schaerbeek'],
 vienna:['Innere Stadt','Leopoldstadt','Landstraße','Wieden','Neubau','Josefstadt','Döbling'],
 zurigo:['Altstadt','Enge','Wiedikon','Hottingen','Oerlikon','Seefeld'],
 ginevra:['Eaux-Vives','Plainpalais','Champel','Carouge','Pâquis'],
 praga:['Staré Město','Vinohrady','Žižkov','Holešovice','Smíchov','Dejvice'],
 varsavia:['Śródmieście','Mokotów','Wola','Praga-Południe','Żoliborz','Ursynów'],
 budapest:['Belváros','Terézváros','Erzsébetváros','Józsefváros','Buda Castle','Újbuda'],
 atene:['Plaka','Kolonaki','Koukaki','Exarcheia','Pangrati','Glyfada'],
 istanbul:['Beyoğlu','Beşiktaş','Kadıköy','Üsküdar','Şişli','Fatih','Bakırköy'],
 mosca:['Central','Arbat','Tverskoy','Zamoskvorechye','Khamovniki','Presnensky','Yakimanka'],
 moscow:['Central','Arbat','Tverskoy','Zamoskvorechye','Khamovniki','Presnensky','Yakimanka'],
 dubai:['Downtown Dubai','Dubai Marina','Jumeirah Lake Towers','Business Bay','Palm Jumeirah','Jumeirah Village Circle','Arabian Ranches','Dubai Hills','Jumeirah','Deira'],
 'abu dhabi':['Corniche','Al Reem Island','Saadiyat Island','Yas Island','Khalifa City','Al Raha Beach'],
 doha:['West Bay','The Pearl','Lusail','Al Sadd','Msheireb'],
 riyadh:['Al Olaya','Al Malaz','Hittin','Al Nakheel','Diplomatic Quarter'],
 'il cairo':['Zamalek','Maadi','New Cairo','Heliopolis','Garden City','Nasr City'],
 marrakech:['Medina','Guéliz','Hivernage','Palmeraie','Agdal'],
 tokyo:['Shinjuku','Shibuya','Minato','Chiyoda','Setagaya','Meguro','Nakano','Toshima','Chuo','Koto'],
 tokio:['Shinjuku','Shibuya','Minato','Chiyoda','Setagaya','Meguro','Nakano','Toshima','Chuo','Koto'],
 osaka:['Kita','Chuo','Nishi','Tennoji','Yodogawa','Abeno'],
 kyoto:['Nakagyo','Higashiyama','Sakyo','Kita','Ukyo'],
 seul:['Gangnam','Mapo','Jongno','Jung','Yongsan','Seongdong','Songpa'],
 seoul:['Gangnam','Mapo','Jongno','Jung','Yongsan','Seongdong','Songpa'],
 pechino:['Dongcheng','Xicheng','Chaoyang','Haidian','Fengtai','Shijingshan'],
 shanghai:['Huangpu','Jing\'an','Xuhui','Pudong','Changning','Yangpu'],
 bangkok:['Sukhumvit','Silom','Sathorn','Thonglor','Ari','Chatuchak'],
 singapore:['Orchard','Marina Bay','Tiong Bahru','Holland Village','Tampines','Woodlands'],
 'kuala lumpur':['KLCC','Bangsar','Mont Kiara','Damansara','Cheras','Ampang'],
 manila:['Makati','Bonifacio Global City','Quezon City','Pasig','Mandaluyong'],
 giakarta:['Central Jakarta','South Jakarta','Kemang','Menteng','Kelapa Gading'],
 jakarta:['Central Jakarta','South Jakarta','Kemang','Menteng','Kelapa Gading'],
 mumbai:['Bandra','Andheri','Powai','Lower Parel','Juhu','Colaba','Malad'],
 delhi:['South Delhi','Connaught Place','Karol Bagh','Dwarka','Rohini','Saket'],
 bangalore:['Koramangala','Indiranagar','Whitefield','HSR Layout','Jayanagar','Hebbal'],
 sydney:['CBD','Surry Hills','Bondi','Manly','Newtown','Chatswood','Parramatta'],
 melbourne:['CBD','Fitzroy','Richmond','South Yarra','Brunswick','St Kilda','Footscray'],
 auckland:['CBD','Ponsonby','Parnell','Newmarket','Takapuna','Mount Eden'],
 'new york':['Manhattan','Brooklyn','Queens','Bronx','Staten Island','Upper West Side','Upper East Side','Williamsburg','Astoria','Harlem'],
 'los angeles':['Downtown','Santa Monica','Venice','Silver Lake','West Hollywood','Beverly Hills','Pasadena','Long Beach'],
 chicago:['Loop','Lincoln Park','Logan Square','Hyde Park','Wicker Park','River North'],
 miami:['Brickell','Miami Beach','Wynwood','Coral Gables','Coconut Grove','Little Havana'],
 houston:['Downtown','Montrose','The Heights','Midtown','River Oaks','Katy'],
 toronto:['Downtown','Yorkville','Liberty Village','Leslieville','The Beaches','North York','Etobicoke','Scarborough'],
 vancouver:['Downtown','Kitsilano','Mount Pleasant','Commercial Drive','West End','Yaletown'],
 montreal:['Downtown','Plateau Mont-Royal','Mile End','Griffintown','Verdun','Outremont'],
 'citta del messico':['Condesa','Roma Norte','Polanco','Coyoacán','Narvarte','Del Valle','Santa Fe','Centro Histórico'],
 'mexico city':['Condesa','Roma Norte','Polanco','Coyoacán','Narvarte','Del Valle','Santa Fe','Centro Histórico'],
 'san paolo':['Pinheiros','Vila Madalena','Moema','Itaim Bibi','Jardins','Perdizes','Santana','Mooca'],
 'sao paulo':['Pinheiros','Vila Madalena','Moema','Itaim Bibi','Jardins','Perdizes','Santana','Mooca'],
 'rio de janeiro':['Copacabana','Ipanema','Leblon','Botafogo','Flamengo','Barra da Tijuca','Tijuca'],
 'buenos aires':['Palermo','Recoleta','Belgrano','San Telmo','Caballito','Puerto Madero','Núñez'],
 santiago:['Providencia','Las Condes','Vitacura','Ñuñoa','Santiago Centro','La Reina'],
 lima:['Miraflores','San Isidro','Barranco','Surco','La Molina','San Borja'],
 bogota:['Chapinero','Usaquén','Zona Rosa','Chicó','La Candelaria','Suba','Engativá'],
 cali:['San Fernando','Granada','Ciudad Jardín','El Peñón','Normandía','Valle del Lili','Pance','San Antonio','Versalles','Tequendama'],
 medellin:['El Poblado','Laureles','Envigado','Belén','Sabaneta','Robledo'],
 barranquilla:['Riomar','Alto Prado','Villa Country','El Golf','Ciudad Jardín'],
 cartagena:['Bocagrande','Castillogrande','Manga','Centro Histórico','Crespo','Zona Norte'],
 quito:['La Carolina','González Suárez','Cumbayá','Centro Histórico','La Mariscal','Valle de los Chillos'],
 caracas:['Altamira','Las Mercedes','Chacao','El Hatillo','La Castellana'],
 montevideo:['Pocitos','Punta Gorda','Carrasco','Ciudad Vieja','Cordón','Malvín'],
 'citta del capo':['City Bowl','Sea Point','Camps Bay','Constantia','Claremont','Observatory','Woodstock'],
 'cape town':['City Bowl','Sea Point','Camps Bay','Constantia','Claremont','Observatory','Woodstock'],
 johannesburg:['Sandton','Rosebank','Melville','Parkhurst','Fourways','Randburg','Soweto'],
 nairobi:['Westlands','Kilimani','Karen','Lavington','Runda','Upper Hill'],
 lagos:['Lekki','Ikoyi','Victoria Island','Ikeja','Ajah','Surulere'],
};
const GENERIC_ZONES=['Centro','Periferia','Zona residenziale','Zona nord','Zona sud','Zona est','Zona ovest'];
function zonesFor(city){return ZONES[norm(city)]||GENERIC_ZONES}

// ---------- Soggiorni B&B stile Airbnb: annunci OM + risultati reali esterni ----------
// Prima la ricerca B&B interrogava SOLO gli annunci OM (vuoti finché nessun host
// pubblica): per questo "non funzionava". Ora: OM (con totale vero e richiesta
// all'host) + soggiorni reali indicizzati dai portali (Airbnb, Booking, Vrbo,
// Expedia, agriturismo.it...) con link all'annuncio originale e date/ospiti
// passati al portale. Prezzo/disponibilità esterni vanno verificati sul sito
// originale: OM non li inventa e non incassa pagamenti.
const STAY_HOSTS=['airbnb.','booking.com','vrbo.com','expedia.','hotels.com','agriturismo.it','bed-and-breakfast.it','casavacanze','hometogo.','plumguide.com','misterb&b','bbitalia.it','bbonline','tripadvisor.','agoda.com','hostelworld.com','camping.info','pitchup.com'];
const STAY_BAD_PATH=/(\/searchresults|\/search\b|\/city\/|\/region\/|\/login|\/help|\/host\b|\/discover|\/wishlists|\/s\/|\/guide|\/blog|\/news)/i;
function parseAmount(v){v=String(v).replace(/\s/g,'').replace(/[.,](?=\d{3}\b)/g,'').replace(',','.');const n=parseFloat(v);return Number.isFinite(n)?n:0}
function nightlyPrice(text){
 const t=String(text||'');
 // Solo prezzi a notte espliciti: un importo generico nel testo (pulizie,
 // extra, tassa, "€ 80 1 notte" letto come 801) non è il prezzo a notte.
 const pats=[
  /(?:€|EUR|US\$|\$|£|AED|CHF)\s?(\d[\d.,]*)\s*(?:\/|per|a|al)?\s*(?:notte|night|nacht|nuit|noche|noite)\b/gi,
  /(\d[\d.,]*)\s*(?:€|EUR|US\$|\$|£|AED|CHF)\s*(?:\/|per|a|al)?\s*(?:notte|night|nacht|nuit|noche|noite)\b/gi,
  /(?:€|EUR|US\$|\$|£|AED|CHF)\s?(\d[\d.,]*)\s+(?:1|una|one)\s*(?:notte|night)\b/gi,
  /(?:da|a partire da|from|starting at)\s*(?:€|EUR|US\$|\$|£|AED|CHF)\s?(\d[\d.,]*)/gi,
  /(?:da|a partire da|from|starting at)\s*(\d[\d.,]*)\s*(?:€|EUR|US\$|\$|£|AED|CHF)/gi,
  /(\d[\d.,]*)\s*(?:euro|eur|€)\s*(?:\/|a|per)?\s*(?:notte|night)\b/gi,
  /(?:€|EUR|US\$|\$|£)\s?(\d[\d.,]*)\s*(?:nightly|per night|a notte|\/night|\/notte)\b/gi,
  /(?:prezzo|price|tariffa|rate)\s*[:=]?\s*(?:€|EUR|US\$|\$|£)\s?(\d[\d.,]*)\s*(?:\/|a|per)?\s*(?:notte|night)?\b/gi];
 for(const re of pats){let m;while((m=re.exec(t))){
  const ctx=t.slice(Math.max(0,m.index-70),m.index+m[0].length+40);
  if(/extra|additional|linen|cleaning|pulizie|tourism|tassa|deposit|cauzione|fee|supplement/i.test(ctx))continue;
  const n=parseAmount(m[1]);if(n>=5&&n<=10000)return{pricePerNight:n,currency:currencyOf(m[0])||'EUR',priceExplicit:true};
 }}
 // Totale esplicito per N notti ("€340 per 4 notti"): prezzo a notte
 // derivato e dichiarato come tale, mai presentato come tariffa fonte.
 const tot=t.match(/(?:€|EUR|US\$|\$|£)\s?(\d[\d.,]*)\s*(?:per|for)\s*(\d{1,2})\s*(?:notti|nights)\b/i)
   ||t.match(/(\d[\d.,]*)\s*(?:€|EUR|euro)\s*(?:per|for)\s*(\d{1,2})\s*(?:notti|nights)\b/i);
 if(tot){const total=parseAmount(tot[1]),n=parseInt(tot[2],10);
   if(total>=10&&n>=2&&n<=60){const per=Math.round(total/n*100)/100;
     if(per>=5&&per<=10000)return{pricePerNight:per,currency:currencyOf(tot[0])||'EUR',priceExplicit:false,priceDerived:'totale fonte €'+total+' / '+n+' notti'};}}
 return{pricePerNight:0,currency:'',priceExplicit:false};
}
function stayGuestsOf(text){const t=String(text||'');const m=t.match(/(?:sleeps|accommodates|accoglie|ospita)\s*(\d{1,2})\b/i)||t.match(/(?:max|maximo|fino a|up to)?\s*(\d{1,2})\s*(?:ospiti|guests|personas|persone|huespedes|voyageurs)\b/i);const n=m?parseInt(m[1]):0;return n>=1&&n<=30?n:0}
function stayRatingOf(text){const m=String(text||'').match(/(?:valutazione|rating|punteggio|recensioni|reviews?)[^\d]{0,20}([0-9][.,][0-9])\b|\b([0-9][.,][0-9])\s*\/\s*(?:5|10)\b/i);if(!m)return 0;const n=parseFloat((m[1]||m[2]).replace(',','.'));return n>0&&n<=10?n:0}
function isStayListing(x,city,country){
 let u;try{u=new URL(x.url)}catch(e){return false}
 const host=u.hostname.replace(/^www\./,'');
 if(/(facebook|instagram|youtube|tiktok|wikipedia|google|bing|linkedin|twitter|x\.com|pinterest)/.test(host))return false;
 const hay=norm(x.title+' '+x.url+' '+(x.description||''));
 const titleUrl=norm(x.title+' '+x.url),c=norm(city),alt=ALIAS[c]||'';
 const countryEn=COUNTRY_EN[norm(country)]||country||'';
 const inTitle=wordIn(titleUrl,c)||(alt&&wordIn(titleUrl,alt));
 // Airbnb/Booking spesso citano solo il quartiere (Shinjuku, Le Marais, Manhattan)
 // e non città/nazione: le zone note della città valgono come prova di luogo.
 const zoneHit=city&&(ZONES[c]||ZONES[alt]||[]).some(z=>wordIn(hay,z.split(' / ')[0]));
 const inDesc=wordIn(hay,c)||(alt&&wordIn(hay,alt))||zoneHit;
 if(city&&!inTitle&&!inDesc)return false;
 const hom=HOMONYM[c];if(hom&&hom.test(titleUrl))return false;
 if(/\b(in vendita|for sale|vendita immobile|comprare casa)\b/.test(hay))return false;
 const isPortal=STAY_HOSTS.some(d=>host.includes(d));
 const stayWords=/bed and breakfast|bed & breakfast|\bb&b\b|casa vacanza|case vacanza|vacation rental|affitto breve|short stay|agriturismo|appartamento.*soggiorno|soggiorno.*appartamento|holiday home|holiday apartment|guest ?house|affittacamere/.test(hay);
 if(!isPortal&&!stayWords)return false;
 if(STAY_BAD_PATH.test(u.pathname))return false;
 // Pagine categoria/lista/guida, non schede singole (regola Paolo).
 const titleN=norm(x.title),pathN=norm(u.pathname);
 if(/^(top|i|le|gli)?\s*\d+\s+(migliori|best|vacation|bed|b&b|hotel|soggiorni)/.test(titleN))return false;
 if(/\b(migliori|best|economici|cheapest|deals|offerte|vacation rentals|holiday rentals|affittacamere e|e affittacamere)\b/.test(titleN)&&!/\/rooms\/|\/hotel\//.test(u.pathname))return false;
 if(/^(bed and breakfast|b&b|bed & breakfast|case vacanza|vacation rentals?|soggiorni|hotel)\s+(a|in|near|vicino)\b/.test(titleN))return false;
 if(/\b(vicino a|near)\b/.test(titleN)&&/(bed-and-breakfast|bedandbreakfast|kayak|cozycozy)/.test(host))return false;
 if(host.includes('bed-and-breakfast.it')&&!/\/it\/[a-z-]+\/[^/]+\/\d+\/?$/.test(u.pathname))return false;
 if(host.includes('bedandbreakfast.it')&&/\/vicino\//.test(u.pathname))return false;
 if(/(kayak|momondo)\./.test(host)&&!/hotel-a-[^/]*\.\d+\.ksp$/i.test(u.pathname))return false;
 if(/(cozycozy|holidu|wimdu|casevacanza|casavacanze|hometogo)\./.test(host)&&!/\d{5,}/.test(u.pathname))return false;
 if(/bed-and-breakfasts\.org|bedandbreakfastt\.com|allhotels-|hotels-in-|hotels-[a-z]+\.org/.test(host))return false;
 if(/\/(bed-and-breakfast|bed-breakfast|vacation-rentals|holiday-rentals|case-vacanza|bed-en-breakfast)[a-z-]*\/?$/.test(pathN))return false;
 // Pagine annuncio, non categorie: regole per i portali principali.
 if(host.includes('airbnb.')&&!/\/rooms\//.test(u.pathname))return false;
 if(host.endsWith('booking.com')&&!/\/hotel\//.test(u.pathname))return false;
 if(host.endsWith('vrbo.com')&&!(/\/p\d/.test(u.pathname)||/listing/.test(u.pathname)))return false;
 if((host.includes('expedia.')||host.endsWith('hotels.com'))&&!(/\/hotels?\//.test(u.pathname)||/\.h\d/.test(u.pathname)))return false;
 if(host.includes('tripadvisor.')&&!(/Hotel_Review|VacationRental/.test(u.pathname)))return false;
 if(/all you must know|things to do|cosa fare|guida di viaggio|travel guide/i.test(x.title))return false;
 if(u.pathname==='/'||u.pathname.length<3)return false;
 return true;
}
const STAY_TYPE_KW={bnb:'bed and breakfast',appartamento:'appartamento affitto breve',casa:'casa vacanza',hotel:'hotel',agriturismo:'agriturismo',hostel:'ostello hostel'};
function stayQueries(city,country,type){
 const countryEn=COUNTRY_EN[norm(country)]||country||'',cityEn=ALIAS[norm(city)]||city;
 const kw=STAY_TYPE_KW[type]||'bed and breakfast casa vacanza';
 const isItaly=norm(country)==='italia'||norm(country)==='italy';
 const qs=[
  `${cityEn} ${countryEn} ${kw} vacation rental price per night site:booking.com`,
  `${cityEn} ${countryEn} ${kw} vacation rental price per night site:airbnb.com`,
  `${cityEn} ${countryEn} vacation rental apartment short stay price per night site:vrbo.com OR site:expedia.com`,
 ];
 if(isItaly)qs.push(`${city} ${kw} soggiorno prezzo a notte ospiti site:agriturismo.it OR site:bed-and-breakfast.it`);
 qs.push(`${city} ${countryEn} ${kw} soggiorno prezzo a notte ospiti recensioni`);
 if(norm(city)==='cali')return qs.map(x=>x+' -California -"Los Angeles"');
 return qs;
}
function portalSearchLinks(city,checkIn,checkOut,guests){
 if(!city)return[];
 const c=encodeURIComponent(city),g=guests||2;
 const links=[
  {name:'Airbnb',url:`https://www.airbnb.it/s/${c}/homes?adults=${g}${checkIn?`&checkin=${checkIn}`:''}${checkOut?`&checkout=${checkOut}`:''}`},
  {name:'Booking.com',url:`https://www.booking.com/searchresults.it.html?ss=${c}&group_adults=${g}&no_rooms=1${checkIn?`&checkin=${checkIn}`:''}${checkOut?`&checkout=${checkOut}`:''}`},
  {name:'Vrbo',url:`https://www.vrbo.com/search?destination=${c}&adults=${g}${checkIn?`&startDate=${checkIn}`:''}${checkOut?`&endDate=${checkOut}`:''}`},
  {name:'Expedia',url:`https://www.expedia.it/Hotel-Search?destination=${c}&adults=${g}${checkIn?`&startDate=${checkIn}`:''}${checkOut?`&endDate=${checkOut}`:''}`},
 ];
 return links;
}
function withStayParams(url,checkIn,checkOut,guests){
 try{const u=new URL(url),h=u.hostname;
  if(h.includes('airbnb.')){if(checkIn)u.searchParams.set('check_in',checkIn);if(checkOut)u.searchParams.set('check_out',checkOut);if(guests)u.searchParams.set('adults',guests)}
  else if(h.endsWith('booking.com')){if(checkIn)u.searchParams.set('checkin',checkIn);if(checkOut)u.searchParams.set('checkout',checkOut);if(guests)u.searchParams.set('group_adults',guests)}
  else if(h.endsWith('vrbo.com')){if(checkIn)u.searchParams.set('startDate',checkIn);if(checkOut)u.searchParams.set('endDate',checkOut);if(guests)u.searchParams.set('adults',guests)}
  return u.toString();
 }catch(e){return url}
}
const fetchStayItems=queries=>fetchExternalItems(queries,{includeDomains:true,maxQueries:5,numResults:10});
const stayCache=new Map();
const AMENITY_SYN={'wifi':/wi-?fi|internet/i,'aria condizionata':/aria condizionata|air conditioning|climatizz/i,'piscina':/piscina|pool/i,'vista mare':/vista mare|sea view|ocean view/i,'parcheggio':/parcheggio|parking/i,'self check-in':/self check|check-in autonomo/i,'animali':/animali|pets? (allowed|welcome)|pet friendly/i,'cancellazione gratuita':/cancellazione gratuita|free cancellation/i,'accessibilita':/accessibil|senza barriere|wheelchair|step-free|ascensore/i,'animali ammessi':/animali ammessi|pets? (allowed|welcome)|pet friendly/i};
function hasAmenities(text,amenities){return (amenities||[]).every(a=>{const re=AMENITY_SYN[norm(a)];return re?re.test(text||''):norm(text).includes(norm(a))})}
async function searchStays(q,deps){
 deps=deps||{};
 const gv=k=>((q.get?q.get(k):q[k])||'').toString();
 const city=gv('city').slice(0,80).trim();
 const type=gv('type').slice(0,30).trim();
 const checkIn=gv('checkIn').slice(0,10);
 const checkOut=gv('checkOut').slice(0,10);
 const guests=Math.min(16,Math.max(0,parseInt(q.get?q.get('guests'):q.guests)||0));
 const budgetMax=parseFloat(q.get?q.get('budgetMax'):q.budgetMax)||0;
 const sort=gv('sort');
 const amenities=gv('amenities').split(',').map(x=>x.trim()).filter(Boolean).slice(0,8);
 const bedroomsMin=Math.max(0,parseInt(gv('bedroomsMin'))||0);
 const pets=gv('pets')==='1',freeCancellation=gv('freeCancellation')==='1',accessibility=gv('accessibility')==='1';
 let country=gv('country').slice(0,60).trim();
 if(!country&&city)country=CITY_COUNTRY[norm(city)]||'';
 const dateRe=/^\d{4}-\d{2}-\d{2}$/;
 const todayRome=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Rome'}).format(new Date());
 if((checkIn&&!dateRe.test(checkIn))||(checkOut&&!dateRe.test(checkOut))||(checkIn&&!checkOut)||(!checkIn&&checkOut)||(checkIn&&checkOut<=checkIn)||(checkIn&&checkIn<todayRome))
  return{error:'Date non valide: scegli check-in da oggi in poi e check-out dopo il check-in.',results:[]};
 const nights=checkIn?Math.round((Date.parse(checkOut)-Date.parse(checkIn))/86400000):0;
 // 1) Soggiorni OM: filtri veri (città, capienza, budget, date bloccate, notti minime).
 const om=(APP._store().listings||[]).filter(L=>L.operation==='soggiorno'&&L.status==='pubblicato')
  .filter(L=>!city||norm(L.city)===norm(city)||wordIn(L.city+' '+L.zone,city))
  .filter(L=>!type||norm(L.type).includes(norm(type))||(type==='bnb'&&/bed|b&b/i.test(L.type+L.title)))
  .filter(L=>!guests||(L.maxGuests||0)>=guests)
  .filter(L=>!budgetMax||L.price<=budgetMax)
  .filter(L=>!nights||(nights>=(L.minNights||1)&&APP.stayAvailable(L,checkIn,checkOut)))
  .filter(L=>!bedroomsMin||(L.bedrooms||0)>=bedroomsMin)
  .filter(L=>!pets||L.petsAllowed===true||/animali ammessi|pet friendly/i.test((L.houseRules||'')+' '+(L.features||[]).join(' ')))
  .filter(L=>!freeCancellation||/gratuita|free cancellation/i.test(L.cancellation||''))
  .filter(L=>!accessibility||(L.accessibility||[]).length||hasAmenities(L.title+' '+L.description+' '+(L.features||[]).join(' '),['accessibilita']))
  .filter(L=>hasAmenities(L.title+' '+L.description+' '+(L.features||[]).join(' ')+' '+(L.houseRules||'')+' '+(L.cancellation||''),amenities))
  .map(L=>({kind:'om',listing:APP.publicListing(L),pricePerNight:L.price,currency:L.currency,quote:nights?APP.stayQuote(L,checkIn,checkOut,guests||2):null,source:'OM'}));
 // 2) Soggiorni reali esterni (solo con destinazione: niente risultati a caso).
 let external=[];
 if(city){
  const key=[norm(city),norm(country),type].join('|');
  let raw;
  const hit=deps.fetchItems?null:stayCache.get(key);
  if(hit&&Date.now()-hit.t<SEARCH_CACHE_MS)raw=hit.v;
  else{raw=await (deps.fetchItems?deps.fetchItems(stayQueries(city,country,type)):fetchStayItems(stayQueries(city,country,type)));
   if(!deps.fetchItems&&raw&&raw.length)stayCache.set(key,{t:Date.now(),v:raw});}
  const seen=new Set(),seenTitle=new Set();
  let items=(raw||[]).filter(it=>{try{const u=new URL(it.url),k=u.hostname+u.pathname;
    if(seen.has(k))return false;seen.add(k);
    const tk=norm(it.title).replace(/[^a-z0-9]/g,'').slice(0,90);
    if(tk.length>25&&seenTitle.has(tk))return false;seenTitle.add(tk);
    return isStayListing(it,city,country)}catch(e){return false}}).slice(0,36);
  if(!items.length&&type){ // fallback: tipo troppo stretto o fonti scarse -> query larghe soggiorni
   const raw2=await (deps.fetchItems?deps.fetchItems(stayQueries(city,country,'')):fetchStayItems(stayQueries(city,country,'')));
   const seen2=new Set();
   items=(raw2||[]).filter(it=>{try{const u=new URL(it.url),k=u.hostname+u.pathname;if(seen2.has(k))return false;seen2.add(k);return isStayListing(it,city,country)}catch(e){return false}}).slice(0,36);
  }
  const enriched=[];let idx=0;
  async function worker(){while(idx<items.length){const it=items[idx++];
   let image=pickImageUrl(it.image||'',it.url),desc=it.description||'';
   if(!deps.fetchItems&&(!image||desc.length<40||!nightlyPrice(it.title+' '+desc).pricePerNight)){try{const r=await fetch(it.url,{headers:{'user-agent':'Mozilla/5.0'},signal:AbortSignal.timeout(3000)});const h=(await r.text()).slice(0,400000);const metas=[...h.matchAll(/<meta[^>]+>/gi)].map(m=>m[0]);const meta=k=>{const m=metas.find(x=>new RegExp('(property|name)=["\']'+k+'["\']','i').test(x));return m?dec((m.match(/content=["\']([^"\']+)/i)||[])[1]||''):''};image=image||extractPageImage(h,it.url);desc=meta('og:description')||desc}catch(e){}}
   const all=it.title+' '+desc,np=nightlyPrice(all);
   enriched.push({kind:'external',title:cleanListingTitle(it.title,{}),url:withStayParams(it.url,checkIn,checkOut,guests),description:truncateClean(cleanListingText(desc,{title:it.title}),420),image,
    pricePerNight:np.pricePerNight,currency:np.currency||(norm(country)==='italia'?'EUR':''),priceExplicit:np.priceExplicit,priceDerived:np.priceDerived||'',priceNote:np.pricePerNight?(np.priceDerived?'Prezzo a notte ricavato da '+np.priceDerived+': verifica sul sito originale.':'Prezzo a notte indicato nella fonte: verifica sul sito originale.'):'Prezzo non indicato nella fonte: verifica sul sito originale.',
    totalEstimate:(nights&&np.pricePerNight)?nights*np.pricePerNight:0,
    maxGuests:stayGuestsOf(all),rating:stayRatingOf(all),
    source:new URL(it.url).hostname.replace(/^www\./,'')});
  }}
  await Promise.all(Array.from({length:10},worker));
  // Filtri esterni: dato noto contrario = fuori; dato ignoto = resta,
  // dichiarato in unknownFilters e ordinato dopo i match noti. Le schede
  // esterne spesso non espongono servizi/camere: escludere gli ignoti
  // azzerava risultati reali e rendeva il messaggio vuoto fuorviante.
  const bedroomsOf=r=>{const m=(r.title+' '+r.description).match(/(\d{1,2})\s*(camere|bedrooms?|stanze da letto)/i);return m?parseInt(m[1],10):0};
  external=dedupeSearchResults(enriched).map(r=>{
   const text=r.title+' '+r.description,unknown=[],known=[];
   const bed=bedroomsOf(r);r.bedrooms=bed||null;
   if(bedroomsMin){if(bed&&bed<bedroomsMin)return null; if(bed)known.push('camere');else unknown.push('camere min '+bedroomsMin);}
   const checks=[];
   if(pets)checks.push(['animali ammessi','animali ammessi']);
   if(freeCancellation)checks.push(['cancellazione gratuita','cancellazione gratuita']);
   if(accessibility)checks.push(['accessibilita','accessibilità']);
   amenities.forEach(a=>{if(!checks.some(c=>norm(c[0])===norm(a)))checks.push([a,a])});
   for(const [key,label] of checks){if(hasAmenities(text,[key]))known.push(label);else unknown.push(label);}
   if(budgetMax&&!r.pricePerNight)unknown.push('prezzo a notte');
   if(guests&&!r.maxGuests)unknown.push('capienza ospiti');
   r.knownFilters=[...new Set(known)];r.unknownFilters=[...new Set(unknown)];
   r.filterNote=unknown.length?'Da verificare sul sito originale: '+r.unknownFilters.join(', ')+'.':'Filtri richiesti indicati nella scheda esterna.';
   return r;
  }).filter(Boolean)
   .filter(r=>!guests||!r.maxGuests||r.maxGuests>=guests)
   .filter(r=>!budgetMax||!r.pricePerNight||r.pricePerNight<=budgetMax)
   .sort((a,b)=>(a.unknownFilters.length-b.unknownFilters.length));
 }
 let results=[...om,...external];
 const score=r=>(r.kind==='om'?4:0)+((r.image||(r.listing&&r.listing.photos&&r.listing.photos[0]))?2:0)+(r.pricePerNight?2:0)+(r.rating?1:0);
 if(sort==='price-asc')results.sort((a,b)=>(a.pricePerNight||1e12)-(b.pricePerNight||1e12));
 else if(sort==='price-desc')results.sort((a,b)=>(b.pricePerNight||0)-(a.pricePerNight||0));
 else results.sort((a,b)=>score(b)-score(a)||(a.pricePerNight||1e12)-(b.pricePerNight||1e12));
 results=results.slice(0,60);
 return{city,country,type,checkIn,checkOut,guests,nights,budgetMax:budgetMax||null,bedroomsMin:bedroomsMin||null,amenities,pets,freeCancellation,accessibility,filterStats:{externalUnknownKept:external.filter(r=>r.unknownFilters&&r.unknownFilters.length).length,externalKnownMatch:external.filter(r=>r.knownFilters&&r.knownFilters.length).length,rule:'dato noto contrario escluso; dato ignoto mantenuto e dichiarato da verificare'},
  count:results.length,omCount:om.length,externalCount:external.length,
  sources:[...new Set(results.map(r=>r.source))],results,
  portalLinks:portalSearchLinks(city,checkIn,checkOut,guests),
  externalSource:externalSourceState(),note:city?((external.length?'':' '+externalNote()+(amenities.length&&!external.length?' Le fonti esterne non hanno restituito schede utilizzabili per questa destinazione: non significa che non esistano soggiorni; prova i portali qui sopra o un’altra destinazione.':'')).trim()||'Soggiorni OM: totale vero e richiesta all’host dentro OM. Risultati esterni: prezzo e disponibilità da verificare sul sito originale (date e ospiti già passati al portale).'):'Scegli una destinazione: OM cerca B&B e case vacanza reali su Airbnb, Booking, Vrbo e altri portali, più i soggiorni pubblicati su OM.',
  updated:new Date().toISOString()};
}

if(require.main===module){
const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://x');
 const json=(code,obj)=>{res.writeHead(code,{'content-type':'application/json','cache-control':(u.pathname==='/api/health'||u.pathname==='/api/stays')?'no-store':'public,max-age=300','x-content-type-options':'nosniff','x-frame-options':'SAMEORIGIN','referrer-policy':'strict-origin-when-cross-origin'});res.end(JSON.stringify(obj))};
 if(u.pathname==='/api/health'){json(200,{ok:true,om:'home',persistent:APP.persistent()});return}
 if(u.pathname==='/api/zones'){const city=(u.searchParams.get('city')||'').slice(0,80);json(200,{city,country:CITY_COUNTRY[norm(city)]||'',zones:zonesFor(city),generic:!ZONES[norm(city)]});return}
 if(u.pathname==='/api/ai-parse'){json(200,{ai:true,cost:0,...AI.parseAI(u.searchParams.get('q')||'',CITY_COUNTRY)});return}
 if(u.pathname==='/api/assistant'){json(200,{ai:true,...AI.assistantReply(u.searchParams.get('q')||'',CITY_COUNTRY)});return}
 if(u.pathname==='/api/mortgage'){const g=k=>u.searchParams.get(k);json(200,AI.mortgage({amount:g('amount'),annualRatePct:g('rate'),years:g('years'),fees:g('fees')}));return}
 if(u.pathname==='/api/investment'){const g=k=>u.searchParams.get(k);json(200,AI.investment({price:g('price'),rentMonthly:g('rent'),costsPct:g('costs')??20,vacancyPct:g('vacancy')??5,years:g('years')??10,appreciationPct:g('appreciation')??2,initialCosts:g('initial')??0}));return}
 if(u.pathname==='/api/costs'){const g=k=>u.searchParams.get(k);json(200,AI.purchaseCostsIT({price:g('price'),primaCasa:g('prima')!=='0',notaryPct:g('notary'),agencyPct:g('agency')}));return}
 if(await APP.handle(req,res,u))return;
 if(u.pathname==='/api/stays'){try{const out=await searchStays(u.searchParams);json(out.error?400:200,out)}catch(e){json(500,{error:'Servizio temporaneamente non disponibile',results:[]})}return}
 if(u.pathname==='/api/search'){try{json(200,await search(u.searchParams))}catch(e){json(500,{error:'Servizio temporaneamente non disponibile',results:[]})}return}

 if(u.pathname==='/sitemap.xml'){
  const urls=['https://om-wordhome.onrender.com/','https://om-wordhome.onrender.com/citta/milano','https://om-wordhome.onrender.com/citta/roma','https://om-wordhome.onrender.com/citta/molfetta','https://om-wordhome.onrender.com/citta/dubai','https://om-wordhome.onrender.com/citta/londra'].concat((APP._store().listings||[]).filter(x=>x.status==='pubblicato').slice(0,5000).map(x=>'https://om-wordhome.onrender.com/annuncio/'+x.id));
  res.writeHead(200,{'content-type':'application/xml; charset=utf-8','cache-control':'public,max-age=3600','x-content-type-options':'nosniff'});
  res.end('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(x=>'<url><loc>'+x+'</loc></url>').join('')+'</urlset>');
  return;
 }

 if(u.pathname.startsWith('/visita/')){
  const vid=decodeURIComponent(u.pathname.slice(8)).slice(0,60);
  const v=(APP._store().visits||[]).find(x=>x.id===vid);
  const hesc3=v2=>String(v2==null?'':v2).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const codeOk=v&&u.searchParams.get('code')===v.roomCode;
  res.writeHead(v&&codeOk?200:403,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','x-frame-options':'SAMEORIGIN','referrer-policy':'strict-origin-when-cross-origin'});
  if(!v||!codeOk){res.end('<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Visita OM</title></head><body style="font-family:Lexend,Arial,sans-serif;padding:24px;background:#F8F9FA"><h1>Link visita non valido</h1><p>Usa il link unico OM ricevuto per la visita a distanza, oppure accedi alla tua area OM.</p><p><a href="/">Torna a OM — si pronuncia home</a></p></body></html>');return}
  const L=(APP._store().listings||[]).find(x=>x.id===v.listingId);
  const when=new Date(v.scheduledAt).toLocaleString('it-IT',{timeZone:'Europe/Rome'});
  const ext=v.status==='confermata'&&v.externalUrl?'<p><a href="'+hesc3(v.externalUrl)+'" target="_blank" rel="noopener" style="display:inline-block;background:#D90429;color:#fff;padding:14px 22px;border-radius:999px;font-weight:900;text-decoration:none">🎥 Apri la stanza video inserita dall’inserzionista</a></p>':'';
  const tour=L&&L.tour360Url?'<p><a href="'+hesc3(L.tour360Url)+'" target="_blank" rel="noopener">🧭 Apri il tour virtuale 360 fornito dall’inserzionista</a></p>':'<p>Tour virtuale 360: non fornito dall’inserzionista per questo annuncio. OM non lo inventa.</p>';
  res.end('<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Visita a distanza OM — '+hesc3(v.listingTitle)+'</title><meta name="robots" content="noindex,nofollow"></head><body style="font-family:Lexend,Arial,sans-serif;margin:0;padding:24px;background:#F8F9FA;color:#111"><main style="max-width:760px;margin:auto;background:#fff;border-radius:20px;padding:26px"><a href="/" style="color:#D90429;font-weight:900;text-decoration:none">OM — si pronuncia home</a><h1>🎥 Visita a distanza</h1><p><b>'+hesc3(v.listingTitle)+'</b></p><p>Codice visita <b>'+hesc3(v.code)+'</b> · Stato: <b>'+hesc3(v.status)+'</b><br>Quando: <b>'+hesc3(when)+'</b> · Durata prevista: '+v.durationMin+' minuti<br>Partecipanti: '+hesc3((v.participants||[]).join(', '))+'</p>'+ext+tour+'<h2>Come funziona</h2><ol><li>All’ora indicata apri questa pagina dal link unico OM.</li><li>Se l’inserzionista ha confermato e inserito il link della sua stanza video gratuita, lo trovi qui sopra.</li><li>Se non c’è un link video, OM non finge una videochiamata: collegatevi con i contatti concordati tramite OM.</li><li>Non pagare fuori dai canali verificabili e verifica sempre immobile, prezzo e disponibilità.</li></ol>'+(L?'<p><a href="/annuncio/'+hesc3(L.id)+'">Apri la scheda annuncio OM</a></p>':'')+'</main></body></html>');
  return;
 }
 if(u.pathname.startsWith('/citta/')){
  const slug=decodeURIComponent(u.pathname.slice(7)).toLowerCase().replace(/[^a-z-]/g,'').slice(0,40);
  const cities={milano:['Milano','Italia'],'roma':['Roma','Italia'],molfetta:['Molfetta','Italia'],dubai:['Dubai','Emirati Arabi Uniti'],londra:['Londra','Regno Unito'],torino:['Torino','Italia'],napoli:['Napoli','Italia']};
  const c=cities[slug];
  const hesc2=v=>String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  if(!c){res.writeHead(404,{'content-type':'text/html; charset=utf-8'});res.end('<!doctype html><html lang="it"><title>Città non trovata — OM</title><body style="font-family:sans-serif;padding:24px"><h1>Città non trovata</h1><p><a href="/">Cerca qualsiasi città su OM</a></p></body></html>');return}
  const city=c[0],country=c[1],img=['milano','roma','molfetta','dubai','londra'].includes(slug)?'/city-'+slug+'.jpg':'/hero-om.jpg';
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'public,max-age=3600','x-content-type-options':'nosniff','x-frame-options':'SAMEORIGIN','referrer-policy':'strict-origin-when-cross-origin'});
  res.end('<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Case in vendita e affitto a '+hesc2(city)+' | OM</title><meta name="description" content="Cerca case in vendita, affitto e soggiorni a '+hesc2(city)+' su OM: annunci reali da più portali, foto, prezzo e fonte."><link rel="canonical" href="https://om-wordhome.onrender.com/citta/'+slug+'"><meta property="og:type" content="website"><meta property="og:title" content="Case a '+hesc2(city)+' | OM"><meta property="og:description" content="Una ricerca OM per '+hesc2(city)+', '+hesc2(country)+'."><meta property="og:image" content="https://om-wordhome.onrender.com'+img+'"><link rel="manifest" href="/manifest.webmanifest"><script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@type':'WebPage',name:'Case a '+city+' | OM',url:'https://om-wordhome.onrender.com/citta/'+slug,about:{'@type':'City',name:city,address:{'@type':'PostalAddress',addressCountry:country}}}).replace(/</g,'\\u003c')+'</script></head><body style="font-family:Lexend,Arial,sans-serif;margin:0;background:#F8F9FA;color:#111"><main style="max-width:900px;margin:auto;padding:28px 18px"><a href="/" style="color:#D90429;font-weight:900;text-decoration:none">OM — si pronuncia home</a><h1>Case in vendita e affitto a '+hesc2(city)+'</h1><p>OM confronta annunci reali di portali e agenzie per '+hesc2(city)+', '+hesc2(country)+', in una semplice ricerca. Prezzi e disponibilità degli annunci esterni vanno verificati sulla fonte originale.</p><p><a href="/?city='+encodeURIComponent(city)+'" style="display:inline-block;background:#D90429;color:#fff;padding:14px 22px;border-radius:999px;font-weight:900;text-decoration:none">Cerca casa a '+hesc2(city)+' su OM</a> <a href="/#soggiorni" style="display:inline-block;background:#111;color:#fff;padding:14px 22px;border-radius:999px;font-weight:900;text-decoration:none">Soggiorni e B&amp;B</a></p><p><a href="/citta/milano">Milano</a> · <a href="/citta/roma">Roma</a> · <a href="/citta/molfetta">Molfetta</a> · <a href="/citta/dubai">Dubai</a> · <a href="/citta/londra">Londra</a></p></main></body></html>');
  return;
 }
 if(u.pathname.startsWith('/annuncio/')){
  const lid=decodeURIComponent(u.pathname.slice(10)).slice(0,60);
  const L=(APP._store().listings||[]).find(x=>x.id===lid&&x.status==='pubblicato');
  const hesc=v=>String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  if(!L){res.writeHead(404,{'content-type':'text/html; charset=utf-8'});res.end('<!doctype html><html lang="it"><title>Annuncio non trovato — OM</title><body style="font-family:sans-serif;padding:24px"><h1>Annuncio non trovato</h1><p>Potrebbe essere stato rimosso o messo in pausa.</p><p><a href="/">Torna a OM — si pronuncia home</a></p></body></html>');return}
  L.views=(L.views||0)+1;
  const pub=APP.publicListing(L);
  const desc=hesc((L.description||'').slice(0,160));
  const img=L.photos&&L.photos[0]&&!String(L.photos[0]).startsWith('data:')?hesc(L.photos[0]):'';
  const ld=JSON.stringify({'@context':'https://schema.org','@type':'RealEstateListing',name:L.title,description:(L.description||'').slice(0,500),url:'https://om-wordhome.onrender.com/annuncio/'+L.id,offers:{'@type':'Offer',price:L.price,priceCurrency:L.currency},address:{'@type':'PostalAddress',addressLocality:L.city,addressCountry:L.country}});
  const photos=(L.photos||[]).map(ph=>'<img src="'+hesc(ph)+'" alt="'+hesc(L.title)+'" style="width:100%;max-width:720px;border-radius:14px;margin:8px 0">').join('');
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'public,max-age=300','x-content-type-options':'nosniff','x-frame-options':'SAMEORIGIN','referrer-policy':'strict-origin-when-cross-origin'});
  res.end('<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+hesc(L.title)+' — '+hesc(L.city)+' | OM</title><meta name="description" content="'+desc+'"><meta property="og:title" content="'+hesc(L.title)+'"><meta property="og:description" content="'+desc+'">'+(img?'<meta property="og:image" content="'+img+'">':'')+'<link rel="canonical" href="https://om-wordhome.onrender.com/annuncio/'+hesc(L.id)+'"><script type="application/ld+json">'+ld.replace(/</g,'\\u003c')+'</script></head><body style="font-family:Lexend,Arial,sans-serif;margin:0;padding:20px;background:#F8F9FA;color:#111"><a href="/" style="color:#D90429;font-weight:800;text-decoration:none">OM — si pronuncia home</a><h1>'+hesc(L.title)+'</h1><p><b>'+hesc(L.currency)+' '+Number(L.price).toLocaleString('it-IT')+(L.operation==='soggiorno'?'/notte':'')+'</b> · '+hesc(L.operation)+' · '+hesc([L.zone,L.city,L.country].filter(Boolean).join(', '))+(L.sqm?' · '+L.sqm+' mq':'')+(L.rooms?' · '+L.rooms+' vani':'')+'</p>'+photos+'<p style="white-space:pre-wrap;max-width:720px">'+hesc(L.description)+'</p>'+(L.tour360Url?'<p><a href="'+hesc(L.tour360Url)+'" target="_blank" rel="noopener">🧭 Tour virtuale 360 fornito dall’inserzionista</a></p>':'<p><small>Tour virtuale 360: non fornito dall’inserzionista.</small></p>')+(L.remoteVisit?'<p><small>🎥 Visita a distanza disponibile su richiesta dalla scheda OM in home (account gratuito).</small></p>':'')+'<p><a href="'+hesc(L.mapUrl||'#')+'" target="_blank" rel="noopener">Vedi zona sulla mappa</a> · <a href="/#annunci-om">Altri annunci su OM</a></p><p><small>Annuncio pubblicato direttamente su OM da '+(L.agencyName?hesc(L.agencyName):'privato/host')+'. Verifica sempre dati e disponibilità con l’inserzionista.</small></p></body></html>');
  return;
 }
 const f=u.pathname==='/'?'index.html':u.pathname.slice(1);
 const STATIC_OK=new Set(['index.html','om-app.js','ai.js','live-search.js','paolo.jpg','robots.txt','sitemap.xml','manifest.webmanifest','sw.js','icon-192.png','icon-512.png','hero-om.jpg','city-milano.jpg','city-roma.jpg','city-dubai.jpg','city-londra.jpg','city-molfetta.jpg','service-interior.jpg','service-villa.jpg']);
 if(!STATIC_OK.has(f)||!fs.existsSync(path.join(__dirname,f))){res.writeHead(404);res.end('not found');return}
 const ct=f.endsWith('.webmanifest')?'application/manifest+json':f.endsWith('.svg')?'image/svg+xml':f.endsWith('.js')?'text/javascript':f.endsWith('.xml')?'application/xml':f.endsWith('.jpg')||f.endsWith('.jpeg')?'image/jpeg':f.endsWith('.png')?'image/png':f.endsWith('.txt')?'text/plain':'text/html; charset=utf-8';
 res.writeHead(200,{'content-type':ct,'cache-control':(f==='index.html'||f==='om-app.js'||f==='sw.js'||f==='manifest.webmanifest')?'no-cache':'public,max-age=86400','x-content-type-options':'nosniff','x-frame-options':'SAMEORIGIN','referrer-policy':'strict-origin-when-cross-origin'});
 const stream=fs.createReadStream(path.join(__dirname,f));stream.on('error',()=>{if(!res.headersSent)res.writeHead(500);res.end('error')});stream.pipe(res);
});
APP.init().then(r=>{console.log('OM store',JSON.stringify(r));if(r.failClosed){console.error('OM fail-closed: database configurato ma non caricato, server non avviato');process.exit(1)}server.listen(process.env.PORT||3000);});
}
module.exports={AI,APP,fetchExternalItems,getTavilyStatus:()=>tavilyStatus,getBraveStatus:()=>braveStatus,getExaStatus:()=>exaStatus,parseBraveResults,parseExaResults,norm,wordIn,priceNum,priceInfo,priceCandidates,currencyOf,sqmNum,roomsNum,roomsInfo,isListing,isCategoryPage,search,applySearchFilters,zonesFor,CITY_COUNTRY,ALIAS,PORTALS_BY_COUNTRY,searchStays,hasAmenities,isStayListing,nightlyPrice,stayGuestsOf,stayRatingOf,stayQueries,portalSearchLinks,withStayParams,cleanListingTitle,cleanListingText,truncateClean,cityMismatch,cityMatchState,dedupeSearchResults,pickImageUrl,extractPageImage,listingKind,rankSearchResults,priceFmt,currencySymbol,groupNum,priceStats,bathsNum,floorNum,filterSearchResults,haversineKm,listingsInArea,extractGeo};
