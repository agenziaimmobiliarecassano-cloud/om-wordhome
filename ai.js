'use strict';
/* OM AI a regole: nessun modello esterno, nessun costo, nessun dato inviato fuori.
   Estrae filtri da testo libero (IT/EN/ES/FR/DE) e spiega gli abbinamenti.
   Non inventa annunci: lavora solo sui risultati reali della ricerca OM. */
const norm=s=>(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
const FEATURES=[
 ['terrazzo',/terrazz|terrace|terraza|terrasse|dachterrasse/],['balcone',/balcon|balcony|balkon/],['cantina',/cantina|cellar|keller|cave|bodega|trastero/],
 ['giardino',/giardin|garden|jardin|garten/],['piscina',/piscin|pool|piscine|schwimmbad/],
 ['ascensore',/ascensor|elevator|lift|ascenseur|aufzug|fahrstuhl/],['posto auto',/posto auto|garage|parking|parcheggio|estacionamiento|parkplatz|stellplatz|box auto/],
 ['arredato',/arredat|furnished|amueblado|meuble|moblier/],['vista mare',/vista mare|sea view|vista al mar|vue mer|meerblick|vicino al mare|near the sea|cerca del mar|pres de la mer|nahe am meer/],
 ['camino',/camin|fireplace|chimenea|cheminee|kamin/],['parquet',/parquet|hardwood|parkett/],
 ['luminoso',/luminos|bright|luminieux|hell/],['ristrutturato',/ristrutturat|renovated|reformado|renove|renoviert|saniert/],
 ['piano alto',/piano alto|top floor|ultimo piano|dernier etage|oberste etage|letzte etage/],['aria condizionata',/aria condizionata|air conditioning|aire acondicionado|climatisation|klimaanlage/],
];
const TYPES=[['Villa',/\bvilla\b|chalet|detached house|maison|haus\b|casa unifamiliar/],['Attico',/attico|penthouse|atico|dachwohnung/],['Commerciale',/negozio|commerciale|shop|local comercial|ufficio|office|oficina|bureau|buro|laden|geschaft/],['Industriale',/capannone|industriale|warehouse|nave industrial|entrepot|lagerhalle/],['Lusso',/lusso|luxury|lujo|luxe|luxus/],['Appartamento',/appartamento|apartment|apartamento|appartement|wohnung|trilocale|bilocale|monolocale|quadrilocale|flat|piso\b/]];
const ROOMWORDS={monolocale:1,bilocale:2,trilocale:3,quadrilocale:4,studio:1};
function parseAmount(t){
  // "massimo 180.000", "max 180k", "hasta 200 mil", "up to 250,000", "budget 150000"
  const m=t.match(/(?:massimo|max|sotto|fino a|non oltre|hasta|up to|under|below|budget|entro|meno di|no mas de|jusqu'?\s*a|moins de|maximal|bis zu|unter|hochstens)\s*(?:€|eur|euro|\$|£)?\s*([\d][\d.,\s]*)\s*(k|mila|mil|mille|thousand|tausend)?/)
        || t.match(/(?:€|eur)\s*([\d][\d.,\s]*)\s*(k|mila|mil)?/);
  if(!m)return 0;
  let v=m[1].replace(/\s/g,'').replace(/[.,](?=\d{3}\b)/g,'').replace(',','.');
  let n=parseFloat(v); if(!n)return 0;
  if(m[2]||n<1000)n*=1000;
  return n>=1000&&n<1e10?Math.round(n):0;
}
const CITY_ALIASES={barcelona:['Barcellona','Spagna'],lyon:['Lione','Francia'],nice:['Nizza','Francia'],marseille:['Marsiglia','Francia'],toulouse:['Tolosa','Francia'],geneve:['Ginevra','Svizzera'],geneva:['Ginevra','Svizzera'],strasbourg:['Strasburgo','Francia'],london:['Londra','Regno Unito'],berlin:['Berlino','Germania'],paris:['Parigi','Francia'],wien:['Vienna','Austria'],praha:['Praga','Repubblica Ceca'],lisboa:['Lisbona','Portogallo'],sevilla:['Siviglia','Spagna'],munich:['Monaco','Germania'],athens:['Atene','Grecia'],warsaw:['Varsavia','Polonia'],brussels:['Bruxelles','Belgio'],copenhagen:['Copenaghen','Danimarca'],stockholm:['Stoccolma','Svezia'],dublin:['Dublino','Irlanda'],edinburgh:['Edimburgo','Regno Unito'],mexico:['Città del Messico','Messico'],'ciudad de mexico':['Città del Messico','Messico'],marbella:['Marbella','Spagna'],manchester:['Manchester','Regno Unito']};
function parseAI(text,cityCountry){
  const raw=String(text||'').slice(0,500), t=norm(raw);
  const out={city:'',country:'',mode:'sale',type:'',budgetMax:0,roomsMin:0,sqmMin:0,bathsMin:0,features:[],missing:[],understood:[],language:'it',needsClarification:false,clarification:''};
  if(/\b(ich|suche|wohnung|mieten|kaufen|zimmer|bis zu|maximal|mit|und)\b/.test(t))out.language='de';else if(/\b(je|cherche|appartement|louer|acheter|pieces|avec|jusqu)\b/.test(t))out.language='fr';else if(/\b(busco|quiero|piso|alquiler|comprar|habitaciones|con|hasta)\b/.test(t))out.language='es';else if(/\b(i|looking|search|apartment|rent|buy|bedrooms|with|up to)\b/.test(t))out.language='en';
  if(/affitt|rent|alquiler|alquilar|location|louer|for rent|in affitto|mieten|miete|zur miete/.test(t))out.mode='rent';
  // città nota più lunga presente nel testo
  const cities=[...Object.keys(cityCountry||{}),...Object.keys(CITY_ALIASES)].sort((a,b)=>b.length-a.length);
  for(const c of cities){ if(new RegExp('(^|[^a-z0-9])'+c.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'([^a-z0-9]|$)').test(t)){out.city=CITY_ALIASES[c]?CITY_ALIASES[c][0]:c.replace(/\b\w/g,x=>x.toUpperCase());out.country=CITY_ALIASES[c]?CITY_ALIASES[c][1]:cityCountry[c];break;} }
  for(const [name,re] of TYPES) if(re.test(t)){out.type=name;break;}
  let roomWord='';for(const [w,n] of Object.entries(ROOMWORDS)) if(t.includes(w)){out.roomsMin=n;roomWord=w;}
  const rm=t.match(/\b(\d{1,2})\s*(?:locali|camere|bedrooms?|beds?|habitaciones|quartos|zimmer|pieces|stanze)\b/);
  if(rm)out.roomsMin=Math.max(out.roomsMin,parseInt(rm[1]));
  const sm=t.match(/\b(\d{2,4})\s*(?:mq|m²|sqm|metros|metres|square|quadratmeter|m2)\b/);
  if(sm)out.sqmMin=parseInt(sm[1]);
  const bm=t.match(/\b(\d{1,2})\s*(?:bagni|bagno|bathrooms?|baths?|banos|bains|bader|badezimmer)\b/);if(bm)out.bathsMin=parseInt(bm[1]);
  out.budgetMax=parseAmount(t);
  for(const [name,re] of FEATURES) if(re.test(t))out.features.push(name);
  if(out.city)out.understood.push('Città: '+out.city+(out.country?' ('+out.country+')':''));
  out.understood.push(out.mode==='rent'?'Affitto':'Acquisto');
  if(out.type)out.understood.push('Tipo: '+out.type);
  if(out.roomsMin)out.understood.push(roomWord?('Vani min: '+out.roomsMin+' ('+roomWord+' = almeno '+out.roomsMin+' vani, correggibile nei filtri)'):'Vani min: '+out.roomsMin);
  if(out.sqmMin)out.understood.push('Mq min: '+out.sqmMin);
  if(out.bathsMin)out.understood.push('Bagni min: '+out.bathsMin);
  if(out.budgetMax)out.understood.push('Budget max: '+out.budgetMax.toLocaleString('it-IT'));
  if(out.features.length)out.understood.push('Caratteristiche: '+out.features.join(', '));
  if(!out.city)out.missing.push('In quale città cerchi?');
  const criteria=[out.type,out.roomsMin,out.sqmMin,out.bathsMin,out.budgetMax,out.features.length].filter(Boolean).length;
  if(!out.city||criteria===0){out.needsClarification=true;out.clarification=!out.city?'In quale città cerchi? Esempio: “Trilocale a Milano, massimo 300.000, con balcone”.':'Cosa cerchi esattamente? Dimmi tipo/vani, budget o caratteristiche. Esempio: “Bilocale a Roma, massimo 250.000, con ascensore”.';if(!out.missing.includes(out.clarification))out.missing.push(out.clarification);}
  return out;
}
function explainMatch(listing,parsed){
  const hay=norm((listing.title||'')+' '+(listing.description||''));
  const ok=[],no=[];
  for(const f of (parsed.features||[])){
    const re=(FEATURES.find(x=>x[0]===f)||[])[1];
    (re&&re.test(hay)?ok:no).push(f);
  }
  if(parsed.budgetMax&&listing.priceNum)(listing.priceNum<=parsed.budgetMax?ok:no).push('budget');
  if(parsed.roomsMin&&listing.roomsNum)(listing.roomsNum>=parsed.roomsMin?ok:no).push('vani');
  if(parsed.sqmMin&&listing.sqmNum)(listing.sqmNum>=parsed.sqmMin?ok:no).push('mq');
  return {ok,no,score:ok.length-no.length};
}
const GLOSSARY={
 preliminare:'Il compromesso (preliminare) è il contratto con cui acquirente e venditore si impegnano a concludere la compravendita entro una data, di solito con una caparra. Va registrato entro 20 giorni.',
 rogito:'Il rogito è l\'atto notarile definitivo di compravendita: si firma dal notaio, si paga il saldo e la proprietà passa all\'acquirente.',
 cedolare:'La cedolare secca è un regime fiscale per gli affitti abitativi: imposta sostitutiva del 21% (10% canone concordato) invece dell\'IRPEF, senza imposta di registro e bollo.',
 caparra:'La caparra confirmatoria è una somma versata alla firma del preliminare: se si ritira l\'acquirente la perde, se si ritira il venditore la restituisce doppia.',
 ape:'L\'APE è l\'Attestato di Prestazione Energetica: indica la classe energetica dell\'immobile ed è obbligatorio per vendere e affittare.',
 mutuo:'Il mutuo è un prestito garantito da ipoteca sull\'immobile. TAN = tasso di interesse; TAEG = costo totale annuo incluse spese. Usa il simulatore OM per una stima indicativa.',
};
function assistantReply(text){
  const t=norm(text);
  for(const k of Object.keys(GLOSSARY)) if(t.includes(k))return {reply:GLOSSARY[k],disclaimer:'Informazione generale, non un parere legale/fiscale/finanziario vincolante.'};
  if(/vend|sell|vender/.test(t))return {reply:'Per vendere con OM apri la scheda completa Pubblica annuncio e compilala: serve la registrazione gratuita, poi l\'annuncio va online su OM con verifica in corso.',action:'sell'};
  if(/valut|vale|worth|cuanto vale/.test(t))return {reply:'Usa la Valutazione OM: città, zona a tendina e mq. Ottieni minimo, valore stimato e massimo dai comparabili reali. Non è una perizia.',action:'#valutazione'};
  if(/affitt|rent|alquiler/.test(t))return {reply:'Tocca Affitta, scrivi città e zona: OM confronta i portali. Oppure descrivi la casa nella Ricerca AI.',action:'#ricerca'};
  if(/compr|buy|comprar|cerca|cerco|looking/.test(t))return {reply:'Descrivi la casa nella Ricerca AI (es. "Trilocale a Molfetta vicino al mare, massimo 180.000, con terrazzo") oppure usa i filtri classici.',action:'#ricerca'};
  if(/persona|umano|parlare|telefono|chiam/.test(t))return {reply:'Puoi parlare con una persona: usa il modulo nella sezione Contatti oppure scrivi a agenziaimmobiliarecassano@gmail.com.',action:'#contatti'};
  return {reply:'Sono l\'assistente AI di OM. Posso aiutarti a cercare casa, vendere, valutare o spiegarti termini come preliminare, rogito, cedolare. Per il resto ti passo a una persona di OM.',action:'#contatti'};
}
function mortgage({amount,annualRatePct,years,fees=0}){
  const numIt=v=>parseFloat(String(v==null?'':v).replace(/\s/g,'').replace(',','.'));amount=numIt(amount);annualRatePct=numIt(annualRatePct);years=numIt(years);fees=numIt(fees)||0;
  if(!(amount>0&&amount<1e8&&annualRatePct>=0&&annualRatePct<30&&years>=1&&years<=40))return {error:'Dati non validi'};
  const n=Math.round(years*12), r=annualRatePct/100/12;
  const pay=r?amount*r/(1-Math.pow(1+r,-n)):amount/n;
  const total=pay*n, interest=total-amount;
  // TAEG indicativo: tasso che uguaglia importo netto (meno spese) alle rate
  let lo=0,hi=1;const net=amount-fees;
  for(let i=0;i<80;i++){const mid=(lo+hi)/2;const pv=mid?pay*(1-Math.pow(1+mid,-n))/mid:pay*n;if(pv>net)lo=mid;else hi=mid;}
  const taeg=((Math.pow(1+(lo+hi)/2,12)-1)*100);
  const schedule=[];let bal=amount;
  for(let y=1;y<=Math.ceil(years);y++){let intY=0,capY=0;for(let m=0;m<12&&bal>0.01;m++){const i=bal*r;const c=Math.min(bal,pay-i);intY+=i;capY+=c;bal-=c;}schedule.push({year:y,interest:Math.round(intY),capital:Math.round(capY),balance:Math.round(Math.max(bal,0))});}
  return {amount:Math.round(amount),annualRatePct,rateSource:'tasso inserito dall’utente o valore di esempio modificabile: non è un tasso di banca né un’offerta',monthly:Math.round(pay*100)/100,months:n,totalPaid:Math.round(total),totalInterest:Math.round(interest),fees:Math.round(fees),totalCost:Math.round(total+fees),taegIndicativo:Math.round(taeg*100)/100,schedule};
}
function purchaseCostsIT({price,primaCasa=true,notaryPct=1.5,agencyPct=3}){
  price=+price; if(!(price>0&&price<1e9))return {error:'Prezzo non valido'};
  const registro=Math.max(1000,price*(primaCasa?0.02:0.09));
  const ipotecaria=50,catastale=50;
  const notaio=price*((notaryPct==null||notaryPct==='')?1.5:+notaryPct||0)/100, agenzia=price*((agencyPct==null||agencyPct==='')?3:+agencyPct||0)/100;
  const total=registro+ipotecaria+catastale+notaio+agenzia;
  return {registro:Math.round(registro),ipotecaria,catastale,notaioStimato:Math.round(notaio),agenziaStimata:Math.round(agenzia),totaleCosti:Math.round(total),totaleConPrezzo:Math.round(price+total),
    note:'Stima indicativa per acquisto da privato in Italia (imposta di registro '+(primaCasa?'2% prima casa':'9%')+', min. €1.000; ipotecaria e catastale €50 ciascuna). Notaio e agenzia sono percentuali modificabili. Verifica sempre con notaio e OM.'};
}

function investment({price,rentMonthly,costsPct=20,vacancyPct=5,years=10,appreciationPct=2,initialCosts=0}){
  price=+price;rentMonthly=+rentMonthly;costsPct=+costsPct;vacancyPct=+vacancyPct;years=+years;appreciationPct=+appreciationPct;initialCosts=+initialCosts||0;
  if(!(price>0&&price<1e10&&rentMonthly>=0&&rentMonthly<1e7&&costsPct>=0&&costsPct<=90&&vacancyPct>=0&&vacancyPct<=90&&years>=1&&years<=50&&appreciationPct>=-10&&appreciationPct<=20&&initialCosts>=0))
    return {error:'Dati investimento non validi'};
  const grossYear=rentMonthly*12, effective=grossYear*(1-vacancyPct/100), costs=effective*costsPct/100, netYear=effective-costs;
  const totalIn=price+initialCosts, futureValue=price*Math.pow(1+appreciationPct/100,years);
  const scenario=(rentMul,appr)=>{const ny=rentMonthly*12*rentMul*(1-vacancyPct/100)*(1-costsPct/100);
    return {netYear:Math.round(ny),netYieldPct:Math.round(ny/totalIn*10000)/100,futureValue:Math.round(price*Math.pow(1+appr/100,years))}};
  return {grossYear:Math.round(grossYear),effectiveYear:Math.round(effective),costsYear:Math.round(costs),netYear:Math.round(netYear),
    netMonthly:Math.round(netYear/12),grossYieldPct:Math.round(grossYear/totalIn*10000)/100,netYieldPct:Math.round(netYear/totalIn*10000)/100,
    paybackYears:netYear>0?Math.round(totalIn/netYear*10)/10:null,futureValue:Math.round(futureValue),
    totalNetRent:Math.round(netYear*years),scenarios:{prudente:scenario(0.85,Math.max(appreciationPct-2,-5)),medio:scenario(1,appreciationPct),ottimistico:scenario(1.15,appreciationPct+2)},
    note:'Simulazione indicativa con i dati inseriti: non è una promessa di rendimento. Imposte, mutuo e costi reali vanno verificati caso per caso con OM.'};
}
if(typeof module!=='undefined')module.exports={parseAI,explainMatch,assistantReply,mortgage,purchaseCostsIT,investment,FEATURES,GLOSSARY};
