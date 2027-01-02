const http=require('http'),fs=require('fs'),path=require('path'),zlib=require('zlib'),crypto=require('crypto');
const cspFor=nonce=>"default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self' https:; img-src 'self' data: https:; media-src 'self' data: https:; connect-src 'self' https:; script-src 'self' https://www.googletagmanager.com"+(nonce?" 'nonce-"+nonce+"'":'')+"; style-src 'self' https:"+(nonce?" 'nonce-"+nonce+"'":'')+"; style-src-attr 'unsafe-inline'; font-src 'self' data: https:";
const SEC_HEADERS={'x-content-type-options':'nosniff','x-frame-options':'SAMEORIGIN','referrer-policy':'strict-origin-when-cross-origin','permissions-policy':'camera=(), microphone=(), geolocation=(self)','cross-origin-opener-policy':'same-origin','content-security-policy':cspFor('')};
const secH=(req,nonce)=>({...SEC_HEADERS,'content-security-policy':cspFor(nonce||''),...(req&&req.headers['x-forwarded-proto']==='https'?{'strict-transport-security':'max-age=31536000; includeSubDomains'}:{})});
const capMap=(m,max=300)=>{while(m.size>max)m.delete(m.keys().next().value)};
const {rateLimitIp}=require('./client-ip');
const searchHits=new Map(); const searchRateLimited=req=>{const ip=rateLimitIp(req);const now=Date.now();const a=(searchHits.get(ip)||[]).filter(t=>now-t<60000);a.push(now);searchHits.set(ip,a);capMap(searchHits,2000);return a.length>120};
const AI=require('./ai.js');
const APP=require('./app.js');
const LANDING=require('./landing-strutture');
const MASTER=require('./master-assoluto-core.js'); // Master Assoluto staging
const PORTAL_REGISTRY=require('./portal-registry.js');const SEO_CONTENT=require('./seo-content');const GUIDE_CONTENT=require('./guide-content');
const SOURCE_MANAGER=require('./source-manager.js');
const dec=s=>(s||'').replace(/<!\[CDATA\[|\]\]>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
const norm=s=>(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
const escRe=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const wordIn=(text,word)=>!!word&&new RegExp('(^|[^a-z0-9])'+escRe(norm(word))+'([^a-z0-9]|$)').test(norm(text));
// Importi italiani: "1.200" = 1200 (punto migliaia), "1.200,50" = 1200.5,
// "1.200.000" = 1200000; il punto resta decimale se non segue il gruppo da 3
// cifre ("1.2" = 1.2, "120.50" = 120.5). Mai parseFloat nudo sui budget:
// "1.200" letto 1.2 azzerava i filtri prezzo.
function parseItalianAmount(v){
 if(typeof v==='number')return Number.isFinite(v)?v:0;
 let t=String(v==null?'':v).trim().replace(/[^0-9.,-]/g,'');
 if(!t||t==='-'||t==='.'||t===',')return 0;
 const neg=t.startsWith('-');t=t.replace(/-/g,'');
 if(t.includes(',')){ // virgola decimale: i punti sono migliaia
  const parts=t.split(',');const dec=parts.pop();t=parts.join('').replace(/\./g,'')+'.'+dec.replace(/\./g,'');
 }else if(/^\d{1,3}(\.\d{3})+$/.test(t)){t=t.replace(/\./g,'');} // solo migliaia
 const n=parseFloat(t);return Number.isFinite(n)?(neg?-n:n):0;
}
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
 const median=a=>!a.length?0:(a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2);
 return {count:vals.length,medianEurMq:Math.round(median(vals)),q1EurMq:vals.length?Math.round(pick(vals,.25)):0,q3EurMq:vals.length?Math.round(pick(vals,.75)):0,medianPrice:Math.round(median(prices)),sources:[...new Set(rows.map(x=>x.source).filter(Boolean))],generatedAt:new Date().toISOString(),note:vals.length>=3?'Calcolato dagli annunci raccolti da OM, non dato ufficiale OMI.':'Comparabili insufficienti: OMHOME.IT non inventa prezzi.'};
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
 // Priorita titolo (parte B 2027-01-02): segnali locali in zona titolo
 // (index<90, "all" mette il titolo per primo) vincono su conflitti in
 // descrizione. Due espliciti distinti in titolo = ignoto; tipologia
 // nominata vs esplicito in titolo = primo segnale (il secondo e di
 // solito un campo concatenato, es. "Trilocale ... 1 locali" -> 3,
 // "7 locali ... dependance monolocale" -> 7: suite test-prezzi).
 const tExpl=expl.filter(x=>x.index<90),tNamed=named.filter(x=>x.index<90);
 const tExplVals=[...new Set(tExpl.map(x=>x.n))],tNamedVals=[...new Set(tNamed.map(x=>x.n))];
 if(tExplVals.length>1)return{n:0,label:''};
 if(tExpl.length&&tNamed.length){const first=[...tExpl,...tNamed].sort((a,b)=>a.index-b.index)[0];return{n:first.n,label:first.n+' locali'}}
 if(tExplVals.length===1)return{n:tExplVals[0],label:tExplVals[0]+' locali'};
 if(tNamedVals.length===1)return{n:tNamedVals[0],label:tNamedVals[0]+' locali'};
 if(tNamedVals.length>1)return{n:0,label:''};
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
 // Preposizione incollata alla città dagli highlights: aMolfetta, inMilano.
 t=t.replace(/([a-zàèéìòù])(a|in|di|da)([A-ZÀ-Ö][a-zàèéìòù]{2,})(?=$|[^A-Za-zÀ-Öà-öø-ÿ])/g,(m,pre,prep,city)=>CITY_COUNTRY[norm(city)]?pre+' '+prep+' '+city:m);
 t=t.replace(/(^|[^A-Za-zÀ-Öà-öø-ÿ])(a|in|di|da)([A-ZÀ-Ö][a-zàèéìòù]{2,})(?=$|[^A-Za-zÀ-Öà-öø-ÿ])/g,(m,pre,prep,city)=>CITY_COUNTRY[norm(city)]?pre+prep+' '+city:m);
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
 if(/\b(terreno|terreni|land plot|parcela|grundstuck)\b/.test(t))return'terreno';
 if(commercial)return'commerciale';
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
function energyClassOfText(s){const m=norm(s).match(/(?:classe energetica|energy class|ape|certificazione energetica)\s*[:=]?\s*(a[1-4]?|b|c|d|e|f|g)\b/);return m?m[1].toUpperCase():''}
function conditionOfText(s){const t=norm(s);
 if(/da ristrutturare|da ristrutturar|to renovate|needs renovation/.test(t))return 'da ristrutturare';
 if(/in costruzione|under construction|nuova costruzione/.test(t))return 'in costruzione';
 if(/ristrutturat|renovated|ristrutturazione recente/.test(t))return 'ristrutturato';
 if(/\bnuovo\b|mai abitato|new build/.test(t))return 'nuovo';
 if(/buono stato|buone condizioni|good condition/.test(t))return 'buono';
 return ''}
function furnishedOfText(s){const t=norm(s);
 if(/non arredat|unfurnished|senza arredi/.test(t))return false;
 if(/arredat|furnished|ammobiliat/.test(t))return true;
 return null}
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

// NOTA regressione Milano/Londra 0: NON bloccare "in vendita a Milano -"
// ne "for sale in London -": sono titoli di schede singole dei portali
// ("Trilocale in vendita a Milano - Via Rasori 12"). Le categorie plurali
// ("Appartamenti in vendita a Milano", "Flats for sale in London") le
// scarta isCategoryPage. Idem "property for sale in": singolo Zoopla
// "2 bed property for sale in Islington, London" restare; la categoria
// "Property for sale in London" la scarta isCategoryPage.
const BAD=/(\/news|\/blog|\/valutazione|\/agenzia\b|vendita-case\/|vendita\/residenziale|\/categorie|[?&]pag=|property-for-sale|realestateandhomes-search|\/prezzi\b|guida|come acquistare|investire a|comprare casa a|piu costoso|area guide|\/agent\b|real estate agent|\/s\/properties|apartments for sale in|homes for sale in|properties for sale in|case in vendita a|appartamenti in vendita a|immobili in vendita a|appartamenti costosi|servizi immobiliari|agenzia immobiliare|annunci immobiliari \||real estate for sale in|casas en venta en|inmuebles en venta en|imoveis a venda em|immobilier a vendre a|immobilien in .* kaufen)/i;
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
 // Indirizzo EN suffisso ("Camden Road, London NW1 9AA"): il pattern
 // prefisso via/street+nome non lo vedeva e il titolo solo-indirizzo
 // cadeva come aggregato se la descrizione citava conteggi portale.
 const hasAddress=/\b(via|corso|viale|piazza|strada|lungomare|contrada|street|road|avenue|calle|carrera|avenida|rua|strasse|platz)\b\s+[a-z]/.test(title)
  ||/\b[a-z]{3,}\s+(road|street|avenue|square|lane|drive|place|hill|grove|crescent|terrace|close|court|walk|row|gardens|broadway|embankment)\b/.test(title)
  ||/\b[a-z]{1,2}\d[a-z\d]?\s+\d[a-z]{2}\b/.test(title);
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
 // Alias stessa città mai mismatch: Londra cercata, titolo "London"
 // (e Milano/Milan, Roma/Rome, Parigi/Paris...) è la stessa città, non
 // un comune diverso. Senza questo Londra dava sempre 0.
 const sameCity=new Set([c,ALIAS[c],...Object.keys(ALIAS).filter(k=>ALIAS[k]===c)].filter(Boolean));
 const known=[...Object.keys(CITY_COUNTRY),...EXTRA_COMUNI].filter(k=>k&&!sameCity.has(k)&&k.length>=4).sort((a,b)=>b.length-a.length);
 for(const k of known){
  if(!wordIn(title,k))continue;
  // Nome via, non comune: "via Roma 10 a Verona" resta Verona.
  if(new RegExp('\\b(via|corso|viale|piazza|strada|lungomare|contrada)\\s+'+escRe(k)+'\\b').test(title)
     &&!new RegExp('\\b(a|in|comune di)\\s+'+escRe(k)+'\\b').test(title))continue;
  // Via EN col nome di un'altra città: "Liverpool Road, Islington,
  // London", "Manchester Road", "Birmingham Road" sono vie londinesi,
  // non annunci di Liverpool/Manchester/Birmingham (Londra live 0).
  if(new RegExp('\\b'+escRe(k)+'\\s+(road|street|avenue|square|lane|drive|place|hill|grove|crescent|terrace|close|court|walk|row|gardens|broadway|embankment)\\b').test(title))continue;
  // Il comune diverso è nel titolo: la città cercata vale solo se è
  // anch'essa luogo esplicito nel titolo (non provincia/vicino/zona).
  const otherExplicit=new RegExp('(^|[^a-z0-9])(a|in|di|comune di)?\\s*'+escRe(k)+'([^a-z0-9]|$)').test(title);
  if(!otherExplicit)continue;
  // Citta cercata luogo esplicito PRIMA dell'altro comune, e altro comune
  // solo come riferimento vicino/dintorni: singolo vero, resta.
  const searchedPlace=new RegExp('\\b(a|in)\\s+('+[...sameCity].map(escRe).join('|')+')\\b').exec(title);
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
// "Via Molfetta 59, San Severo" non e un annuncio a Molfetta: il nome
// citta dentro un nome via (IT prefisso, EN suffisso, slug URL con
// separatori -_/) va tolto prima di cercare la citta cercata.
function stripStreetCity(text,city){
 const c=escRe(norm(city));if(!c)return norm(text);
 return norm(text).replace(/[-_\/]+/g,' ')
  .replace(new RegExp('\\b(via|corso|viale|piazza|strada|lungomare|contrada|vico|traversa|salita|largo)\\s+(per\\s+|di\\s+)?'+c+'\\b','g'),' ')
  .replace(new RegExp('\\b'+c+'\\s+(road|street|avenue|square|lane|drive|place|hill|grove|crescent|terrace|close|court|walk|row|gardens|broadway|embankment)\\b','g'),' ');
}
// Dominio registrabile canonico per dedupe/fonti: app-production.gabetti.it
// -> gabetti.it, ma www.rightmove.co.uk -> rightmove.co.uk (suffissi a
// due livelli mai tagliati con un ingenuo last-2-labels).
const TWO_LEVEL_SUFFIXES=new Set(['co.uk','org.uk','com.au','co.nz','com.br','co.za','com.mx','co.jp']);
function registrableDomain(host){
 const parts=String(host||'').toLowerCase().replace(/^https?:\/\//,'').split(/[/?#]/)[0].replace(/^www\./,'').replace(/\.$/,'').split('.').filter(Boolean);
 if(parts.length<=2)return parts.join('.');
 const last2=parts.slice(-2).join('.');
 return TWO_LEVEL_SUFFIXES.has(last2)?parts.slice(-3).join('.'):last2;
}
function cityMatchState(x,city){
 const hay=(x.title||'')+' '+(x.description||''),c=norm(city||''),alt=ALIAS[c]||'';
 return wordIn(stripStreetCity(hay,c),c)||(alt&&wordIn(stripStreetCity(hay,alt),alt))?'confermata':'non dichiarata';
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
  const src=registrableDomain(r.sourceDomain||r.source||''),orig=r.originalUrl||r.url||'';
  if(!hit){const entry={r,keys,sources:src?[src]:[],originalUrls:orig?[orig]:[]};for(const k of keys)best.set(k,entry);order.push(entry);continue}
  if(src&&!hit.sources.includes(src))hit.sources.push(src);
  if(orig&&!hit.originalUrls.includes(orig))hit.originalUrls.push(orig);
  if(score(r)>score(hit.r)){hit.r=r;for(const k of keys)best.set(k,hit)}
 }
 return order.map(e=>({...e.r,sourceDomain:registrableDomain(e.r.sourceDomain||e.r.source||''),alsoSources:e.sources.filter(x=>x!==registrableDomain(e.r.sourceDomain||e.r.source||'')),originalUrls:e.originalUrls,duplicateSources:e.sources.length}));
}
function isListing(x,city,country,opts){
 const hay=norm(x.title+' '+x.url+' '+(x.description||'')),c=norm(city),alt=ALIAS[c]||'';
 const titleUrl=norm(x.title+' '+x.url);
 // La città deve comparire come parola intera in titolo/URL, oppure in descrizione se anche la nazione è citata.
 const inTitle=wordIn(stripStreetCity(titleUrl,c),c)||(alt&&wordIn(stripStreetCity(titleUrl,alt),alt));
 const countryEn=COUNTRY_EN[norm(country)]||country||'';
 const inDesc=(wordIn(stripStreetCity(hay,c),c)||(alt&&wordIn(stripStreetCity(hay,alt),alt)))&&(countryEn&&wordIn(hay,countryEn)||wordIn(hay,country));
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
// Diagnostica per fonte: missing/quota/auth/error/empty/filtered-zero/ok.
// "empty" = la fonte ha risposto con 0 risultati; "filtered-zero" = risultati
// grezzi presenti ma nessuno utilizzabile secondo il validator del chiamante.
// In entrambi i casi si passa alla fonte successiva: una risposta vuota o
// inutilizzabile di Exa non deve più fermare Brave/Bing/Tavily (single point
// of failure). Nessuna chiave viene mai esposta nella diagnostica.
let lastExternalDiagnostics=null;
function sourceStateFor(http){return (http===401||http===403)?'auth':(http===402||http===429||http===432||http===433)?'quota':'error'}
function fetchErrorState(e){return (e&&(e.name==='TimeoutError'||e.name==='AbortError'||/timeout|timed out|aborted/i.test(e.message||'')))?'timeout':'error'}
async function fetchExternalItems(queries,opts){
 opts=opts||{};const maxQueries=Math.max(1,Math.min(12,opts.maxQueries||4)),numResults=opts.numResults||10;
 const targetUsable=Math.max(0,Math.min(90,opts.targetUsable||0)),batchSize=Math.max(1,Math.min(maxQueries,opts.batchSize||maxQueries));
 queries=[...new Map((queries||[]).map(x=>[norm(x),x])).values()].slice(0,maxQueries);
 const startedAt=Date.now(),deadlineMs=Math.max(1000,Math.min(30000,opts.deadlineMs||25000));let providerCalls=0;
 const remainingMs=()=>Math.max(250,deadlineMs-(Date.now()-startedAt));
 const providerTimeout=ms=>AbortSignal.timeout(Math.max(250,Math.min(ms,remainingMs())));
 const validator=typeof opts.validator==='function'?opts.validator:null;
 const doFetch=opts.fetchImpl||globalThis.fetch;
 const usable=items=>validator?items.filter(it=>{try{return !!validator(it)}catch(e){return false}}).length:items.length;
 const diag={sources:{},rawCount:0,keptCount:0,budget:{maxQueries,deadlineMs,providerCalls:0,elapsedMs:0,targetUsable,batchSize,queriesUsed:0,stoppedEarly:false}};
 const uniqueUsable=items=>{const seen=new Set();for(const it of items||[]){if(validator&&!usable([it]))continue;let k=it.url;try{const u=new URL(it.url);k=u.hostname+u.pathname}catch(e){}seen.add(k)}return seen.size};
 const runBatches=async(runOne,itemsSoFar)=>{for(let i=0;i<queries.length;i+=batchSize){const batch=queries.slice(i,i+batchSize);diag.budget.queriesUsed=Math.max(diag.budget.queriesUsed,i+batch.length);await Promise.all(batch.map(runOne));if(targetUsable&&uniqueUsable(itemsSoFar())>=targetUsable&&i+batchSize<queries.length){diag.budget.stoppedEarly=true;break}}};
 const finishDiag=()=>{diag.budget.providerCalls=providerCalls;diag.budget.elapsedMs=Date.now()-startedAt;return diag};
 const all=[];
 const record=(name,state,raw,http)=>{const kept=usable(raw);
  diag.sources[name]={state:state==='answered'?(kept?'ok':(raw.length?'filtered-zero':'empty')):state,
   rawCount:raw.length,keptCount:kept,http:http||0};
  diag.rawCount+=raw.length;diag.keptCount+=kept;all.push(...raw);return kept;};
 const setStatus=(name)=>{const d=diag.sources[name];const st={state:d.state,http:d.http,at:new Date().toISOString()};
  if(name==='exa')exaStatus=st;else if(name==='brave')braveStatus=st;else if(name==='tavily')tavilyStatus=st;};
 // 1) Exa
 if(!process.env.EXA_API_KEY){diag.sources.exa={state:'missing',rawCount:0,keptCount:0,http:0};setStatus('exa');}
 else{
  const items=[];let answered=false,http=0,errState='';
  await runBatches(async x=>{
   let q=x,domains=null;
   if(opts.includeDomains){domains=[...x.matchAll(/site:([a-z0-9.-]+)/gi)].map(m=>m[1].replace(/\/$/,''));if(domains.length)q=x.replace(/\s*\bOR\b\s*site:[a-z0-9.-]+/gi,'').replace(/\s*site:[a-z0-9.-]+/gi,'').replace(/\s+/g,' ').trim();else domains=null}
   // REGRESSIONE Master360: contents.summary NON è supportato da type:'lite'
   // (Exa risponde 400 INVALID_REQUEST_BODY) e azzerava tutte le ricerche.
   // Su lite sono validi text+highlights. Se Exa risponde 400, retry una
   // volta con payload minimo precedente (solo highlights), mai summary.
   const exaCall=async(contents)=>{
    providerCalls++;const r=await doFetch('https://api.exa.ai/search',{method:'POST',
     headers:{'content-type':'application/json','x-api-key':process.env.EXA_API_KEY},
     body:JSON.stringify({query:q,type:'lite',numResults,contents,...(domains?{includeDomains:domains}:{})}),
     signal:providerTimeout(10000)});
    const j=await r.json().catch(()=>({}));return{r,j}};
   try{let{r,j}=await exaCall({text:{maxCharacters:1500},highlights:true});
    if(r.status===400){const retry=await exaCall({highlights:true});r=retry.r;j=retry.j}
    if(r.ok){answered=true;http=r.status;items.push(...parseExaResults(j))}
    else{http=r.status;errState=sourceStateFor(r.status)}
   }catch(e){errState=errState||fetchErrorState(e)}
  },()=>items);
  const kept=record('exa',answered?'answered':(errState||'error'),items,http);setStatus('exa');
  if(kept>0){finishDiag();lastExternalDiagnostics=diag;all.diagnostics=diag;return all}
 }
 // 2) Brave (anche se Exa ha risposto vuoto o tutto filtrato)
 if(!process.env.BRAVE_API_KEY){diag.sources.brave={state:'missing',rawCount:0,keptCount:0,http:0};setStatus('brave');}
 else{
  const items=[];let answered=false,http=0,errState='';
  await runBatches(async x=>{
   try{providerCalls++;const r=await doFetch('https://api.search.brave.com/res/v1/web/search?q='+encodeURIComponent(x)+'&count=20&extra_snippets=true',
     {headers:{accept:'application/json','x-subscription-token':process.env.BRAVE_API_KEY},signal:providerTimeout(10000)});
    const j=await r.json().catch(()=>({}));
    if(r.ok){answered=true;http=r.status;items.push(...parseBraveResults(j))}
    else{http=r.status;errState=sourceStateFor(r.status)}
   }catch(e){errState=errState||fetchErrorState(e)}
  },()=>items);
  const kept=record('brave',answered?'answered':(errState||'error'),items,http);setStatus('brave');
  if(kept>0){finishDiag();lastExternalDiagnostics=diag;all.diagnostics=diag;return all}
 }
 // 3) Bing RSS + Tavily insieme
 const bingItems=[],tavilyItems=[];let bingAnswered=false,bingHttp=0,bingErr='',tavilyAnswered=false,tavilyHttp=0,tavilyErr='';
 await runBatches(async x=>{const qi=queries.indexOf(x);
  try{providerCalls++;const r=await doFetch('https://www.bing.com/search?format=rss&count=20&q='+encodeURIComponent(x),{headers:{'user-agent':'Mozilla/5.0'},signal:providerTimeout(8000)});
   bingHttp=r.status;const xml=await r.text();if(r.ok)bingAnswered=true;
   for(const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)){const b=m[1],g=t=>dec((b.match(new RegExp('<'+t+'[^>]*>([\\s\\S]*?)</'+t+'>'))||[])[1]||'');bingItems.push({title:g('title'),url:g('link'),description:g('description')})}
  }catch(e){bingErr=bingErr||fetchErrorState(e)}
  if(process.env.TAVILY_API_KEY&&qi<4){try{providerCalls++;const r=await doFetch('https://api.tavily.com/search',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+process.env.TAVILY_API_KEY},body:JSON.stringify({query:x,max_results:20,search_depth:'basic',include_images:false}),signal:providerTimeout(10000)});const j=await r.json().catch(()=>({}));
   tavilyHttp=r.status;
   if(r.ok){tavilyAnswered=true;(j.results||[]).forEach(it=>tavilyItems.push({title:it.title,url:it.url,description:dec(it.content||'')}))}
   else tavilyErr=sourceStateFor(r.status);
  }catch(e){tavilyErr=tavilyErr||fetchErrorState(e)}}
 },()=>[...new Map(bingItems.map(it=>[it.url+'|'+norm(it.title),it])).values(),...tavilyItems]);
 // Bing RSS restituisce spesso gli stessi 10 risultati generici per ogni
 // query (verificato live): dedupe grezzi per URL+titolo prima della
 // diagnostica, così rawCount non gonfia a 80 copie identiche.
 const bingUnique=[...new Map(bingItems.map(it=>[it.url+'|'+norm(it.title),it])).values()];
 record('bing',bingAnswered?'answered':(bingErr||'error'),bingUnique,bingHttp);
 if(!process.env.TAVILY_API_KEY)diag.sources.tavily={state:'missing',rawCount:0,keptCount:0,http:0};
 else record('tavily',tavilyAnswered?'answered':(tavilyErr||'error'),tavilyItems,tavilyHttp);
 setStatus('tavily');finishDiag();
 lastExternalDiagnostics=diag;all.diagnostics=diag;return all;
}
const externalDiagnostics=()=>lastExternalDiagnostics;
// Aggregato leggibile per fonte, es. "exa:filtered-zero,brave:missing,bing:ok,tavily:quota".
const externalSourceState=(diag)=>{
 const d=diag||lastExternalDiagnostics;
 if(d&&d.sources)return ['exa','brave','bing','tavily'].filter(k=>d.sources[k]).map(k=>k+':'+d.sources[k].state).join(',');
 return 'exa:'+exaStatus.state+',brave:'+braveStatus.state+',tavily:'+tavilyStatus.state;
};
const externalNote=(diag)=>{
 const d=diag||lastExternalDiagnostics;
 const states=d&&d.sources?Object.values(d.sources).map(x=>x.state):[exaStatus.state,braveStatus.state,tavilyStatus.state];
 if(!states.length||states.some(x=>x==='ok'))return '';
 if(states.every(x=>['quota','missing'].includes(x)))
  return 'Fonte esterna temporaneamente non disponibile: crediti di ricerca esauriti o non configurati. Riprova più tardi o apri i portali collegati.';
 if(states.some(x=>x==='timeout'))
  return 'Una fonte esterna non ha risposto entro il tempo limite (timeout): riprova tra poco o apri i portali collegati.';
 if(states.some(x=>x==='auth'))
  return 'Fonte esterna temporaneamente non disponibile: chiave di ricerca non valida.';
 if(states.some(x=>x==='filtered-zero'))
  return 'Le fonti esterne hanno risposto ma nessuna scheda è risultata utilizzabile per questa ricerca (pagine categoria o fuori zona scartate): non significa che non esistano risultati.';
 if(states.some(x=>x==='empty'))
  return 'Le fonti esterne non hanno restituito risultati per questa ricerca: non significa che non esistano risultati.';
 return '';
};
const cache=new Map();
const SEARCH_CACHE_MS=6*60*60*1000; // 6h solo per risultati validi: ogni ricerca nuova costa crediti
const NEGATIVE_CACHE_MS=5*60*1000; // zero per quota/auth/missing: 5 min
const NEGATIVE_CACHE_SHORT_MS=60*1000; // zero filtered/empty: 60s, non congelare regressioni/filtri
// MASTER360 P2 filtri intervallo stretti (esterni + OM): filtro numerico
// attivo + dato ignoto = escluso e contato (excludedUnknown, dichiarato).
// Classe/stato/arredato solo se dichiarati. Sort con ignoti in fondo;
// default OM first. Paginazione limit (max 100) / offset.
function searchFiltersFromQuery(q){
 const g=(...ks)=>{for(const k of ks){const v=q.get(k);if(v!=null&&String(v).trim()!=='')return String(v).trim()}return ''};
 return {q:g('q','query','keyword'),priceMin:g('priceMin','budgetMin'),priceMax:g('priceMax','budgetMax','budget'),
  budgetMax:g('priceMax','budgetMax','budget'),sqmMin:g('sqmMin','mqMin','mq'),sqmMax:g('sqmMax','mqMax'),
  roomsMin:g('roomsMin','vaniMin','vani'),roomsMax:g('roomsMax','vaniMax'),
  bathsMin:g('bathsMin','bathroomsMin'),bathsMax:g('bathsMax','bathroomsMax'),
  floorMin:g('floorMin'),floorMax:g('floorMax'),floor:g('floor'),
  energyClass:g('energyClass','energy'),condition:g('condition','stato'),furnished:g('furnished','arredato'),
  publisherType:g('publisherType'),publishedAfter:g('publishedAfter','dateFrom'),
  publishedBefore:g('publishedBefore','dateTo'),publishedWithinDays:g('publishedWithinDays','publishedDays'),
  sort:g('sort'),limit:g('limit'),offset:g('offset'),type:g('type'),onlyPhoto:g('onlyPhoto','photo','photos'),
  region:g('region'),province:g('province'),category:g('category'),
  bedroomsMin:g('bedroomsMin'),bedroomsMax:g('bedroomsMax'),energyMin:g('energyMin'),
  heating:g('heating'),features:g('features','feature'),luxury:g('luxury'),
  auctionOnly:g('auctionOnly'),mode:g('mode'),onlyFloorplan:g('onlyFloorplan'),
  source:g('source'),publisher:g('publisher')};
}
function applySearchFilters(out,f){
 f=f||{};
 const num=v=>{const n=parseItalianAmount(v);return n>0?n:null};
 const intv=v=>{if(v==null||String(v).trim()==='')return null;const n=parseInt(v,10);return Number.isFinite(n)&&n>=0?n:null};
 const F={q:String(f.q||'').slice(0,120),
  priceMin:num(f.priceMin),priceMax:num(f.priceMax||f.budgetMax),
  sqmMin:num(f.sqmMin),sqmMax:num(f.sqmMax),
  roomsMin:intv(f.roomsMin),roomsMax:intv(f.roomsMax),
  bathsMin:intv(f.bathsMin),bathsMax:intv(f.bathsMax),
  floorMin:intv(f.floorMin),floorMax:intv(f.floorMax),floor:String(f.floor||''),
  energyClass:String(f.energyClass||'').toUpperCase().replace(/[^A-G0-9]/g,''),
  condition:String(f.condition||''),furnished:String(f.furnished==null?'':f.furnished),
  publisherType:String(f.publisherType||''),type:String(f.type||''),onlyPhoto:['1','true','yes'].includes(String(f.onlyPhoto||'').toLowerCase()),
  publishedAfter:String(f.publishedAfter||''),publishedBefore:String(f.publishedBefore||''),
  publishedWithinDays:intv(f.publishedWithinDays),sort:String(f.sort||'relevance')};
 if(!/^(A[1-4]?|B|C|D|E|F|G)$/.test(F.energyClass))F.energyClass='';
 const limit=Math.min(100,Math.max(1,intv(f.limit)==null?100:intv(f.limit)));
 const offset=Math.max(0,intv(f.offset)||0);
 const tokens=norm(F.q).split(' ').filter(t=>t.length>=2);
 const afterMs=F.publishedWithinDays>0?Date.now()-F.publishedWithinDays*86400000
  :(F.publishedAfter?Date.parse(F.publishedAfter):null);
 const beforeMs=F.publishedBefore?Date.parse(F.publishedBefore)+86399999:null;
 const range=(v,min,max,allowZero)=>{
  if(min==null&&max==null)return 'ok';
  if(v==null||(v===0&&!allowZero))return 'unknown';
  if(min!=null&&v<min)return 'known';
  if(max!=null&&v>max)return 'known';
  return 'ok';};
 // Esterni: mai forzare city/country/zone cercate come dichiarate dalla
 // fonte (San Severo diventava Molfetta/Puglia inventate). La citta
 // cercata resta in searchedCity/searchedZone, etichettata come tale.
 // Annunci OM (omListingId) invariati: city/country sono i loro dati.
 const all=(out.results||[]).map(r=>MASTER.enrich(r.omListingId?{...r}
  :{...r,city:r.city||'',country:r.country||'',zone:r.zone||'',searchedCity:out.city||'',searchedZone:out.zone||''}));
 let excludedUnknown=0,excludedKnown=0;
 const kept=[];
 for(const r of all){
  const hay=norm((r.title||'')+' '+(r.description||'')+' '+(r.source||''));
  if(/\b(trattativa conclusa|venduto|venduta|sold|under offer accepted)\b/.test(hay)){excludedKnown++;continue}
  if(F.onlyPhoto){const imgs=[r.image,...(r.photos||[])].filter(x=>x&&!/placeholder|no[-_ ]?image|logo|icon/i.test(String(x)));if(!imgs.length){excludedUnknown++;continue}}
  if(F.type){const wt=norm(F.type);const kind=r.kind||listingKind(r.title,r.description,r.url);
   const typeOk=/commercial|industri/.test(wt)?kind==='commerciale'
    :/terreno/.test(wt)?kind==='terreno'||/\bterreno\b/.test(hay)
    :/villa/.test(wt)?/\bvilla\b/.test(hay)
    :/attico/.test(wt)?/\battico\b|penthouse/.test(hay)
    :/lusso/.test(wt)?/lusso|luxury|prestigio/.test(hay)
    :/appartamento/.test(wt)?kind==='residenziale'&&!/\bvilla\b/.test(norm(r.title||''))
    :hay.includes(wt);
   if(!typeOk){excludedKnown++;continue}}
  if(tokens.length&&!tokens.every(t=>hay.includes(t))){excludedKnown++;continue}
  if(F.publisherType&&norm(r.publisherType||'')!==norm(F.publisherType)){excludedKnown++;continue}
  const checks=[
   range(r.priceNum||null,F.priceMin,F.priceMax),
   range(r.sqmNum||null,F.sqmMin,F.sqmMax),
   range(r.roomsNum||null,F.roomsMin,F.roomsMax),
   range(r.bathsNum==null?null:r.bathsNum,F.bathsMin,F.bathsMax,true),
   range(r.floorNum,F.floorMin,F.floorMax,true)];
  if(F.floor==='terra')checks.push(r.floorNum==null?'unknown':r.floorNum===0?'ok':'known');
  if(F.floor==='alto')checks.push(r.floorNum==null?'unknown':r.floorNum>=3?'ok':'known');
  if(/^\d+$/.test(F.floor))checks.push(r.floorNum==null?'unknown':r.floorNum===parseInt(F.floor,10)?'ok':'known');
  if(F.energyClass)checks.push(!r.energyClass?'unknown':String(r.energyClass).toUpperCase()===F.energyClass?'ok':'known');
  if(F.condition)checks.push(!r.condition?'unknown':norm(r.condition).includes(norm(F.condition))?'ok':'known');
  if(F.furnished==='1'||F.furnished==='true')checks.push(r.furnished==null?'unknown':r.furnished===true?'ok':'known');
  if(F.furnished==='0'||F.furnished==='false')checks.push(r.furnished==null?'unknown':r.furnished===false?'ok':'known');
  const pubMs=r.publishedAt?Date.parse(r.publishedAt):NaN;
  if(afterMs!=null&&Number.isFinite(afterMs))checks.push(!Number.isFinite(pubMs)?'unknown':pubMs>=afterMs?'ok':'known');
  if(beforeMs!=null&&Number.isFinite(beforeMs))checks.push(!Number.isFinite(pubMs)?'unknown':pubMs<=beforeMs?'ok':'known');
  if(checks.includes('unknown')){excludedUnknown++;continue}
  if(checks.includes('known')){excludedKnown++;continue}
  kept.push(r);
 }
 // Master Assoluto: filtri avanzati su dati dichiarati (ignoto=escluso+contato)
 const adv=MASTER.applyAdvancedFilters(kept,{region:f.region,province:f.province,category:f.category,
  bedroomsMin:f.bedroomsMin,bedroomsMax:f.bedroomsMax,energyMin:f.energyMin,heating:f.heating,
  features:f.features,luxury:f.luxury,auctionOnly:f.auctionOnly,mode:f.mode,
  onlyFloorplan:f.onlyFloorplan,source:f.source,publisher:f.publisher});
 kept.length=0;kept.push(...adv.results);
 excludedUnknown+=adv.excludedUnknown;excludedKnown+=adv.excludedKnown;
 const unknownByField=adv.unknownByField;
 const val=(r,k)=>k==='price'?(r.priceNum||null):k==='sqm'?(r.sqmNum||null)
  :k==='eurMq'?((r.priceNum&&r.sqmNum)?r.priceNum/r.sqmNum:null)
  :k==='date'?(r.publishedAt?Date.parse(r.publishedAt):null):null;
 const sortBy=(k,dir)=>(a,b)=>{const va=val(a,k),vb=val(b,k);
  if(va==null&&vb==null)return (b.omListingId?1:0)-(a.omListingId?1:0);
  if(va==null)return 1;if(vb==null)return -1;
  return dir*(va-vb)||((b.omListingId?1:0)-(a.omListingId?1:0))};
 const SORTS={'price-asc':sortBy('price',1),'price-desc':sortBy('price',-1),pAsc:sortBy('price',1),pDesc:sortBy('price',-1),
  'sqm-asc':sortBy('sqm',1),'sqm-desc':sortBy('sqm',-1),mq:sortBy('sqm',-1),
  'date-desc':sortBy('date',-1),'date-asc':sortBy('date',1),newest:sortBy('date',-1),
  'eurMq-asc':sortBy('eurMq',1),'eurMq-desc':sortBy('eurMq',-1),eurMq:sortBy('eurMq',1)};
 if(['rooms-desc','rooms-asc','completeness'].includes(F.sort)){const srt=MASTER.sortResults(kept,F.sort);kept.length=0;kept.push(...srt)}
 else if(SORTS[F.sort])kept.sort(SORTS[F.sort]);
 else kept.sort((a,b)=>(b.omListingId?1:0)-(a.omListingId?1:0)); // OM first, ordine esistente stabile
 const med=a=>!a.length?0:(a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2);
 const byCur={};kept.forEach(r=>{if(r.priceNum&&r.currency)(byCur[r.currency]=byCur[r.currency]||[]).push(r.priceNum)});
 const domCur=Object.keys(byCur).sort((a,b)=>byCur[b].length-byCur[a].length)[0]||out.currency||'';
 const prices=(byCur[domCur]||[]).sort((a,b)=>a-b);
 const emq=kept.map(r=>r.eurMq).filter(x=>x>300&&x<30000).sort((a,b)=>a-b);
 const page=kept.slice(offset,offset+limit);
 const omCount=kept.filter(r=>r.omListingId).length;
 return {...out,count:kept.length,total:kept.length,returned:page.length,limit,offset,
  hasMore:offset+page.length<kept.length,omCount,externalCount:kept.length-omCount,
  sources:[...new Set(kept.map(r=>r.source))],currency:domCur,
  medianPrice:med(prices),medianEurMq:med(emq),results:page,
  facets:MASTER.facets(kept),unknownByField,
  filters:{...F,priceMax:F.priceMax,budgetMax:F.priceMax,sort:(SORTS[F.sort]||['rooms-desc','rooms-asc','completeness'].includes(F.sort))?F.sort:'relevance',
   excludedUnknown,excludedKnown,unknownKept:0,
   unknownNote:excludedUnknown?excludedUnknown+' annunci esclusi perché un dato filtrato non è dichiarato nella fonte (prezzo/mq/vani/bagni/piano/classe energetica/stato/arredato/data pubblicazione): OM non li presenta come compatibili.':''},
  note:kept.length?(omCount&&out.note&&/non hanno restituito|nessuna scheda/i.test(out.note)
    ?'Annunci OM trovati; le fonti esterne non hanno restituito schede utilizzabili per questa ricerca.':out.note)
   :(out.note||'Nessun annuncio dentro i filtri scelti (i dati ignoti sono esclusi e contati): allarga i filtri o invia una richiesta a OM.')};
}
// Annunci OM pubblicati mappati nel formato risultati ricerca (OM first).
function omSearchResults(city,zone,country,rent,type){
 try{
  const d=APP.searchListings({city,zone:zone||'',country:country||'',
   operation:rent?'affitto':'vendita',type:type||'',limit:'100',sort:'date-desc'});
  return (d.listings||[]).map(L=>({title:L.title,url:'/annuncio/'+L.id,description:L.description||'',
   image:(L.photos||[])[0]||'',photos:L.photos||[],
   kind:/terreno/i.test(L.type||'')?'terreno':/commercial|industri/i.test(L.type||'')?'commerciale':'residenziale',
   kindLabel:/terreno/i.test(L.type||'')?'Terreno':/commercial|industri/i.test(L.type||'')?'Commerciale':'',
   cityMatch:'confermata',tour360Url:L.tour360Url||'',remoteVisit:L.remoteVisit===true,
   contactAvailable:!!(L.contactEmail||L.contactPhone||L.whatsapp||L.agencyName||L.ownerName),
   price:L.price?priceFmt(L.price,L.currency||'EUR'):'',priceNum:L.price||0,currency:L.currency||'EUR',
   sqm:L.sqm?L.sqm+' mq':'',sqmNum:L.sqm||0,rooms:L.rooms?L.rooms+' locali':'',roomsNum:L.rooms||0,
   eurMq:(L.currency==='EUR'&&L.price&&L.sqm)?Math.round(L.price/L.sqm):0,
   pricePerSqm:(L.price&&L.sqm)?Math.round(L.price/L.sqm):0,
   bathsNum:L.bathrooms||0,floorNum:L.floorNum==null?null:L.floorNum,
   energyClass:L.energyClass||'',condition:L.condition||'',furnished:L.furnished==null?null:L.furnished,
   publisherType:L.publisherType||'',publisherLabel:L.publisherLabel||'',
   city:L.city||city,zone:L.zone||'',country:L.country||country,countryCode:L.countryCode||'',postalCode:L.postalCode||'',geo:L.geo||null,region:L.region||'',province:L.province||'',
   bedrooms:L.bedrooms||null,features:L.features||[],heating:L.heating||'',
   saleType:L.saleType||'',auctionDate:L.auctionDate||'',type:L.type||'',
   hasFloorplan:!!(L.floorplan||L.floorplanUrl),floorplanUrl:L.floorplanUrl||'',
   publishedAt:L.publishedAt||null,updatedAt:L.updatedAt||null,expiresAt:L.expiresAt||null,
   priceHistory:L.priceHistory||[],lat:L.lat==null?null:L.lat,lng:L.lng==null?null:L.lng,
   zoneMatched:zone?norm(L.zone).includes(norm(zone)):false,
   source:'OM · '+(L.agencyName||L.ownerName||L.publisherLabel||'privato'),omListingId:L.id}));
 }catch(e){return []}
}
function withOmResults(out,city,zone,country,rent,type){
 const om=omSearchResults(city,zone,country,rent,type);
 if(!om.length)return {...out,omCount:0};
 const ids=new Set(om.map(r=>r.omListingId));
 const ext=(out.results||[]).filter(r=>!ids.has(r.omListingId));
 return {...out,results:[...om,...ext],omCount:om.length,
  sources:[...new Set(['OM',...(out.sources||[])])]};
}
async function search(q){
 const city=(q.get('city')||'').slice(0,80).trim(),zone=(q.get('zone')||'').slice(0,80).trim(),rent=q.get('mode')==='rent',auction=['auction','asta'].includes(q.get('mode')),type=(q.get('type')||'').slice(0,30);
 let country=(q.get('country')||'').slice(0,60).trim();
 if(!country)country=CITY_COUNTRY[norm(city)]||'';
 const key=['portal-registry-'+(PORTAL_REGISTRY.registryStats().version||'1'),norm(city),norm(zone),norm(country),rent?'r':auction?'a':'s',norm(type)].join('|');
 const filters=searchFiltersFromQuery(q);
 const hit=cache.get(key);if(hit&&Date.now()-hit.t<(hit.ttl||SEARCH_CACHE_MS))return applySearchFilters(withOmResults({...hit.v,cache:hit.negative?'negative-hit':'hit'},city,zone,country,rent,type),filters);
 const countryEn=COUNTRY_EN[norm(country)]||country;
 const isItaly=norm(country)==='italia'||norm(country)==='italy';
 const cityEn=ALIAS[norm(city)]||city;
 const tp=type?(' '+type):'';
 const saleRent=rent?'rent':'sale';
 const portalPlan=PORTAL_REGISTRY.planPortals({country,mode:auction?'auction':rent?'rent':'sale',type,category:filters.category||type,min:6,max:10});
 const plannedDomains=portalPlan.selected.map(x=>x.domain);
 const fallbackDomains=portalPlan.fallback.map(x=>x.domain);
 const queryForDomain=(domain,i)=>{
  if(isItaly){
   const m=rent?'affitto':'vendita';
   const forms=['annuncio trilocale via prezzo mq locali','annuncio bilocale quadrilocale via prezzo mq','annuncio appartamento via prezzo mq','annuncio attico villa prezzo mq locali','annuncio monolocale bilocale prezzo mq','annuncio prezzo mq locali via'];
   return `${city} ${zone} ${m}${tp} ${auction?'asta immobiliare prezzo base mq locali':forms[i%forms.length]} site:${domain}`;
  }
  const typologies=['2 bedroom flat apartment','3 bedroom house','1 bedroom apartment flat','4 bedroom house apartment','apartment house','villa penthouse apartment'];
  return `${cityEn} ${zone} ${auction?'property auction listing':typologies[i%typologies.length]+' for '+saleRent}${tp} price address ${countryEn} site:${domain}`;
 };
 let queries=plannedDomains.map(queryForDomain);
 if(isItaly){
  const m=rent?'affitto':'vendita';
  queries.push(`${city} ${zone} ${m}${tp} annuncio prezzo mq locali via -news -blog`,`${city} ${zone} ${m} annuncio appartamento centro storico prezzo mq`);
 }else{
  queries.push(`${cityEn} ${zone} house apartment for ${saleRent}${tp} price bedrooms address ${countryEn}`,
   `${cityEn} ${zone} ${saleRent} apartment house sqm price -news -blog ${countryEn}`);
  const hispanic=['spagna','messico','argentina','cile','peru','ecuador','venezuela','uruguay','paraguay','bolivia','costa rica','panama','cuba','colombia'].includes(norm(country));
  if(hispanic)queries[queries.length-1]=`${city} ${zone} inmueble casa apartamento en ${rent?'alquiler':'venta'} precio ${countryEn}`;
 }
 queries=queries.slice(0,8);
 // Escludi gli omonimi già nella query.
 if(norm(city)==='cali')queries=queries.map(x=>x+' -California -"Los Angeles"');
 if(norm(city)==='mosca'||norm(city)==='moscow')queries=queries.map(x=>x+' -Colorado -Kansas -Idaho');
 const knownPortals=[...new Set(Object.values(PORTALS_BY_COUNTRY).flat())];
 const plannedHostSet=new Set([...plannedDomains,...fallbackDomains]);
 // Validator del chiamante: la fonte successiva scatta anche se questa ha
 // risposto con grezzi tutti inutilizzabili (categoria/fuori città).
 const usableListing=it=>{try{const u=new URL(it.url);
   const registryPortal=PORTAL_REGISTRY.portalForHost(u.hostname);if(registryPortal&&!PORTAL_REGISTRY.isEnabled(registryPortal))return false;
   return (plannedHostSet.has(PORTAL_REGISTRY.domainOf(u.hostname))||PORTAL_REGISTRY.isEnabledHost(u.hostname)||knownPortals.some(d=>u.hostname.endsWith(d))||/immobil|realestate|real-estate|property|properties|homes|house|casa|case|appart|villa|estate|mls|listing|rent|affitt|vendita|inmueble|imovel|logement|wohnung|makler|fincaraiz|metrocuadrado/.test(u.hostname))
    &&!/(facebook|instagram|youtube|tiktok|wikipedia|google|bing|linkedin|twitter|x\.com)/.test(u.hostname)
    &&(isItaly||!u.hostname.endsWith('.it'))
    &&/casa|immobil|appart|villa|property|home|house|apartment|vendita|affitto|sale|rent|prezzo|price|venta|alquiler|venda|asta|auction/i.test(it.title+' '+(it.description||''))
    &&isListing(it,city,country,{rent});
 }catch(e){return false}};
 let items=await fetchExternalItems(queries,{maxQueries:8,batchSize:2,targetUsable:30,numResults:12,includeDomains:true,validator:usableListing,deadlineMs:25000});
 let diag=items.diagnostics||externalDiagnostics();
 let fallbackUsed=false;
 const usableUniqueCount=list=>new Set((list||[]).filter(usableListing).map(it=>{try{const u=new URL(it.url);return u.hostname+u.pathname}catch(e){return it.url}})).size;
 if(usableUniqueCount(items)===0&&fallbackDomains.length){
  const fallbackQueries=fallbackDomains.map(queryForDomain);
  const extra=await fetchExternalItems(fallbackQueries,{maxQueries:6,batchSize:2,targetUsable:20,numResults:12,includeDomains:true,validator:usableListing,deadlineMs:18000});
  if(extra.length){fallbackUsed=true;items=[...items,...extra];
   const extraDiag=extra.diagnostics||{};
   diag={...diag,rawCount:(diag.rawCount||0)+(extraDiag.rawCount||extra.length),keptCount:(diag.keptCount||0)+(extraDiag.keptCount||0),
    sources:{...(diag.sources||{}),...(extraDiag.sources||{})},
    budget:{primary:diag.budget||null,fallback:extraDiag.budget||null}};}
 }
 const rawCount=items.length;
 const seen=new Set(),seenTitle=new Set();let dupCount=0,filteredCount=0;
 items=items.filter(it=>{try{const u=new URL(it.url),k=u.hostname+u.pathname;
   // Utilizzabilità PRIMA dei duplicati: copie identiche di schede generiche
   // (Bing RSS) sono notUsable, non "duplicati" di annunci veri.
   if(!usableListing(it)){filteredCount++;return false}
   if(seen.has(k)){dupCount++;return false}seen.add(k);
   // Titoli uguali da fonti diverse NON vengono scartati qui: li unisce
   // dedupeSearchResults conservando alsoSources/originalUrls.
   return true;
 }catch(e){filteredCount++;return false}}).slice(0,90);
 const results=[];let idx=0;
 async function worker(){while(idx<items.length){const it=items[idx++];
  let image=pickImageUrl(it.image||'',it.url),desc=it.description||'',ogDesc='',geo={lat:null,lng:null};
  const needFetch=!image||!priceNum(it.title+' '+desc,{rent});
  if(needFetch)try{const eu=new URL(it.url);if(eu.protocol!=='https:'||/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|0\.|\[?::1|\[?fe80:)/i.test(eu.hostname))throw new Error('blocked');const r=await fetch(it.url,{headers:{'user-agent':'Mozilla/5.0'},signal:AbortSignal.timeout(4000),redirect:'manual'});if(r.status>=300&&r.status<400)throw new Error('redirect');const h=(await r.text()).slice(0,400000);const metas=[...h.matchAll(/<meta[^>]+>/gi)].map(m=>m[0]);const meta=k=>{const m=metas.find(x=>new RegExp('(property|name)\\s*=\\s*["\']'+k+'["\']','i').test(x));return m?dec((m.match(/content\\s*=\\s*["\']([^"\']+)/i)||[])[1]||''):''};ogDesc=meta('og:description')||meta('description')||'';geo=extractGeo(h);if(!image)image=extractPageImage(h,it.url)}catch(e){}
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
  results.push({title:cleanTitle,url:it.url,description:desc,image,kind,kindLabel:kind==='commerciale'?'Commerciale':'',cityMatch:cityMatchState({title:cleanTitle,description:desc},city),tour360Url:'',remoteVisit:null,contactAvailable:false,price:pn?priceFmt(pn,cur):'',priceNum:pn,currency:cur,sqm:sn?sn+' mq':'',sqmNum:sn,rooms:ri.label,roomsNum:rn,eurMq:(cur==='EUR')?pps:0,pricePerSqm:pps,bathsNum:bathsNum(all)||null,floorNum:floorNum(all),energyClass:energyClassOfText(all),condition:conditionOfText(all),furnished:furnishedOfText(all),publishedAt:null,updatedAt:null,photos:image?[image]:[],lat:geo.lat,lng:geo.lng,zoneMatched:zone?wordIn(all,zone):false,source:new URL(it.url).hostname.replace(/^www\./,''),sourceDomain:registrableDomain(new URL(it.url).hostname),sourceBrand:(PORTAL_REGISTRY.portalForHost(new URL(it.url).hostname)||{}).brand||new URL(it.url).hostname.replace(/^www\./,''),originalUrl:it.url,attribution:'Fonte esterna: '+((PORTAL_REGISTRY.portalForHost(new URL(it.url).hostname)||{}).brand||new URL(it.url).hostname.replace(/^www\./,''))+' · link originale'});
 }}
 await Promise.all(Array.from({length:12},worker));
 // Se la zona è scelta e ci sono abbastanza annunci di quella zona, mostra solo quelli; altrimenti tutti, con quelli di zona prima.
 let final=results;
 if(zone){const zm=results.filter(r=>r.zoneMatched);if(zm.length>=5)final=zm;}
 const preDedupeCount=final.length;
 final=dedupeSearchResults(final);
 const dedupeMerges=preDedupeCount-final.length;
 final=rankSearchResults(final,type);
 const med=a=>!a.length?0:(a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2);
 // Mediana solo nella valuta dominante: mai sommare euro, dollari e pesos.
 const byCur={};final.forEach(r=>{if(r.priceNum&&r.currency)(byCur[r.currency]=byCur[r.currency]||[]).push(r.priceNum)});
 const domCur=Object.keys(byCur).sort((a,b)=>byCur[b].length-byCur[a].length)[0]||'';
 const prices=(byCur[domCur]||[]).sort((a,b)=>a-b);
 const emq=final.map(r=>r.eurMq).filter(x=>x>300&&x<30000).sort((a,b)=>a-b);
 const diagnostics={rawCount,keptCount:final.length,filterStats:{duplicates:dupCount+dedupeMerges,dedupeMerges,notUsableListing:filteredCount,usableRaw:rawCount-dupCount-filteredCount},sources:diag?diag.sources:{},budget:diag?diag.budget||null:null,portalPlan:{...portalPlan,fallbackUsed},cache:'miss'};
 const out={city,zone,country,count:final.length,sources:[...new Set(final.map(r=>r.source))],currency:domCur,medianPrice:med(prices),medianEurMq:med(emq),results:final,priceStats:priceStats(final,{currency:domCur}),omi:{integrated:false,note:'Questa stima non utilizza ancora i dati ufficiali OMI dell’Agenzia delle Entrate: base solo annunci comparabili raccolti da OM.'},externalSource:externalSourceState(diag),portalPlan:diagnostics.portalPlan,diagnostics,rawCount,keptCount:final.length,filterStats:diagnostics.filterStats,cache:'miss',note:final.length?'':externalNote(diag),updated:new Date().toISOString()};
 // Cache lunga solo con almeno un annuncio valido; zero = negativa 5 min.
 const srcStates=diag&&diag.sources?Object.values(diag.sources).map(x=>x.state):[];
 const negTtl=srcStates.length&&srcStates.every(x=>['quota','auth','missing','error'].includes(x))?NEGATIVE_CACHE_MS:NEGATIVE_CACHE_SHORT_MS;
 cache.set(key,{t:Date.now(),v:out,ttl:final.length?SEARCH_CACHE_MS:negTtl,negative:!final.length});capMap(cache,300);
 return applySearchFilters(withOmResults(out,city,zone,country,rent,type),filters);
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
  /(?:prezzo|price|tariffa|rate)\s*[:=]?\s*(?:€|EUR|US\$|\$|£)\s?(\d[\d.,]*)\s*(?:\/|a|per)?\s*(?:notte|night)?\b/gi,
  /(?:a notte|per notte|per night|nightly rate|tariffa notturna)\s*(?:da|from)?\s*[:=]?\s*(?:€|EUR|US\$|\$|£)\s?(\d[\d.,]*)/gi,
  /(?:€|EUR|US\$|\$|£)\s?(\d[\d.,]*)\s*(?:euro)?\s*(?:la notte|each night|pro nacht)\b/gi];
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
function stayRatingInfo(text){const t=String(text||'');
 const explicit=t.match(/\b([0-9][.,][0-9]{1,2})\s*(?:\/|out of)\s*(5|10)\b/i);
 if(explicit){const n=parseFloat(explicit[1].replace(',','.')),scale=parseInt(explicit[2],10);if(n>0&&n<=scale)return{rating:n,ratingScale:scale,rating10:Math.round(n/scale*1000)/100};}
 const total=t.match(/(?:valutazione complessiva|overall rating|guest rating|punteggio ospiti|rating|valutazione|punteggio)[^\d]{0,25}([0-9][.,][0-9])\b/i);
 if(total){const n=parseFloat(total[1].replace(',','.'));const scale=n>5?10:5;if(n>0&&n<=10)return{rating:n,ratingScale:scale,rating10:Math.round(n/scale*1000)/100};}
 return{rating:0,ratingScale:null,rating10:0};}
function stayRatingOf(text){return stayRatingInfo(text).rating}
// Zone generiche: "Centro" (o Downtown/Centre) esiste in ogni città, da sola
// non prova il luogo. Valgono solo zone specifiche (Navigli, Trastevere...).
const GENERIC_ZONE_RE=/^(centro|centro storico|centro citta|downtown|central|centre|center|centrum|old town|zona centrale|periferia|zona residenziale|zona (nord|sud|est|ovest))$/;
const isGenericZone=z=>GENERIC_ZONE_RE.test(norm(String(z||'').split(' / ')[0]));
// Scheda singola su portale mirato (URL annuncio, non categoria): la query era
// già mirata a città+dominio, quindi la scheda vale anche se l'highlight non
// cita la città. Categoria/ricerca/guida restano fuori dalle regole sotto.
function isSingleStayUrl(host,pathname){
 const path=pathname||'';
 if(host.includes('airbnb.'))return /\/rooms\/\d+/.test(path);
 if(host.endsWith('booking.com'))return /\/hotel\/[a-z]{2}\/[^/]+\.html$/i.test(path);
 if(host.endsWith('vrbo.com'))return /\/p\d{4,}/.test(path)||/\/listing\/\d+/.test(path);
 if(host.includes('expedia.')||host.endsWith('hotels.com'))return /\.h\d{3,}/i.test(path)||/\/hotels?\/[^/]+\/[^/]+/i.test(path);
 if(host.includes('tripadvisor.'))return /Hotel_Review|VacationRental/.test(path);
 if(host.includes('bed-and-breakfast.it'))return /\/it\/[a-z-]+\/[^/]+\/\d+\/?$/.test(path);
 if(host.includes('agriturismo.it'))return /\/(agriturismo|struttura)\/[^/]+\/\d+/.test(path)||/\/[^/]+\/\d{3,}\/?$/.test(path);
 if(host.includes('hostelworld.com'))return /\/hosteldetails\/|\/p\/\d+/.test(path);
 if(host.includes('agoda.com'))return /\/hotel\/[^/]+/i.test(path)||/\/[^/]+\/hotel\//i.test(path);
 if(/(casavacanze|casevacanza|hometogo|holidu|cozycozy|plumguide|bbitalia|bbonline|camping\.info|pitchup)/.test(host))return /\d{4,}/.test(path);
 return false;
}
// Booking espone la nazione nel percorso (/hotel/it/...): se è nota e diversa
// dalla destinazione cercata, la scheda è fuori luogo anche senza città citata.
const BOOKING_CC={italia:'it',italy:'it',francia:'fr',spagna:'es',germania:'de','regno unito':'gb','stati uniti':'us',portogallo:'pt',grecia:'gr',croazia:'hr',austria:'at',svizzera:'ch','paesi bassi':'nl',belgio:'be'};
function isStayListing(x,city,country){
 let u;try{u=new URL(x.url)}catch(e){return false}
 const host=u.hostname.replace(/^www\./,'');
 if(/(facebook|instagram|youtube|tiktok|wikipedia|google|bing|linkedin|twitter|x\.com|pinterest|exa\.ai|tavily\.com|brave\.com)/.test(host))return false;
 if(/\/(library|places|search|results|listings?)\b/i.test(u.pathname)&&!isSingleStayUrl(host,u.pathname))return false;
 const hay=norm(x.title+' '+x.url+' '+(x.description||''));
 const titleUrl=norm(x.title+' '+x.url),c=norm(city),alt=ALIAS[c]||'';
 const inTitle=wordIn(titleUrl,c)||(alt&&wordIn(titleUrl,alt));
 // Airbnb/Booking spesso citano solo il quartiere (Shinjuku, Le Marais, Manhattan)
 // e non città/nazione: le zone specifiche note valgono come prova di luogo,
 // quelle generiche (Centro) no.
 const zoneHit=city&&(ZONES[c]||ZONES[alt]||[]).some(z=>!isGenericZone(z)&&wordIn(hay,z.split(' / ')[0]));
 const inDesc=wordIn(hay,c)||(alt&&wordIn(hay,alt))||zoneHit;
 const registryPortal=PORTAL_REGISTRY.portalForHost(host);if(registryPortal&&!PORTAL_REGISTRY.isEnabled(registryPortal))return false;
 const isPortal=STAY_HOSTS.some(d=>host.includes(d))||!!(registryPortal&&PORTAL_REGISTRY.isStayCategory(registryPortal.category));
 const singlePortal=isPortal&&isSingleStayUrl(host,u.pathname);
 if(city&&!inTitle&&!inDesc)return false; // nessuna prova città/zona: fuori (città inesistente non deve dare schede di altri luoghi)
 const hom=HOMONYM[c];if(hom&&hom.test(titleUrl))return false;
 if(/\b(in vendita|for sale|vendita immobile|comprare casa)\b/.test(hay))return false;
 const stayWords=/bed and breakfast|bed & breakfast|\bb&b\b|casa vacanza|case vacanza|vacation rental|affitto breve|short stay|agriturismo|appartamento.*soggiorno|soggiorno.*appartamento|holiday home|holiday apartment|guest ?house|affittacamere/.test(hay);
 if(!isPortal&&!stayWords)return false;
 if(STAY_BAD_PATH.test(u.pathname))return false;
 // Pagine categoria/lista/guida, non schede singole (regola Paolo).
 const titleN=norm(x.title),pathN=norm(u.pathname);
 if(/^(top|i|le|gli)?\s*\d+\s+(migliori|best|vacation|bed|b&b|hotel|soggiorni)/.test(titleN))return false;
 if(/\b(migliori|best|economici|cheapest|deals|offerte|vacation rentals|holiday rentals|affittacamere e|e affittacamere)\b/.test(titleN)&&!/\/rooms\/|\/hotel\//.test(u.pathname))return false;
 if(/^(bed and breakfast|b&b|bed & breakfast|case vacanza|vacation rentals?|soggiorni|hotel)\s+(a|in|near|vicino)\b/.test(titleN))return false;
 if(/^(bed and breakfast|b&b|affittacamere|guest houses?|case vacanza|hotel|ostelli|agriturismi)(\s*,\s*|\s+e\s+|\s+and\s+)(bed and breakfast|b&b|affittacamere|guest houses?|case vacanza|hotel|ostelli|agriturismi)(\s*,\s*|\s+e\s+|\s+and\s+)?.*\b(a|in|near|vicino)\b/.test(titleN)&&!isSingleStayUrl(host,u.pathname))return false;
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
 if(/^elenco\b.*\b(b&b|bed and breakfast|affittacamere|hotel|soggiorni)\b/.test(titleN))return false;
 if(/\/(provincia|regione|comune)\//.test(u.pathname)&&!isSingleStayUrl(host,u.pathname))return false;
 if(/turismo e vacanze|visit .*turismo|strutture\.asp/i.test(x.title+' '+u.pathname+u.search))return false;
 if(u.pathname==='/'||u.pathname.length<3)return false;
 return true;
}

function stayCoreTitle(r,city){
 let t=norm(r.title||'').replace(/&/g,' and ');
 t=t.split(/\s+-\s+(?:bed and breakfasts?|houses?|apartments?|appartamenti|condominiums?|villas?|lofts?|pernottamento|.*\bin affitto\b|.*\baffitto a\b)/)[0];
 t=t.replace(/\([^)]*\)/g,' ').replace(/\b(updated prices|prezzi aggiornati|precios actualizados|prezzi senza commissioni|deals|exclusive|panoramic terrace|con giardino|and panoramic terrace)\b.*$/,' ');
 t=t.replace(/\b(bed and breakfast|b and b|b b|affittacamere|guest house|guest casa|casa vacanza|case vacanza|holiday home|vacation rental|booking com|airbnb|vrbo|expedia|tripadvisor|letterario|villa|appartamento|apartment)\b/g,' ');
 const c=norm(city||''); if(c)t=t.replace(new RegExp('\\b'+c.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','g'),' ');
 return t.replace(/[^a-z0-9 ]/g,' ').replace(/\b(a|in|di|del|della|e|the|at|near|vicino|con|and)\b/g,' ').replace(/\s+/g,' ').trim();
}
function stayCanonicalId(r){
 try{const u=new URL(r.url||'');const room=u.pathname.match(/\/rooms\/(\d+)/);if(room)return 'airbnb-room:'+room[1];
 const vrbo=u.pathname.match(/\/p(\d{4,})/);if(vrbo&&u.hostname.includes('vrbo'))return 'vrbo:'+vrbo[1];}catch(e){}
 return '';
}
function dedupeStayResults(results,city){
 const out=[],by=new Map();
 const score=r=>(r.pricePerNight?4:0)+(r.image?2:0)+(r.rating?1:0)+Math.min(1,(r.description||'').length/300);
 for(const r of results||[]){
  const core=stayCoreTitle(r,city);
  const room=(core.match(/\b(camera|room|suite|appartamento|apartment|unita|unit)\s*(\d+|[a-z])\b/)||[])[0]||'';
  const keys=[stayCanonicalId(r),core.length>=5?'stay:'+core+'|'+room:'url:'+norm(r.url||'')].filter(Boolean);
  const hit=keys.map(k=>by.get(k)).find(Boolean);
  if(!hit){const e={r,sources:[r.source].filter(Boolean)};keys.forEach(k=>by.set(k,e));out.push(e);continue}
  keys.forEach(k=>by.set(k,hit));
  if(r.source&&!hit.sources.includes(r.source))hit.sources.push(r.source);
  if(score(r)>score(hit.r)){const sources=hit.sources;hit.r=r;hit.sources=sources}
 }
 return out.map(e=>({...e.r,alsoSources:e.sources.filter(x=>x!==e.r.source),duplicateSources:e.sources.length}));
}
// Tassonomia unica soggiorni: pubblicazione e ricerca parlano gli stessi tipi.
const STAY_TYPES=['bnb','appartamento','casa','villa','hotel','residence','agriturismo','hostel','campeggio'];
const STAY_TYPE_LABELS={bnb:'B&B / affittacamere / guest house',appartamento:'Appartamento turistico',casa:'Casa vacanza',villa:'Villa',hotel:'Hotel',residence:'Residence',agriturismo:'Agriturismo',hostel:'Ostello',campeggio:'Campeggio / glamping'};
function canonicalStayType(v){
 const t=norm(v).replace(/[^a-z0-9& ]/g,'').trim();
 if(STAY_TYPES.includes(t))return t;
 if(/^(b&b|bed and breakfast|bed breakfast|affittacamere|guest ?house)$/.test(t))return 'bnb';
 if(/^appartamento/.test(t))return 'appartamento';
 if(/^villa/.test(t))return 'villa';
 if(/^(casa|casa vacanza|case vacanza|holiday home|vacation rental)/.test(t))return 'casa';
 if(/^(residence|residenza turistica|aparthotel)/.test(t))return 'residence';
 if(/^(campeggio|camping|glamping)/.test(t))return 'campeggio';
 if(/^hotel/.test(t))return 'hotel';
 if(/^agriturismo/.test(t))return 'agriturismo';
 if(/^(ostello|hostel)/.test(t))return 'hostel';
 return '';
}
// Tipo di una scheda esterna solo se dichiarato nel testo/dominio; '' = ignoto.
function externalStayType(x){
 const hay=norm((x.title||'')+' '+(x.url||'')+' '+(x.description||''));
 if(/agriturismo/.test(hay))return 'agriturismo';
 if(/\b(ostello|hostel)\b/.test(hay)||/hostelworld/.test(hay))return 'hostel';
 if(/bed and breakfast|bed & breakfast|\bb&b\b|affittacamere/.test(hay))return 'bnb';
 if(/campeggio|camping|glamping/.test(hay))return 'campeggio';
 if(/\bresidence\b|aparthotel|residenza turistica/.test(hay))return 'residence';
 if(/\bvilla\b/.test(norm(x.title||'')))return 'villa';
 if(/casa vacanza|case vacanza|holiday home|vacation home/.test(hay))return 'casa';
 if(/\bhotel\b/.test(norm(x.title||'')))return 'hotel';
 if(/\bappartamento\b|\bapartment\b/.test(hay))return 'appartamento';
 return '';
}
// Distanza dal centro solo se dichiarata nella fonte ("2 km dal centro",
// "500 m from the centre"); mai stimata da coordinate inventate.
function stayDistanceKm(text){
 const t=String(text||'');
 const m=t.match(/(\d+(?:[.,]\d+)?)\s*(km|chilometri|kilometres|kilometers)\b[^.]{0,40}\b(centro|centre|center|downtown|spiaggia|beach|mare|stazione|station)\b/i)
  ||t.match(/\b(centro|centre|center|downtown|spiaggia|beach|mare|stazione|station)\b[^.]{0,40}?(\d+(?:[.,]\d+)?)\s*(km|chilometri|kilometres|kilometers)\b/i);
 if(m){const n=parseFloat((m[1].match(/^\d/)?m[1]:m[2]).replace(',','.'));if(n>0&&n<=200)return Math.round(n*10)/10;}
 const mm=t.match(/(\d{2,4})\s*(m|metri|meters|metres)\b[^.]{0,40}\b(centro|centre|center|downtown|spiaggia|beach|mare|stazione|station)\b/i);
 if(mm){const n=parseInt(mm[1],10);if(n>=20&&n<=20000)return Math.round(n/100)/10;}
 return null;
}
const STAY_TYPE_KW={bnb:'bed and breakfast affittacamere guest house',appartamento:'appartamento turistico affitto breve',casa:'casa vacanza',villa:'villa vacanza',hotel:'hotel',residence:'residence aparthotel',agriturismo:'agriturismo',hostel:'ostello hostel',campeggio:'campeggio glamping camping'};
function stayQueries(city,country,type){
 const countryEn=COUNTRY_EN[norm(country)]||country||'',cityEn=ALIAS[norm(city)]||city;
 const kw=STAY_TYPE_KW[type]||'bed and breakfast casa vacanza';
 const plan=PORTAL_REGISTRY.planPortals({country,intent:'stay',type,min:4,max:4});
 const domains=plan.selected.map(x=>x.domain);
 const qs=domains.map(domain=>`${cityEn} ${countryEn} ${kw} vacation rental soggiorno price per night prezzo a notte ospiti site:${domain}`);
 qs.push(`${city} ${countryEn} ${kw} soggiorno prezzo a notte ospiti recensioni`);
 if(norm(city)==='cali')return qs.map(x=>x+' -California -"Los Angeles"');
 return qs.slice(0,5);
}
function stayPortalPlan(country,type){return PORTAL_REGISTRY.planPortals({country,intent:'stay',type,min:6,max:10})}
function portalSearchLinks(city,checkIn,checkOut,guests,party){
 if(!city)return[];
 const c=encodeURIComponent(city);
 const adults=(party&&party.adults)||guests||2,children=(party&&party.children)||0;
 const links=[
  {name:'Airbnb',url:`https://www.airbnb.it/s/${c}/homes?adults=${adults}${children?`&children=${children}`:''}${checkIn?`&checkin=${checkIn}`:''}${checkOut?`&checkout=${checkOut}`:''}`},
  {name:'Booking.com',url:`https://www.booking.com/searchresults.it.html?ss=${c}&group_adults=${adults}${children?`&group_children=${children}`:''}&no_rooms=1${checkIn?`&checkin=${checkIn}`:''}${checkOut?`&checkout=${checkOut}`:''}`},
  {name:'Vrbo',url:`https://www.vrbo.com/search?destination=${c}&adults=${adults}${children?`&children=${children}`:''}${checkIn?`&startDate=${checkIn}`:''}${checkOut?`&endDate=${checkOut}`:''}`},
  {name:'Expedia',url:`https://www.expedia.it/Hotel-Search?destination=${c}&adults=${adults}${children?`&children=${children}`:''}${checkIn?`&startDate=${checkIn}`:''}${checkOut?`&endDate=${checkOut}`:''}`},
 ];
 return links;
}
function withStayParams(url,checkIn,checkOut,guests,party){
 try{const u=new URL(url),h=u.hostname;
  const adults=(party&&party.adults)||guests,children=(party&&party.children)||0;
  if(h.includes('airbnb.')){if(checkIn)u.searchParams.set('check_in',checkIn);if(checkOut)u.searchParams.set('check_out',checkOut);if(adults)u.searchParams.set('adults',adults);if(children)u.searchParams.set('children',children)}
  else if(h.endsWith('booking.com')){if(checkIn)u.searchParams.set('checkin',checkIn);if(checkOut)u.searchParams.set('checkout',checkOut);if(adults)u.searchParams.set('group_adults',adults);if(children)u.searchParams.set('group_children',children)}
  else if(h.endsWith('vrbo.com')){if(checkIn)u.searchParams.set('startDate',checkIn);if(checkOut)u.searchParams.set('endDate',checkOut);if(adults)u.searchParams.set('adults',adults);if(children)u.searchParams.set('children',children)}
  else if(h.includes('expedia.')||h.endsWith('hotels.com')){if(checkIn)u.searchParams.set('startDate',checkIn);if(checkOut)u.searchParams.set('endDate',checkOut);if(adults)u.searchParams.set('adults',adults);if(children)u.searchParams.set('children',children)}
  return u.toString();
 }catch(e){return url}
}
const fetchStayItems=(queries,city,country)=>fetchExternalItems(queries,{includeDomains:true,maxQueries:5,batchSize:2,targetUsable:12,numResults:10,deadlineMs:22000,validator:it=>isStayListing(it,city,country)});
const stayCache=new Map();
const AMENITY_SYN={'wifi':/wi-?fi|internet/i,'aria condizionata':/aria condizionata|air conditioning|climatizz/i,'piscina':/piscina|pool/i,'vista mare':/vista mare|sea view|ocean view/i,'parcheggio':/parcheggio|parking/i,'self check-in':/self check|check-in autonomo/i,'animali':/animali|pets? (allowed|welcome)|pet friendly/i,'cancellazione gratuita':/cancellazione gratuita|free cancellation/i,'accessibilita':/accessibil|senza barriere|wheelchair|step-free|ascensore/i,'animali ammessi':/animali ammessi|pets? (allowed|welcome)|pet friendly/i};
function amenityState(text,a){const t=norm(text);const re=AMENITY_SYN[norm(a)];
 const neg=new RegExp('\\b(non|no|senza|not|without)\\s+(?:\\w+\\s+){0,3}'+(norm(a)==='animali'||norm(a)==='animali ammessi'?'animali|pets':norm(a).replace(/ /g,'\\s+'))+'|'+(norm(a)==='animali'||norm(a)==='animali ammessi'?'animali non ammessi|pets not allowed|no pets':norm(a).replace(/ /g,'\\s+')+'\\s+(non disponibile|not available)'),'i');
 if(neg.test(t))return 'contrary';
 return (re?re.test(text||''):t.includes(norm(a)))?'known':'unknown';}
function hasAmenities(text,amenities){return (amenities||[]).every(a=>amenityState(text,a)==='known')}
async function searchStays(q,deps){
 deps=deps||{};
 const gv=k=>((q.get?q.get(k):q[k])||'').toString();
 const city=gv('city').slice(0,80).trim();
 const type=canonicalStayType(gv('type').slice(0,30).trim());
 const checkIn=gv('checkIn').slice(0,10);
 const checkOut=gv('checkOut').slice(0,10);
 // Adulti e bambini separati (i portali li vogliono distinti); guests resta
 // come totale di compatibilità.
 const adultsIn=parseInt(gv('adults'))||0,childrenIn=Math.min(10,Math.max(0,parseInt(gv('children'))||0));
 const guestsIn=Math.min(16,Math.max(0,parseInt(gv('guests'))||0));
 const adults=adultsIn?Math.min(16,adultsIn):Math.max(0,guestsIn-childrenIn);
 const children=childrenIn;
 const guests=Math.min(16,(adults||0)+children||guestsIn);
 const party={adults:adults||guests||2,children};
 const budgetMax=parseItalianAmount(gv('budgetMax'))||0;
 const budgetMin=parseItalianAmount(gv('budgetMin'))||0;
 const region=gv('region').slice(0,80).trim();
 const province=gv('province').slice(0,80).trim();
 const sort=gv('sort');
 const ratingMin=Math.max(0,parseItalianAmount(gv('ratingMin'))||0);
 const distanceMaxKm=Math.max(0,parseItalianAmount(gv('distanceMaxKm'))||0);
 const amenities=gv('amenities').split(',').map(x=>x.trim()).filter(Boolean).slice(0,8);
 const bedroomsMin=Math.max(0,parseInt(gv('bedroomsMin'))||0);
 const pets=gv('pets')==='1',freeCancellation=gv('freeCancellation')==='1',accessibility=gv('accessibility')==='1';
 let country=gv('country').slice(0,60).trim();
 if(!country&&city)country=CITY_COUNTRY[norm(city)]||'';
 const dateRe=/^\d{4}-\d{2}-\d{2}$/;
 const todayRome=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Rome'}).format(new Date());
 const validDate=d=>{if(!dateRe.test(d))return false;const x=new Date(d+'T00:00:00Z');return !isNaN(x)&&x.toISOString().slice(0,10)===d};
 const nightsRaw=(checkIn&&checkOut)?Math.round((Date.parse(checkOut)-Date.parse(checkIn))/86400000):0;
 if((budgetMin&&budgetMax&&budgetMin>budgetMax)||ratingMin>10||distanceMaxKm>500||bedroomsMin>20)
  return{error:'Filtri non validi: controlla budget min/max, valutazione, distanza e camere.',results:[],alternatives:[],diagnostics:{rawCount:0,keptCount:0,filterStats:{},sources:{},summary:{reason:'invalid-filters'}}};
 if((checkIn&&!validDate(checkIn))||(checkOut&&!validDate(checkOut))||(checkIn&&!checkOut)||(!checkIn&&checkOut)||(checkIn&&checkOut<=checkIn)||(checkIn&&checkIn<todayRome)||nightsRaw>365)
  return{error:'Date non valide: scegli check-in da oggi in poi e check-out dopo il check-in.',results:[],diagnostics:{rawCount:0,keptCount:0,filterStats:{},sources:{}}};
 const nights=checkIn?Math.round((Date.parse(checkOut)-Date.parse(checkIn))/86400000):0;
 // 1) Soggiorni OM: filtri veri (città, tipo struttura, capienza, budget,
 // date bloccate, notti minime). Totale vero solo con date scelte.
 const om=(APP._store().listings||[]).filter(L=>L.operation==='soggiorno'&&APP.isLiveListing(L))
  .filter(L=>!country||!L.country||norm(L.country)===norm(country))
  .filter(L=>!city||norm(L.city)===norm(city)||wordIn(L.city+' '+L.zone,city))
  .filter(L=>!type||(L.stayType||canonicalStayType(L.type)||'')===type)
  .filter(L=>!guests||(L.maxGuests||0)>=guests)
  .filter(L=>!budgetMax||L.price<=budgetMax)
  .filter(L=>!budgetMin||L.price>=budgetMin)
  .filter(L=>!region||wordIn([L.region,L.zone,L.address,L.city].filter(Boolean).join(' '),region))
  .filter(L=>!province||wordIn([L.province,L.zone,L.address,L.city].filter(Boolean).join(' '),province))
  .filter(L=>!nights||(nights>=(L.minNights||1)&&APP.stayAvailable(L,checkIn,checkOut)))
  .filter(L=>!bedroomsMin||(L.bedrooms||0)>=bedroomsMin)
  .filter(L=>!pets||L.petsAllowed===true||/animali ammessi|pet friendly/i.test((L.houseRules||'')+' '+(L.features||[]).join(' ')))
  .filter(L=>!freeCancellation||/gratuita|free cancellation/i.test(L.cancellation||''))
  .filter(L=>!accessibility||(L.accessibility||[]).length||hasAmenities(L.title+' '+L.description+' '+(L.features||[]).join(' '),['accessibilita']))
  .filter(L=>hasAmenities(L.title+' '+L.description+' '+(L.features||[]).join(' ')+' '+(L.houseRules||'')+' '+(L.cancellation||''),amenities))
  .map(L=>{const pub=APP.publicListing(L);const quote=nights?APP.stayQuote(L,checkIn,checkOut,guests||2):null;
   const dist=stayDistanceKm(L.title+' '+L.description+' '+(L.zone||''));
   return{kind:'om',listing:pub,stayType:L.stayType||canonicalStayType(L.type)||'',stayTypeLabel:STAY_TYPE_LABELS[L.stayType||canonicalStayType(L.type)]||L.type||'',
    pricePerNight:L.price,currency:L.currency,quote,totalPrice:quote?quote.total:null,
    totalNote:quote?'Totale OM per '+nights+' notti: notti + pulizie + tassa di soggiorno, nessun pagamento online su OM.':'Scegli check-in e check-out per il totale OM (notti + pulizie + tassa di soggiorno).',
    rating:pub.ratingAvg||0,reviewsCount:pub.reviewsCount||0,distanceKm:dist,
    distanceNote:dist!=null?'Distanza dichiarata dall’host.':'Distanza dal centro non indicata.',
    knownFilters:[],unknownFilters:[...(ratingMin&&!pub.ratingAvg?['valutazione']:[]),...(distanceMaxKm&&dist==null?['distanza']:[])],
    source:'OM'};})
  .filter(r=>!ratingMin||!r.rating||r.rating>=ratingMin)
  .filter(r=>!distanceMaxKm||r.distanceKm==null||r.distanceKm<=distanceMaxKm);
 // 2) Soggiorni reali esterni (solo con destinazione: niente risultati a caso).
 let external=[],enrichedCount=0;
 const diag={rawCount:0,keptCount:0,sources:{},cache:'miss'};
 const fstats={duplicates:0,notStayListing:0,knownContrary:0};
 if(city){
  const fetchRaw=async(typeQ)=>{
   const key=[norm(city),norm(province),norm(region),norm(country),typeQ].join('|');
   const hit=deps.fetchItems?null:stayCache.get(key);
   if(hit&&Date.now()-hit.t<(hit.ttl||SEARCH_CACHE_MS)){
    return{raw:hit.v,diagnostics:hit.diagnostics||null,cache:hit.negative?'negative-hit':'hit'};}
   const dest=[city,province,region].filter(Boolean).join(' ');const raw=await (deps.fetchItems?deps.fetchItems(stayQueries(dest,country,typeQ)):fetchStayItems(stayQueries(dest,country,typeQ),city,country));
   const list=raw||[];
   // Cache lunga SOLO se almeno una scheda è valida; grezzi inutilizzabili
   // (o zero) = cache negativa 5 minuti, mai 6 ore di spazzatura.
   const valid=list.filter(it=>isStayListing(it,city,country)).length;
   if(!deps.fetchItems)stayCache.set(key,{t:Date.now(),v:list,diagnostics:list.diagnostics||null,
    ttl:valid?SEARCH_CACHE_MS:((list.diagnostics&&Object.values(list.diagnostics.sources||{}).some(x=>['empty','filtered-zero'].includes(x.state)))?NEGATIVE_CACHE_SHORT_MS:NEGATIVE_CACHE_MS),negative:!valid});
   return{raw:list,diagnostics:list.diagnostics||null,cache:'miss'};
  };
  const collect=(raw)=>{
   const seen=new Set(),seenTitle=new Set(),out=[];
   for(const it of raw||[]){try{const u=new URL(it.url),k=u.hostname+u.pathname;
     if(seen.has(k)){fstats.duplicates++;continue}seen.add(k);
     const tk=norm(it.title).replace(/[^a-z0-9]/g,'').slice(0,90);
     if(tk.length>25&&seenTitle.has(tk)){fstats.duplicates++;continue}seenTitle.add(tk);
     if(!isStayListing(it,city,country)){fstats.notStayListing++;continue}
     out.push(it);
    }catch(e){fstats.notStayListing++}}
   return out.slice(0,36);};
  const first=await fetchRaw(type);
  diag.rawCount+=(first.raw||[]).length;diag.cache=first.cache;
  if(first.diagnostics&&first.diagnostics.sources)Object.assign(diag.sources,first.diagnostics.sources);
  let items=collect(first.raw);
  if(!items.length&&type){ // fallback: tipo troppo stretto -> query larghe
   const second=await fetchRaw('');
   diag.rawCount+=(second.raw||[]).length;
   if(second.diagnostics&&second.diagnostics.sources)Object.assign(diag.sources,second.diagnostics.sources);
   items=collect(second.raw);
  }
  const enriched=[];let idx=0;
  async function worker(){while(idx<items.length){const it=items[idx++]
   let image=pickImageUrl(it.image||'',it.url),desc=it.description||'';
   if(!deps.fetchItems&&(!image||desc.length<40||!nightlyPrice(it.title+' '+desc).pricePerNight)){try{
   const eu=new URL(it.url);const eh=eu.hostname.toLowerCase();
   if(eu.protocol!=='https:'||/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|\[?::1)/.test(eh))throw new Error('blocked-enrichment-url');
   const r=await fetch(it.url,{headers:{'user-agent':'Mozilla/5.0'},signal:AbortSignal.timeout(3000),redirect:'manual'});
   if(r.status>=300&&r.status<400)throw new Error('blocked-enrichment-redirect');
   const h=(await r.text()).slice(0,400000);const metas=[...h.matchAll(/<meta[^>]+>/gi)].map(m=>m[0]);const meta=k=>{const m=metas.find(x=>new RegExp('(property|name)=["\']'+k+'["\']','i').test(x));return m?dec((m.match(/content=["\']([^"\']+)/i)||[])[1]||''):''};image=image||extractPageImage(h,it.url);const og=meta('og:description');desc=[desc,og].filter(Boolean).join(' ')}catch(e){}}
   const all=it.title+' '+desc,np=nightlyPrice(all);
   const totalEstimate=(nights&&np.pricePerNight)?Math.round(nights*np.pricePerNight*100)/100:0;
   const dist=stayDistanceKm(all);
   enriched.push({kind:'external',title:cleanListingTitle(it.title,{}),url:withStayParams(it.url,checkIn,checkOut,guests,party),description:truncateClean(cleanListingText(desc,{title:it.title}),420),image,
    stayType:externalStayType(it),stayTypeLabel:STAY_TYPE_LABELS[externalStayType(it)]||'',
    pricePerNight:np.pricePerNight,currency:np.currency||(norm(country)==='italia'?'EUR':''),priceExplicit:np.priceExplicit,priceDerived:np.priceDerived||'',priceNote:np.pricePerNight?(np.priceDerived?'Prezzo a notte ricavato da '+np.priceDerived+': verifica sul sito originale.':'Prezzo a notte indicato nella fonte: verifica sul sito originale.'):'Prezzo non indicato nella fonte: verifica sul sito originale.',
    totalEstimate,totalPrice:totalEstimate||null,
    totalNote:totalEstimate?'Totale stimato: prezzo a notte della fonte × '+nights+' notti; pulizie, tasse e disponibilità da verificare sul sito originale.'
      :(nights?'Totale non calcolabile: prezzo a notte non indicato nella fonte, verifica sul sito originale.':'Scegli le date per stimare il totale dal prezzo a notte della fonte.'),
    maxGuests:stayGuestsOf(all),rating:stayRatingInfo(all).rating,ratingScale:stayRatingInfo(all).ratingScale,rating10:stayRatingInfo(all).rating10,distanceKm:dist,
    distanceNote:dist!=null?'Distanza dichiarata nella fonte.':'Distanza dal centro non indicata nella fonte.',
    source:new URL(it.url).hostname.replace(/^www\./,''),sourceDomain:registrableDomain(new URL(it.url).hostname),sourceBrand:(PORTAL_REGISTRY.portalForHost(new URL(it.url).hostname)||{}).brand||new URL(it.url).hostname.replace(/^www\./,''),originalUrl:it.url,attribution:'Fonte esterna: '+((PORTAL_REGISTRY.portalForHost(new URL(it.url).hostname)||{}).brand||new URL(it.url).hostname.replace(/^www\./,''))+' · link originale'});
  }}
  await Promise.all(Array.from({length:10},worker));
  // Filtri esterni: dato noto contrario = fuori; dato ignoto = resta,
  // dichiarato in unknownFilters. Escludere gli ignoti azzerava risultati veri.
  const bedroomsOf=r=>{const m=(r.title+' '+r.description).match(/(\d{1,2})\s*(camere|bedrooms?|stanze da letto)/i);return m?parseInt(m[1],10):0};
  enrichedCount=enriched.length;external=dedupeStayResults(enriched,city).map(r=>{
   const text=r.title+' '+r.description,unknown=[],known=[];
   const bed=bedroomsOf(r);r.bedrooms=bed||null;
   if(bedroomsMin){if(bed&&bed<bedroomsMin){fstats.knownContrary++;return null} if(bed)known.push('camere');else unknown.push('camere min '+bedroomsMin);}
   if(type){if(r.stayType!==type){fstats.knownContrary++;return null} known.push('tipo struttura');}
   if(ratingMin){const want10=ratingMin<=5?ratingMin*2:ratingMin;if(r.rating10&&r.rating10<want10){fstats.knownContrary++;return null} if(r.rating)known.push('valutazione');else unknown.push('valutazione');}
   if(distanceMaxKm){if(r.distanceKm!=null&&r.distanceKm>distanceMaxKm){fstats.knownContrary++;return null} if(r.distanceKm!=null)known.push('distanza');else unknown.push('distanza');}
   const checks=[];
   if(pets)checks.push(['animali ammessi','animali ammessi']);
   if(freeCancellation)checks.push(['cancellazione gratuita','cancellazione gratuita']);
   if(accessibility)checks.push(['accessibilita','accessibilità']);
   amenities.forEach(a=>{if(!checks.some(c=>norm(c[0])===norm(a)))checks.push([a,a])});
   for(const [key,label] of checks){const st=amenityState(text,key);if(st==='contrary'){fstats.knownContrary++;return null} if(st==='known')known.push(label);else unknown.push(label);}
   if((budgetMax||budgetMin)&&!r.pricePerNight){fstats.knownContrary++;return null} if(budgetMax||budgetMin)known.push('prezzo a notte');
   if(guests&&!r.maxGuests)unknown.push('capienza ospiti');
   r.knownFilters=[...new Set(known)];r.unknownFilters=[...new Set(unknown)];
   r.filterNote=unknown.length?'Da verificare sul sito originale: '+r.unknownFilters.join(', ')+'.':'Filtri richiesti indicati nella scheda esterna.';
   return r;
  }).filter(Boolean)
   .filter(r=>{const bad=(guests&&r.maxGuests&&r.maxGuests<guests)||(budgetMax&&r.pricePerNight&&r.pricePerNight>budgetMax)||(budgetMin&&r.pricePerNight&&r.pricePerNight<budgetMin);if(bad)fstats.knownContrary++;return !bad})
   .sort((a,b)=>(a.unknownFilters.length-b.unknownFilters.length));
 }
 diag.keptCount=external.length;diag.pricedExternal=external.filter(r=>r.pricePerNight).length;diag.priceCoverage=external.length?Math.round(diag.pricedExternal/external.length*100):0;diag.duplicatesRemoved=Math.max(0,enrichedCount-external.length);
 let results=[...om,...external];
 const score=r=>(r.kind==='om'?4:0)+((r.image||(r.listing&&r.listing.photos&&r.listing.photos[0]))?2:0)+(r.pricePerNight?2:0)+(r.rating?1:0);
 // Ordinamenti: dato ignoto sempre in fondo e dichiarato, mai trattato come 0.
 const byKnown=(get,dir)=>(a,b)=>{const x=get(a),y=get(b);
  if(x==null&&y==null)return score(b)-score(a);if(x==null)return 1;if(y==null)return -1;return dir*(x-y);};
 if(sort==='price-asc')results.sort(byKnown(r=>r.pricePerNight||null,1));
 else if(sort==='price-desc')results.sort(byKnown(r=>r.pricePerNight||null,-1));
 else if(sort==='total-asc')results.sort(byKnown(r=>r.totalPrice||null,1));
 else if(sort==='rating-desc')results.sort(byKnown(r=>r.rating||null,-1));
 else if(sort==='distance-asc')results.sort(byKnown(r=>r.distanceKm,1));
 else results.sort((a,b)=>score(b)-score(a)||(a.pricePerNight||1e12)-(b.pricePerNight||1e12));
 results=results.slice(0,60);
 const sortUnknown=sort?results.filter(r=>(sort.startsWith('price')&&!r.pricePerNight)||(sort==='total-asc'&&!r.totalPrice)||(sort==='rating-desc'&&!r.rating)||(sort==='distance-asc'&&r.distanceKm==null)).length:0;
 const filterStats={...fstats,externalUnknownKept:external.filter(r=>r.unknownFilters&&r.unknownFilters.length).length,
  externalKnownMatch:external.filter(r=>r.knownFilters&&r.knownFilters.length).length,
  sortUnknown,rule:'tipo e budget stretti: ignoto escluso; altri dati ignoti dichiarati da verificare'};
 diag.filterStats=filterStats;
 const alternatives=results.length?[]:[
  ...(checkIn?[{kind:'dates',label:'Prova date differenti',action:'shift-dates-7',change:'Sposta check-in/check-out di 7 giorni: la disponibilità esterna va verificata sul portale.'}]:[]),
  {kind:'nearby',label:'Prova località vicine',action:'edit-destination',change:'Allarga la destinazione a comuni o zone vicine a '+(city||'questa destinazione')+'.'},
  ...(budgetMax?[{kind:'budget',label:'Aumenta il budget',action:'increase-budget',change:'Budget max attuale '+budgetMax+' a notte: prova un tetto più alto.'}]:[{kind:'budget',label:'Imposta o modifica il budget',action:'edit-budget',change:'Prova con un budget a notte diverso.'}]),
  ...(type?[{kind:'type',label:'Altre tipologie',action:'clear-type',change:'Rimuovi il filtro tipo struttura ('+(STAY_TYPE_LABELS[type]||type)+').'}]:[]),
  ...(amenities.length?[{kind:'services',label:'Riduci i servizi richiesti',action:'clear-services',change:'Togli uno o più servizi: '+amenities.join(', ')+'.'}]:[]),
 ];
 diag.portalPlan=stayPortalPlan(country,type);
 diag.summary={internalOm:om.length,externalKept:external.length,
  reason:!city?'destination-missing':results.length?'ok':(!om.length&&external.length===0?'no-internal-and-no-usable-external':'filtered-zero'),
  sources:Object.fromEntries(Object.entries(diag.sources||{}).map(([k,v])=>[k,{state:v.state,http:v.http||0,rawCount:v.rawCount||0,keptCount:v.keptCount||0}]))};
 return{city,country,region:region||null,province:province||null,type,checkIn,checkOut,guests,adults:party.adults,children,nights,budgetMin:budgetMin||null,budgetMax:budgetMax||null,bedroomsMin:bedroomsMin||null,alternatives,
  ratingMin:ratingMin||null,distanceMaxKm:distanceMaxKm||null,sort:sort||null,
  sortNote:sort?(sortUnknown?sortUnknown+' schede senza il dato di ordinamento: mostrate in fondo, dato da verificare.':'Ordinamento sui dati dichiarati nelle schede.'):'',
  amenities,pets,freeCancellation,accessibility,filterStats,
  diagnostics:diag,portalPlan:diag.portalPlan,rawCount:diag.rawCount,keptCount:external.length,cache:diag.cache,
  count:results.length,omCount:om.length,externalCount:external.length,
  sources:[...new Set(results.map(r=>r.source))],results,
  portalLinks:portalSearchLinks(city,checkIn,checkOut,guests,party),
  externalSource:externalSourceState(diag.sources&&Object.keys(diag.sources).length?diag:null),
  note:city?((external.length?'':' '+externalNote(diag)+(amenities.length&&!external.length?' Le fonti esterne non hanno restituito schede utilizzabili per questa destinazione: non significa che non esistano soggiorni; prova i portali qui sopra o un’altra destinazione.':'')).trim()||'Soggiorni OM: totale vero e richiesta all’host dentro OM. Risultati esterni: prezzo e disponibilità da verificare sul sito originale (date, adulti e bambini già passati al portale).'):'Scegli una destinazione: OM cerca B&B e case vacanza reali su Airbnb, Booking, Vrbo e altri portali, più i soggiorni pubblicati su OM.',
  updated:new Date().toISOString()};
}


// --- SEO: slug leggibili, inventario città reale OM, sitemap lastmod ---
const BASE_URL='https://omhome.it';
const slugify=s=>norm(s).replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60)||'annuncio';
const listingSlug=L=>slugify((L.title||'annuncio')+' '+(L.city||''))+'-'+L.id;
const listingPath=L=>'/annuncio/'+listingSlug(L);
const BASE_CITIES={milano:['Milano','Italia'],roma:['Roma','Italia'],molfetta:['Molfetta','Italia'],bisceglie:['Bisceglie','Italia'],bari:['Bari','Italia'],dubai:['Dubai','Emirati Arabi Uniti'],londra:['Londra','Regno Unito'],torino:['Torino','Italia'],napoli:['Napoli','Italia'],firenze:['Firenze','Italia'],venezia:['Venezia','Italia'],bologna:['Bologna','Italia'],genova:['Genova','Italia'],palermo:['Palermo','Italia'],catania:['Catania','Italia'],verona:['Verona','Italia'],padova:['Padova','Italia'],trieste:['Trieste','Italia'],brescia:['Brescia','Italia'],parma:['Parma','Italia'],modena:['Modena','Italia'],'reggio-emilia':['Reggio Emilia','Italia'],perugia:['Perugia','Italia'],livorno:['Livorno','Italia'],ravenna:['Ravenna','Italia'],cagliari:['Cagliari','Italia'],foggia:['Foggia','Italia'],rimini:['Rimini','Italia'],salerno:['Salerno','Italia'],ferrara:['Ferrara','Italia'],sassari:['Sassari','Italia'],latina:['Latina','Italia'],monza:['Monza','Italia'],bergamo:['Bergamo','Italia'],pescara:['Pescara','Italia'],trento:['Trento','Italia'],vicenza:['Vicenza','Italia'],terni:['Terni','Italia'],bolzano:['Bolzano','Italia'],novara:['Novara','Italia'],piacenza:['Piacenza','Italia'],ancona:['Ancona','Italia'],andria:['Andria','Italia'],udine:['Udine','Italia'],arezzo:['Arezzo','Italia'],cesena:['Cesena','Italia'],lecce:['Lecce','Italia'],pesaro:['Pesaro','Italia'],alessandria:['Alessandria','Italia'],parigi:['Parigi','Francia'],madrid:['Madrid','Spagna'],barcellona:['Barcellona','Spagna'],berlino:['Berlino','Germania'],amsterdam:['Amsterdam','Paesi Bassi'],lisbona:['Lisbona','Portogallo'],'new-york':['New York','Stati Uniti'],miami:['Miami','Stati Uniti'],'los-angeles':['Los Angeles','Stati Uniti']};
// Pagine città da inventario OM reale: conteggi solo annunci OM live,
// nessuna città/conteggio inventato. Le città base restano come landing
// di ricerca anche con 0 annunci OM (dichiarato in pagina).
const isTestListing=L=>/TEST NON REALE/i.test(String((L&&L.title)||'')+' '+String((L&&L.description)||''));
const isRealLiveListing=x=>APP.isLiveListing(x)&&!isTestListing(x);
function cityInventory(){
  const live=(APP._store().listings||[]).filter(isRealLiveListing);
  const bySlug={};
  for(const L of live){
    const slug=slugify(L.city||'');if(!slug||slug==='annuncio')continue;
    const c=bySlug[slug]||(bySlug[slug]={slug,city:L.city,country:L.country||'',total:0,vendita:0,affitto:0,soggiorno:0,listings:[],lastmod:null});
    c.total++;if(c[L.operation]!=null)c[L.operation]++;
    c.listings.push(L);
    const lm=L.updatedAt||L.publishedAt||L.createdAt;
    if(lm&&(!c.lastmod||lm>c.lastmod))c.lastmod=lm;
  }
  for(const [slug,[city,country]] of Object.entries(BASE_CITIES))
    if(!bySlug[slug])bySlug[slug]={slug,city,country,total:0,vendita:0,affitto:0,soggiorno:0,listings:[],lastmod:null};
  return Object.values(bySlug).sort((a,b)=>b.total-a.total||a.city.localeCompare(b.city));
}
function sitemapXml(){
  const escX=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;');
  const STATIC_LASTMOD='2026-12-22';const MODIFIED_LASTMOD='2026-12-31';const MODIFIED=new Set(['fr','de','es','en','estate','stay','professional','market','primi-operatori','en/owners','case-in-vendita','case-in-affitto','appartamenti-in-vendita','ville-in-vendita','immobili-commerciali','terreni-in-vendita','investimenti-immobiliari','sponsor','en/buy-property-puglia','puglia/vendita','proprietari','vendere-casa-da-privato-molfetta-bisceglie','aprire-bnb-in-puglia']);const urls=[{loc:BASE_URL+'/',lastmod:STATIC_LASTMOD},...['puglia','puglia/vendita','puglia/bb-case-vacanza','en','fr','de','es','estate','stay','professional','market','primi-operatori','privacy','termini','regole-clienti','cookie','come-funziona','faq','contatti','segnala-annuncio','chi-siamo','blog','blog/pubblicare-bnb-italia-cin','stato','host','co-host','experiences','luxury','fonti','bb-partner','bb-business','strutture','case-in-vendita','case-in-affitto','appartamenti-in-vendita','ville-in-vendita','immobili-commerciali','terreni-in-vendita','investimenti-immobiliari','bnb-e-soggiorni','case-vacanza','pubblica-annuncio-immobiliare','agenzie-immobiliari','valutazione-immobile','proprietari','en/owners','en/buy-property-puglia','sponsor','vendere-casa-da-privato-molfetta-bisceglie','aprire-bnb-in-puglia'].map(x=>({loc:BASE_URL+'/'+x,lastmod:MODIFIED.has(x)?MODIFIED_LASTMOD:STATIC_LASTMOD}))];
  for(const c of cityInventory().filter(c=>c.total>0))urls.push({loc:BASE_URL+'/citta/'+c.slug,lastmod:c.lastmod||STATIC_LASTMOD});
  for(const L of (APP._store().listings||[]).filter(isRealLiveListing).slice(0,5000))
    urls.push({loc:BASE_URL+listingPath(L),lastmod:L.updatedAt||L.publishedAt||L.createdAt||null});const seen=new Set();const uniq=urls.filter(x=>!seen.has(x.loc)&&seen.add(x.loc));
  const ALT={'/':[['it','/'],['en','/en'],['fr','/fr'],['de','/de'],['es','/es'],['x-default','/']],'/en':[['it','/'],['en','/en'],['fr','/fr'],['de','/de'],['es','/es'],['x-default','/']],'/fr':[['it','/'],['en','/en'],['fr','/fr'],['de','/de'],['es','/es'],['x-default','/']],'/de':[['it','/'],['en','/en'],['fr','/fr'],['de','/de'],['es','/es'],['x-default','/']],'/es':[['it','/'],['en','/en'],['fr','/fr'],['de','/de'],['es','/es'],['x-default','/']],'/proprietari':[['it','/proprietari'],['en','/en/owners'],['x-default','/proprietari']],'/en/owners':[['it','/proprietari'],['en','/en/owners'],['x-default','/proprietari']]};const altXml=x=>{const path=x.loc.replace(BASE_URL,'')||'/';return (ALT[path]||[]).map(a=>'<xhtml:link rel="alternate" hreflang="'+a[0]+'" href="'+escX(BASE_URL+a[1])+'"/>').join('')};
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'
    +uniq.map(x=>'<url><loc>'+escX(x.loc)+'</loc>'+altXml(x)+(x.lastmod?'<lastmod>'+escX(String(x.lastmod).slice(0,10))+'</lastmod>':'')+'</url>').join('\n')
    +'\n</urlset>';
}
const breadcrumbLd=items=>JSON.stringify({'@context':'https://schema.org','@type':'BreadcrumbList',
  itemListElement:items.map((it,i)=>({'@type':'ListItem',position:i+1,name:it[0],item:BASE_URL+it[1]}))}).replace(/</g,'\\u003c');
function healthDiagnostics(){
  const src=st=>({state:st.state,lastHttp:st.http||null,at:st.at||null});
  return {ok:true,om:'home',persistent:APP.persistent(),uptimeSec:Math.round(process.uptime()),
    store:APP.storeDiagnostics(),
    portalRegistry:PORTAL_REGISTRY.registryStats(),
    sources:{tavily:src(tavilyStatus),brave:src(braveStatus),exa:src(exaStatus),
      note:'Stato fonti ricerca esterna senza chiavi: missing = chiave non configurata su Render.'},
    email:APP.emailStatus(),
    stripe:(()=>{const st=APP.stripeStatus();return {provider:st.provider,active:st.active,configured:st.configured,status:st.status,missing:st.missing};})(),
    note:'Diagnostica senza segreti: nessuna chiave, token o password esposta.'};
}

function sponsorHtml(nonce){return `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sponsor | OMHOME.IT</title><meta name="description" content="Richiedi informazioni sullo spazio Sponsor su OMHOME.IT. Attivazione solo dopo approvazione e pagamento già ricevuto."><link rel="canonical" href="${BASE_URL}/sponsor"><link rel="alternate" hreflang="it" href="${BASE_URL}/sponsor"><link rel="alternate" hreflang="x-default" href="${BASE_URL}/sponsor"><meta name="robots" content="index,follow"><meta property="og:type" content="website"><meta property="og:site_name" content="OMHOME.IT"><meta property="og:title" content="Sponsor | OMHOME.IT"><meta property="og:description" content="Spazio Sponsor su OMHOME.IT, attivato solo dopo approvazione e pagamento già ricevuto."><meta property="og:url" content="${BASE_URL}/sponsor"><script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'WebPage',name:'Sponsor | OMHOME.IT',url:BASE_URL+'/sponsor',inLanguage:'it',isPartOf:{'@type':'WebSite',name:'OMHOME.IT',url:BASE_URL+'/'}}).replace(/</g,'\u003c')}</script><style>body{font-family:Arial,sans-serif;margin:0;color:#111;background:#f8f9fa}main{max-width:760px;margin:auto;padding:28px 18px;line-height:1.6}label{display:block;margin:14px 0 5px;font-weight:700}input,textarea{box-sizing:border-box;width:100%;min-height:44px;padding:10px;border:1px solid #bbb;border-radius:10px}button{min-height:48px;padding:12px 22px;border:0;border-radius:999px;background:#d90429;color:#fff;font-weight:800}.box{background:#fff;border:1px solid #ddd;border-radius:16px;padding:20px}@media(max-width:480px){main{padding:20px 14px}}</style></head><body><main><nav><a href="/">OMHOME.IT</a> › Sponsor</nav><h1>Sponsor</h1><p>Lo spazio pubblicitario è sempre etichettato <b>Sponsor</b>. Viene attivato solo dopo approvazione di OMHOME.IT e a pagamento già ricevuto. Nessuna attivazione automatica.</p><p>OMHOME.IT è un progetto digitale dedicato al settore immobiliare e all’ospitalità, con posizionamento italiano e internazionale. Le attività locali possono valutare una presenza promozionale attraverso spazi dedicati, sempre identificati con la dicitura <b>SPONSOR</b>.</p><h2>Come funziona</h2><ol><li>L’attività interessata valuta la proposta.</li><li>Contenuti, durata e condizioni vengono concordati per iscritto.</li><li>Il pagamento viene effettuato anticipatamente.</li><li>Dopo conferma del pagamento e verifica dei materiali viene programmata l’attivazione.</li><li>Alla scadenza, l’eventuale rinnovo richiede un nuovo accordo e un nuovo pagamento anticipato.</li></ol><h2>Trasparenza e condizioni</h2><ul><li>Ogni spazio a pagamento è identificato chiaramente come SPONSOR.</li><li>Il contenuto promozionale non è una recensione indipendente o raccomandazione editoriale.</li><li>Non vengono garantiti visite, impressioni, contatti, richieste, prenotazioni o vendite.</li><li>Non vengono promessi risultati economici o posizionamenti sui motori di ricerca.</li><li>Attivazione subordinata ad approvazione dei contenuti, disponibilità dello spazio e condizioni contrattuali.</li></ul><section class="box"><h2>Richiedi un contatto</h2><form id="spForm"><label for="spName">Nome e cognome</label><input id="spName" required autocomplete="name"><label for="spCompany">Azienda</label><input id="spCompany" autocomplete="organization"><label for="spEmail">Email</label><input id="spEmail" type="email" required autocomplete="email"><label for="spMsg">Messaggio</label><textarea id="spMsg" rows="5"></textarea><label><input id="spConsent" type="checkbox" required style="width:auto"> Acconsento al trattamento dei dati per ricevere risposta a questa richiesta.</label><button type="submit">Invia richiesta</button><p id="spOut" aria-live="polite"></p></form></section><p><a href="/privacy">Privacy</a> · <a href="/contatti">Contatti</a></p></main><script nonce="${nonce}">document.getElementById('spForm').addEventListener('submit',async e=>{e.preventDefault();const out=document.getElementById('spOut');const payload={name:document.getElementById('spName').value,email:document.getElementById('spEmail').value,type:'sponsor',message:'Sponsor - '+(document.getElementById('spCompany').value||'')+' - '+document.getElementById('spMsg').value,consent:document.getElementById('spConsent').checked,lang:'it'};try{const r=await fetch('/api/contact',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});if(!r.ok)throw new Error('bad');out.textContent='Richiesta salvata. OMHOME.IT ti risponderà via email.';e.target.reset()}catch(_){out.textContent='Controlla campi e consenso, poi riprova.'}});</script></body></html>`}
function ownersHtml(lang,nonce){
 const en=lang==='en';
 const t=en?{title:'Sell or rent your home privately | OMHOME.IT',h:'Sell or rent your home privately',lead:'Publish your home or holiday rental on OMHOME.IT. Free publication during the OMHOME launch phase. A verified account is required; payments and confirmed bookings are not active.',brochure:'Download the OMHOME brochure (PDF)',invite:'Share this invitation',form:'Ask OMHOME.IT to contact you',name:'Full name',email:'Email',city:'City',type:'I want to',sell:'Sell',rent:'Rent',stay:'Offer a stay / B&B',msg:'Message (optional)',consent:'I consent to OMHOME.IT processing my data to reply to this request. No cold marketing.',send:'Send request',publish:'Publish a listing',privacy:'Privacy',home:'Home',ok:'Request saved. OMHOME.IT will reply to your email.',err:'Check the fields and consent, then try again.'}
 :{title:'Vendi o affitta casa da privato | OMHOME.IT',h:'Vendi o affitta casa da privato',lead:'Pubblica casa o soggiorno su OMHOME.IT. Pubblicazione gratuita durante la fase di lancio di OMHOME. Serve un account con email verificata; pagamenti e prenotazioni confermate non sono attivi.',brochure:'Scarica la brochure OMHOME (PDF)',invite:'Condividi questo invito',form:'Chiedi a OMHOME.IT di ricontattarti',name:'Nome e cognome',email:'Email',city:'Città',type:'Voglio',sell:'Vendere',rent:'Affittare',stay:'Offrire un soggiorno / B&B',msg:'Messaggio (facoltativo)',consent:'Acconsento al trattamento dei dati per ricevere risposta a questa richiesta. Nessun invio a freddo.',send:'Invia richiesta',publish:'Pubblica annuncio',privacy:'Privacy',home:'Home',ok:'Richiesta salvata. OMHOME.IT ti risponderà via email.',err:'Controlla campi e consenso, poi riprova.'};
 const canon=BASE_URL+(en?'/en/owners':'/proprietari');
 return `<!doctype html><html lang="${en?'en':'it'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t.title}</title><meta name="description" content="${t.lead}"><link rel="canonical" href="${canon}"><link rel="alternate" hreflang="it" href="${BASE_URL}/proprietari"><link rel="alternate" hreflang="en" href="${BASE_URL}/en/owners"><link rel="alternate" hreflang="x-default" href="${BASE_URL}/proprietari"><meta name="robots" content="index,follow,max-image-preview:large"><meta property="og:title" content="${t.h}"><meta property="og:description" content="${t.lead}"><meta property="og:url" content="${canon}"><meta property="og:image" content="${BASE_URL}/hero-om.jpg"><link rel="icon" href="/icon-192.png"><style nonce="${nonce}">body{font-family:Lexend,Arial,sans-serif;margin:0;background:#f8f9fa;color:#111;line-height:1.6}main{max-width:920px;margin:auto;padding:28px 18px}nav{display:flex;gap:16px;flex-wrap:wrap}nav a{color:#c8102e;font-weight:900;text-decoration:none}.cta{display:inline-block;background:#c8102e;color:#fff!important;padding:13px 20px;border-radius:999px}.card{background:#fff;border:1px solid #e5e7eb;border-radius:24px;padding:24px;margin:22px 0}label{display:block;font-weight:800;margin:14px 0 6px}input,select,textarea{width:100%;box-sizing:border-box;padding:12px;border:1px solid #cbd5e1;border-radius:12px;font:inherit}.check{display:flex;gap:10px;align-items:flex-start;font-weight:600}.check input{width:auto;margin-top:5px}button{background:#111;color:#fff;border:0;border-radius:999px;padding:13px 20px;font-weight:900;cursor:pointer}</style></head><body><main><nav><a href="/">${t.home}</a><a href="/proprietari">Italiano</a><a href="/en/owners">English</a><a href="/privacy">${t.privacy}</a></nav><h1>${t.h}</h1><p>${t.lead}</p><p><a class="cta" href="/onboarding">${t.publish}</a> <a href="/brochure-strutture.pdf">${t.brochure}</a></p>${en?'':'<div class="card"><h2>Guide OMHOME.IT</h2><p><a href="/vendere-casa-da-privato-molfetta-bisceglie">Vendere casa da privato a Molfetta e Bisceglie</a> · <a href="/aprire-bnb-in-puglia">Aprire un B&B in Puglia</a></p></div>'}<div class="card"><h2>${t.invite}</h2><button id="shareInvite" type="button">${t.invite}</button> <span id="shareOut" aria-live="polite"></span></div><form class="card" id="ownersForm"><h2>${t.form}</h2><label>${t.name}<input id="owName" autocomplete="name" required></label><label>${t.email}<input id="owEmail" type="email" autocomplete="email" required></label><label>${t.city}<input id="owCity" autocomplete="address-level2" required></label><label>${t.type}<select id="owType"><option>${t.sell}</option><option>${t.rent}</option><option>${t.stay}</option></select></label><label>${t.msg}<textarea id="owMsg" rows="4" maxlength="2000"></textarea></label><label class="check"><input id="owConsent" type="checkbox" required><span>${t.consent}</span></label><button type="submit">${t.send}</button><p id="owOut" role="status" aria-live="polite"></p></form></main><script nonce="${nonce}">(function(){var share=document.getElementById('shareInvite');share.onclick=async function(){var data={title:document.title,text:${JSON.stringify(t.lead)},url:location.href};try{if(navigator.share)await navigator.share(data);else{await navigator.clipboard.writeText(location.href);document.getElementById('shareOut').textContent=location.href;}}catch(e){}};document.getElementById('ownersForm').addEventListener('submit',async function(ev){ev.preventDefault();var out=document.getElementById('owOut');var payload={name:document.getElementById('owName').value,email:document.getElementById('owEmail').value,subject:${JSON.stringify(en?'Private owner request':'Richiesta proprietario privato')},message:document.getElementById('owType').value+' - '+document.getElementById('owCity').value+' - '+document.getElementById('owMsg').value,consent:document.getElementById('owConsent').checked,lang:${JSON.stringify(en?'en':'it')}};try{var r=await fetch('/api/contact',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});if(!r.ok)throw new Error('bad');out.textContent=${JSON.stringify(t.ok)};ev.target.reset();}catch(e){out.textContent=${JSON.stringify(t.err)};}});})();</script></body></html>`;
}

if(require.main===module){
const OM_BOOT_T0=Date.now();let omReady=false;
const omRate=new Map();
const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://x');
 // HEAD su pagine/statici = GET senza body (niente piu 404 su HEAD /,
 // /sponsor...). /api e /api/* esclusi: nessun credito esterno o
 // side-effect da una HEAD. req.omHead impedisce conteggi vista.
 if(req.method==='HEAD'&&u.pathname!=='/api'&&!u.pathname.startsWith('/api/')){
  req.method='GET';req.omHead=true;
  const origEnd=res.end.bind(res);
  res.write=(c,e,cb)=>{if(typeof e==='function')e();if(cb)cb();return true};
  res.end=(c,e,cb)=>origEnd(typeof c==='function'?c:typeof e==='function'?e:cb);
 }
 const json=(code,obj)=>{const body=JSON.stringify(obj);const gz=/gzip/.test(req.headers['accept-encoding']||'')&&body.length>1024;res.writeHead(code,{'content-type':'application/json','cache-control':(u.pathname==='/api/health'||u.pathname==='/api/stays'||u.pathname.startsWith('/api/admin/'))?'private,no-store':'public,max-age=300',...secH(req),...(gz?{'content-encoding':'gzip',vary:'accept-encoding'}:{})});res.end(gz?zlib.gzipSync(body):body)};
 const omIp=rateLimitIp(req);const omNow=Date.now();const omSensitive=/^\/api\/(auth|contact|register|login)/.test(u.pathname);const omLimit=omSensitive?60:600;const omKey=omIp+':'+(omSensitive?'s':'g');let omBucket=omRate.get(omKey);if(!omBucket||omNow-omBucket.t>60000){omBucket={t:omNow,n:0};omRate.set(omKey,omBucket)}omBucket.n++;if(omRate.size>5000){for(const [k,v] of omRate)if(omNow-v.t>60000)omRate.delete(k)}if(omBucket.n>omLimit){res.writeHead(429,{'content-type':'text/plain; charset=utf-8','retry-after':'60','cache-control':'private,no-store',...secH(req)});res.end('too many requests');return}
 if(!omReady){ // porta gia legata: Render vede l'istanza, health 503 finche store non e pronto
  if(u.pathname==='/api/health'){res.writeHead(503,{'content-type':'text/plain; charset=utf-8','cache-control':'private,no-store',...secH(req)});res.end('starting')}
  else json(503,{error:'OM in avvio, riprova tra pochi secondi.',starting:true});
  return}
 const reqHost=String(req.headers.host||'').toLowerCase();
 if(reqHost.endsWith('.onrender.com')){const writeHead=res.writeHead.bind(res);res.writeHead=(code,headers={})=>writeHead(code,{...headers,'x-robots-tag':'noindex,nofollow'});}
 if((req.method==='GET'||req.method==='HEAD')&&u.pathname.length>1&&u.pathname.endsWith('/')&&!u.pathname.startsWith('/api/')){res.writeHead(301,{location:u.pathname.replace(/\/+$/,'')+u.search,'cache-control':'public,max-age=3600'});res.end();return}
 if(['/api/search','/api/stays','/api/ai-compare','/api/opportunities'].includes(u.pathname)&&searchRateLimited(req)){json(429,{error:'Troppe ricerche, riprova tra un minuto.',results:[]});return}
 if(u.pathname==='/api/admin/diagnostics'){
  const token=process.env.OM_ADMIN_TOKEN||'';
  if(!token||!APP.isAdminReq(req)){json(401,{error:'Diagnostica admin protetta: token admin richiesto.'});return}
  json(200,{ok:true,generatedAt:new Date().toISOString(),health:healthDiagnostics(),
   sources:{exa:{...exaStatus,configured:!!process.env.EXA_API_KEY},brave:{...braveStatus,configured:!!process.env.BRAVE_API_KEY},bing:{state:'no-key-required',configured:true,note:'Bing RSS pubblico: qualità generica possibile, risultati filtrati.'},tavily:{...tavilyStatus,configured:!!process.env.TAVILY_API_KEY}},
   lastExternalDiagnostics:lastExternalDiagnostics||null,
   caches:{searchEntries:cache.size,stayEntries:stayCache.size},
   note:'Nessuna chiave o credenziale esposta: solo stati, HTTP e conteggi.'});return}

 if(u.pathname==='/api/analytics/pageview'&&req.method==='POST'){
  if(searchRateLimited(req)){json(429,{error:'Troppe richieste'});return}
  let raw='';for await(const c of req){raw+=c;if(raw.length>4096)break}
  let b={};try{b=JSON.parse(raw||'{}')}catch(e){}
  json(202,{ok:true,...APP.recordAnalytics(req,b)});return;
 }
 if(u.pathname==='/api/analytics/event'&&req.method==='POST'){
  if(searchRateLimited(req)){json(429,{error:'Troppe richieste'});return}
  let raw='';for await(const c of req){raw+=c;if(raw.length>2048)break}
  let b={};try{b=JSON.parse(raw||'{}')}catch(e){}
  json(202,{ok:true,...APP.recordAnalyticsEvent(req,b)});return;
 }
 if(u.pathname==='/api/admin/analytics'){
  if(!APP.isAdminReq(req)){json(401,{error:'Token admin richiesto.'});return}
  json(200,APP.analyticsReport(u.searchParams.get('days')||30));return;
 }
 if(u.pathname==='/admin/analytics'){
  const nonce=crypto.randomBytes(16).toString('base64');
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'private,no-store','x-robots-tag':'noindex,nofollow',...secH(req,nonce)});
  res.end(`<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>OM Analytics privato</title><style nonce="${nonce}">body{font-family:Arial,sans-serif;margin:0;background:#07111f;color:#fff}main{max-width:1100px;margin:auto;padding:24px}.card{background:#fff;color:#111;border-radius:18px;padding:18px;margin:14px 0}input,button,select{font-size:16px;padding:12px;border-radius:10px}button{background:#d90429;color:#fff;border:0;font-weight:700}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px}li{display:flex;justify-content:space-between;border-bottom:1px solid #ddd;padding:7px 0}small{color:#cbd8e8}</style></head><body><main><h1>OM Analytics privato</h1><p><small>Solo per Paolo. Il token resta nella sessione del browser e non viene mostrato.</small></p><div class="card"><label>Token admin OM <input id="t" type="password" autocomplete="current-password"></label> <select id="d"><option value="7">7 giorni</option><option value="30" selected>30 giorni</option><option value="90">90 giorni</option><option value="180">180 giorni</option></select> <button id="b">Apri statistiche</button><p id="msg"></p></div><section id="out"></section></main><script nonce="${nonce}">
const $=id=>document.getElementById(id);$('t').value=sessionStorage.getItem('omAdminToken')||'';
const list=(title,a)=>'<div class="card"><h2>'+title+'</h2><ul>'+(a.length?a.map(x=>'<li><span></span><b>'+x.count+'</b></li>').join(''):'<li>Nessun dato</li>')+'</ul></div>';
async function load(){const token=$('t').value.trim();if(!token){$('msg').textContent='Inserisci il token admin OM.';return}sessionStorage.setItem('omAdminToken',token);$('msg').textContent='Carico...';
const r=await fetch('/api/admin/analytics?days='+$('d').value,{headers:{'x-om-admin':token}});const j=await r.json();if(!r.ok){$('msg').textContent=j.error||'Accesso negato';return}$('msg').textContent='';
$('out').innerHTML='<div class="grid"><div class="card"><h2>Visite pagina</h2><strong style="font-size:42px">'+j.totals.views+'</strong></div><div class="card"><h2>Visitatori stimati</h2><strong style="font-size:42px">'+j.totals.visitors+'</strong></div></div><div class="card"><h2>Andamento giornaliero</h2><ul>'+j.daily.map(x=>'<li><span>'+x.day+'</span><b>'+x.views+' visite · '+x.visitors+' visitatori</b></li>').join('')+'</ul></div><div class="grid">'+list('Pagine/sezioni',j.pages)+list('Paesi',j.countries)+list('Città approssimative',j.cities)+list('Dispositivi',j.devices)+list('Browser',j.browsers)+list('Provenienza',j.referrers)+list('Lingue',j.languages)+list('Conversioni (eventi)',j.events||[])+'</div><p><small>'+j.privacy+'</small></p>';
const groups=[$('out').querySelectorAll('.grid .card ul')];let gi=0;[j.pages,j.countries,j.cities,j.devices,j.browsers,j.referrers,j.languages,j.events||[]].forEach(a=>{const ul=document.querySelectorAll('#out .grid .card ul')[gi+2];if(ul)a.forEach((x,i)=>{if(ul.children[i])ul.children[i].firstChild.textContent=x.name});gi++});}
$('b').onclick=load;if($('t').value)load();
</script></body></html>`);return;
 }
 if(u.pathname==='/pubblica.html'||u.pathname==='/pubblica'){res.writeHead(301,{location:'/onboarding'});res.end();return}
 if(u.pathname==='/api/health'||u.pathname==='/health'||u.pathname==='/healthz'){res.writeHead(200,{'content-type':'text/plain; charset=utf-8','cache-control':'private,no-store',...secH(req)});res.end('ok');return}
 if(u.pathname==='/api/sources/export.csv'||u.pathname==='/api/sources/export.json'){
  const isCsv=u.pathname.endsWith('.csv');
  const body=isCsv?SOURCE_MANAGER.exportCsv(PORTAL_REGISTRY.PORTALS):SOURCE_MANAGER.exportJson(PORTAL_REGISTRY.PORTALS)+'\n';
  const gz=/gzip/.test(req.headers['accept-encoding']||'');
  res.writeHead(200,{'content-type':isCsv?'text/csv; charset=utf-8':'application/json; charset=utf-8','content-disposition':'attachment; filename="om-source-catalog.'+(isCsv?'csv':'json')+'"','cache-control':'public,max-age=3600',...secH(req),...(gz?{'content-encoding':'gzip',vary:'accept-encoding'}:{})});
  res.end(gz?zlib.gzipSync(body):body);return}
 if(u.pathname==='/api/zones'){const city=(u.searchParams.get('city')||'').slice(0,80);json(200,{city,country:CITY_COUNTRY[norm(city)]||'',zones:zonesFor(city),generic:!ZONES[norm(city)]});return}
 if(u.pathname==='/api/ai-parse'){const q=u.searchParams.get('q')||'';let prev=null;try{prev=JSON.parse((u.searchParams.get('prev')||'').slice(0,2000)||'null')}catch(e){}
  if(prev){const d=AI.mergeDialogue(prev,q,CITY_COUNTRY);json(200,{ai:true,cost:0,...d.filters,memory:d.memory,alternatives:AI.zeroAlternatives(d.filters).alternatives});}
  else{const f=AI.parseAI(q,CITY_COUNTRY);json(200,{ai:true,cost:0,...f,alternatives:AI.zeroAlternatives(f).alternatives});}return}
 if(u.pathname==='/api/ai-compare'){try{const q=u.searchParams.get('q')||'';const f=AI.parseAI(q,CITY_COUNTRY);
   const out=await search(new URLSearchParams({city:f.city||u.searchParams.get('city')||'',country:f.country||'',mode:f.mode,type:f.type||''}));
   const results=(out.results||[]);const cmp=AI.compareTop(results,f,3);
   json(200,{ai:true,filters:f,count:results.length,...cmp,alternatives:results.length?[]:AI.zeroAlternatives(f).alternatives,
     opportunities:AI.opportunityScores(results)});}catch(e){APP.logStructured('error','ai-compare-failed',{error:e.message});json(500,{error:'Servizio temporaneamente non disponibile'})}return}
 if(u.pathname==='/api/opportunities'){try{const city=(u.searchParams.get('city')||'').slice(0,80);
   if(!city){json(400,{error:'Indica la città: le opportunità si calcolano dai comparabili reali di quella ricerca.'});return}
   const out=await search(new URLSearchParams({city,country:u.searchParams.get('country')||'',mode:u.searchParams.get('mode')||'sale'}));
   json(200,{city,count:(out.results||[]).length,...AI.opportunityScores(out.results||[])});}
   catch(e){APP.logStructured('error','opportunities-failed',{error:e.message});json(500,{error:'Servizio temporaneamente non disponibile'})}return}
 if(u.pathname==='/api/assistant'){const q=u.searchParams.get('q')||'';const r=AI.assistantReply(q,CITY_COUNTRY);
  let prev=null;try{prev=JSON.parse((u.searchParams.get('prev')||'').slice(0,2000)||'null')}catch(e){}
  if(prev&&(r.intent==='search'||r.intent==='multi'||!r.intent)){const d=AI.mergeDialogue(prev,q,CITY_COUNTRY);r.filters=d.filters;r.memory=d.memory;}
  else if(r.filters)r.memory={inherited:[],changed:[],note:'Memoria di sessione attiva: i prossimi messaggi possono correggere questi filtri.'};
  json(200,{ai:true,...r});return}
 if(u.pathname==='/api/mortgage'){const g=k=>u.searchParams.get(k);json(200,AI.mortgage({amount:g('amount'),annualRatePct:g('rate'),years:g('years'),fees:g('fees')}));return}
 if(u.pathname==='/api/investment'){const g=k=>u.searchParams.get(k);json(200,AI.investment({price:g('price'),rentMonthly:g('rent'),costsPct:g('costs')??20,vacancyPct:g('vacancy')??5,years:g('years')??10,appreciationPct:g('appreciation')??2,initialCosts:g('initial')??0,taxPct:g('tax')??0}));return}
 if(u.pathname==='/api/costs'){const g=k=>u.searchParams.get(k);json(200,AI.purchaseCostsIT({price:g('price'),primaCasa:g('prima')!=='0',notaryPct:g('notary'),agencyPct:g('agency')}));return}
 if(await APP.handle(req,res,u))return;
 if(u.pathname==='/api/stays'){try{const out=await searchStays(u.searchParams);json(out.error?400:200,out)}catch(e){APP.logStructured('error','stays-failed',{error:e.message});json(500,{error:'Servizio temporaneamente non disponibile',results:[]})}return}




 if(u.pathname==='/brochure-strutture.pdf'&&req.method==='GET'){
  try{
   if(!global.__omBrochurePdf){
    const dir=path.join(__dirname,'data','brochure-strutture');
    const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
    const pdf=Buffer.from(manifest.parts.map(x=>fs.readFileSync(path.join(dir,x),'utf8')).join(''),'base64');
    if(pdf.length!==manifest.bytes||crypto.createHash('sha256').update(pdf).digest('hex')!==manifest.sha256)throw new Error('brochure checksum');
    global.__omBrochurePdf=pdf;
   }
   res.writeHead(200,{'content-type':'application/pdf','content-length':global.__omBrochurePdf.length,'cache-control':'public,max-age=86400','content-disposition':'inline; filename="om-home-brochure-strutture-ricettive.pdf"',...secH(req)});
   res.end(global.__omBrochurePdf);
  }catch(e){res.writeHead(500,{'content-type':'text/plain; charset=utf-8',...secH(req)});res.end('Brochure temporaneamente non disponibile');}
  return;
 }
 if(u.pathname==='/strutture'&&req.method==='GET'){
  const nonce=crypto.randomBytes(16).toString('base64');
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-cache',...secH(req,nonce)});
  res.end(LANDING.landingHtml({nonce,emailConfigured:APP.emailConfig().configured}));return;
 }
 if((u.pathname==='/strutture/conferma'||u.pathname==='/strutture/disiscrizione')&&req.method==='GET'){
  const nonce=crypto.randomBytes(16).toString('base64');const confirm=u.pathname.endsWith('/conferma');
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store',...secH(req,nonce)});
  res.end(LANDING.actionHtml({nonce,title:confirm?'Conferma iscrizione OM HOME':'Disiscrizione OM HOME',text:confirm?'Premi il pulsante per confermare il consenso marketing per la tua struttura.':'Premi il pulsante per revocare il consenso marketing OM HOME.',endpoint:confirm?'/api/strutture/confirm':'/api/strutture/unsubscribe',token:u.searchParams.get('token')||'',button:confirm?'Confermo il consenso':'Confermo la disiscrizione'}));return;
 }
 if(u.pathname==='/case-in-vendita/milano'){res.writeHead(301,{location:'/citta/milano','cache-control':'public,max-age=3600'});res.end();return}
 const LEGAL_PAGES={privacy:['Privacy','privacy'],termini:['Termini d’uso','termini'],'regole-clienti':['Regole per i clienti','regole-clienti'],cookie:['Cookie','cookie']};
 if(GUIDE_CONTENT[u.pathname]&&req.method==='GET'){const c=GUIDE_CONTENT[u.pathname];res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'public,max-age=3600',...secH(req)});res.end('<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+c.title+'</title><meta name="description" content="'+c.meta+'"><link rel="canonical" href="'+BASE_URL+u.pathname+'"><link rel="alternate" hreflang="it" href="'+BASE_URL+u.pathname+'"><link rel="alternate" hreflang="x-default" href="'+BASE_URL+u.pathname+'"><meta name="robots" content="index,follow,max-image-preview:large"><meta property="og:type" content="article"><meta property="og:site_name" content="OMHOME.IT"><meta property="og:url" content="'+BASE_URL+u.pathname+'"><meta property="og:title" content="'+c.title+'"><meta property="og:description" content="'+c.meta+'"><meta property="og:image" content="'+BASE_URL+'/hero-om.jpg"><script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@type':'Article',headline:c.h1,description:c.meta,dateModified:'2026-12-27',inLanguage:'it',isPartOf:{'@type':'WebSite',name:'OMHOME.IT',url:BASE_URL+'/'}}).replace(/</g,'\\u003c')+'</script></head><body style="font-family:Lexend,Arial,sans-serif;margin:0;background:#F8F9FA;color:#111"><main style="max-width:900px;margin:auto;padding:28px 18px;line-height:1.65"><nav><a href="/" style="color:#D90429;font-weight:900;text-decoration:none">OMHOME.IT</a> › <a href="/proprietari">Proprietari</a></nav><h1>'+c.h1+'</h1>'+c.html+'</main></body></html>');return}
 if(u.pathname==='/sponsor'&&req.method==='GET'){const nonce=crypto.randomBytes(16).toString('base64');res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'public,max-age=3600',...secH(req,nonce)});res.end(sponsorHtml(nonce));return}
 if((u.pathname==='/proprietari'||u.pathname==='/en/owners'||u.pathname==='/pubblica-gratis')&&req.method==='GET'){
   if(u.pathname==='/pubblica-gratis'){res.writeHead(301,{location:'/proprietari','cache-control':'public,max-age=3600'});res.end();return}
   const nonce=crypto.randomBytes(16).toString('base64');
   res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'public,max-age=3600',...secH(req,nonce)});
   res.end(ownersHtml(u.pathname==='/en/owners'?'en':'it',nonce));return}
 const legalKey=u.pathname.slice(1);
 if(LEGAL_PAGES[legalKey]){
  const [legalTitle,sectionId]=LEGAL_PAGES[legalKey];
  let legalBody='';
  try{const home=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');const m=home.match(new RegExp('<section id="'+sectionId+'"[^>]*>([\\s\\S]*?)</section>'));legalBody=m?m[1]:''}catch(e){}
  if(!legalBody)legalBody='<p>Contenuto in aggiornamento. Per informazioni scrivi a <a href="mailto:info@omhome.it">info@omhome.it</a>.</p>';
  legalBody=legalBody.replace(/<h2[^>]*>[\s\S]*?<\/h2>/,'').replace(/<p class="lead">Testo completo nella pagina dedicata:[\s\S]*?<\/p>/,'').replace(/<details><summary>[\s\S]*?<\/summary>/,'').replace(/<\/details>/,'');
  const owner='';
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'public,max-age=3600','x-content-type-options':'nosniff','x-frame-options':'SAMEORIGIN','referrer-policy':'strict-origin-when-cross-origin'});
  res.end('<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+legalTitle+' | OMHOME.IT</title><meta name="description" content="'+legalTitle+' — dominio ufficiale omhome.it."><link rel="canonical" href="'+BASE_URL+'/'+legalKey+'"><link rel="alternate" hreflang="it" href="'+BASE_URL+'/'+legalKey+'"><link rel="alternate" hreflang="x-default" href="'+BASE_URL+'/'+legalKey+'"><meta property="og:type" content="website"><meta property="og:title" content="'+legalTitle+' | OMHOME.IT"><meta property="og:url" content="'+BASE_URL+'/'+legalKey+'"><link rel="icon" href="/icon-192.png" sizes="192x192"><link rel="stylesheet" href="/restyling.css?v=20261223-finale"></head><body style="font-family:Lexend,Arial,sans-serif;margin:0;background:#F8F9FA;color:#111"><main style="max-width:900px;margin:auto;padding:28px 18px"><nav><a href="/" style="color:#C8102E;font-weight:900;text-decoration:none">OMHOME.IT</a></nav><h1>'+legalTitle+'</h1>'+owner+legalBody+'<footer><nav><a href="/privacy">Privacy</a> · <a href="/termini">Termini</a> · <a href="/regole-clienti">Regole clienti</a> · <a href="/cookie">Cookie</a></nav></footer></main></body></html>');
  return;
 }
 if(u.pathname==='/api/search'){try{json(200,await search(u.searchParams))}catch(e){APP.logStructured('error','search-failed',{error:e.message});json(500,{error:'Servizio temporaneamente non disponibile',results:[]})}return}
 const LANGPAGES={fr:['fr','Français','OMHOME.IT — Maisons à vendre, locations et séjours dans le monde','OMHOME.IT est un portail immobilier international: maisons à vendre dans le monde, immobilier à l’étranger, location immobilière internationale et séjours, avec source toujours indiquée.'],de:['de','Deutsch','OMHOME.IT — Häuser kaufen, mieten und Aufenthalte weltweit','OMHOME.IT ist ein internationales Immobilienportal: Immobilien weltweit kaufen, Häuser weltweit kaufen, Immobilien im Ausland mieten und Aufenthalte, immer mit angegebener Quelle.'],es:['es','Español','OMHOME.IT — Casas en venta, alquiler y estancias en todo el mundo','OMHOME.IT es un portal inmobiliario internacional: casas en venta en el mundo, propiedades en el extranjero, alquiler de viviendas internacionales y estancias, con la fuente siempre indicada.']};

 const LANGBODY={
 fr:`<h2>Acheter, louer et séjourner avec des informations claires</h2><p>OMHOME.IT réunit quatre espaces: OM ESTATE pour acheter et louer, OM STAY pour les séjours et maisons de vacances, OM PROFESSIONAL pour les professionnels et OM MARKET pour les services et produits liés à la maison. La recherche distingue les annonces publiées directement sur OMHOME.IT des résultats provenant de sources externes déclarées. Pour chaque résultat externe, ouvrez la page d’origine afin de vérifier prix, disponibilité, caractéristiques et conditions actuelles. OMHOME.IT n’invente ni annonces, ni prix, ni disponibilités.</p><p>Avant une visite, préparez votre budget total, la ville, le quartier, le nombre de pièces et les travaux acceptables. Comparez des biens semblables dans la même zone, en tenant compte des charges, de l’état, de l’étage, de l’exposition et des documents. Pour une location, vérifiez loyer, charges, dépôt, durée et conditions de résiliation. Pour un séjour, confirmez directement avec l’hôte les dates, les services inclus et les règles d’annulation: une demande n’est pas une réservation confirmée et le paiement en ligne n’est pas actif.</p><p>Les propriétaires, agences, hôtes et professionnels peuvent créer un compte, vérifier leur adresse e-mail et publier des informations véridiques avec leurs propres photos ou des photos autorisées. Publication gratuite pendant la phase de lancement d’OMHOME. Ne transmettez jamais de mot de passe ou de données de paiement dans un message. Si une annonce semble incorrecte ou dupliquée, signalez-la à OMHOME.IT avec son lien. Cette page est une introduction: les pages détaillées et la recherche peuvent contenir des textes dans d’autres langues, toujours avec la source indiquée. Comparez toujours prix total, charges, état, emplacement et documents, et faites vérifier les contrats importants par un professionnel. En cas de doute, un contrôle supplémentaire coûte moins qu’une décision rapide avec des questions ouvertes.</p>`,
 de:`<h2>Kaufen, mieten und wohnen mit klaren Informationen</h2><p>OMHOME.IT verbindet vier Bereiche: OM ESTATE für Kauf und Miete, OM STAY für Aufenthalte und Ferienhäuser, OM PROFESSIONAL für Fachleute und OM MARKET für Dienstleistungen und Produkte rund ums Wohnen. Die Suche trennt direkt auf OMHOME.IT veröffentlichte Anzeigen von Ergebnissen erklärter externer Quellen. Öffnen Sie bei externen Ergebnissen immer die Originalseite, um Preis, Verfügbarkeit, Merkmale und aktuelle Bedingungen zu prüfen. OMHOME.IT erfindet keine Anzeigen, Preise oder Verfügbarkeiten.</p><p>Bereiten Sie vor einer Besichtigung Gesamtbudget, Stadt, Viertel, Zimmerzahl und akzeptable Renovierungen vor. Vergleichen Sie ähnliche Immobilien in derselben Lage und berücksichtigen Sie Nebenkosten, Zustand, Etage, Ausrichtung und Unterlagen. Bei Miete prüfen Sie Miete, Nebenkosten, Kaution, Laufzeit und Kündigungsbedingungen. Bei einem Aufenthalt bestätigen Sie Daten, Leistungen und Stornoregeln direkt mit dem Gastgeber: Eine Anfrage ist keine bestätigte Buchung und Onlinezahlung ist nicht aktiv.</p><p>Eigentümer, Agenturen, Gastgeber und Fachleute können ein Konto erstellen, ihre E-Mail bestätigen und wahrheitsgemäße Angaben mit eigenen oder genehmigten Fotos veröffentlichen. In der Anfangsphase wird keine Exklusivität verlangt. Senden Sie niemals Passwörter oder Zahlungsdaten in Nachrichten. Wenn eine Anzeige falsch oder doppelt wirkt, melden Sie sie mit Link an OMHOME.IT. Diese Seite ist eine Einführung: Detailseiten und Suche können Texte in anderen Sprachen enthalten, immer mit angegebener Quelle. Vergleichen Sie immer Gesamtpreis, laufende Kosten, Zustand, Lage und Unterlagen, und lassen Sie wichtige Verträge von Fachleuten prüfen. Bei Unsicherheit ist eine zusätzliche Prüfung günstiger als eine schnelle Entscheidung mit offenen Fragen. Eine ruhige Prüfung schützt Budget und Zeit.</p>`,
 es:`<h2>Comprar, alquilar y alojarse con información clara</h2><p>OMHOME.IT reúne cuatro espacios: OM ESTATE para comprar y alquilar, OM STAY para estancias y casas vacacionales, OM PROFESSIONAL para profesionales y OM MARKET para servicios y productos relacionados con la vivienda. La búsqueda distingue los anuncios publicados directamente en OMHOME.IT de los resultados de fuentes externas declaradas. En cada resultado externo, abre la página original para comprobar precio, disponibilidad, características y condiciones actuales. OMHOME.IT no inventa anuncios, precios ni disponibilidades.</p><p>Antes de una visita, prepara tu presupuesto total, ciudad, barrio, número de habitaciones y reformas aceptables. Compara viviendas parecidas en la misma zona teniendo en cuenta gastos, estado, planta, orientación y documentos. En un alquiler, revisa renta, gastos, fianza, duración y condiciones de salida. En una estancia, confirma directamente con el anfitrión fechas, servicios incluidos y normas de cancelación: una solicitud no es una reserva confirmada y el pago en línea no está activo.</p><p>Propietarios, agencias, anfitriones y profesionales pueden crear una cuenta, verificar su correo y publicar información veraz con fotos propias o autorizadas. Publicación gratuita durante la fase de lanzamiento de OMHOME. Nunca envíes contraseñas ni datos de pago en un mensaje. Si un anuncio parece incorrecto o duplicado, repórtalo a OMHOME.IT con su enlace. Esta página es una introducción: las fichas y la búsqueda pueden contener textos en otros idiomas, siempre con la fuente indicada. Compara siempre precio total, gastos, estado, ubicación y documentos, y pide revisión profesional de los contratos importantes. Ante una duda, una comprobación adicional cuesta menos que decidir rápido con preguntas sin resolver.</p>`};
 ['fr','de','es'].forEach(k=>{const c=SEO_CONTENT['/'+k];LANGPAGES[k]=[k,LANGPAGES[k][1],c.title,c.meta]});
 const langKey=u.pathname.slice(1);
 if(LANGPAGES[langKey]&&req.method==='GET'){const [lc,ln,lt,ld]=LANGPAGES[langKey];const hreflangs=['it','en','fr','de','es'].map(x=>'<link rel="alternate" hreflang="'+x+'" href="'+BASE_URL+(x==='it'?'/':'/'+x)+'">').join('');
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'public,max-age=3600',...secH(req)});
  res.end('<!doctype html><html lang="'+lc+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+lt+'</title><meta name="description" content="'+ld+'"><link rel="canonical" href="'+BASE_URL+'/'+lc+'">'+hreflangs+'<link rel="alternate" hreflang="x-default" href="'+BASE_URL+'/"><meta name="robots" content="index,follow,max-image-preview:large"><meta property="og:type" content="website"><meta property="og:site_name" content="OMHOME.IT"><meta property="og:url" content="'+BASE_URL+'/'+lc+'"><meta property="og:title" content="'+lt+'"><meta property="og:description" content="'+ld+'"><meta property="og:image" content="'+BASE_URL+'/hero-om.jpg"><script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@type':'WebPage',name:lt,description:ld,url:BASE_URL+'/'+lc,inLanguage:lc,isPartOf:{'@type':'WebSite',name:'OMHOME.IT',url:BASE_URL+'/'}}).replace(/</g,'\\u003c')+'</script></head><body style="font-family:Lexend,Arial,sans-serif;margin:0;background:#F8F9FA;color:#111"><main style="max-width:900px;margin:auto;padding:28px 18px;line-height:1.65"><nav><a href="/" style="color:#D90429;font-weight:900;text-decoration:none">OMHOME.IT</a> › <span>'+ln+'</span></nav><h1>'+lt+'</h1><p>'+ld+'</p>'+SEO_CONTENT['/'+lc].html+'<p><a href="/estate">OM ESTATE</a> · <a href="/stay">OM STAY</a> · <a href="/professional">OM PROFESSIONAL</a> · <a href="/market">OM MARKET</a> · <a href="/onboarding">OMHOME.IT</a></p><nav><a href="/">Italiano</a> · <a href="/en">English</a> · <a href="/fr">Français</a> · <a href="/de">Deutsch</a> · <a href="/es">Español</a></nav></main></body></html>');return}

 if(u.pathname==='/en/buy-property-puglia'&&req.method==='GET'){const c=SEO_CONTENT['/en/buy-property-puglia'];res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'public,max-age=3600',...secH(req)});res.end('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+c.title+'</title><meta name="description" content="'+c.meta+'"><link rel="canonical" href="'+BASE_URL+'/en/buy-property-puglia"><link rel="alternate" hreflang="en" href="'+BASE_URL+'/en/buy-property-puglia"><link rel="alternate" hreflang="it" href="'+BASE_URL+'/puglia/vendita"><link rel="alternate" hreflang="x-default" href="'+BASE_URL+'/en/buy-property-puglia"><meta name="robots" content="index,follow,max-image-preview:large"><meta property="og:type" content="article"><meta property="og:site_name" content="OMHOME.IT"><meta property="og:url" content="'+BASE_URL+'/en/buy-property-puglia"><meta property="og:title" content="'+c.title+'"><meta property="og:description" content="'+c.meta+'"><meta property="og:image" content="'+BASE_URL+'/hero-om.jpg"></head><body style="font-family:Lexend,Arial,sans-serif;margin:0;background:#F8F9FA;color:#111"><main style="max-width:900px;margin:auto;padding:28px 18px;line-height:1.65"><nav><a href="/en" style="color:#D90429;font-weight:900;text-decoration:none">OMHOME.IT</a></nav><h1>'+c.h1+'</h1><p><small>Updated 31 December 2026</small></p>'+c.html+'<p><a href="/en/owners">Sell or rent your home</a> · <a href="/puglia/vendita">Case in vendita in Puglia</a></p></main></body></html>');return}
 if(u.pathname==='/en'&&req.method==='GET'){
  const enTitle='OMHOME.IT \u2014 Homes and stays worldwide, with sources shown';
  const enDesc='OMHOME is an international real estate portal for discovering, comparing and publishing properties for sale and rent worldwide, as well as accommodation and property investment opportunities. Search properties for sale worldwide, houses for sale abroad and international holiday rentals, with the source always shown.';
  const enCount=(APP._store().listings||[]).filter(isRealLiveListing).length;
  const enLd=JSON.stringify({'@context':'https://schema.org','@type':'WebPage',name:enTitle,description:enDesc,url:BASE_URL+'/en',inLanguage:'en',isPartOf:{'@type':'WebSite',name:'OMHOME.IT',url:BASE_URL+'/'}}).replace(/</g,'\\u003c');
  const enCrumb=breadcrumbLd([['OMHOME.IT','/'],['English','/en']]);
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'public,max-age=3600','x-content-type-options':'nosniff','x-frame-options':'SAMEORIGIN','referrer-policy':'strict-origin-when-cross-origin','permissions-policy':'camera=(), microphone=(), geolocation=(self)'});
  res.end('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+enTitle+'</title><meta name="description" content="'+enDesc+' Direct OMHOME.IT inventory is declared openly; no invented listings, prices or availability."><link rel="canonical" href="'+BASE_URL+'/en"><link rel="alternate" hreflang="it" href="'+BASE_URL+'/"><link rel="alternate" hreflang="en" href="'+BASE_URL+'/en"><link rel="alternate" hreflang="fr" href="'+BASE_URL+'/fr"><link rel="alternate" hreflang="de" href="'+BASE_URL+'/de"><link rel="alternate" hreflang="es" href="'+BASE_URL+'/es"><link rel="alternate" hreflang="x-default" href="'+BASE_URL+'/"><meta name="robots" content="index,follow,max-image-preview:large"><meta property="og:type" content="website"><meta property="og:site_name" content="OMHOME.IT"><meta property="og:locale" content="en_US"><meta property="og:url" content="'+BASE_URL+'/en"><meta property="og:title" content="'+enTitle+'"><meta property="og:description" content="'+enDesc+'"><meta property="og:image" content="'+BASE_URL+'/hero-om.jpg"><meta property="og:image:alt" content="OMHOME.IT"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="'+enTitle+'"><meta name="twitter:description" content="'+enDesc+'"><meta name="twitter:image" content="'+BASE_URL+'/hero-om.jpg"><link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icon-192.png" sizes="192x192"><script type="application/ld+json">'+enLd+'</script><script type="application/ld+json">'+enCrumb+'</script></head><body style="font-family:Lexend,Arial,sans-serif;margin:0;background:#F8F9FA;color:#111"><main style="max-width:900px;margin:auto;padding:28px 18px;line-height:1.65"><nav aria-label="breadcrumb"><a href="/" style="color:#D90429;font-weight:900;text-decoration:none">OMHOME.IT</a> \u203a <span>English</span></nav><h1>'+enTitle+'</h1><p>'+enDesc+' Every external listing shows its source; price and availability must be confirmed on the original listing.</p><p><b>'+enCount+' direct OMHOME.IT listings currently published.</b> Direct OMHOME.IT inventory is declared openly: if it is zero, OMHOME.IT invents no listings, prices or availability.</p><h2>How it works, with no invented promises</h2><p>OMHOME.IT is in controlled launch. Search is free. Owners, agencies and hosts benefit from free publication during the OMHOME launch phase and receive direct requests \u2014 not confirmed bookings \u2014 keeping control of prices and availability. No online payment is active until an authorised provider is configured, so OMHOME.IT does not promise confirmed bookings or payments.</p><h2>For hosts, agencies and owners</h2><p>Free publication during the OMHOME launch phase for owners, agencies and hosts joining while the portal is launching.</p><p><a href="/strutture" style="display:inline-block;background:#D90429;color:#fff;padding:14px 22px;border-radius:999px;font-weight:900;text-decoration:none;min-height:44px">Join OMHOME.IT as a host</a> <a href="/onboarding" style="display:inline-block;background:#111;color:#fff;padding:14px 22px;border-radius:999px;font-weight:900;text-decoration:none;min-height:44px">Publish a listing</a> <a href="/en/owners" style="display:inline-block;background:#fff;color:#111;padding:14px 22px;border-radius:999px;font-weight:900;text-decoration:none;min-height:44px">Sell or rent privately</a> <a href="/en/buy-property-puglia" style="display:inline-block;background:#fff;color:#111;padding:14px 22px;border-radius:999px;font-weight:900;text-decoration:none;min-height:44px">Buying property in Puglia</a></p><h2>For searchers</h2><p>Free search, clear listing cards, source always shown.</p><p><a href="/" style="display:inline-block;background:#D90429;color:#fff;padding:14px 22px;border-radius:999px;font-weight:900;text-decoration:none;min-height:44px">Start searching</a></p><nav aria-label="OMHOME.IT divisions"><a href="/estate">OM ESTATE</a> \u00b7 <a href="/stay">OM STAY</a> \u00b7 <a href="/professional">OM PROFESSIONAL</a> \u00b7 <a href="/market">OM MARKET</a> \u00b7 <a href="/strutture">Hosts: publish your property</a> \u00b7 <a href="/onboarding">Onboarding</a> \u00b7 <a href="/">Italiano</a></nav></main><script src="/analytics.js?v=20261217-analytics1" defer></script><script src="/ga4.js?v=20261219-ga4" defer></script></body></html>');
  return;
 }
 const DIVISIONS={estate:['OM ESTATE — Case in vendita e in affitto','Case in vendita e in affitto, immobili commerciali, terreni e investimenti in Italia e nel mondo, con ricerca separata per operazione, filtri, foto, prezzo e fonte dichiarata','/#ricerca-compra',()=>(APP._store().listings||[]).filter(x=>isRealLiveListing(x)&&x.operation!=='soggiorno').length,'<h2>Cosa trovi in OM ESTATE</h2><p>Vendita e affitto restano separati nei filtri: puoi cercare per città, prezzo, superficie e caratteristiche, confrontare schede dirette OMHOME.IT e risultati di fonti esterne dichiarate, e verificare sempre prezzo e disponibilità sulla fonte originale. Proprietari e agenzie pubblicano solo da account con email verificata, con foto e dati approvati.</p><p><a href="/case-in-vendita">Case in vendita</a> · <a href="/case-in-affitto">Case in affitto</a> · <a href="/proprietari">Proprietari</a> · <a href="/citta/milano">Case a Milano</a> · <a href="/citta/roma">Roma</a> · <a href="/citta/londra">Londra</a> · <a href="/citta/dubai">Dubai</a></p>'],stay:['OM STAY — B&B, hotel e case vacanza','B&B, hotel, case vacanza e soggiorni con fonte dichiarata, ricerca per destinazione, date e ospiti; nessuna disponibilità o prenotazione inventata','/#soggiorni',()=>(APP._store().listings||[]).filter(x=>isRealLiveListing(x)&&x.operation==='soggiorno').length,'<h2>Cosa trovi in OM STAY</h2><p>La ricerca soggiorni è separata dalla compravendita e dall’affitto lungo: filtri per destinazione, date e ospiti, schede dirette distinte dalle fonti esterne e richieste dirette all’host. Senza disponibilità verificata e provider di pagamento autorizzato non viene promessa alcuna prenotazione confermata.</p><p><a href="/bnb-e-soggiorni">B&amp;B e soggiorni</a> · <a href="/case-vacanza">Case vacanza</a> · <a href="/strutture">Strutture ricettive</a> · <a href="/aprire-bnb-in-puglia">Aprire un B&amp;B in Puglia</a></p>'],professional:['OM PROFESSIONAL — Professionisti e imprese per la casa','Directory di professionisti, imprese e agenzie per casa, soggiorni e investimenti, con categoria, zone di lavoro e lingue dichiarate','/#professional',()=>(APP._store().professionals||[]).length,'<h2>Cosa trovi in OM PROFESSIONAL</h2><p>Profili reali inseriti da account registrati, ricerca per categoria, città e lingua e richieste di preventivo tramite OMHOME.IT. Se la directory è vuota viene dichiarato: nessun professionista viene inventato e nessuna verifica viene dichiarata se non risulta sulla scheda.</p><p><a href="/agenzie-immobiliari">Agenzie e professionisti</a> · <a href="/onboarding">Pubblica il profilo professionale</a> · <a href="/primi-operatori">Primi operatori</a></p>'],market:['OM MARKET — Prodotti e servizi per la casa','Prodotti, servizi e opportunità collegati alla casa, pubblicati da venditori registrati; richieste dirette senza pagamento online finché un provider autorizzato non è attivo','/#market',()=>(APP._store().marketListings||[]).length,'<h2>Cosa trovi in OM MARKET</h2><p>Catalogo alimentato solo da venditori registrati, con ricerca e richieste dirette. Il pagamento online non è attivo in questa fase: nessun addebito viene effettuato tramite OMHOME.IT e condizioni e consegna vanno concordate con il venditore.</p><p><a href="/onboarding">Pubblica prodotto o servizio</a> · <a href="/primi-operatori">Primi operatori</a> · <a href="/contatti">Contatti</a></p>'],onboarding:['Pubblica su OMHOME.IT','Onboarding proprietari, agenzie, strutture, professionisti e venditori','/#onboarding',()=>0,'<h2>Come iniziare</h2><p>Crea un account, verifica l’email, scegli la divisione e compila la scheda con foto e dati approvati.</p>']};
 const divKey=u.pathname.slice(1);
 if(DIVISIONS[divKey]){
  const [title,desc,href,countFn,extra]=DIVISIONS[divKey];const count=countFn();
  const ld=JSON.stringify({'@context':'https://schema.org','@type':'WebPage',name:title+' | OMHOME.IT',description:desc,url:BASE_URL+'/'+divKey,inLanguage:'it',isPartOf:{'@type':'WebSite',name:'OMHOME.IT',url:BASE_URL+'/'}}).replace(/</g,'\\u003c');
  const crumbDiv=breadcrumbLd([['OMHOME.IT','/'],[title,'/'+divKey]]);
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'public,max-age=3600','x-content-type-options':'nosniff','x-frame-options':'SAMEORIGIN','referrer-policy':'strict-origin-when-cross-origin','permissions-policy':'camera=(), microphone=(), geolocation=(self)'});
  res.end('<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+' | OMHOME.IT</title><meta name="description" content="'+desc+' su OMHOME.IT. Inventario diretto dichiarato, nessuna disponibilità o prezzo inventato."><link rel="canonical" href="'+BASE_URL+'/'+divKey+'"><link rel="alternate" hreflang="it" href="'+BASE_URL+'/'+divKey+'"><link rel="alternate" hreflang="x-default" href="'+BASE_URL+'/'+divKey+'"><meta name="robots" content="'+(divKey==='onboarding'?'noindex,follow':'index,follow,max-image-preview:large')+'"><meta property="og:type" content="website"><meta property="og:site_name" content="OMHOME.IT"><meta property="og:locale" content="it_IT"><meta property="og:url" content="'+BASE_URL+'/'+divKey+'"><meta property="og:title" content="'+title+' | OMHOME.IT"><meta property="og:description" content="'+desc+'"><meta property="og:image" content="'+BASE_URL+'/hero-om.jpg"><meta property="og:image:alt" content="OMHOME.IT"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="'+title+' | OMHOME.IT"><meta name="twitter:description" content="'+desc+'"><meta name="twitter:image" content="'+BASE_URL+'/hero-om.jpg"><link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icon-192.png" sizes="192x192"><script type="application/ld+json">'+ld+'</script><script type="application/ld+json">'+crumbDiv+'</script></head><body style="font-family:Lexend,Arial,sans-serif;margin:0;background:#F8F9FA;color:#111"><main style="max-width:900px;margin:auto;padding:28px 18px"><nav aria-label="breadcrumb"><a href="/" style="color:#D90429;font-weight:900;text-decoration:none">OMHOME.IT</a> › <span>'+title+'</span></nav><h1>'+title+'</h1><p>'+desc+'.</p><p><b>'+count+' elementi diretti OMHOME.IT attualmente presenti in questa divisione.</b> Se il numero è zero, OMHOME.IT non inventa inventario: puoi usare ricerca/fonti esterne dichiarate o onboarding con verifica.</p>'+(extra||'')+'<h2>Come funziona, senza promesse inventate</h2><p>OMHOME.IT confronta annunci reali di portali e agenzie e li mostra con foto, prezzo e fonte dichiarata; prezzo e disponibilità degli annunci esterni vanno verificati sulla fonte originale. Gli annunci diretti OMHOME.IT sono solo quelli pubblicati da account registrati con email verificata. Nessun pagamento online finché un provider autorizzato non è configurato. Pubblicazione gratuita durante la fase di lancio di OMHOME, senza scadenza né gratuità perpetua promesse.</p><p><a href="'+href+'" style="display:inline-block;background:#D90429;color:#fff;padding:14px 22px;border-radius:999px;font-weight:900;text-decoration:none;min-height:44px">Apri '+title+'</a> <a href="/primi-operatori" style="display:inline-block;background:#111;color:#fff;padding:14px 22px;border-radius:999px;font-weight:900;text-decoration:none;min-height:44px">Diventa uno dei primi operatori</a> <a href="/onboarding">Onboarding operatori</a></p><nav aria-label="Divisioni OMHOME.IT"><a href="/estate">OM ESTATE</a> · <a href="/stay">OM STAY</a> · <a href="/professional">OM PROFESSIONAL</a> · <a href="/market">OM MARKET</a> · <a href="/primi-operatori">Primi operatori</a> · <a href="/strutture">Strutture ricettive: pubblica la struttura</a> · <a href="/bb-partner">OM B&amp;B PARTNER</a> · <a href="/host">OM HOST</a> · <a href="/faq">FAQ</a></nav></main></body></html>');
  return;
 }
 if(u.pathname==='/sitemap.xml'){
  res.writeHead(200,{'content-type':'application/xml; charset=utf-8','cache-control':'public,max-age=0,must-revalidate','x-content-type-options':'nosniff'});
  res.end(sitemapXml());
  return;
 }

 if(u.pathname.startsWith('/visita/')){
  let vid='';try{vid=decodeURIComponent(u.pathname.slice(8)).slice(0,60)}catch(e){res.writeHead(400,{'content-type':'text/plain; charset=utf-8'});res.end('URL non valido');return}
  const v=(APP._store().visits||[]).find(x=>x.id===vid);
  const hesc3=v2=>String(v2==null?'':v2).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const codeOk=v&&u.searchParams.get('code')===v.roomCode;
  res.writeHead(v&&codeOk?200:403,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','x-frame-options':'SAMEORIGIN','referrer-policy':'strict-origin-when-cross-origin'});
  if(!v||!codeOk){res.end('<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Visita OM</title></head><body style="font-family:Lexend,Arial,sans-serif;padding:24px;background:#F8F9FA"><h1>Link visita non valido</h1><p>Usa il link unico OM ricevuto per la visita a distanza, oppure accedi alla tua area OM.</p><p><a href="/">Torna a OMHOME.IT</a></p></body></html>');return}
  const L=(APP._store().listings||[]).find(x=>x.id===v.listingId);
  const when=new Date(v.scheduledAt).toLocaleString('it-IT',{timeZone:'Europe/Rome'});
  const ext=v.status==='confermata'&&v.externalUrl?'<p><a href="'+hesc3(v.externalUrl)+'" target="_blank" rel="noopener" style="display:inline-block;background:#D90429;color:#fff;padding:14px 22px;border-radius:999px;font-weight:900;text-decoration:none">🎥 Apri la stanza video inserita dall’inserzionista</a></p>':'';
  const tour=L&&L.tour360Url?'<p><a href="'+hesc3(L.tour360Url)+'" target="_blank" rel="noopener">🧭 Apri il tour virtuale 360 fornito dall’inserzionista</a></p>':'<p>Tour virtuale 360: non fornito dall’inserzionista per questo annuncio. OM non lo inventa.</p>';
  res.end('<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Visita a distanza OM — '+hesc3(v.listingTitle)+'</title><meta name="robots" content="noindex,nofollow"></head><body style="font-family:Lexend,Arial,sans-serif;margin:0;padding:24px;background:#F8F9FA;color:#111"><main style="max-width:760px;margin:auto;background:#fff;border-radius:20px;padding:26px"><a href="/" style="color:#D90429;font-weight:900;text-decoration:none">OMHOME.IT</a><h1>🎥 Visita a distanza</h1><p><b>'+hesc3(v.listingTitle)+'</b></p><p>Codice visita <b>'+hesc3(v.code)+'</b> · Stato: <b>'+hesc3(v.status)+'</b><br>Quando: <b>'+hesc3(when)+'</b> · Durata prevista: '+v.durationMin+' minuti<br>Partecipanti: '+hesc3((v.participants||[]).join(', '))+'</p>'+ext+tour+'<h2>Come funziona</h2><ol><li>All’ora indicata apri questa pagina dal link unico OM.</li><li>Se l’inserzionista ha confermato e inserito il link della sua stanza video gratuita, lo trovi qui sopra.</li><li>Se non c’è un link video, OM non finge una videochiamata: collegatevi con i contatti concordati tramite OM.</li><li>Non pagare fuori dai canali verificabili e verifica sempre immobile, prezzo e disponibilità.</li></ol>'+(L?'<p><a href="/annuncio/'+hesc3(L.id)+'">Apri la scheda annuncio OM</a></p>':'')+'</main></body></html>');
  return;
 }
 if(u.pathname.startsWith('/citta/')){
  let slug='';try{slug=slugify(decodeURIComponent(u.pathname.slice(7)))}catch(e){res.writeHead(400,{'content-type':'text/plain; charset=utf-8'});res.end('URL non valido');return}
  const inv=cityInventory();const c=inv.find(x=>x.slug===slug);
  const hesc2=v=>String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  if(!c){res.writeHead(404,{'content-type':'text/html; charset=utf-8'});res.end('<!doctype html><html lang="it"><title>Città non trovata — OM</title><body style="font-family:sans-serif;padding:24px"><h1>Città non trovata</h1><p><a href="/">Cerca qualsiasi città su OMHOME.IT</a></p></body></html>');return}
  const city=c.city,country=c.country,img=['milano','roma','molfetta','dubai','londra'].includes(slug)?'/city-'+slug+'.jpg':'/hero-om.jpg';
  const prices=c.listings.filter(x=>x.operation==='vendita'&&x.price).map(x=>x.price);
  const med=prices.length?AI.medianOf(prices):0;
  const counts=c.total?('<p><b>'+c.total+' annunci OMHOME.IT attivi a '+hesc2(city)+'</b> ('+c.vendita+' vendita · '+c.affitto+' affitto · '+c.soggiorno+' soggiorni), conteggiati dall’inventario reale OM in questo momento.'
    +(med?' Prezzo mediano vendita OM: <b>€ '+Math.round(med).toLocaleString('it-IT')+'</b> su '+prices.length+' annunci OM (base dichiarata, non dati OMI).':'')+'</p>')
    :'<p>Nessun annuncio OM diretto attivo a '+hesc2(city)+' in questo momento: la ricerca OM qui sotto confronta comunque annunci reali di portali e agenzie. OMHOME.IT non inventa conteggi.</p>';
  const listingLinks=c.listings.slice(0,24).map(L=>'<li><a href="'+listingPath(L)+'">'+hesc2(L.title)+'</a> · '+hesc2(L.currency)+' '+Number(L.price).toLocaleString('it-IT')+' · '+hesc2(L.operation)+(L.zone?' · '+hesc2(L.zone):'')+'</li>').join('');
  const otherCities=[...inv.filter(x=>['milano','roma','londra','dubai'].includes(x.slug)&&x.slug!==slug),...inv.filter(x=>x.slug!==slug&&!['milano','roma','londra','dubai'].includes(x.slug))].slice(0,12).map(x=>'<a href="/citta/'+x.slug+'">'+hesc2(x.city)+(x.total?' ('+x.total+')':'')+'</a>').join(' · ');

  const CITY_GUIDES={molfetta:'Centro storico e porto, lungomare, quartieri residenziali verso Bisceglie e aree interne collegate ai servizi cittadini',milano:'Centro, Porta Venezia, Isola, Navigli, Città Studi, Lambrate, Bovisa e quartieri residenziali serviti da metro e ferrovia',roma:'Centro storico, Prati, Trastevere, EUR, Monteverde, San Giovanni, Montesacro e quartieri collegati da metro e ferrovia urbana',napoli:'Centro storico, Chiaia, Vomero, Posillipo, Fuorigrotta, Arenella e aree collinari o costiere con caratteristiche molto diverse',torino:'Centro, Crocetta, San Salvario, Vanchiglia, Borgo Po, Santa Rita e quartieri residenziali collegati da metro e tram',londra:'Zone centrali, quartieri lungo Tamigi, aree servite da Tube e Overground e sobborghi residenziali con tempi di spostamento differenti',dubai:'Downtown, Marina, Jumeirah, Business Bay, Deira, Bur Dubai e comunità residenziali con servizi e collegamenti differenti'};
  const zones=CITY_GUIDES[slug]||'centro, quartieri residenziali e aree collegate ai principali servizi e trasporti';
  const guideText='<h2>Guida OMHOME.IT per '+hesc2(city)+'</h2><p>Usa OMHOME.IT per confrontare case in vendita, affitti e soggiorni a '+hesc2(city)+' separando sempre gli annunci pubblicati direttamente su OMHOME.IT dai risultati provenienti da fonti esterne dichiarate. Le zone da valutare comprendono '+hesc2(zones)+'. Ogni area può offrire tipologie diverse: appartamenti in condominio, case indipendenti, ville, locali commerciali, terreni o strutture per soggiorni, secondo disponibilità reale delle fonti. Prima di contattare un inserzionista controlla zona esatta, superficie, vani, piano, stato dell’immobile, spese, vincoli e documenti disponibili. Per gli annunci esterni prezzo e disponibilità vanno sempre verificati sulla pagina originale, perché possono cambiare dopo la pubblicazione. OMHOME.IT non inventa prezzi, statistiche, disponibilità o strutture e non presenta come diretto un risultato esterno. Se hai un immobile a '+hesc2(city)+' puoi pubblicare gratis il tuo primo annuncio da <a href="/onboarding">Pubblica su OMHOME.IT</a>, descrivendo caratteristiche veritiere, foto reali e condizioni aggiornate. Per cercare meglio imposta città, zona, operazione, tipologia, budget e caratteristiche indispensabili, poi confronta fonte, data e completezza di ogni scheda.</p>';
  const faq=[['Come cerco casa a '+city+' su OM?','Imposta città, zona, operazione e filtri nella ricerca OMHOME.IT; controlla sempre fonte, prezzo e disponibilità sulla scheda originale.'],['Gli annunci a '+city+' sono tutti diretti OMHOME.IT?','No: OM separa annunci diretti e risultati di fonti esterne dichiarate, senza inventare inventario.'],['Posso pubblicare un immobile a '+city+'?','Sì, puoi iniziare gratis da Pubblica su OMHOME.IT e inserire solo dati, foto e condizioni veritieri e aggiornati.']];
  const faqLd=JSON.stringify({'@context':'https://schema.org','@type':'FAQPage',mainEntity:faq.map(x=>({'@type':'Question',name:x[0],acceptedAnswer:{'@type':'Answer',text:x[1]}}))}).replace(/</g,'\\u003c');
  const faqHtml='<h2>Domande frequenti su '+hesc2(city)+'</h2>'+faq.map(x=>'<h3>'+hesc2(x[0])+'</h3><p>'+hesc2(x[1])+'</p>').join('')+'<p><a href="/onboarding">Pubblica il tuo annuncio a '+hesc2(city)+'</a></p>';
  const crumb=breadcrumbLd([['OMHOME.IT','/'],['Città','/citta/'+slug],[city,'/citta/'+slug]]);
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'public,max-age=3600','x-content-type-options':'nosniff','x-frame-options':'SAMEORIGIN','referrer-policy':'strict-origin-when-cross-origin'});
  res.end('<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Case in vendita e affitto a '+hesc2(city)+' | OMHOME.IT</title><meta name="description" content="Cerca case in vendita, affitto e soggiorni a '+hesc2(city)+' su OMHOME.IT: annunci reali da più portali, foto, prezzo e fonte."><link rel="canonical" href="'+BASE_URL+'/citta/'+slug+'"><link rel="alternate" hreflang="it" href="'+BASE_URL+'/citta/'+slug+'"><link rel="alternate" hreflang="x-default" href="'+BASE_URL+'/citta/'+slug+'"><meta name="robots" content="'+(c.total?'index':'noindex')+',follow,max-image-preview:large"><meta property="og:type" content="website"><meta property="og:site_name" content="OMHOME.IT"><meta property="og:locale" content="it_IT"><meta property="og:url" content="'+BASE_URL+'/citta/'+slug+'"><meta property="og:title" content="Case a '+hesc2(city)+' | OMHOME.IT"><meta property="og:description" content="Una ricerca OM per '+hesc2(city)+', '+hesc2(country)+'."><meta property="og:image" content="'+BASE_URL+img+'"><meta property="og:image:alt" content="Case a '+hesc2(city)+' su OM"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="Case a '+hesc2(city)+' | OMHOME.IT"><meta name="twitter:description" content="Case in vendita, affitto e soggiorni a '+hesc2(city)+' con fonte dichiarata."><meta name="twitter:image" content="'+BASE_URL+img+'"><link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icon-192.png" sizes="192x192"><script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@type':'WebPage',name:'Case a '+city+' | OMHOME.IT',url:BASE_URL+'/citta/'+slug,about:{'@type':'City',name:city,address:{'@type':'PostalAddress',addressCountry:country}}}).replace(/</g,'\\u003c')+'</script><script type="application/ld+json">'+crumb+'</script><script type="application/ld+json">'+faqLd+'</script></head><body style="font-family:Lexend,Arial,sans-serif;margin:0;background:#F8F9FA;color:#111"><main style="max-width:900px;margin:auto;padding:28px 18px"><nav aria-label="breadcrumb"><a href="/" style="color:#C8102E;font-weight:900;text-decoration:none">OMHOME.IT</a> › <span>'+hesc2(city)+'</span></nav><h1>Case in vendita e affitto a '+hesc2(city)+'</h1><p>OMHOME.IT confronta annunci reali di portali e agenzie per '+hesc2(city)+', '+hesc2(country)+', in una semplice ricerca. Prezzi e disponibilità degli annunci esterni vanno verificati sulla fonte originale.</p>'+counts+'<p><a href="/?city='+encodeURIComponent(city)+'" style="display:inline-block;background:#D90429;color:#fff;padding:14px 22px;border-radius:999px;font-weight:900;text-decoration:none;min-height:44px">Cerca casa a '+hesc2(city)+' su OMHOME.IT</a> <a href="/#soggiorni" style="display:inline-block;background:#111;color:#fff;padding:14px 22px;border-radius:999px;font-weight:900;text-decoration:none;min-height:44px">Soggiorni e B&amp;B</a></p>' +guideText+faqHtml+(listingLinks?'<h2>Annunci OMHOME.IT a '+hesc2(city)+'</h2><ul>'+listingLinks+'</ul>':'')+'<h2>Altre città su OMHOME.IT</h2><p>'+otherCities+'</p><h2>Divisioni OMHOME.IT</h2><p><a href="/estate">OM ESTATE — case nel mondo</a> · <a href="/stay">OM STAY</a> · <a href="/professional">OM PROFESSIONAL</a> · <a href="/market">OM MARKET</a> · <a href="/primi-operatori">Primi operatori</a></p></main></body></html>');
  return;
 }
 if(u.pathname.startsWith('/annuncio/')){
  let lid='';try{lid=decodeURIComponent(u.pathname.slice(10)).slice(0,120)}catch(e){res.writeHead(400,{'content-type':'text/plain; charset=utf-8'});res.end('URL non valido');return}
  const L=(APP._store().listings||[]).find(x=>(x.id===lid||lid.endsWith('-'+x.id))&&APP.isLiveListing(x));
  // Slug leggibile canonico: il vecchio /annuncio/<id> redirige 301.
  if(L&&lid!==listingSlug(L)){res.writeHead(301,{location:listingPath(L),'cache-control':'public,max-age=3600'});res.end();return}
  const hesc=v=>String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  if(!L){res.writeHead(404,{'content-type':'text/html; charset=utf-8'});res.end('<!doctype html><html lang="it"><title>Annuncio non trovato — OM</title><body style="font-family:sans-serif;padding:24px"><h1>Annuncio non trovato</h1><p>Potrebbe essere stato rimosso o messo in pausa.</p><p><a href="/">Torna a OMHOME.IT</a></p></body></html>');return}
  if(!req.omHead){L.views=(L.views||0)+1; APP.logEvent('view',L,{});}
  const pub=APP.publicListing(L);
  const desc=hesc((L.description||'').slice(0,160));
  const img=L.photos&&L.photos[0]&&!String(L.photos[0]).startsWith('data:')?hesc(L.photos[0]):'';
  const ld=JSON.stringify({'@context':'https://schema.org','@type':'RealEstateListing',name:L.title,description:(L.description||'').slice(0,500),url:BASE_URL+listingPath(L),offers:{'@type':'Offer',price:L.price,priceCurrency:L.currency},address:{'@type':'PostalAddress',addressLocality:L.city,addressRegion:L.region||undefined,postalCode:L.postalCode||undefined,addressCountry:L.countryCode||L.country}});
  const photos=(L.photos||[]).map((ph,i)=>'<img src="'+hesc(ph)+'" alt="'+hesc(L.title)+'" data-i="'+i+'" style="width:100%;max-width:720px;border-radius:14px;margin:8px 0;cursor:zoom-in" data-lb-open="'+i+'">').join('');
  const fmtD=v=>v?new Date(v).toLocaleDateString('it-IT'):'';
  const similar=APP.similarListings(L,4).map(x=>'<li><a href="'+listingPath(x)+'">'+hesc(x.title)+'</a> · '+hesc(x.currency)+' '+Number(x.price).toLocaleString('it-IT')+' · '+hesc(x.city)+'</li>').join('');
  const history=(pub.priceHistory&&pub.priceHistory.length>1)?'<h2>Storico prezzo OM</h2><p>'+pub.priceHistory.map(h=>fmtD(h.at)+': <b>'+hesc(h.currency||L.currency)+' '+Number(h.price).toLocaleString('it-IT')+'</b>').join(' → ')+'</p>':'<p><small>Storico prezzo OM: nessun cambio prezzo registrato dalla pubblicazione.</small></p>';
  const monthly=(L.operation==='vendita'&&L.price&&L.currency==='EUR')?Math.round((L.price*0.8)*(0.035/12)/(1-Math.pow(1+0.035/12,-300))):0;
  const mortgage=monthly?'<h2>Rata mutuo stimata</h2><p>Circa <b>€ '+monthly.toLocaleString('it-IT')+'/mese</b> (anticipo 20%, mutuo 80%, 25 anni, TAN 3,5% di esempio: stima indicativa, non un’offerta bancaria). <a href="/?city='+encodeURIComponent(L.city)+'">Apri OM e usa il calcolatore mutuo con prezzo precompilato dalla scheda</a>.</p>':'';
  const meta='<p><small>Pubblicato su OMHOME.IT il '+fmtD(pub.publishedAt)+' · ultimo aggiornamento '+fmtD(pub.updatedAt)+' · online fino al '+fmtD(pub.expiresAt)+' · pubblicato da '+hesc(pub.publisherLabel||'privato')+(pub.energyClass?' · classe energetica '+hesc(pub.energyClass):'')+(pub.condition?' · stato '+hesc(pub.condition):'')+(pub.furnished===true?' · arredato':pub.furnished===false?' · non arredato':'')+'</small></p>';
  const locLine='<p>📍 <b>'+hesc([L.zone,L.city,L.region,L.country].filter(Boolean).join(', '))+'</b>'+(L.postalCode?' · CAP '+hesc(L.postalCode):'')+(L.geo&&L.geo.zoneManual&&L.zone?' <small>(zona inserita manualmente dal gestore)</small>':'')+'</p>';
  const lbNonce=crypto.randomBytes(16).toString('base64');
  const lightbox='<div id="omLb" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,.94);z-index:99;align-items:center;justify-content:center"><button data-lb-close="1" aria-label="Chiudi" style="position:absolute;top:16px;right:16px;width:48px;height:48px;border-radius:999px;border:0;font-size:22px;font-weight:900;cursor:pointer">×</button><button data-lb-prev="1" aria-label="Precedente" style="position:absolute;left:14px;top:50%;width:48px;height:48px;border-radius:999px;border:0;font-size:22px;font-weight:900;cursor:pointer">‹</button><img id="omLbImg" alt="" style="max-width:96vw;max-height:88vh;object-fit:contain"><button data-lb-next="1" aria-label="Successiva" style="position:absolute;right:14px;top:50%;width:48px;height:48px;border-radius:999px;border:0;font-size:22px;font-weight:900;cursor:pointer">›</button><div id="omLbCount" style="position:absolute;bottom:18px;left:50%;transform:translateX(-50%);color:#fff;font-weight:800"></div></div>'
   +'<script nonce="'+lbNonce+'">var omPhotos='+JSON.stringify((L.photos||[])).replace(/</g,'\\u003c')+',omLbI=0;'
   +'function omLb(i){if(!omPhotos.length)return;omLbI=((i%omPhotos.length)+omPhotos.length)%omPhotos.length;var b=document.getElementById("omLb");b.style.display="flex";document.getElementById("omLbImg").src=omPhotos[omLbI];document.getElementById("omLbCount").textContent=(omLbI+1)+" / "+omPhotos.length+" foto";if(b.requestFullscreen&&!document.fullscreenElement)b.requestFullscreen().catch(function(){})}'
   +'function omLbClose(){document.getElementById("omLb").style.display="none";if(document.fullscreenElement)document.exitFullscreen().catch(function(){})}'
   +'document.addEventListener("keydown",function(e){if(document.getElementById("omLb").style.display!=="flex")return;if(e.key==="Escape")omLbClose();if(e.key==="ArrowRight")omLb(omLbI+1);if(e.key==="ArrowLeft")omLb(omLbI-1)});'
   +'document.querySelectorAll("[data-lb-open]").forEach(function(el){el.addEventListener("click",function(){omLb(parseInt(el.dataset.lbOpen,10)||0)})});'
   +'document.querySelectorAll("[data-lb-close]").forEach(function(el){el.addEventListener("click",omLbClose)});'
   +'document.querySelectorAll("[data-lb-prev]").forEach(function(el){el.addEventListener("click",function(){omLb(omLbI-1)})});'
   +'document.querySelectorAll("[data-lb-next]").forEach(function(el){el.addEventListener("click",function(){omLb(omLbI+1)})});<\/script>';
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-cache',...secH(req,lbNonce)});
  res.end('<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+hesc(L.title)+' — '+hesc(L.city)+' | OMHOME.IT</title><meta name="description" content="'+desc+'"><meta property="og:title" content="'+hesc(L.title)+'"><meta property="og:description" content="'+desc+'">'+(img?'<meta property="og:image" content="'+img+'">':'')+'<link rel="canonical" href="'+BASE_URL+listingPath(L)+'"><script type="application/ld+json">'+ld.replace(/</g,'\\u003c')+'</script><script type="application/ld+json">'+breadcrumbLd([['OMHOME.IT','/'],[L.city||'Città','/citta/'+slugify(L.city||'')],[L.title,listingPath(L)]])+'</script></head><body style="font-family:Lexend,Arial,sans-serif;margin:0;padding:20px;background:#F8F9FA;color:#111"><nav aria-label="breadcrumb"><a href="/" style="color:#D90429;font-weight:800;text-decoration:none">OMHOME.IT</a> › <a href="/citta/'+slugify(L.city||'')+'">'+hesc(L.city)+'</a> › <span>'+hesc(L.title)+'</span></nav><h1>'+hesc(L.title)+'</h1><p><b>'+hesc(L.currency)+' '+Number(L.price).toLocaleString('it-IT')+(L.operation==='soggiorno'?'/notte':'')+'</b> · '+hesc(L.operation)+' · '+hesc([L.zone,L.city,L.country].filter(Boolean).join(', '))+(L.sqm?' · '+L.sqm+' mq':'')+(L.rooms?' · '+L.rooms+' vani':'')+'</p>'+locLine+photos+(L.cin?'<p><b>CIN:</b> '+hesc(L.cin)+'</p>':'')+'<p style="white-space:pre-wrap;max-width:720px">'+hesc(L.description)+'</p>'+(L.tour360Url?'<p><a href="'+hesc(L.tour360Url)+'" target="_blank" rel="noopener">🧭 Tour virtuale 360 fornito dall’inserzionista</a></p>':'<p><small>Tour virtuale 360: non fornito dall’inserzionista.</small></p>')+(L.remoteVisit?'<p><small>🎥 Visita a distanza disponibile su richiesta dalla scheda OMHOME.IT in home (account gratuito).</small></p>':'')+meta+history+mortgage+((L.bbRooms&&L.bbRooms.length)?'<h2>Camere</h2><ul>'+L.bbRooms.map(r=>'<li><b>'+hesc(r.name)+'</b> · '+hesc(r.type||'Camera')+' · '+(r.maxGuests||'')+' ospiti · '+(r.beds||'')+' letti · <b>'+hesc(r.currency||L.currency)+' '+Number(r.price).toLocaleString('it-IT')+'/notte</b>'+((r.services&&r.services.length)?' · '+hesc(r.services.join(', ')):'')+'</li>').join('')+'</ul>':'')+((L.features&&L.features.length)?'<h2>Servizi</h2><p>'+hesc(L.features.join(', '))+'</p>':'')+(L.houseRules?'<h2>Regole della struttura</h2><p style="white-space:pre-wrap">'+hesc(L.houseRules)+'</p>':'')+(L.operation==='soggiorno'?'<h2>Richiedi soggiorno</h2><p>Invia una richiesta con date e ospiti dalla scheda OMHOME.IT: non è una prenotazione confermata finché il gestore non accetta.</p><p><a href="/?city='+encodeURIComponent(L.city)+'">Apri ricerca e richiesta OMHOME.IT</a> · <a href="/co-host">Servizi CO-HOST</a></p>':'')+(similar?'<h2>Annunci simili su OMHOME.IT</h2><ul>'+similar+'</ul>':'')+'<p><a href="'+hesc(L.mapUrl||'#')+'" target="_blank" rel="noopener">Vedi zona sulla mappa</a> · <a href="/#annunci-om">Altri annunci su OMHOME.IT</a></p><p><small>Annuncio pubblicato direttamente su OMHOME.IT da '+(L.agencyName?hesc(L.agencyName):'privato/host')+'. Verifica sempre dati e disponibilità con l’inserzionista.</small></p>'+lightbox+'</body></html>');
  return;
 }

 if(u.pathname==='/favicon.ico'){
  res.writeHead(200,{'content-type':'image/png','cache-control':'public,max-age=86400',...secH(req)});
  fs.createReadStream(path.join(__dirname,'icon-192.png')).pipe(res);return;
 }

 if(['host','co-host','experiences','luxury','fonti','bb-partner','bb-business','come-funziona','faq','contatti','segnala-annuncio','chi-siamo','blog','blog/prezzi-case-molfetta-come-leggerli','blog/pubblicare-bnb-italia-cin','stato','host','co-host','experiences','luxury','fonti','bb-partner','bb-business','case-in-vendita','puglia','puglia/vendita','puglia/bb-case-vacanza','case-in-affitto','appartamenti-in-vendita','ville-in-vendita','immobili-commerciali','terreni-in-vendita','investimenti-immobiliari','bnb-e-soggiorni','case-vacanza','pubblica-annuncio-immobiliare','agenzie-immobiliari','valutazione-immobile'].includes(u.pathname.slice(1))){
  const slug=u.pathname.slice(1);
  // Conteggi fonti SEMPRE dal registro (mai hardcoded): /fonti, /stato e
  // /come-funziona non devono mostrare totali vecchi dopo un'espansione.
  const srcStats=(()=>{try{return PORTAL_REGISTRY.registryStats()}catch(e){return PORTAL_REGISTRY.lightStats()}})();
  const fmtIt=n=>String(Math.round(Number(n||0))).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
  const srcTotal=fmtIt(srcStats.total),srcEnabled=fmtIt(srcStats.enabled),srcDisabled=fmtIt(srcStats.disabled);
  const P={
   'puglia':[`Puglia: case in vendita, B&B e case vacanza`,`Hub OMHOME.IT sulla Puglia: scegli se comprare casa in Puglia o soggiornare in B&B e case vacanza, con percorsi separati per vendita e ospitalità.`,`<p>La Puglia si vive in due modi diversi: acquistando una casa o trascorrendo un soggiorno. Per evitare confusione, OMHOME.IT separa i due percorsi.</p><h2>Comprare casa in Puglia</h2><p>Trulli, masserie, case nei centri storici e immobili da ristrutturare: informazioni e annunci per chi vuole acquistare.</p><p><a href="/puglia/vendita">Case in vendita in Puglia</a></p><h2>Soggiornare in Puglia</h2><p>B&amp;B e case vacanza per le tue vacanze in Puglia: invia una richiesta diretta alla struttura; disponibilità e condizioni vanno confermate con la struttura, perché pagamenti e prenotazioni confermate online non sono ancora attivi su OMHOME.IT.</p><p><a href="/puglia/bb-case-vacanza">B&amp;B e case vacanza in Puglia</a></p><h2>Città in Puglia</h2><p><a href="/citta/bari">Bari</a> · <a href="/citta/lecce">Lecce</a> · <a href="/citta/foggia">Foggia</a> · <a href="/citta/andria">Andria</a> · <a href="/citta/molfetta">Molfetta</a> · <a href="/citta/bisceglie">Bisceglie</a></p>`],
'puglia/vendita':[`Case in vendita in Puglia: trulli, masserie e immobili`,`Case in vendita in Puglia: trulli, masserie, case nei borghi e immobili da ristrutturare. Guida all’acquisto per comprare casa in Puglia con OMHOME.IT.`,`<p>Vuoi comprare casa in Puglia? Questo è il percorso dedicato all’acquisto: tipologie, zone e verifiche prima di acquistare.</p><h2>Cosa puoi acquistare</h2><ul><li>Trulli e lamie in Valle d’Itria</li><li>Masserie e case di campagna</li><li>Case nei centri storici e nei borghi</li><li>Immobili da ristrutturare</li></ul><h2>Prima di acquistare</h2><p>Verifica conformità urbanistica e catastale, accesso, utenze e vincoli paesaggistici. OMHOME.IT ti accompagna nella valutazione dell’immobile e nella trattativa di acquisto.</p><p><a href="/estate">Vedi gli immobili in vendita</a> - <a href="/puglia">Hub Puglia</a> - <a href="/en/buy-property-puglia">Buying property in Puglia as a foreigner</a></p><h2>Città in Puglia</h2><p><a href="/citta/bari">Bari</a> · <a href="/citta/lecce">Lecce</a> · <a href="/citta/foggia">Foggia</a> · <a href="/citta/andria">Andria</a> · <a href="/citta/molfetta">Molfetta</a> · <a href="/citta/bisceglie">Bisceglie</a></p>`],
'puglia/bb-case-vacanza':[`B&B e case vacanza in Puglia: soggiorni e richieste dirette`,`B&B e case vacanza in Puglia per il tuo soggiorno: alloggi nei borghi, in campagna e vicino al mare. Scopri dove dormire in Puglia e invia una richiesta diretta alla struttura.`,`<p>Vuoi soggiornare in Puglia? Questo è il percorso dedicato all’ospitalità: B&amp;B e case vacanza per le vacanze.</p><h2>Dove dormire</h2><ul><li>B&amp;B nei centri storici</li><li>Case vacanza in campagna e tra gli ulivi</li><li>Alloggi vicino al mare</li><li>Trulli per un soggiorno in Valle d’Itria</li></ul><h2>Richiedere il soggiorno</h2><p>Controlla disponibilità, servizi inclusi, regole di check-in e cancellazione e invia una richiesta diretta alla struttura: la prenotazione è confermata solo quando la struttura accetta, e i pagamenti online non sono ancora attivi su OMHOME.IT.</p><p><a href="/stay">Vedi i soggiorni disponibili</a> - <a href="/puglia">Hub Puglia</a></p><h2>Città in Puglia</h2><p><a href="/citta/bari">Bari</a> · <a href="/citta/lecce">Lecce</a> · <a href="/citta/foggia">Foggia</a> · <a href="/citta/andria">Andria</a> · <a href="/citta/molfetta">Molfetta</a> · <a href="/citta/bisceglie">Bisceglie</a></p>`],
'case-in-vendita':['Case in vendita in Italia e nel mondo','Cerca case, appartamenti, ville e immobili in vendita su OMHOME.IT.','<h2>Case in vendita in Italia e nel mondo</h2><p>Cerca case, appartamenti, ville e immobili in vendita su OMHOME.IT. Una ricerca, più fonti dichiarate: confronta foto, prezzo, caratteristiche e fonte originale. Pubblicazione gratuita durante la fase di lancio di OMHOME, con account ed email verificata.</p><p><a href="/estate">OM ESTATE</a> · <a href="/stay">OM STAY</a> · <a href="/professional">OM PROFESSIONAL</a> · <a href="/market">OM MARKET</a> · <a href="/onboarding">Pubblica annuncio</a></p><h2>Città più cercate</h2><p><a href="/citta/milano">Milano</a> · <a href="/citta/roma">Roma</a> · <a href="/citta/bari">Bari</a> · <a href="/citta/napoli">Napoli</a> · <a href="/citta/torino">Torino</a> · <a href="/citta/dubai">Dubai</a> · <a href="/citta/londra">Londra</a></p>'],
   'case-in-affitto':['Case in affitto in Italia e nel mondo','Cerca case e appartamenti in affitto su OMHOME.IT.','<h2>Case in affitto in Italia e nel mondo</h2><p>Cerca case e appartamenti in affitto su OMHOME.IT. Una ricerca, più fonti dichiarate: confronta foto, prezzo, caratteristiche e fonte originale. Pubblicazione gratuita durante la fase di lancio di OMHOME, con account ed email verificata.</p><p><a href="/estate">OM ESTATE</a> · <a href="/stay">OM STAY</a> · <a href="/professional">OM PROFESSIONAL</a> · <a href="/market">OM MARKET</a> · <a href="/onboarding">Pubblica annuncio</a></p><h2>Città più cercate</h2><p><a href="/citta/milano">Milano</a> · <a href="/citta/roma">Roma</a> · <a href="/citta/bari">Bari</a> · <a href="/citta/napoli">Napoli</a> · <a href="/citta/torino">Torino</a> · <a href="/citta/dubai">Dubai</a> · <a href="/citta/londra">Londra</a></p>'],
   'appartamenti-in-vendita':['Appartamenti in vendita','Appartamenti in vendita in Italia e nel mondo su OMHOME.IT.','<h2>Appartamenti in vendita</h2><p>Appartamenti in vendita in Italia e nel mondo su OMHOME.IT. Una ricerca, più fonti dichiarate: confronta foto, prezzo, caratteristiche e fonte originale. Pubblicazione gratuita durante la fase di lancio di OMHOME, con account ed email verificata.</p><p><a href="/estate">OM ESTATE</a> · <a href="/stay">OM STAY</a> · <a href="/professional">OM PROFESSIONAL</a> · <a href="/market">OM MARKET</a> · <a href="/onboarding">Pubblica annuncio</a></p><h2>Città più cercate</h2><p><a href="/citta/milano">Milano</a> · <a href="/citta/roma">Roma</a> · <a href="/citta/bari">Bari</a> · <a href="/citta/napoli">Napoli</a> · <a href="/citta/torino">Torino</a> · <a href="/citta/dubai">Dubai</a> · <a href="/citta/londra">Londra</a></p>'],
   'ville-in-vendita':['Ville in vendita','Ville e case indipendenti in vendita su OMHOME.IT.','<h2>Ville in vendita</h2><p>Ville e case indipendenti in vendita su OMHOME.IT. Una ricerca, più fonti dichiarate: confronta foto, prezzo, caratteristiche e fonte originale. Pubblicazione gratuita durante la fase di lancio di OMHOME, con account ed email verificata.</p><p><a href="/estate">OM ESTATE</a> · <a href="/stay">OM STAY</a> · <a href="/professional">OM PROFESSIONAL</a> · <a href="/market">OM MARKET</a> · <a href="/onboarding">Pubblica annuncio</a></p><h2>Città più cercate</h2><p><a href="/citta/milano">Milano</a> · <a href="/citta/roma">Roma</a> · <a href="/citta/bari">Bari</a> · <a href="/citta/napoli">Napoli</a> · <a href="/citta/torino">Torino</a> · <a href="/citta/dubai">Dubai</a> · <a href="/citta/londra">Londra</a></p>'],
   'immobili-commerciali':['Immobili commerciali in vendita e affitto','Negozi, uffici e immobili commerciali su OMHOME.IT.','<h2>Immobili commerciali in vendita e affitto</h2><p>Negozi, uffici e immobili commerciali su OMHOME.IT. Una ricerca, più fonti dichiarate: confronta foto, prezzo, caratteristiche e fonte originale. Pubblicazione gratuita durante la fase di lancio di OMHOME, con account ed email verificata.</p><p><a href="/estate">OM ESTATE</a> · <a href="/stay">OM STAY</a> · <a href="/professional">OM PROFESSIONAL</a> · <a href="/market">OM MARKET</a> · <a href="/onboarding">Pubblica annuncio</a></p><h2>Città più cercate</h2><p><a href="/citta/milano">Milano</a> · <a href="/citta/roma">Roma</a> · <a href="/citta/bari">Bari</a> · <a href="/citta/napoli">Napoli</a> · <a href="/citta/torino">Torino</a> · <a href="/citta/dubai">Dubai</a> · <a href="/citta/londra">Londra</a></p>'],
   'terreni-in-vendita':['Terreni in vendita','Terreni edificabili e agricoli in vendita su OMHOME.IT.','<h2>Terreni in vendita</h2><p>Terreni edificabili e agricoli in vendita su OMHOME.IT. Una ricerca, più fonti dichiarate: confronta foto, prezzo, caratteristiche e fonte originale. Pubblicazione gratuita durante la fase di lancio di OMHOME, con account ed email verificata.</p><p><a href="/estate">OM ESTATE</a> · <a href="/stay">OM STAY</a> · <a href="/professional">OM PROFESSIONAL</a> · <a href="/market">OM MARKET</a> · <a href="/onboarding">Pubblica annuncio</a></p><h2>Città più cercate</h2><p><a href="/citta/milano">Milano</a> · <a href="/citta/roma">Roma</a> · <a href="/citta/bari">Bari</a> · <a href="/citta/napoli">Napoli</a> · <a href="/citta/torino">Torino</a> · <a href="/citta/dubai">Dubai</a> · <a href="/citta/londra">Londra</a></p>'],
   'investimenti-immobiliari':['Investimenti immobiliari','Opportunità di investimento immobiliare in Italia e nel mondo.','<h2>Investimenti immobiliari</h2><p>Opportunità di investimento immobiliare in Italia e nel mondo. Una ricerca, più fonti dichiarate: confronta foto, prezzo, caratteristiche e fonte originale. Pubblicazione gratuita durante la fase di lancio di OMHOME, con account ed email verificata.</p><p><a href="/estate">OM ESTATE</a> · <a href="/stay">OM STAY</a> · <a href="/professional">OM PROFESSIONAL</a> · <a href="/market">OM MARKET</a> · <a href="/onboarding">Pubblica annuncio</a></p><h2>Città più cercate</h2><p><a href="/citta/milano">Milano</a> · <a href="/citta/roma">Roma</a> · <a href="/citta/bari">Bari</a> · <a href="/citta/napoli">Napoli</a> · <a href="/citta/torino">Torino</a> · <a href="/citta/dubai">Dubai</a> · <a href="/citta/londra">Londra</a></p>'],
   'bnb-e-soggiorni':['B&B, case vacanza e soggiorni','Prenota richieste per B&B, hotel e case vacanza su OMHOME.IT.','<h2>B&B, case vacanza e soggiorni</h2><p>Prenota richieste per B&B, hotel e case vacanza su OMHOME.IT. Una ricerca, più fonti dichiarate: confronta foto, prezzo, caratteristiche e fonte originale. Pubblicazione gratuita durante la fase di lancio di OMHOME, con account ed email verificata.</p><p><a href="/estate">OM ESTATE</a> · <a href="/stay">OM STAY</a> · <a href="/professional">OM PROFESSIONAL</a> · <a href="/market">OM MARKET</a> · <a href="/onboarding">Pubblica annuncio</a></p><h2>Città più cercate</h2><p><a href="/citta/milano">Milano</a> · <a href="/citta/roma">Roma</a> · <a href="/citta/bari">Bari</a> · <a href="/citta/napoli">Napoli</a> · <a href="/citta/torino">Torino</a> · <a href="/citta/dubai">Dubai</a> · <a href="/citta/londra">Londra</a></p>'],
   'case-vacanza':['Case vacanza in Italia e nel mondo','Case vacanza e affitti brevi su OMHOME.IT.','<h2>Case vacanza in Italia e nel mondo</h2><p>Case vacanza e affitti brevi su OMHOME.IT. Una ricerca, più fonti dichiarate: confronta foto, prezzo, caratteristiche e fonte originale. Pubblicazione gratuita durante la fase di lancio di OMHOME, con account ed email verificata.</p><p><a href="/estate">OM ESTATE</a> · <a href="/stay">OM STAY</a> · <a href="/professional">OM PROFESSIONAL</a> · <a href="/market">OM MARKET</a> · <a href="/onboarding">Pubblica annuncio</a></p><h2>Città più cercate</h2><p><a href="/citta/milano">Milano</a> · <a href="/citta/roma">Roma</a> · <a href="/citta/bari">Bari</a> · <a href="/citta/napoli">Napoli</a> · <a href="/citta/torino">Torino</a> · <a href="/citta/dubai">Dubai</a> · <a href="/citta/londra">Londra</a></p>'],
   'pubblica-annuncio-immobiliare':['Pubblica un annuncio immobiliare','Pubblicazione gratuita durante la fase di lancio di OMHOME per casa, B&B o immobile su OMHOME.IT, con account ed email verificata.','<h2>Pubblica un annuncio immobiliare</h2><p>Pubblicazione gratuita durante la fase di lancio di OMHOME per casa, B&B o immobile su OMHOME.IT, con account ed email verificata. Una ricerca, più fonti dichiarate: confronta foto, prezzo, caratteristiche e fonte originale. Pubblicazione gratuita durante la fase di lancio di OMHOME, con account ed email verificata.</p><p><a href="/estate">OM ESTATE</a> · <a href="/stay">OM STAY</a> · <a href="/professional">OM PROFESSIONAL</a> · <a href="/market">OM MARKET</a> · <a href="/onboarding">Pubblica annuncio</a></p><h2>Città più cercate</h2><p><a href="/citta/milano">Milano</a> · <a href="/citta/roma">Roma</a> · <a href="/citta/bari">Bari</a> · <a href="/citta/napoli">Napoli</a> · <a href="/citta/torino">Torino</a> · <a href="/citta/dubai">Dubai</a> · <a href="/citta/londra">Londra</a></p>'],
   'agenzie-immobiliari':['Agenzie immobiliari e professionisti','Trova agenzie e professionisti immobiliari su OMHOME.IT.','<h2>Agenzie immobiliari e professionisti</h2><p>Trova agenzie e professionisti immobiliari su OMHOME.IT. Una ricerca, più fonti dichiarate: confronta foto, prezzo, caratteristiche e fonte originale. Pubblicazione gratuita durante la fase di lancio di OMHOME, con account ed email verificata.</p><p><a href="/estate">OM ESTATE</a> · <a href="/stay">OM STAY</a> · <a href="/professional">OM PROFESSIONAL</a> · <a href="/market">OM MARKET</a> · <a href="/onboarding">Pubblica annuncio</a></p><h2>Città più cercate</h2><p><a href="/citta/milano">Milano</a> · <a href="/citta/roma">Roma</a> · <a href="/citta/bari">Bari</a> · <a href="/citta/napoli">Napoli</a> · <a href="/citta/torino">Torino</a> · <a href="/citta/dubai">Dubai</a> · <a href="/citta/londra">Londra</a></p>'],
   'valutazione-immobile':['Valutazione immobile online','Stima e confronta il valore del tuo immobile su OMHOME.IT.','<h2>Valutazione immobile online</h2><p>Stima e confronta il valore del tuo immobile su OMHOME.IT. Una ricerca, più fonti dichiarate: confronta foto, prezzo, caratteristiche e fonte originale. Pubblicazione gratuita durante la fase di lancio di OMHOME, con account ed email verificata.</p><p><a href="/estate">OM ESTATE</a> · <a href="/stay">OM STAY</a> · <a href="/professional">OM PROFESSIONAL</a> · <a href="/market">OM MARKET</a> · <a href="/onboarding">Pubblica annuncio</a></p><h2>Città più cercate</h2><p><a href="/citta/milano">Milano</a> · <a href="/citta/roma">Roma</a> · <a href="/citta/bari">Bari</a> · <a href="/citta/napoli">Napoli</a> · <a href="/citta/torino">Torino</a> · <a href="/citta/dubai">Dubai</a> · <a href="/citta/londra">Londra</a></p>'],
   'host':['OM HOST','Pubblica e gestisci il tuo alloggio con account unico OM.','<p>Registrati, verifica l’email e pubblica foto, servizi, posizione, calendario e regole. Le richieste non sono prenotazioni confermate finché host e ospite non le confermano; pagamenti e rimborsi online non sono attivi.</p><p><a href="/onboarding">Pubblica un alloggio</a> · <a href="/strutture">Hai una struttura ricettiva? Pubblica su OMHOME.IT HOME</a> · <a href="/bb-partner">OM B&amp;B PARTNER</a> · <a href="/stay">Cerca soggiorni</a></p>'],
   'co-host':['OM CO-HOST','Servizi di gestione per immobili e soggiorni.','<p>Check-in, pulizie, manutenzione, lavanderia, assistenza e gestione annunci possono essere pubblicati come servizi Professional o Market. OM non garantisce operatori non verificati e non gestisce pagamenti online in questa fase.</p><p><a href="/professional">Cerca professionisti</a> · <a href="/onboarding">Pubblica un servizio</a></p>'],
   'experiences':['OM EXPERIENCES','Esperienze e attività collegate a soggiorni e territori.','<p>Escursioni, corsi, visite e attività culturali, sportive e gastronomiche possono essere proposte da operatori registrati. Disponibilità, prezzo e condizioni vanno confermati con l’operatore; nessuna prenotazione o pagamento online è simulato.</p><p><a href="/market">Esplora Market</a> · <a href="/onboarding">Proponi un’esperienza</a></p>'],
   'luxury':['OM LUXURY','Immobili, soggiorni e servizi di fascia alta con fonte dichiarata.','<p>Usa i filtri prezzo, tipologia e caratteristiche nelle ricerche Estate e Stay. OM non certifica lusso, disponibilità o servizi: verifica sempre scheda e fonte originale.</p><p><a href="/estate">Immobili</a> · <a href="/stay">Soggiorni</a></p>'],
   'bb-partner':['OM B&B PARTNER','Programma gratuito per B&B e piccole strutture indipendenti.','<p>Pubblicazione gratuita durante la fase di lancio di OMHOME, scheda multilingue, pagina personalizzata, richieste dirette e statistiche di base. Livelli Starter, Plus, Premium e Partner sono predisposti senza tariffe attive. Le richieste non sono prenotazioni confermate e i pagamenti online non sono attivi.</p><p><a href="/strutture">Richiedi il ricontatto gratuito per la tua struttura</a> · <a href="/onboarding">Pubblica la tua struttura</a> · <a href="/#account">Dashboard e bozze</a> · <a href="/co-host">CO-HOST</a> · <a href="/bb-business">OM B&B BUSINESS</a> · <a href="/stay">Cerca soggiorni</a></p>'],
   'bb-business':['OM B&B BUSINESS','Gestionale per proprietari e gestori di B&B e piccole strutture.','<p>Account unico per strutture, camere, calendario, disponibilità, prezzi, stagionalità, richieste, ospiti, spese e statistiche. Prenotazioni confermate, pagamenti, commissioni, rimborsi e payout restano non attivi finché integrazioni, autorizzazioni e requisiti legali non sono disponibili. Nessuna sincronizzazione Airbnb o Booking è promessa senza implementazione e test.</p><p><a href="/strutture">Strutture ricettive: inizia gratis da OM HOME</a> · <a href="/onboarding">Accedi all’onboarding</a> · <a href="/#account">Dashboard B&B</a> · <a href="/api/bb/export.csv">Export CSV</a> · <a href="/bb-partner">OM B&B PARTNER</a> · <a href="/co-host">OM CO-HOST</a></p>'],
   'fonti':['Fonti e copertura OMHOME.IT','Registro trasparente delle fonti candidate e dei limiti di integrazione.','<p>Il registro contiene <b>'+srcTotal+' fonti totali</b>: <b>'+srcEnabled+' selezionabili/interrogabili</b> dal planner e <b>'+srcDisabled+' disabilitati</b> da riverificare. <b>Obiettivo 10.000 fonti raggiunto nel registro censito</b>, non come integrazioni: <b>API, feed e partnership attive con portali: 0</b>. Le fonti aggiunte da directory pubblica Wikidata sono siti ufficiali dichiarati di operatori hotel e società immobiliari, deduplicati per dominio e disabilitati finché non riverificati singolarmente. OM interroga motori esterni consentiti per 6–10 fonti pertinenti selezionate per Paese, categoria e query, dichiara fonte e link originale e deduplica i risultati. Dove manca autorizzazione, resta solo il collegamento alla fonte. I 253 Paesi e territori restano nel registro geografico; <b>copertura operativa dimostrata: Italia e Regno Unito (UK)</b>.</p><p>Catalogo completo esportabile: <a href="/api/sources/export.csv">CSV</a> · <a href="/api/sources/export.json">JSON</a> ('+srcTotal+' fonti, generato dal registro).</p><p><a href="/stato">Stato del servizio</a> · <a href="/come-funziona">Come funziona</a></p>'],
   'come-funziona':['Come funziona OMHOME.IT','Cerca, confronta e pubblica con fonte dichiarata.','<h2>Tre passi</h2><ol><li><b>Cerca</b> per città, operazione e filtri nelle divisioni Estate, Stay, Professional e Market.</li><li><b>Confronta</b> schede dirette OMHOME.IT e risultati esterni separati, sempre con fonte dichiarata; prezzo e disponibilità esterni vanno verificati sulla fonte.</li><li><b>Contatta o pubblica</b> con un account gratuito verificato. Nessun pagamento online è attivo: nessun addebito viene effettuato.</li></ol><p>Fonti registrate: '+srcTotal+' totali, di cui '+srcEnabled+' selezionabili/interrogabili e '+srcDisabled+' disabilitati; API/feed/partnership attive: 0. Copertura operativa dimostrata: Italia e Regno Unito (UK). Obiettivo 10.000 fonti raggiunto nel registro censito, non come integrazioni attive. Dettagli in <a href="/fonti">Fonti e copertura</a>.</p><p><a href="/onboarding">Pubblica il tuo annuncio</a> · <a href="/strutture">Hai un B&amp;B o un hotel? Pubblica la struttura</a> · <a href="/faq">Domande frequenti</a></p>'],
   'faq':['Domande frequenti OM','Risposte chiare su ricerca, pubblicazione, fonti e pagamenti.','<h2>OM inventa annunci?</h2><p>No: gli annunci diretti sono solo quelli pubblicati su OM; i risultati esterni mostrano la fonte.</p><h2>Pubblicare costa?</h2><p>La pubblicazione con account gratuito è prevista senza costo in questa fase; eventuali costi futuri saranno dichiarati prima.</p><h2>I pagamenti online sono attivi?</h2><p>No. Il pagamento online non è ancora disponibile e nessun addebito viene effettuato.</p><h2>Come segnalo un annuncio?</h2><p>Usa la pagina <a href="/segnala-annuncio">Segnala un annuncio</a> o scrivi a info@omhome.it.</p><p><a href="/onboarding">Pubblica il tuo immobile</a> · <a href="/strutture">Pubblica la tua struttura ricettiva</a> · <a href="/primi-operatori">Diventa uno dei primi operatori</a></p>'],
   'contatti':['Contatti OM','Scrivi a OM a info@omhome.it.','<p>Email: <a href="mailto:info@omhome.it">info@omhome.it</a></p><p>Puoi anche usare il modulo nella <a href="/#contatti">home OM</a>. Indica città, divisione e codice annuncio se disponibile, senza inviare documenti o dati di pagamento.</p>'],
   'segnala-annuncio':['Segnala un annuncio','Segnala contenuti errati, duplicati o non autorizzati.','<p>Scrivi a <a href="mailto:info@omhome.it?subject=Segnalazione%20annuncio%20OM">info@omhome.it</a> indicando link o codice annuncio, motivo e prove disponibili. OM può limitare o rimuovere contenuti dopo verifica. Non inviare password o dati di pagamento.</p><p><a href="/">Torna alla ricerca</a></p>'],
   'chi-siamo':['Chi siamo','OMHOME.IT.','<img loading="lazy" src="/paolo.jpg" width="440" height="520" decoding="async" alt="Paolo Cassano"><h2>Paolo Cassano</h2><p><a href="/onboarding">Pubblica su OMHOME.IT</a> · <a href="/strutture">Strutture ricettive</a> · <a href="/come-funziona">Come funziona OM</a></p>'],
   'blog':['Blog OMHOME.IT','Guide pratiche per cercare, pubblicare e confrontare senza dati inventati.','<ul><li><a href="/blog/pubblicare-bnb-italia-cin">Come pubblicare un B&amp;B in Italia: il CIN</a></li></ul>'],
   'blog/prezzi-case-molfetta-come-leggerli':['Prezzi case a Molfetta: come leggerli','Confronta prezzo totale, euro al metro quadro, zona e fonte.','<p>Per leggere un prezzo a Molfetta confronta sempre prezzo totale, superficie dichiarata, euro al metro quadro, stato dell’immobile, piano, esposizione e zona. Un prezzo basso può dipendere da lavori necessari o dati incompleti; un prezzo alto va giustificato da caratteristiche verificabili.</p><p>Su OM separa annunci diretti e risultati esterni, apri la fonte originale e verifica disponibilità e caratteristiche prima di contattare. Non usare una singola mediana come valore certo: è solo un indicatore dei comparabili recuperati.</p><p><a href="/citta/molfetta">Case a Molfetta su OMHOME.IT</a> · <a href="/onboarding">Pubblica annuncio</a></p>'],
   'blog/pubblicare-bnb-italia-cin':['Come pubblicare un B&B in Italia: il CIN','CIN, dati corretti e disponibilità reale prima di pubblicare.','<p>Prima di pubblicare un B&amp;B o una locazione turistica in Italia verifica gli adempimenti applicabili alla tua struttura e il Codice Identificativo Nazionale (CIN) quando richiesto. Inserisci il CIN corretto, foto tue o autorizzate, prezzi, calendario e regole di cancellazione coerenti.</p><p>Su OMHOME.IT non inventare disponibilità: aggiorna il calendario e rispondi alle richieste indicando cosa è incluso. Per requisiti locali e fiscali rivolgiti agli enti competenti o a un professionista.</p><p><a href="/strutture">Pubblica la tua struttura su OMHOME.IT</a> · <a href="/bb-partner">OM B&amp;B PARTNER</a> · <a href="/stay">OM STAY</a> · <a href="/onboarding">Pubblica il tuo B&amp;B</a></p>'],
   'stato':['Stato OM','Controllo pubblico essenziale del servizio OM.','<p>Servizio web raggiungibile. Dettagli tecnici minimi sono disponibili in <a href="/api/health">/api/health</a> senza segreti.</p><p>Fonti: '+srcTotal+' totali, '+srcEnabled+' selezionabili/interrogabili, '+srcDisabled+' disabilitati; API/feed/partnership attive: 0. Copertura operativa dimostrata: Italia e Regno Unito (UK); obiettivo 10.000 fonti raggiunto nel registro censito, non come integrazioni attive. Vedi <a href="/fonti">Fonti e copertura</a>.</p><p>Pagamenti online: non disponibili. Email automatica: verifica in corso finché provider e mittente non sono allineati.</p>']
  }[slug];
  const dossierPage=SEO_CONTENT['/'+slug]&&['case-in-vendita','case-in-affitto','ville-in-vendita','appartamenti-in-vendita','terreni-in-vendita'].includes(slug)?SEO_CONTENT['/'+slug]:null;if(dossierPage){P[0]=dossierPage.h1;P[1]=dossierPage.meta;P[2]='<p><a href="/estate">Cerca immobili</a> · <a href="/proprietari">Pubblica annuncio</a></p>'+dossierPage.html}
  const seoIntent=['case-in-vendita','puglia','puglia/vendita','puglia/bb-case-vacanza','case-in-affitto','appartamenti-in-vendita','ville-in-vendita','immobili-commerciali','terreni-in-vendita','investimenti-immobiliari','bnb-e-soggiorni','case-vacanza','pubblica-annuncio-immobiliare','agenzie-immobiliari','valutazione-immobile'].includes(slug);

  const SEO_UNIQUE={
  'case-in-vendita':['Comprare con metodo','Prima di visitare una casa prepara una lista breve: zona, budget totale, numero di vani, piano, ascensore, esposizione, balcone, posto auto e lavori accettabili. Confronta immobili simili nella stessa area e non fermarti al prezzo al metro quadro: stato, spese condominiali, classe energetica e documenti possono cambiare il costo reale. Chiedi planimetria, dati catastali, conformità, eventuali vincoli e tempi di consegna. Se compri da privato o agenzia, verifica chi vende e con quale incarico. OMHOME.IT separa annunci diretti e fonti esterne: apri sempre la scheda originale per prezzo e disponibilità aggiornati.','Devo avere già il mutuo approvato?|Non necessariamente, ma conoscere la capacità di spesa aiuta a evitare visite inutili e offerte non sostenibili.','Cosa controllo alla prima visita?|Luce, rumori, umidità, infissi, impianti, parti comuni, parcheggio e servizi reali intorno alla casa.'],
  'case-in-affitto':['Affittare senza sorprese','Per un affitto confronta canone, spese condominiali, utenze, deposito, durata, rinnovo, arredo e condizioni di recesso. Una casa economica può costare di più se le spese sono alte o se richiede spostamenti lunghi. Chiedi cosa è incluso, chi paga le riparazioni ordinarie, se sono ammessi animali e quando l’immobile sarà libero. Visita la zona in orari diversi e verifica trasporti, negozi e parcheggio. Non inviare documenti o denaro senza aver verificato identità, titolo a locare e contratto. OMHOME.IT dichiara la fonte: disponibilità e condizioni vanno confermate con proprietario o agenzia.','Il deposito è sempre uguale?|No, dipende da contratto e accordi: deve essere scritto chiaramente prima della firma.','Posso affittare da lontano?|È possibile preparare documenti e visite video, ma contratto, identità e immobile vanno verificati con particolare attenzione.'],
  'appartamenti-in-vendita':['Scegliere un appartamento','In un appartamento contano distribuzione interna, piano, ascensore, esposizione, affaccio, balconi, cantina, garage e spese condominiali. Confronta superficie commerciale e calpestabile senza confonderle. Chiedi verbali condominiali, lavori deliberati, riscaldamento, classe energetica e stato di tetto e facciate. Un piano alto luminoso può valere più di uno basso, ma ascensore e manutenzione incidono sui costi. Valuta rumori, vicinato e servizi raggiungibili a piedi. Le foto aiutano a selezionare, non sostituiscono visita e documenti. Su OMHOME.IT verifica sempre fonte, prezzo e disponibilità aggiornati.','Conta più piano o metratura?|Dipende da luce, ascensore, rumore e distribuzione: due appartamenti uguali possono vivere in modo molto diverso.','Quali spese chiedo?|Condominio ordinario, riscaldamento, lavori straordinari deliberati e costi di gestione annuali documentati.'],
  'ville-in-vendita':['Ville e case indipendenti','Una villa richiede controlli più ampi: terreno, confini, accesso, recinzioni, piscina, impianti, pozzi, fognatura, tetto, isolamento e manutenzione del verde. Verifica permessi di ampliamenti, portici, dependance e cambi di destinazione. Calcola costi annuali di giardino, riscaldamento, sicurezza e pulizia, non solo prezzo di acquisto. La privacy va provata visitando in orari diversi; anche distanza da servizi e strade può cambiare la qualità di vita. Chiedi planimetrie e documenti di ogni corpo edilizio. OMHOME.IT non certifica caratteristiche esterne: conferma tutto su fonte e sopralluogo.','La piscina aumenta sempre il valore?|Solo se regolare, funzionante e con costi di gestione sostenibili per chi compra.','Cosa verifico sul terreno?|Confini, servitù, accesso, vincoli, destinazione e coerenza tra stato reale e documenti.'],
  'immobili-commerciali':['Immobili per attività e imprese','Per negozi, uffici e capannoni la posizione va letta con flussi, visibilità, parcheggi, carico e scarico, altezze, potenza elettrica, destinazione d’uso e autorizzazioni. Confronta canone o prezzo con costi di adeguamento, impianti, sicurezza e tempi di apertura. Chiedi planimetria, certificazioni, agibilità, eventuali vincoli e spese condominiali. Un locale economico in zona debole può costare più di uno visibile e pronto. Valuta clientela reale, concorrenza e accessibilità per dipendenti e fornitori. OMHOME.IT mostra la fonte: condizioni commerciali e disponibilità vanno confermate con venditore, locatore o agenzia.','La destinazione d’uso si può cambiare?|Dipende da norme locali e caratteristiche: va verificato prima di impegnarsi, non dopo.','Cosa conta in un capannone?|Altezza, accessi mezzi, pavimento, impianti, uffici, piazzale, sicurezza e costi energetici.'],
  'terreni-in-vendita':['Terreni edificabili e agricoli','Un terreno non si compra dalla foto: servono destinazione urbanistica, indici, vincoli paesaggistici o idrogeologici, accesso legale, utenze, confini e servitù. Distingui edificabile, agricolo e terreno con fabbricati esistenti. Chiedi certificato di destinazione urbanistica e verifica con tecnico cosa si può davvero costruire, tempi e costi di urbanizzazione. Valuta pendenza, esposizione, acqua, strada e distanza dai servizi. Prezzo al metro quadro senza contesto dice poco. OMHOME.IT dichiara la fonte e non sostituisce verifiche comunali, catastali e notarili.','Edificabile significa costruire subito?|No: servono titolo edilizio, progetto, pareri e rispetto di vincoli e norme locali.','Quali documenti chiedo?|Mappa, visura, destinazione urbanistica, confini, accesso, servitù e vincoli noti.'],
  'investimenti-immobiliari':['Investire con numeri verificabili','Un investimento immobiliare va giudicato su prezzo totale, costi di acquisto, lavori, gestione, tasse, vacancy, canone realistico e uscita. Non usare rendimenti promessi senza contratti, spese e comparabili. Separa affitto lungo, breve e rivendita: rischi, tempi e regole sono diversi. Confronta zone, domanda reale, manutenzione e liquidità futura. Un prezzo basso può nascondere lavori o domanda debole. OMHOME.IT non promette rendimenti e non inventa dati: usa le schede per selezionare, poi verifica documenti, mercato locale e fiscalità con professionisti.','Il rendimento lordo basta?|No: servono costi, tasse, sfitti, manutenzione e finanziamento per il rendimento netto.','Meglio affitto lungo o breve?|Dipende da domanda, regole, gestione e tempo disponibile: vanno confrontati scenari completi.']};
  const SEO_EXTRA={"case-in-vendita": " Prima di fare un’offerta metti per iscritto prezzo, tempi, condizioni, arredi inclusi e verifiche ancora aperte. Se serve finanziamento, coordina proposta, valutazione bancaria e rogito senza dare per scontati tempi non confermati. Conserva documenti e comunicazioni importanti e fai controllare clausole e caparra da un professionista. Una trattativa chiara riduce ripensamenti e sorprese per entrambe le parti.", "case-in-affitto": " Prima di firmare fotografa lo stato dei locali, leggi inventario e verbale di consegna e chiarisci manutenzione, spese e preavviso. Verifica attestato energetico e documenti richiesti nel luogo dell’immobile. Se il prezzo sembra troppo basso o viene chiesto denaro fuori contratto, fermati e verifica. Un buon affitto nasce da condizioni scritte, casa visitata e interlocutore identificabile.", "appartamenti-in-vendita": " Controlla anche orientamento delle stanze principali, rumori tra unità, funzionamento di ascensore e citofono, cantina e posto auto assegnato o condominiale. Chiedi se esistono morosità o contenziosi condominiali rilevanti. Misura gli spazi per mobili e lavoro da casa: una planimetria chiara vale più di una metratura dichiarata senza dettagli. Conserva una scheda per ogni opzione con punti forti, dubbi, costi e documenti mancanti: confrontare a memoria porta a confondere case, zone e condizioni. Dopo la visita aggiorna subito la scheda e scarta ciò che non rispetta budget, tempi o requisiti essenziali.", "ville-in-vendita": " Verifica pozzi, scarichi, recinzioni, cancelli, allarme, riscaldamento e isolamento di tetto e pareti. Se ci sono dependance o locali accessori, controlla destinazione e regolarità. Calcola personale o tempo necessario per giardino e piscina. La casa indipendente offre privacy, ma ogni impianto e superficie esterna diventa responsabilità diretta del proprietario. Conserva una scheda per ogni opzione con punti forti, dubbi, costi e documenti mancanti: confrontare a memoria porta a confondere case, zone e condizioni. Dopo la visita aggiorna subito la scheda e scarta ciò che non rispetta budget, tempi o requisiti essenziali.", "immobili-commerciali": " Prima di impegnarti verifica licenze, insegne, orari, parcheggi, accessibilità, canna fumaria o impianti speciali se servono all’attività. Confronta bacino di clientela, passaggi reali e concorrenti vicini. Nel contratto chiarisci durata, rinnovo, adeguamenti, lavori e restituzione. La redditività dipende da ricavi sostenibili, non solo da metratura e vetrine. Conserva una scheda per ogni opzione con punti forti, dubbi, costi e documenti mancanti: confrontare a memoria porta a confondere case, zone e condizioni. Dopo la visita aggiorna subito la scheda e scarta ciò che non rispetta budget, tempi o requisiti essenziali.", "terreni-in-vendita": " Fai sopralluogo con mappa catastale, individua picchetti e confini e verifica accesso in ogni stagione. Chiedi costi per allacci, strada, recinzione e opere di contenimento. Se il terreno è agricolo, non presumere cambi d’uso o costruzioni: ogni possibilità va confermata da norme e uffici competenti prima dell’acquisto. Conserva una scheda per ogni opzione con punti forti, dubbi, costi e documenti mancanti: confrontare a memoria porta a confondere case, zone e condizioni. Dopo la visita aggiorna subito la scheda e scarta ciò che non rispetta budget, tempi o requisiti essenziali.", "investimenti-immobiliari": " Costruisci tre scenari prudente, centrale e favorevole, includendo sfitti e lavori imprevisti. Verifica domanda con annunci comparabili e tempi reali di locazione o vendita, senza confondere prezzi richiesti e prezzi conclusi. Mantieni liquidità per manutenzione e periodi vuoti. Se i numeri funzionano solo con ipotesi ottimistiche, il prezzo o il progetto vanno ripensati. Conserva una scheda per ogni opzione con punti forti, dubbi, costi e documenti mancanti: confrontare a memoria porta a confondere case, zone e condizioni. Dopo la visita aggiorna subito la scheda e scarta ciò che non rispetta budget, tempi o requisiti essenziali."};const seoUnique=SEO_UNIQUE[slug]?'<h2>'+SEO_UNIQUE[slug][0]+'</h2><p>'+SEO_UNIQUE[slug][1]+(SEO_EXTRA[slug]||'')+'</p>':'';
  const seoFaq=seoIntent?[['Come cercare su OMHOME.IT?','Imposta città, zona, operazione e filtri: OMHOME.IT mostra foto, prezzo, caratteristiche e fonte dichiarata. Per gli annunci esterni verifica sempre prezzo e disponibilità sulla pagina originale.'],['Gli annunci sono tutti diretti OMHOME.IT?','No. OMHOME.IT separa gli annunci pubblicati direttamente sul portale dai risultati di fonti esterne dichiarate e non inventa annunci, prezzi o disponibilità.'],['Quanto costa pubblicare?','Pubblicazione gratuita durante la fase di lancio di OMHOME, con account ed email verificata e con foto e dati veritieri. Le richieste dirette non sono prenotazioni confermate.']]:[];
  if(SEO_UNIQUE[slug]){seoFaq.length=0;SEO_UNIQUE[slug].slice(2).forEach(x=>seoFaq.push(x.split('|')))}
  const seoExtra=dossierPage?'':seoIntent?seoUnique+'<h2>Come confrontare le offerte</h2><p>Controlla zona esatta, superficie, vani, piano, stato, spese, classe energetica e documenti disponibili. Confronta prezzo totale e prezzo al metro quadro solo tra immobili simili e nella stessa zona, distinguendo annunci diretti OMHOME.IT e risultati esterni con fonte dichiarata.</p><h2>Cerca per città</h2><p><a href="/citta/milano">Milano</a> · <a href="/citta/roma">Roma</a> · <a href="/citta/napoli">Napoli</a> · <a href="/citta/torino">Torino</a> · <a href="/citta/firenze">Firenze</a> · <a href="/citta/venezia">Venezia</a> · <a href="/citta/bologna">Bologna</a> · <a href="/citta/dubai">Dubai</a> · <a href="/citta/londra">Londra</a></p><h2>Servizi collegati</h2><p><a href="/case-in-vendita">Case in vendita</a> · <a href="/case-in-affitto">Case in affitto</a> · <a href="/bnb-e-soggiorni">B&amp;B e soggiorni</a> · <a href="/valutazione-immobile">Valutazione immobile</a> · <a href="/pubblica-annuncio-immobiliare">Pubblica annuncio immobiliare</a> · <a href="/agenzie-immobiliari">Agenzie immobiliari</a></p><h2>Domande frequenti</h2>'+seoFaq.map(f=>'<h3>'+f[0]+'</h3><p>'+f[1]+'</p>').join(''):'';
  const seoFaqLd=dossierPage?'':seoIntent?JSON.stringify({'@context':'https://schema.org','@type':'FAQPage',mainEntity:seoFaq.map(f=>({'@type':'Question',name:f[0],acceptedAnswer:{'@type':'Answer',text:f[1]}}))}).replace(/</g,'\\u003c'):'';
  const faqLd=slug==='faq'?JSON.stringify({'@context':'https://schema.org','@type':'FAQPage',mainEntity:[['OM inventa annunci?','No: gli annunci diretti sono solo quelli pubblicati su OM; i risultati esterni mostrano la fonte.'],['Pubblicare costa?','La pubblicazione con account gratuito è prevista senza costo in questa fase; eventuali costi futuri saranno dichiarati prima.'],['I pagamenti online sono attivi?','No. Il pagamento online non è ancora disponibile e nessun addebito viene effettuato.'],['Come segnalo un annuncio?','Usa la pagina Segnala un annuncio o scrivi a info@omhome.it.']].map(f=>({'@type':'Question',name:f[0],acceptedAnswer:{'@type':'Answer',text:f[1]}}))}).replace(/</g,'\\u003c'):'';
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':(['fonti','stato','come-funziona'].includes(slug)?'no-cache':'public,max-age=3600'),...secH(req)});
  res.end('<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+P[0]+' | OMHOME.IT</title><meta name="description" content="'+P[1]+'"><link rel="canonical" href="'+BASE_URL+'/'+slug+'"><link rel="alternate" hreflang="it" href="'+BASE_URL+'/'+slug+'"><link rel="alternate" hreflang="x-default" href="'+BASE_URL+'/'+slug+'"><meta name="robots" content="index,follow,max-image-preview:large"><meta property="og:type" content="'+(slug.startsWith('blog/')?'article':'website')+'"><meta property="og:site_name" content="OMHOME.IT"><meta property="og:locale" content="it_IT"><meta property="og:url" content="'+BASE_URL+'/'+slug+'"><meta property="og:title" content="'+P[0]+' | OMHOME.IT"><meta property="og:description" content="'+P[1]+'"><meta property="og:image" content="'+BASE_URL+'/hero-om.jpg"><meta property="og:image:alt" content="OMHOME.IT"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="'+P[0]+' | OMHOME.IT"><meta name="twitter:description" content="'+P[1]+'"><meta name="twitter:image" content="'+BASE_URL+'/hero-om.jpg"><meta name="twitter:image:alt" content="OMHOME.IT"><meta name="theme-color" content="#C8102E"><link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icon-192.png" sizes="192x192"><script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@type':slug.startsWith('blog/')?'Article':'WebPage',name:P[0]+' | OMHOME.IT',headline:P[0],description:P[1],url:BASE_URL+'/'+slug,inLanguage:'it',isPartOf:{'@type':'WebSite',name:'OMHOME.IT',url:BASE_URL+'/'}}).replace(/</g,'\\u003c')+'</script><script type="application/ld+json">'+breadcrumbLd([['OMHOME.IT','/'],[P[0],'/'+slug]])+'</script>'+(faqLd?'<script type="application/ld+json">'+faqLd+'</script>':'')+(seoFaqLd?'<script type="application/ld+json">'+seoFaqLd+'</script>':'')+'<link rel="stylesheet" href="/restyling.css?v=20261223-finale"></head>'+'<body style="font-family:Lexend,Arial,sans-serif;margin:0;background:#F8F9FA;color:#111"><main style="max-width:900px;margin:auto;padding:28px 18px;line-height:1.65"><nav aria-label="breadcrumb"><a href="/" style="color:#C8102E;font-weight:900;text-decoration:none">OMHOME.IT</a> › <span>'+P[0]+'</span></nav><h1>'+P[0]+'</h1><p>'+P[1]+'</p>'+P[2]+seoExtra+'<footer><nav aria-label="Pubblica su OMHOME.IT"><a href="/onboarding">Pubblica un immobile</a> · <a href="/strutture">Strutture ricettive: pubblica la struttura</a> · <a href="/bb-partner">OM B&amp;B PARTNER</a> · <a href="/primi-operatori">Primi operatori</a> · <a href="/estate">OM ESTATE</a> · <a href="/stay">OM STAY</a></nav><nav aria-label="Informazioni OMHOME.IT"><a href="/come-funziona">Come funziona</a> · <a href="/faq">FAQ</a> · <a href="/contatti">Contatti</a> · <a href="/segnala-annuncio">Segnala un annuncio</a> · <a href="/chi-siamo">Chi siamo</a> · <a href="/blog">Blog</a> · <a href="/privacy">Privacy</a> · <a href="/termini">Termini</a> · <a href="/cookie">Cookie</a></nav></footer></main></body></html>');
  return;
 }
 if(u.pathname==='/primi-operatori'){
  const counts={listings:(APP._store().listings||[]).filter(isRealLiveListing).length,
   professionals:(APP._store().professionals||[]).length,market:(APP._store().marketListings||[]).length};
  const faq=[['Quanto costa pubblicare su OM?','Pubblicazione gratuita durante la fase di lancio di OMHOME, con account ed email verificata. Nessun pagamento online viene richiesto finché un provider autorizzato non è configurato e dichiarato.'],
   ['Serve un account?','Sì: per pubblicare devi registrarti e verificare la tua email. La pubblicazione anonima non è consentita, così ogni annuncio resta legato a un responsabile.'],
   ['OM inventa annunci o prezzi?','No. Gli annunci diretti OMHOME.IT sono solo quelli pubblicati dagli operatori; gli annunci esterni mostrano la fonte e prezzo e disponibilità vanno verificati sul sito originale.'],
   ['Posso pubblicare foto di altri?','No: usa solo foto e dati tuoi o che hai il diritto di pubblicare e che approvi.'],
   ['In quali lingue funziona OM?','L’interfaccia OM è disponibile in italiano, inglese, spagnolo, francese, tedesco, portoghese e altre lingue dal selettore in alto.']];
  const ld=JSON.stringify({'@context':'https://schema.org','@graph':[
   {'@type':'WebPage',name:'Primi operatori OM — pubblicazione gratuita durante la fase di lancio di OMHOME',url:BASE_URL+'/primi-operatori',inLanguage:'it',
    description:'Agenzie, proprietari, host B&B, professionisti e venditori: pubblicazione gratuita durante la fase di lancio di OMHOME, con account ed email verificata.'},
   {'@type':'FAQPage',mainEntity:faq.map(f=>({'@type':'Question',name:f[0],acceptedAnswer:{'@type':'Answer',text:f[1]}}))}]}).replace(/</g,'\\u003c');
  const crumbPO=breadcrumbLd([['OMHOME.IT','/'],['Primi operatori','/primi-operatori']]);
  const faqHtml=faq.map(f=>'<h3>'+f[0]+'</h3><p>'+f[1]+'</p>').join('');
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'public,max-age=3600','x-content-type-options':'nosniff','x-frame-options':'SAMEORIGIN','referrer-policy':'strict-origin-when-cross-origin','permissions-policy':'camera=(), microphone=(), geolocation=(self)'});
  res.end('<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
   +'<title>Primi operatori OM — immobili, B&amp;B e servizi | OMHOME.IT</title>'
   +'<meta name="description" content="Agenzie, proprietari, host, professionisti e venditori: diventa uno dei primi operatori OMHOME. Pubblicazione gratuita durante la fase di lancio di OMHOME, con account ed email verificata.">'
   +'<link rel="canonical" href="'+BASE_URL+'/primi-operatori"><link rel="alternate" hreflang="it" href="'+BASE_URL+'/primi-operatori"><link rel="alternate" hreflang="x-default" href="'+BASE_URL+'/primi-operatori">'
   +'<meta name="robots" content="index,follow,max-image-preview:large">'
   +'<meta property="og:type" content="website"><meta property="og:site_name" content="OMHOME.IT"><meta property="og:locale" content="it_IT"><meta property="og:url" content="'+BASE_URL+'/primi-operatori"><meta property="og:title" content="Primi operatori OM — pubblicazione gratuita durante la fase di lancio di OMHOME"><meta property="og:description" content="Immobili nel mondo, soggiorni, professionisti e Market: un solo account gratuito, regole chiare."><meta property="og:image" content="'+BASE_URL+'/hero-om.jpg"><meta property="og:image:alt" content="OMHOME.IT">'
   +'<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="Primi operatori OM — pubblicazione gratuita durante la fase di lancio di OMHOME"><meta name="twitter:description" content="Un solo account gratuito per Estate, Stay, Professional e Market."><meta name="twitter:image" content="'+BASE_URL+'/hero-om.jpg">'
   +'<link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icon-192.png" sizes="192x192">'
   +'<script type="application/ld+json">'+ld+'</script><script type="application/ld+json">'+crumbPO+'</script></head>'
   +'<body style="font-family:Lexend,Arial,sans-serif;margin:0;background:#F8F9FA;color:#111"><main style="max-width:900px;margin:auto;padding:28px 18px;line-height:1.6">'
   +'<nav aria-label="breadcrumb"><a href="/" style="color:#D90429;font-weight:900;text-decoration:none">OMHOME.IT</a> › <span>Primi operatori</span></nav>'
   +'<h1>Primi operatori OM: pubblicazione gratuita durante la fase di lancio di OMHOME</h1>'
   +'<p>OMHOME è un portale immobiliare internazionale in lancio controllato. Chi cerca confronta in una sola ricerca annunci reali di portali e agenzie — da Milano a Londra e Dubai — con foto, prezzo e fonte dichiarata. Chi pubblica entra ora, mentre l’inventario diretto è ancora dichiarato e trasparente: <b>'+counts.listings+' annunci OM diretti, '+counts.professionals+' professionisti, '+counts.market+' prodotti Market attualmente pubblicati</b>. OMHOME.IT non inventa numeri, scarsità o risultati.</p>'
   +'<p><a href="/#onboarding" data-om-event="onboarding_start" style="display:inline-block;background:#D90429;color:#fff;padding:14px 22px;border-radius:999px;font-weight:900;text-decoration:none;min-height:44px">Crea account e pubblica</a> <a href="mailto:info@omhome.it" data-om-event="contact_click">Scrivi a OM</a></p>'
   +'<h2 id="estate">OM ESTATE — agenzie e proprietari</h2><p>Case in vendita e affitto, commerciale, terreni e investimenti, in Italia e all’estero. Account con email verificata, foto e dati che approvi tu. Pubblicazione gratuita durante la fase di lancio di OMHOME. <a href="/estate">Apri OM ESTATE</a></p>'
   +'<h2 id="stay">OM STAY — B&amp;B, hotel e host</h2><p>Strutture e case vacanza con calendario e prezzi dichiarati da te; nessuna disponibilità inventata. <a href="/strutture">Pubblica la tua struttura su OMHOME.IT</a> · <a href="/bb-partner">OM B&amp;B PARTNER</a> · <a href="/stay">Apri OM STAY</a></p>'
   +'<h2 id="professional">OM PROFESSIONAL — professionisti e imprese</h2><p>Directory e preventivi: profilo reale, categorie e zone di lavoro dichiarate. <a href="/professional">Apri OM PROFESSIONAL</a></p>'
   +'<h2 id="market">OM MARKET — venditori</h2><p>Prodotti e servizi per la casa. Finché i pagamenti reali non sono attivi con un provider autorizzato, il pagamento online non è ancora disponibile: ti contatta il venditore e nessun addebito viene effettuato. <a href="/market">Apri OM MARKET</a></p>'
   +'<h2>Regole di fiducia</h2><ul><li>Pubblicazione solo da account registrato con email verificata: niente annunci anonimi.</li><li>Solo foto e dati tuoi o autorizzati; niente copie di annunci altrui.</li><li>Prezzi e disponibilità degli annunci esterni si verificano sulla fonte originale.</li><li>Nessun pagamento online finché un provider autorizzato non è configurato.</li><li>Un solo account per le quattro divisioni.</li></ul>'
   +'<h2>Come iniziare in 3 passi</h2><ol><li>Crea l’account e verifica l’email.</li><li>Scegli la divisione e compila l’onboarding guidato.</li><li>Pubblica e gestisci tutto dalla tua area OM.</li></ol>'
   +'<h2>Domande frequenti</h2>'+faqHtml
   +'<p><a href="/#onboarding" data-om-event="onboarding_start" style="display:inline-block;background:#D90429;color:#fff;padding:14px 22px;border-radius:999px;font-weight:900;text-decoration:none;min-height:44px">Diventa uno dei primi operatori</a></p>'
   +'<nav aria-label="Divisioni OMHOME.IT"><a href="/estate">OM ESTATE</a> · <a href="/stay">OM STAY</a> · <a href="/professional">OM PROFESSIONAL</a> · <a href="/market">OM MARKET</a> · <a href="/citta/milano">Case a Milano</a> · <a href="/citta/londra">Londra</a> · <a href="/citta/dubai">Dubai</a></nav>'
   +'</main><script src="/analytics.js?v=20261217-analytics1" defer></script><script src="/ga4.js?v=20261219-ga4" defer></script></body></html>');
  return;
 }
 const f=u.pathname==='/'?'index.html':u.pathname.slice(1);
 const STATIC_OK=new Set(['index.html','om-app.js','macro13.js','macro14.js','analytics.js','ga4.js','master-assoluto-core.js','master-assoluto.js','master-assoluto.css','restyling.css','restyling.js','ai.js','live-search.js','paolo.jpg','robots.txt','sitemap.xml','manifest.webmanifest','sw.js','icon-192.png','icon-512.png','hero-om.jpg','city-milano.jpg','city-roma.jpg','city-dubai.jpg','city-londra.jpg','city-molfetta.jpg','service-interior.jpg','service-villa.jpg','hero-om-480.jpg','hero-om-768.jpg','hero-om-1200.jpg','city-milano-480.jpg','city-roma-480.jpg','city-dubai-480.jpg','city-londra-480.jpg','city-molfetta-480.jpg','service-villa.webp','service-interior.webp','paolo-440.webp','paolo-880.webp','paolo-440.jpg','paolo-880.jpg','hero-om.webp','hero-om-480.webp','hero-om-768.webp','hero-om-1200.webp','city-milano.webp','city-roma.webp','city-dubai.webp','city-londra.webp','city-molfetta.webp','city-milano-480.webp','city-roma-480.webp','city-dubai-480.webp','city-londra-480.webp','city-molfetta-480.webp','brochure/brochure-it.pdf','brochure/brochure-en.pdf','brochure/brochure-es.pdf','brochure/brochure-fr.pdf','brochure/brochure-de.pdf']);
 if(STATIC_OK.has(f)&&!fs.existsSync(path.join(__dirname,f))){ // immagini ottimizzate incorporate base64 (push GitHub solo testo)
   try{const DATA=f.startsWith('brochure/')?{['brochure/brochure-it.pdf']:require('./brochure-it-data.js'),['brochure/brochure-en.pdf']:require('./brochure-en-data.js'),['brochure/brochure-es.pdf']:require('./brochure-es-data.js'),['brochure/brochure-fr.pdf']:require('./brochure-fr-data.js'),['brochure/brochure-de.pdf']:require('./brochure-de-data.js')}:require('./om-images-data.js');if(DATA[f]){const buf=Buffer.from(DATA[f],'base64');const et='"'+crypto.createHash('sha256').update(buf).digest('hex').slice(0,24)+'"';if(req.headers['if-none-match']===et){res.writeHead(304,{etag:et,...secH(req)});res.end();return}res.writeHead(200,{'content-type':f.endsWith('.pdf')?'application/pdf':f.endsWith('.webp')?'image/webp':'image/jpeg','cache-control':'public,max-age=604800,stale-while-revalidate=86400',etag:et,'content-length':buf.length,...secH(req)});res.end(buf);return}}catch(e){}
 }
 if(!STATIC_OK.has(f)||!fs.existsSync(path.join(__dirname,f))){res.writeHead(404,{'content-type':'text/html; charset=utf-8','x-content-type-options':'nosniff'});res.end('<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pagina non trovata — OMHOME.IT</title><meta name="robots" content="noindex,follow"></head><body style="font-family:Arial,sans-serif;padding:28px;background:#F8F9FA;color:#111"><main style="max-width:720px;margin:auto;background:#fff;border-radius:20px;padding:28px"><h1>Pagina non trovata</h1><p>Il collegamento potrebbe essere cambiato.</p><p><a href="/" style="color:#D90429;font-weight:900">Torna a OMHOME.IT</a> · <a href="/estate">Case nel mondo</a> · <a href="/primi-operatori">Primi operatori</a> · <a href="/#contatti">Contatti</a></p></main></body></html>');return}
 const ct=f.endsWith('.webmanifest')?'application/manifest+json':f.endsWith('.svg')?'image/svg+xml':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.js')?'text/javascript':f.endsWith('.xml')?'application/xml':f.endsWith('.webp')?'image/webp':f.endsWith('.avif')?'image/avif':f.endsWith('.jpg')||f.endsWith('.jpeg')?'image/jpeg':f.endsWith('.png')?'image/png':f.endsWith('.pdf')?'application/pdf':f.endsWith('.txt')?'text/plain':'text/html; charset=utf-8';
 const fp=path.join(__dirname,f),st=fs.statSync(fp),etag='"'+crypto.createHash('sha256').update(f+st.size+st.mtimeMs).digest('hex').slice(0,24)+'"';
 const compressible=/text|javascript|json|xml|manifest/.test(ct),gz=compressible&&/gzip/.test(req.headers['accept-encoding']||'');
 if(f==='index.html'){ // template in memoria (invalidazione mtime), gzip async: niente readFileSync/gzipSync per richiesta
   const nonce=crypto.randomBytes(16).toString('base64');
   if(!global.__omTpl||global.__omTpl.mtime!==st.mtimeMs){global.__omTpl={mtime:st.mtimeMs,parts:fs.readFileSync(fp,'utf8').split('__OM_CSP_NONCE__')}}
   const html=global.__omTpl.parts.join(nonce);
   res.writeHead(200,{'content-type':ct,'cache-control':'public,max-age=60,stale-while-revalidate=300',...secH(req,nonce),...(gz?{'content-encoding':'gzip',vary:'accept-encoding'}:{})});
   if(gz)zlib.gzip(html,(e,buf)=>res.end(e?html:buf));else res.end(html);return;
 }
 if(req.headers['if-none-match']===etag){res.writeHead(304,{etag,...secH(req)});res.end();return}
 res.writeHead(200,{'content-type':ct,'cache-control':(u.searchParams.has('v')&&f!=='sw.js')?'public,max-age=31536000,immutable':(f==='sw.js'||f==='manifest.webmanifest')?'no-cache':/\.(jpg|jpeg|png|webp|avif|svg)$/.test(f)?'public,max-age=604800,stale-while-revalidate=86400':'public,max-age=86400',etag,...secH(req),...(gz?{'content-encoding':'gzip',vary:'accept-encoding'}:{})});
 const stream=fs.createReadStream(fp);stream.on('error',()=>{if(!res.headersSent)res.writeHead(500);res.end('error')});if(gz)stream.pipe(zlib.createGzip()).pipe(res);else stream.pipe(res);
});
const OM_PORT=process.env.PORT||3000;
server.on('error',e=>{console.error('OM listen error',e.message);process.exit(1)});
server.listen(OM_PORT,()=>console.log('OM listening port',OM_PORT,'bootMs',Date.now()-OM_BOOT_T0));
const omInit=APP.init();
setImmediate(()=>{try{const st=PORTAL_REGISTRY.warmup();console.log('OM catalogo pronto total',st.total,'enabled',st.enabled,'loadMs',st.loadMs)}catch(e){console.error('OM catalogo errore',e.message)}});
omInit.then(r=>{console.log('OM store',JSON.stringify(r));if(r.failClosed){console.error('OM fail-closed: database configurato ma non caricato');process.exit(1)}omReady=true;console.log('OM ready bootMs',Date.now()-OM_BOOT_T0)}).catch(e=>{console.error('OM init errore',e&&e.message);process.exit(1)});
}
module.exports={AI,APP,MASTER,PORTAL_REGISTRY,cspFor,slugify,listingSlug,listingPath,cityInventory,sitemapXml,isTestListing,isRealLiveListing,healthDiagnostics,breadcrumbLd,fetchExternalItems,fetchErrorState,externalDiagnostics,externalSourceState,externalNote,parseItalianAmount,isSingleStayUrl,isGenericZone,canonicalStayType,externalStayType,stayDistanceKm,STAY_TYPES,STAY_TYPE_LABELS,_stayCache:stayCache,_searchCache:cache,NEGATIVE_CACHE_MS,NEGATIVE_CACHE_SHORT_MS,SEARCH_CACHE_MS,getTavilyStatus:()=>tavilyStatus,getBraveStatus:()=>braveStatus,getExaStatus:()=>exaStatus,parseBraveResults,parseExaResults,norm,wordIn,priceNum,priceInfo,priceCandidates,currencyOf,sqmNum,roomsNum,roomsInfo,isListing,isCategoryPage,search,applySearchFilters,searchFiltersFromQuery,omSearchResults,energyClassOfText,conditionOfText,furnishedOfText,zonesFor,CITY_COUNTRY,ALIAS,PORTALS_BY_COUNTRY,searchStays,hasAmenities,amenityState,stayRatingInfo,isStayListing,nightlyPrice,stayGuestsOf,stayRatingOf,stayQueries,stayPortalPlan,portalSearchLinks,withStayParams,cleanListingTitle,cleanListingText,truncateClean,cityMismatch,cityMatchState,stripStreetCity,registrableDomain,dedupeSearchResults,dedupeStayResults,stayCoreTitle,pickImageUrl,extractPageImage,listingKind,rankSearchResults,priceFmt,currencySymbol,groupNum,priceStats,bathsNum,floorNum,filterSearchResults,haversineKm,listingsInArea,extractGeo};
