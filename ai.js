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
function featureState(listing,features){
  const hay=norm((listing.title||'')+' '+(listing.description||'')+' '+((listing.features||[]).join(' ')));
  const confirmed=[],unknown=[];
  for(const f of (features||[])){
    const re=(FEATURES.find(x=>x[0]===f)||[])[1];
    // Caratteristica non scritta nella scheda = ignota, non falsa:
    // il filtro AI stretto la esclude e lo dichiara, mai la presenta come presente.
    (re&&re.test(hay)?confirmed:unknown).push(f);
  }
  return {confirmed,unknown};
}
function explainMatch(listing,parsed){
  const {confirmed,unknown}=featureState(listing,parsed.features||[]);
  const ok=[...confirmed],no=[];
  if(parsed.budgetMax){if(listing.priceNum)(listing.priceNum<=parsed.budgetMax?ok:no).push('budget');else unknown.push('budget');}
  if(parsed.roomsMin){if(listing.roomsNum)(listing.roomsNum>=parsed.roomsMin?ok:no).push('vani');else unknown.push('vani');}
  if(parsed.sqmMin){if(listing.sqmNum)(listing.sqmNum>=parsed.sqmMin?ok:no).push('mq');else unknown.push('mq');}
  return {ok,no,unknown,score:ok.length-no.length-unknown.length};
}
const GLOSSARY={
 preliminare:'Il compromesso (preliminare) è il contratto con cui acquirente e venditore si impegnano a concludere la compravendita entro una data, di solito con una caparra. Va registrato entro 20 giorni.',
 rogito:'Il rogito è l\'atto notarile definitivo di compravendita: si firma dal notaio, si paga il saldo e la proprietà passa all\'acquirente.',
 cedolare:'La cedolare secca è un regime fiscale per gli affitti abitativi: imposta sostitutiva del 21% (10% canone concordato) invece dell\'IRPEF, senza imposta di registro e bollo.',
 caparra:'La caparra confirmatoria è una somma versata alla firma del preliminare: se si ritira l\'acquirente la perde, se si ritira il venditore la restituisce doppia.',
 ape:'L\'APE è l\'Attestato di Prestazione Energetica: indica la classe energetica dell\'immobile ed è obbligatorio per vendere e affittare.',
 mutuo:'Il mutuo è un prestito garantito da ipoteca sull\'immobile. TAN = tasso di interesse; TAEG = costo totale annuo incluse spese. Usa il simulatore OM per una stima indicativa.',
};
const ASSISTANT_TEXT={
 it:{search:'Ho preparato i filtri dalla tua frase: controllali e premi “Applica filtri e cerca”. La ricerca non parte da sola.',searchAsk:'Dimmi città e cosa cerchi, esempio: “Trilocale a Milano, massimo 300.000, con balcone”.',mortgage:'Apro il simulatore Mutuo OM: rata e costi sono indicativi, il tasso lo inserisci tu e non è un’offerta di banca.',mortgageCalc:'Con i dati che hai scritto la rata indicativa è circa € {monthly}/mese per {months} rate. Controlla tutto nel simulatore Mutuo OM.',value:'Apro la Valutazione OM: servono città, zona e mq. È una stima dai comparabili, non una perizia.',contact:'Puoi scrivere a OM dal modulo Contatti o a agenziaimmobiliarecassano@gmail.com.',publish:'Per pubblicare serve registrazione gratuita. Non pubblico nulla io: ti apro la scheda e confermi tu prima dell’invio.',save:'Posso preparare il salvataggio, ma non salvo nulla senza la tua conferma esplicita nella schermata OM.',send:'Non invio messaggi o richieste senza la tua conferma esplicita: ti porto nella schermata giusta e premi tu Invia.',filters:'I filtri OM escludono i dati noti contrari. Per le caratteristiche AI, se balcone/terrazzo non è scritto nella scheda è “non indicato” ed è escluso dal filtro stretto, mai presentato come presente.',fallback:'Sono l’assistente OM a regole gratuite, nessun dato inviato fuori. Posso cercare casa, spiegare filtri, mutuo, valutazione, pubblicazione e contatti. Esempio: “Bilocale a Roma con ascensore, massimo 250.000”.'},
 en:{search:'I prepared filters from your sentence: check them and press “Apply filters and search”. Search does not start by itself.',searchAsk:'Tell me the city and what you want, e.g. “2-bedroom flat in Milan, up to 300,000, with balcony”.',mortgage:'Opening the OM Mortgage simulator: payments and costs are indicative, you enter the rate and it is not a bank offer.',mortgageCalc:'With your numbers the indicative payment is about € {monthly}/month for {months} payments. Check everything in the OM Mortgage simulator.',value:'Opening OM Valuation: city, area and sqm are needed. It is an estimate from comparables, not an appraisal.',contact:'You can write to OM using the Contact form or agenziaimmobiliarecassano@gmail.com.',publish:'Publishing requires a free account. I do not publish anything: I open the form and you confirm before sending.',save:'I can prepare saving, but I save nothing without your explicit confirmation on the OM screen.',send:'I do not send messages or requests without your explicit confirmation: I take you to the right screen and you press Send.',filters:'OM filters exclude known contrary data. For AI features, if balcony/terrace is not written in the listing it is “not stated” and excluded by the strict filter, never shown as present.',fallback:'I am the free rule-based OM assistant, no data sent outside. I can search homes and explain filters, mortgage, valuation, publishing and contacts.'},
 es:{search:'He preparado los filtros: revísalos y pulsa “Aplicar filtros y buscar”. La búsqueda no empieza sola.',searchAsk:'Dime ciudad y qué buscas, ejemplo: “Piso de 3 habitaciones en Milán, hasta 300.000, con balcón”.',mortgage:'Abro el simulador de hipoteca OM: cuota y costes son indicativos, el tipo lo introduces tú.',mortgageCalc:'Con tus datos la cuota indicativa es unos € {monthly}/mes durante {months} cuotas.',value:'Abro la Valoración OM: hacen falta ciudad, zona y m². Es una estimación, no una tasación.',contact:'Escribe a OM desde Contacto o a agenziaimmobiliarecassano@gmail.com.',publish:'Publicar requiere cuenta gratuita. No publico nada: abro el formulario y confirmas tú.',save:'No guardo nada sin tu confirmación explícita en OM.',send:'No envío mensajes sin tu confirmación explícita: te llevo a la pantalla y pulsas Enviar.',filters:'Si balcón/terraza no está escrito en el anuncio es “no indicado” y el filtro estricto lo excluye.',fallback:'Soy el asistente OM gratuito por reglas. Puedo buscar casa y explicar filtros, hipoteca, valoración, publicación y contacto.'},
 fr:{search:'J’ai préparé les filtres : vérifiez-les puis appuyez sur “Appliquer les filtres et chercher”.',searchAsk:'Dites-moi la ville et votre recherche, par exemple “3 pièces à Milan, jusqu’à 300 000, avec balcon”.',mortgage:'J’ouvre le simulateur de crédit OM : mensualité indicative, taux saisi par vous.',mortgageCalc:'Avec vos chiffres, la mensualité indicative est d’environ € {monthly}/mois pendant {months} mensualités.',value:'J’ouvre l’Estimation OM : ville, quartier et m² requis. Estimation, pas expertise.',contact:'Écrivez à OM via Contact ou agenziaimmobiliarecassano@gmail.com.',publish:'Publier demande un compte gratuit. Je ne publie rien : vous confirmez avant envoi.',save:'Je n’enregistre rien sans votre confirmation explicite sur OM.',send:'Je n’envoie rien sans votre confirmation explicite : vous appuyez sur Envoyer.',filters:'Si balcon/terrasse n’est pas écrit dans l’annonce, c’est “non indiqué” et le filtre strict l’exclut.',fallback:'Assistant OM gratuit à règles : recherche, filtres, crédit, estimation, publication et contact.'},
 de:{search:'Ich habe die Filter vorbereitet: prüfen und “Filter anwenden und suchen” drücken. Die Suche startet nicht allein.',searchAsk:'Nennen Sie Stadt und Wunsch, z. B. “3 Zimmer in Mailand, bis 300.000, mit Balkon”.',mortgage:'Ich öffne den OM-Hypothekenrechner: Rate ist indikativ, Zinssatz geben Sie ein.',mortgageCalc:'Mit Ihren Zahlen beträgt die indikative Rate ca. € {monthly}/Monat für {months} Raten.',value:'Ich öffne die OM-Bewertung: Stadt, Gebiet und m² nötig. Schätzung, kein Gutachten.',contact:'Schreiben Sie OM über Kontakt oder agenziaimmobiliarecassano@gmail.com.',publish:'Veröffentlichen braucht ein kostenloses Konto. Ich veröffentliche nichts: Sie bestätigen selbst.',save:'Ich speichere nichts ohne Ihre ausdrückliche Bestätigung auf OM.',send:'Ich sende nichts ohne Ihre ausdrückliche Bestätigung: Sie drücken Senden.',filters:'Steht Balkon/Terrasse nicht im Inserat, ist es “nicht angegeben” und der strenge Filter schließt es aus.',fallback:'Kostenloser regelbasierter OM-Assistent: Suche, Filter, Hypothek, Bewertung, Veröffentlichen, Kontakt.'},
 pt:{search:'Preparei os filtros: confirme e prima “Aplicar filtros e pesquisar”. A pesquisa não começa sozinha.',searchAsk:'Diga cidade e o que procura, exemplo: “T2 em Milão, até 300.000, com varanda”.',mortgage:'Abro o simulador de financiamento OM: prestação indicativa, taxa inserida por si.',mortgageCalc:'Com os seus dados, a prestação indicativa é cerca de € {monthly}/mês durante {months} prestações.',value:'Abro a Avaliação OM: cidade, zona e m² necessários. Estimativa, não avaliação oficial.',contact:'Escreva à OM em Contactos ou agenziaimmobiliarecassano@gmail.com.',publish:'Publicar requer conta gratuita. Não publico nada: confirma antes de enviar.',save:'Não guardo nada sem a sua confirmação explícita na OM.',send:'Não envio nada sem a sua confirmação explícita: prima Enviar.',filters:'Se varanda/terraço não estiver escrito no anúncio é “não indicado” e o filtro rigoroso exclui.',fallback:'Assistente OM gratuito por regras: pesquisa, filtros, financiamento, avaliação, publicação e contacto.'}
};
function assistantLang(t){
  if(/\b(ich|suche|wohnung|mieten|kaufen|zimmer|hypothek|veroffentlichen)\b/.test(t))return 'de';
  if(/\b(je|cherche|appartement|louer|acheter|pieces|credit|publier)\b/.test(t))return 'fr';
  if(/\b(busco|quiero|piso|alquiler|comprar|habitaciones|hipoteca|publicar)\b/.test(t))return 'es';
  if(/\b(procuro|quero|apartamento|alugar|comprar|financiamento|publicar)\b/.test(t))return 'pt';
  if(/\b(i|looking|search|apartment|rent|buy|bedrooms|mortgage|publish|contact)\b/.test(t))return 'en';
  return 'it';
}
function assistantReply(text,cityCountry){
  const raw=String(text||'').slice(0,500), t=norm(raw), lang=assistantLang(t), T=ASSISTANT_TEXT[lang]||ASSISTANT_TEXT.it;
  const out=(reply,action,extra)=>({reply,action:action||'',actionType:extra&&extra.requiresConfirm?'confirm':'navigate',requiresConfirm:!!(extra&&extra.requiresConfirm),language:lang,...(extra||{})});
  // Frase composta (collaudo finale): "cerca trilocale Milano balcone e
  // mutuo" non deve ridursi al solo mutuo. Intent multipli dichiarati:
  // prepara ricerca+filtri E link mutuo/valutazione, nessuna azione sola.
  const wantsMortgage=/mutuo|mortgage|hipoteca|credit immobilier|hypothek|financiamento/.test(t);
  const wantsValue=/valut|vale|worth|cuanto vale|estimation|bewertung|avaliacao/.test(t);
  const parsedMulti=parseAI(raw,cityCountry||{});
  const wantsSearch=!!parsedMulti.city&&(/cerca|cerco|compr|affitt|looking|search|busco|cherche|suche|procuro|rent|buy|alquiler|louer|mieten|alugar/.test(t)||parsedMulti.roomsMin||parsedMulti.type||parsedMulti.features.length);
  if(wantsSearch&&(wantsMortgage||wantsValue)){
    const intents=['search',...(wantsMortgage?['mortgage']:[]),...(wantsValue?['valuation']:[])];
    const actions=[{type:'search',action:'#aiForm',label:'Controlla filtri e cerca'},
      ...(wantsMortgage?[{type:'mortgage',action:'#mutui',label:'Apri simulatore Mutuo OM'}]:[]),
      ...(wantsValue?[{type:'valuation',action:'#valutazione',label:'Apri Valutazione OM'}]:[])];
    let mortTxt='';
    if(wantsMortgage){
      const amtM=t.match(/(?:mutuo|mortgage|hipoteca|hypothek|financiamento)\s*(?:di\s*)?(?:€|eur)?\s*([\d][\d.,\s]*)/);
      const amt=(amtM?parseFloat(amtM[1].replace(/[\s.]/g,'').replace(',','.')):0)||parseAmount(t),rateM=t.match(/(\d+(?:[.,]\d+)?)\s*%/),yearsM=t.match(/(\d{1,2})\s*(anni|years|anos|ans|jahre)/);
      if(amt&&rateM&&yearsM){const m=mortgage({amount:amt,annualRatePct:parseFloat(rateM[1].replace(',','.')),years:parseInt(yearsM[1])});
        if(!m.error)mortTxt=' Rata mutuo indicativa: circa € '+m.monthly.toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,'.')+'/mese per '+m.months+' rate (tasso inserito da te, non offerta di banca).';}
      else mortTxt=' Per il mutuo ti apro il simulatore: inserisci importo, tasso e anni, OM non inventa tassi.';
    }
    const reply='Ho capito due richieste e le preparo entrambe, senza avviare nulla da solo: 1) ricerca casa ('+parsedMulti.understood.join(' · ')+') con filtri modificabili in Ricerca AI; 2) '+(wantsMortgage?'mutuo con simulatore OM':'valutazione OM')+'.'+mortTxt+' Controlla i filtri e premi tu “Applica filtri e cerca”; il link mutuo/valutazione resta qui sotto.';
    return out(reply,'#aiForm',{intent:'multi',intents,actions,filters:parsedMulti,clarification:parsedMulti.needsClarification?parsedMulti.clarification:''});
  }
  for(const k of Object.keys(GLOSSARY)) if(t.includes(k)&&!/mutuo|mortgage|hipoteca|hypothek|financiamento/.test(t))return out(GLOSSARY[k],'',{disclaimer:'Informazione generale, non un parere legale/fiscale/finanziario vincolante.'});
  if(/salva.*(ricerca|preferit)|save.*(search|favorite)|guardar.*busqueda|enregistrer.*recherche|suche speichern|guardar.*pesquisa/.test(t))
    return out(T.save,'#ricerca',{requiresConfirm:true,intent:'save-search'});
  if(/invia|manda.*messaggio|scrivi.*agenzia|send.*message|enviar.*mensaje|envoyer.*message|nachricht senden|enviar.*mensagem|prenota|book|reservar|reserver|buchen/.test(t))
    return out(T.send,'#contatti',{requiresConfirm:true,intent:'send'});
  if(/pubblic|vend|sell|vender|publier|veroffentlichen|publicar/.test(t))
    return out(T.publish,'sell',{requiresConfirm:true,intent:'publish'});
  if(/mutuo|mortgage|hipoteca|credit immobilier|hypothek|financiamento/.test(t)){
    const amt=parseAmount(t)||(t.match(/(\d[\d.,\s]{4,})/)?parseFloat(t.match(/(\d[\d.,\s]{4,})/)[1].replace(/[\s.]/g,'').replace(',','.')):0);
    const rateM=t.match(/(\d+(?:[.,]\d+)?)\s*%/), yearsM=t.match(/(\d{1,2})\s*(anni|years|anos|ans|jahre)/);
    if(amt&&rateM&&yearsM){const m=mortgage({amount:amt,annualRatePct:parseFloat(rateM[1].replace(',','.')),years:parseInt(yearsM[1])});
      if(!m.error)return out(T.mortgageCalc.replace('{monthly}',m.monthly.toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,'.')).replace('{months}',m.months),'#mutui',{intent:'mortgage',mortgage:m});}
    return out(T.mortgage,'#mutui',{intent:'mortgage',clarification:'amount-rate-years'});
  }
  if(/valut|vale|worth|cuanto vale|estimation|bewertung|avaliacao/.test(t))return out(T.value,'#valutazione',{intent:'valuation'});
  if(/filtr|filter|filtros|filtres/.test(t))return out(T.filters,'#ricerca',{intent:'filters'});
  if(/persona|umano|parlare|telefono|chiam|contact|contatt|contactar|kontakt|contactos/.test(t))return out(T.contact,'#contatti',{intent:'contact'});
  const parsed=parseAI(raw,cityCountry||{});
  if(parsed.city||/cerca|cerco|compr|affitt|looking|search|busco|cherche|suche|procuro|rent|buy|alquiler|louer|mieten|alugar/.test(t)){
    if(parsed.needsClarification)return out(T.searchAsk,'#ricerca',{intent:'search',filters:parsed,clarification:parsed.clarification});
    return out(T.search+' '+parsed.understood.join(' · '),'#aiForm',{intent:'search',filters:parsed});
  }
  return out(T.fallback,'#contatti',{intent:'help'});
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
if(typeof module!=='undefined')module.exports={parseAI,explainMatch,featureState,assistantReply,ASSISTANT_TEXT,mortgage,purchaseCostsIT,investment,FEATURES,GLOSSARY};
