const http=require('http'),fs=require('fs'),path=require('path');
const dec=s=>(s||'').replace(/<!\[CDATA\[|\]\]>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
const norm=s=>(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const ALIAS={londra:'london',milano:'milan',roma:'rome',napoli:'naples',torino:'turin',firenze:'florence',venezia:'venice',genova:'genoa',monaco:'munich',vienna:'wien',praga:'prague',varsavia:'warsaw',lisbona:'lisbon',atene:'athens',mosca:'moscow',pechino:'beijing',shanghai:'shanghai',nuova_york:'new york','new york':'new york'};
function priceNum(s){const m=(s||'').match(/(?:€|EUR|US\$|\$|£|AED|CHF)\s?([\d][\d.,]{2,})|\b([\d][\d.,]{2,})\s?(?:€|EUR|euro|AED|CHF)\b/i);if(!m)return 0;let v=(m[1]||m[2]).replace(/[.,](?=\d{3}\b)/g,'').replace(',','.');const n=parseFloat(v);return n>=100?n:0}
const price=s=>{const n=priceNum(s);if(!n)return '';const cur=/AED/i.test(s)?'AED ':/(US\$|\$)/.test(s)?'$ ':/£/.test(s)?'£ ':/CHF/i.test(s)?'CHF ':'€ ';return cur+Math.round(n).toLocaleString('it-IT')};
function sqmNum(s){const m=(s||'').match(/(\d{2,4})\s?(?:m²|mq|sqm|sq\.?\s?m)(?![a-z])/i);return m?parseInt(m[1]):0}
function roomsNum(s){s=norm(s);if(/monolocale/.test(s))return 1;if(/bilocale/.test(s))return 2;if(/trilocale/.test(s))return 3;if(/quadrilocale/.test(s))return 4;const m=s.match(/(\d+)\s?(?:locali|camere|bedrooms?|beds?|stanze)/);return m?parseInt(m[1]):0}
const BAD=/(\/news|\/blog|\/valutazione|\/agenzia|vendita-case\/|vendita\/residenziale|\/categorie|[?&]pag=|property-for-sale|realestateandhomes-search|\/prezzi|guida|come acquistare|investire|comprare casa a|piu costoso|area guide|\/agent|real estate agent|\/s\/properties|apartments for sale|homes for sale|properties for sale|case in vendita|appartamenti in vendita|immobili in vendita|in vendita a [a-z]+ -|for sale in [a-z]+ -|appartamenti costosi|servizi immobiliari|agenzia immobiliare|annunci immobiliari \|)/i;
function isListing(x,city){
 const t=norm(x.title+' '+x.url),c=norm(city),alt=ALIAS[c]||'';
 if(!new RegExp('\\b'+c+'\\b').test(t)&&!(alt&&t.includes(alt)))return false;
 if(BAD.test(norm(x.url+' '+x.title)))return false;
 const specific=/\b(via|corso|viale|piazza|strada|street|road|avenue|tower|residence|lungomare|contrada)\b|\d+\s?(mq|m²|locali|bedroom)/i.test(x.title+' '+(x.description||''));
 return specific||priceNum(x.price||x.title)>=10000;
}
const cache=new Map();
async function search(q){
 const city=(q.get('city')||'').slice(0,80),country=(q.get('country')||'').slice(0,60),rent=q.get('mode')==='rent',type=(q.get('type')||'').slice(0,30);
 const key=[norm(city),norm(country),rent?'r':'s',norm(type)].join('|');
 const hit=cache.get(key);if(hit&&Date.now()-hit.t<10*60*1000)return hit.v;
 const mode=rent?'affitto rent':'vendita sale';const cmap={giappone:'Japan',italia:'Italy',francia:'France',spagna:'Spain',germania:'Germany','regno unito':'United Kingdom','stati uniti':'United States',emirati:'UAE','emirati arabi uniti':'UAE',dubai:'Dubai'};const countryEn=cmap[norm(country)]||country;const isItaly=/^(italia|italy|)$/i.test(country);
 const tp=type?(' '+type):'';
 const queries=isItaly?[
  `${city} ${mode}${tp} appartamento prezzo site:immobiliare.it`,
  `${city} ${mode}${tp} appartamento prezzo site:idealista.it`,
  `${city} ${mode}${tp} casa prezzo site:casa.it OR site:wikicasa.it`,
  `${city} ${mode} trilocale prezzo mq`,
  `${city} ${mode} bilocale prezzo mq`,
  `${city} ${mode} attico villa prezzo`,
  `${city} ${mode} centro storico appartamento prezzo`,
  `${city} ${mode}${tp} prezzo mq locali -news -blog`,
 ]:[
  `${city} ${countryEn} property for ${rent?'rent':'sale'}${tp} price`,
  `${city} ${countryEn} apartment for ${rent?'rent':'sale'} price site:bayut.com OR site:propertyfinder.ae OR site:rightmove.co.uk OR site:zillow.com`,
  `${city} ${countryEn} homes for ${rent?'rent':'sale'} price listings bedrooms`,
  `${city} ${countryEn} villa penthouse for ${rent?'rent':'sale'} price`,
  `${city} ${countryEn} ${rent?'rent':'sale'} apartment sqm price -news -blog`,
 ];
 let items=[];
 await Promise.all(queries.map(async x=>{
  try{const r=await fetch('https://www.bing.com/search?format=rss&count=20&q='+encodeURIComponent(x),{headers:{'user-agent':'Mozilla/5.0'},signal:AbortSignal.timeout(8000)});const xml=await r.text();
   for(const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)){const b=m[1],g=t=>dec((b.match(new RegExp('<'+t+'[^>]*>([\\s\\S]*?)</'+t+'>'))||[])[1]||'');items.push({title:g('title'),url:g('link'),description:g('description')})}
  }catch(e){}
  if(process.env.TAVILY_API_KEY){try{const r=await fetch('https://api.tavily.com/search',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+process.env.TAVILY_API_KEY},body:JSON.stringify({query:x,max_results:20,search_depth:'basic',include_images:true}),signal:AbortSignal.timeout(10000)});const j=await r.json();const imgs=j.images||[];(j.results||[]).forEach((it,i)=>items.push({title:it.title,url:it.url,description:dec(it.content||''),image:imgs[i]||''}))}catch(e){}}
 }));
 const portals=['immobiliare.it','idealista.it','casa.it','wikicasa.it','tecnocasa.it','gabetti.it','remax.it','subito.it','rightmove.co.uk','zillow.com','realtor.com','bayut.com','propertyfinder.ae','propertyguru.com','suumo.jp','athome.co.jp','domain.com.au','realestate.com.au','funda.nl','daft.ie','idealista.com','habitaclia.com','seloger.com','immobilienscout24.de','luxuryestate.com','engelvoelkers.com','coldwellbanker.it','properstar.com','kyero.com','green-acres.com','cubi.estate','globallistings.com','4321property.com','untera.io','idealista.pt','imovirtual.com','supercasa.pt','fotocasa.es','pisos.com','leboncoin.fr','pap.fr','bienici.com','immowelt.de','immonet.de','willhaben.at','homegate.ch','immoscout24.ch','funda.nl','pararius.com','immoweb.be','zonaprop.com.ar','argenprop.com','inmuebles24.com','lamudi.com.mx','vivanuncios.com.mx','properati.com','goplaceit.com','yapo.cl','mercadolibre.com','olx.com','property24.com','privateproperty.co.za','bayut.com','dubizzle.com','propertyfinder.bh','propertyfinder.qa','propertyfinder.eg','aqarmap.com','haraj.com.sa','opensooq.com','99acres.com','magicbricks.com','housing.com','squareyards.com','iproperty.com.my','propertyguru.com.sg','propertyguru.com.my','ddproperty.com','fazwaz.com','hipflat.co.th','batdongsan.com.vn','mogi.vn','rumah123.com','lamudi.co.id','lamudi.com.ph','myproperty.ph','suumo.jp','athome.co.jp','homes.co.jp','realestate.co.jp','zigbang.com','dabangapp.com','fang.com','anjuke.com','lianjia.com','ke.com','century21.com','realtor.ca','rew.ca','point2homes.com','rentals.ca','domain.com.au','realestate.com.au','realestate.co.nz','trademe.co.nz','homes.co.nz','daft.ie','myhome.ie','rightmove.co.uk','zoopla.co.uk','onthemarket.com','primelocation.com','hemnet.se','booli.se','finn.no','otodom.pl','gratka.pl','sreality.cz','reality.sk','ingatlan.com','imobiliare.ro','alo.bg','njuskalo.hr','nekretnine.rs','halooglasi.com','spitogatos.gr','xe.gr','sahibinden.com','hepsiemlak.com','emlakjet.com'];
 const seen=new Set();items=items.filter(it=>{try{const u=new URL(it.url),k=u.hostname+u.pathname;if(seen.has(k))return false;seen.add(k);return (portals.some(d=>u.hostname.endsWith(d))||/immobil|realestate|real-estate|property|properties|homes|house|casa|case|appart|villa|estate|mls|listing|rent|affitt|vendita|inmueble|imovel|logement|wohnung|makler/.test(u.hostname))&&!/(facebook|instagram|youtube|tiktok|wikipedia|google|bing|linkedin|twitter|x\.com)/.test(u.hostname)&&(isItaly||!u.hostname.endsWith('.it'))&&/casa|immobil|appart|villa|property|home|house|apartment|vendita|affitto|sale|rent|prezzo|price/i.test(it.title+' '+it.description)}catch(e){return false}});
 items=items.filter(it=>isListing(it,city)).slice(0,90);
 const results=[];let idx=0;
 async function worker(){while(idx<items.length){const it=items[idx++];
  let image=it.image||'',desc=it.description;
  try{const r=await fetch(it.url,{headers:{'user-agent':'Mozilla/5.0'},signal:AbortSignal.timeout(4000)});const h=(await r.text()).slice(0,400000);const metas=[...h.matchAll(/<meta[^>]+>/gi)].map(m=>m[0]);const meta=k=>{const m=metas.find(x=>new RegExp('(property|name)=["\']'+k+'["\']','i').test(x));return m?dec((m.match(/content=["\']([^"\']+)/i)||[])[1]||''):''};image=meta('og:image')||meta('twitter:image')||image;desc=meta('og:description')||desc;if(!image){const ims=[...h.matchAll(/https?:\/\/[^"' ]+\.(?:jpg|jpeg|png|webp)(?:\?[^"' ]*)?/gi)].map(m=>m[0]).filter(u=>!/logo|footer|icon|sprite|avatar/i.test(u));image=ims.sort((a,b)=>b.length-a.length)[0]||''}}catch(e){}
  const all=it.title+' '+desc,pn=priceNum(all),sn=sqmNum(all),rn=roomsNum(all);
  results.push({title:it.title,url:it.url,description:desc.slice(0,420),image,price:pn?price(all):'',priceNum:pn,sqm:sn?sn+' mq':'',sqmNum:sn,rooms:rn?rn+' locali':'',roomsNum:rn,eurMq:(pn&&sn)?Math.round(pn/sn):0,source:new URL(it.url).hostname.replace(/^www\./,'')});
 }}
 await Promise.all(Array.from({length:12},worker));
 results.sort((a,b)=>((b.image?2:0)+(b.priceNum?2:0)+(b.sqmNum?1:0)+(b.roomsNum?1:0))-((a.image?2:0)+(a.priceNum?2:0)+(a.sqmNum?1:0)+(a.roomsNum?1:0)));
 const prices=results.map(r=>r.priceNum).filter(x=>x>0).sort((a,b)=>a-b),emq=results.map(r=>r.eurMq).filter(x=>x>300&&x<30000).sort((a,b)=>a-b);
 const med=a=>a.length?a[Math.floor(a.length/2)]:0;
 const out={city,country,count:results.length,sources:[...new Set(results.map(r=>r.source))],medianPrice:med(prices),medianEurMq:med(emq),results,updated:new Date().toISOString()};
 cache.set(key,{t:Date.now(),v:out});return out;
}
http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://x');
 if(u.pathname==='/api/health'){res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({ok:true,om:'home'}));return}
 if(u.pathname==='/api/search'){try{const j=await search(u.searchParams);res.writeHead(200,{'content-type':'application/json','cache-control':'public,max-age=300'});res.end(JSON.stringify(j))}catch(e){res.writeHead(500,{'content-type':'application/json'});res.end(JSON.stringify({error:String(e),results:[]}))}return}
 const f=u.pathname==='/'?'index.html':u.pathname.slice(1);
 if(!/^[\w.-]+$/.test(f)||!fs.existsSync(path.join(__dirname,f))){res.writeHead(404);res.end('not found');return}
 const ct=f.endsWith('.js')?'text/javascript':f.endsWith('.xml')?'application/xml':f.endsWith('.jpg')||f.endsWith('.jpeg')?'image/jpeg':f.endsWith('.png')?'image/png':f.endsWith('.txt')?'text/plain':'text/html; charset=utf-8';
 res.writeHead(200,{'content-type':ct,'cache-control':f==='index.html'?'no-cache':'public,max-age=86400'});
 fs.createReadStream(path.join(__dirname,f)).pipe(res);
}).listen(process.env.PORT||3000);
