'use strict';
// Macrofase 14 staging: modelli dati reali, onboarding, i18n, checklist.
// Nessun dato reale, nessun invio, nessuna persistenza: solo validazione/preview.
const norm=s=>(s==null?'':String(s)).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
const clean=(v,max=500)=>(v==null?'':String(v)).trim().slice(0,max);
const bool=v=>v===true||v==='true'||v==='1'||v==='si'||v==='sì';
const num=v=>{if(v===''||v==null)return null;const n=Number(String(v).replace(/\s/g,'').replace(',','.'));return Number.isFinite(n)?n:null};
const SCHEMAS={
 stay:{label:'Struttura ricettiva',required:['title','city','country','type','guests','bedrooms','priceNight','currency','consent','truthful'],fields:{title:'string',city:'string',country:'string',type:'enum:bnb,hotel,casa,appartamento,villa,residence,agriturismo,hostel,campeggio',guests:'int:1:100',bedrooms:'int:0:50',beds:'int:1:200',bathrooms:'number:0:50',priceNight:'number:0.01:100000',currency:'currency',services:'list',photos:'photos',availabilityDeclared:'boolean',consent:'true',truthful:'true'}},
 estate:{label:'Immobile',required:['title','city','country','operation','type','price','currency','consent','truthful'],fields:{title:'string',city:'string',country:'string',operation:'enum:vendita,affitto',type:'enum:residenziale,commerciale,terreno,turistico,investimento',price:'number:0.01:1000000000',currency:'currency',sqm:'number:1:1000000',rooms:'int:0:100',bathrooms:'number:0:50',photos:'photos',consent:'true',truthful:'true'}},
 professional:{label:'Professionista',required:['name','category','city','country','languages','consent','truthful'],fields:{name:'string',category:'string',specialization:'string',city:'string',country:'string',languages:'list',hourlyRate:'number:0:100000',currency:'currency',photos:'photos',consent:'true',truthful:'true'}},
 company:{label:'Impresa',required:['name','category','city','country','languages','consent','truthful'],fields:{name:'string',category:'string',specialization:'string',city:'string',country:'string',languages:'list',photos:'photos',consent:'true',truthful:'true'}},
 product:{label:'Prodotto',required:['title','category','city','price','currency','stock','consent','truthful'],fields:{title:'string',category:'string',city:'string',price:'number:0.01:10000000',currency:'currency',stock:'int:0:1000000',condition:'enum:nuovo,usato,ricondizionato',variants:'list',photos:'photos',consent:'true',truthful:'true'}},
 seller:{label:'Venditore',required:['name','city','country','consent','truthful'],fields:{name:'string',city:'string',country:'string',categories:'list',delivery:'string',returns:'string',photos:'photos',consent:'true',truthful:'true'}}
};
function validateRecord(kind,input){
 const schema=SCHEMAS[kind]; if(!schema)return{ok:false,errors:['Tipo non supportato: '+clean(kind,40)],warnings:[],completeness:0};
 const b=input&&typeof input==='object'&&!Array.isArray(input)?input:{};const errors=[],warnings=[],value={};
 for(const f of schema.required){const v=b[f];if(v==null||v===''||(Array.isArray(v)&&!v.length))errors.push('Campo obbligatorio mancante: '+f)}
 for(const [f,rule] of Object.entries(schema.fields)){
  let v=b[f]; if(v==null||v==='')continue;
  if(rule==='string'){v=clean(v,1000);if(/<script|javascript:|data:text\/html/i.test(v))errors.push('Contenuto non sicuro in '+f)}
  else if(rule==='true'){v=bool(v);if(!v)errors.push('Consenso/dichiarazione obbligatoria: '+f)}
  else if(rule==='boolean')v=bool(v);
  else if(rule==='list'){v=(Array.isArray(v)?v:String(v).split(/[;,|]/)).map(x=>clean(x,80)).filter(Boolean).slice(0,50)}
  else if(rule==='photos'){v=Array.isArray(v)?v:[];if(v.length>30)errors.push('Massimo 30 foto in '+f);v=v.slice(0,30).map(x=>clean(x,200000));if(v.some(x=>!/^data:image\/(jpeg|png|webp);base64,/i.test(x)&&!/^https:\/\//i.test(x)))errors.push('Foto non valide: solo JPEG/PNG/WebP autorizzate o URL HTTPS')}
  else if(rule==='currency'){v=clean(v,3).toUpperCase();if(!/^[A-Z]{3}$/.test(v))errors.push('Valuta ISO a 3 lettere richiesta in '+f)}
  else if(rule.startsWith('enum:')){v=norm(v);if(!rule.slice(5).split(',').includes(v))errors.push('Valore non ammesso in '+f+': '+v)}
  else if(rule.startsWith('int:')||rule.startsWith('number:')){const[,min,max]=rule.split(':');v=num(v);if(v==null||v<Number(min)||v>Number(max))errors.push('Numero fuori intervallo in '+f);else if(rule.startsWith('int:'))v=Math.round(v)}
  value[f]=v;
 }
 if(kind==='stay'&&value.availabilityDeclared!==true)warnings.push('Disponibilità non dichiarata: non presentare come prenotabile finché calendario/prezzo non sono verificati.');
 if(!value.photos||!value.photos.length)warnings.push('Nessuna foto autorizzata: scheda pubblicabile solo dopo verifica diritti/completezza.');
 const present=Object.keys(schema.fields).filter(f=>value[f]!=null&&value[f]!==''&&(!Array.isArray(value[f])||value[f].length)).length;
 return{ok:errors.length===0,kind,label:schema.label,errors,warnings,value,completeness:Math.round(present/Object.keys(schema.fields).length*100),status:errors.length?'da correggere':'pronto per verifica OM',synthetic:bool(b.synthetic),note:'Preview staging: nessun salvataggio, pubblicazione, contatto o invio.'};
}
function dedupeKey(kind,r){const v=(r&&r.value)||r||{};return [kind,norm(v.title||v.name),norm(v.city),norm(v.country),v.price||v.priceNight||'',v.sqm||v.guests||''].join('|')}
function findDuplicates(kind,records){const seen=new Map(),dups=[];(records||[]).forEach((r,i)=>{const k=dedupeKey(kind,r);if(seen.has(k))dups.push({index:i,duplicateOf:seen.get(k),key:k});else seen.set(k,i)});return dups}
const ONBOARDING={
 proprietario:{division:'ESTATE',steps:['Account unico','Dati immobile','Foto autorizzate','Prezzo e disponibilità dichiarati','Consensi','Verifica OM','Pubblicazione']},
 agenzia:{division:'ESTATE',steps:['Account unico','Profilo agenzia','Team e ruoli','Import CSV/JSON autorizzato','Dedupe','Verifica OM','Pubblicazione']},
 struttura:{division:'STAY',steps:['Account unico','Profilo host','Struttura e servizi','Calendario e prezzi','Policy cancellazione','Consensi','Verifica OM']},
 professionista:{division:'PROFESSIONAL',steps:['Account unico','Categoria e specializzazione','Zone e lingue','Tariffe indicative','Portfolio autorizzato','Verifica profilo','Preventivi']},
 venditore:{division:'MARKET',steps:['Account unico','Profilo venditore','Catalogo e stock','Consegna e resi dichiarati','Moderazione','Richieste senza pagamento online','Pagamenti solo dopo autorizzazione']}
};
const I18N={
 it:{onboarding:'Pubblica su OM',choose:'Chi sei?',validate:'Controlla completezza',preview:'Anteprima senza pubblicazione',stay:'Soggiorni',estate:'Immobili',professional:'Professionisti',market:'Mercato',consent:'Consenso e dati veritieri obbligatori'},
 en:{onboarding:'Publish on OM',choose:'Who are you?',validate:'Check completeness',preview:'Preview without publishing',stay:'Stays',estate:'Real estate',professional:'Professionals',market:'Marketplace',consent:'Consent and truthful data required'},
 fr:{onboarding:'Publier sur OM',choose:'Qui êtes-vous ?',validate:'Vérifier la complétude',preview:'Aperçu sans publication',stay:'Séjours',estate:'Immobilier',professional:'Professionnels',market:'Marketplace',consent:'Consentement et données exactes obligatoires'},
 de:{onboarding:'Auf OM veröffentlichen',choose:'Wer sind Sie?',validate:'Vollständigkeit prüfen',preview:'Vorschau ohne Veröffentlichung',stay:'Unterkünfte',estate:'Immobilien',professional:'Fachleute',market:'Marktplatz',consent:'Einwilligung und wahrheitsgemäße Daten erforderlich'},
 es:{onboarding:'Publicar en OM',choose:'¿Quién eres?',validate:'Comprobar integridad',preview:'Vista previa sin publicar',stay:'Estancias',estate:'Inmuebles',professional:'Profesionales',market:'Mercado',consent:'Consentimiento y datos veraces obligatorios'}
};
function i18nStatus(){const langs=Object.keys(I18N),keys=Object.keys(I18N.it);return{langs,keys,missing:langs.flatMap(l=>keys.filter(k=>!I18N[l][k]).map(k=>l+':'+k)),note:'Dizionario onboarding completo IT/EN/FR/DE/ES; contenuti dettagliati legacy restano parzialmente italiani e vanno segnalati.'}}
const SECURITY_CHECKLIST=[
 {area:'Sessioni',status:'PASS staging',item:'Cookie HttpOnly SameSite + CSRF/Origin in staging; Bearer solo compatibilità API/test; migrazione legacy e revoca logout.'},
 {area:'Autorizzazioni',status:'PASS staging',item:'Ruoli e isolamento account testati; admin solo token server-side, nessun privilegio predefinito.'},
 {area:'XSS/CSRF',status:'PARZIALE',item:'Escape UI, CSRF/Origin, CSP nonce script/style-elem + HSTS; residuo style-src-attr per attributi style dinamici.'},
 {area:'Upload',status:'PARZIALE',item:'Upload anonimi disabilitati; media autenticati con firma binaria/limiti/moderazione; antivirus reale assente.'},
 {area:'GDPR',status:'PARZIALE',item:'Export/cancellazione presenti; titolare, basi giuridiche, retention, fornitori e DPO richiedono revisione legale.'},
 {area:'Backup',status:'PARZIALE',item:'Backup codice/store predisposti; PITR e copia remota cifrata non attivi a costo zero.'},
 {area:'Pagamenti',status:'PASS blocco',item:'Checkout reale disabilitato, richieste Market senza pagamento online, nessuna carta raccolta.'},
 {area:'Email',status:'PASS blocco staging',item:'Nessun invio reale in Macrofase 14; Brevo produzione non modificato.'}
];
function readiness(){return{divisions:['STAY','ESTATE','PROFESSIONAL','MARKET'],account:'unico con ruoli multipli predisposti',onboarding:Object.keys(ONBOARDING),schemas:Object.keys(SCHEMAS),i18n:i18nStatus(),security:SECURITY_CHECKLIST,pilot:['Molfetta','Bisceglie','Bari','Trani'],productionChanged:false,paymentsEnabled:false,realInventory:0}}
module.exports={SCHEMAS,ONBOARDING,I18N,SECURITY_CHECKLIST,validateRecord,dedupeKey,findDuplicates,i18nStatus,readiness,norm};
// Master Completamento: evidenze e blocchi, nessun dato/integrazione attivata.
const LOCALES={it:{locale:'it-IT',currency:'EUR',timeZone:'Europe/Rome'},en:{locale:'en-GB',currency:'EUR',timeZone:'Europe/Rome'},fr:{locale:'fr-FR',currency:'EUR',timeZone:'Europe/Paris'},de:{locale:'de-DE',currency:'EUR',timeZone:'Europe/Berlin'},es:{locale:'es-ES',currency:'EUR',timeZone:'Europe/Madrid'}};
function formatLocale(lang,value,date){const c=LOCALES[lang]||LOCALES.it;return{lang:LOCALES[lang]?lang:'it',number:new Intl.NumberFormat(c.locale).format(Number(value)||0),currency:new Intl.NumberFormat(c.locale,{style:'currency',currency:c.currency}).format(Number(value)||0),date:new Intl.DateTimeFormat(c.locale,{dateStyle:'medium',timeZone:c.timeZone}).format(date?new Date(date):new Date('2026-12-17T12:00:00Z')),timeZone:c.timeZone}}
const INTEGRATIONS=[
 {name:'Feed immobiliari/strutture autorizzati',utility:'Inventario reale',free:'Import CSV/JSON/XML manuale con consenso',cost:'Feed commerciali variabili',authorization:'Contratto/licenza fonte',risk:'Diritti, qualità, duplicati',alternative:'Onboarding operatori pilota'},
 {name:'Mappe/geocoding',utility:'Ricerca geografica',free:'OpenStreetMap con attribuzione e limiti',cost:'Provider SLA a consumo',authorization:'Termini OSM/provider',risk:'Rate limit, privacy posizione',alternative:'Coordinate inserite/verificate, link mappa'},
 {name:'Pagamenti',utility:'Booking/checkout reali',free:'Nessuna attivazione reale a costo zero',cost:'Commissioni provider',authorization:'KYC, contratto, legale/fiscale',risk:'Frode, rimborsi, PSD2',alternative:'Richieste e richieste senza pagamento online'},
 {name:'Email/notifiche',utility:'Verifica e avvisi',free:'Brevo free entro quota già predisposto',cost:'Piani oltre quota',authorization:'Account/dominio SPF DKIM DMARC',risk:'Spam, deliverability, GDPR',alternative:'Notifiche in-app'},
 {name:'Traduzioni',utility:'Contenuti internazionali',free:'Dizionari revisionati interni',cost:'Traduzione professionale/API',authorization:'Revisione umana per legale',risk:'Errori legali/commerciali',alternative:'Fallback dichiarato'},
 {name:'Monitoraggio/backup remoto',utility:'Affidabilità',free:'Health endpoint e backup locali cifrati',cost:'SLA/PITR/storage',authorization:'Account esterni',risk:'Dati personali fuori UE, retention',alternative:'Checklist deploy/rollback'},
 {name:'SEO/Search Console',utility:'Indicizzazione',free:'Sitemap/robots/meta predisposti',cost:'Strumenti pro opzionali',authorization:'Verifica proprietà Paolo',risk:'Claim non verificati',alternative:'Audit tecnico locale'},
 {name:'OMI/dati ufficiali',utility:'Valutazioni',free:'Solo fonti ufficiali accessibili e citate',cost:'Eventuali licenze',authorization:'Termini fonte',risk:'Uso improprio/aggiornamento',alternative:'Comparabili dichiarati non OMI'}
];
const COMPLETION_CRITERIA={
 A:{label:'Completezza codice',planned:40,completed:37,tested:36,unverifiable:2,blockers:['i18n legacy completa','admin console completa']},
 B:{label:'Funzionalità testate',planned:40,completed:37,tested:37,unverifiable:3,blockers:['browser/dispositivi fisici','account produzione']},
 C:{label:'Sicurezza tecnica',planned:20,completed:17,tested:16,unverifiable:2,blockers:['antivirus upload','CSP senza inline','PITR remoto']},
 D:{label:'Usabilità pubblica',planned:20,completed:17,tested:15,unverifiable:3,blockers:['touch fisico','inventario reale']},
 E:{label:'Operatività reale',planned:20,completed:10,tested:8,unverifiable:4,blockers:['operatori reali','pagamenti','feed ufficiali','supporto']},
 F:{label:'Prontezza commerciale',planned:20,completed:11,tested:9,unverifiable:3,blockers:['operatori reali','legale','pagamenti','acquisizione']},
 G:{label:'Conformità/documentazione',planned:20,completed:14,tested:10,unverifiable:4,blockers:['revisione legale','titolare/P.IVA','DPO/valutazioni']}
};
function completionMatrix(){return Object.fromEntries(Object.entries(COMPLETION_CRITERIA).map(([k,v])=>[k,{...v,percent:Math.round(v.completed/v.planned*100),testedPercent:Math.round(v.tested/v.planned*100)}]))}
function masterReadiness(counts){counts=counts||{};return{baseCommit:'ae9579e5fb7949f0a87126534cbb574f4f819e72',productionChanged:false,paymentsEnabled:false,emailRealSent:false,contactsMade:false,divisions:['STAY','ESTATE','PROFESSIONAL','MARKET'],account:{single:true,session:'HttpOnly cookie + CSRF in staging; Bearer solo compatibilità API/test',roles:['visitatore','privato','agenzia','host','professionista','venditore','partner']},inventory:{users:counts.users||0,listings:counts.listings||0,professionals:counts.professionals||0,marketListings:counts.marketListings||0,realOperatorsVerified:0},i18n:i18nStatus(),locales:Object.keys(LOCALES),integrations:INTEGRATIONS,completion:completionMatrix(),security:SECURITY_CHECKLIST,pilot:['Molfetta','Bisceglie','Bari','Trani'],blockers:['autorizzazione pubblicazione','operatori reali con consenso','revisione legale/GDPR','antivirus upload','pagamenti/KYC','feed/OMI ufficiali','dispositivi fisici','Search Console']}}
module.exports={...module.exports,LOCALES,formatLocale,INTEGRATIONS,COMPLETION_CRITERIA,completionMatrix,masterReadiness};
