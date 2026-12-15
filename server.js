const http=require('http'),fs=require('fs'),path=require('path');
const dec=s=>(s||'').replace(/<!\[CDATA\[|\]\]>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
const price=s=>{const m=(s||'').match(/(?:€|EUR|US\$|\$|£|¥|AED|CHF)\s?[\d.,]{3,}|\b\d{1,3}(?:[.,]\d{3})+\s?(?:€|EUR|euro|US\$|\$|£|¥|AED|CHF)\b/i);return m?m[0]:''};
async function search(q){
 const city=(q.get('city')||'').slice(0,80),country=(q.get('country')||'').slice(0,60),rent=q.get('mode')==='rent';
 const mode=rent?'affitto rent':'vendita sale';const cmap={giappone:'Japan',italia:'Italy',francia:'France',spagna:'Spain',germania:'Germany','regno unito':'United Kingdom','stati uniti':'United States',emirati:'UAE',dubai:'Dubai'};const countryEn=cmap[country.toLowerCase()]||country;const isItaly=/^(italia|italy|)$/i.test(country);
 const queries=[isItaly?`${city} ${country} ${mode} appartamento casa prezzo site:immobiliare.it OR site:idealista.it OR site:casa.it OR site:wikicasa.it`:`${city} ${countryEn} property for ${rent?'rent':'sale'} price`, `${city} ${countryEn} property for ${rent?'rent':'sale'} price site:zillow.com OR site:rightmove.co.uk OR site:bayut.com OR site:propertyfinder.ae OR site:suumo.jp OR site:athome.co.jp OR site:propertyguru.com`, isItaly?`${city} ${mode} casa appartamento prezzo annunci`:`${city} ${countryEn} homes apartments for ${rent?'rent':'sale'} price listings`];
 queries.push(`${city} ${countryEn} ${rent?'affitto':'vendita'} bilocale trilocale prezzo`, `${city} ${countryEn} ${rent?'affitto':'vendita'} villa attico prezzo`, `${city} ${countryEn} ${rent?'rent':'sale'} apartment house price listings`, `${city} ${countryEn} immobili ${rent?'affitto':'vendita'} centro prezzo`);let items=[];
 for(const x of queries){
  try{const r=await fetch('https://www.bing.com/search?format=rss&count=20&q='+encodeURIComponent(x),{headers:{'user-agent':'Mozilla/5.0'}});const xml=await r.text();
   for(const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)){const b=m[1],g=t=>dec((b.match(new RegExp('<'+t+'[^>]*>([\\s\\S]*?)</'+t+'>'))||[])[1]||'');items.push({title:g('title'),url:g('link'),description:g('description')})}
  }catch(e){}
  if(process.env.TAVILY_API_KEY){try{const r=await fetch('https://api.tavily.com/search',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+process.env.TAVILY_API_KEY},body:JSON.stringify({query:x,max_results:20,search_depth:'basic',include_images:true})});const j=await r.json();for(const it of j.results||[])items.push({title:it.title,url:it.url,description:dec(it.content||'')})}catch(e){}}
 }
 const portals=['immobiliare.it','idealista.it','casa.it','wikicasa.it','tecnocasa.it','gabetti.it','remax.it','subito.it','rightmove.co.uk','zillow.com','realtor.com','bayut.com','propertyfinder.ae','propertyguru.com','suumo.jp','athome.co.jp','domain.com.au','realestate.com.au','funda.nl','daft.ie','idealista.com','habitaclia.com','seloger.com','immobilienscout24.de','luxuryestate.com','engelvoelkers.com','coldwellbanker.it','properstar.com','kyero.com','green-acres.com'];
 const seen=new Set();items=items.filter(it=>{try{const u=new URL(it.url),k=u.hostname+u.pathname;if(seen.has(k))return false;seen.add(k);return portals.some(d=>u.hostname.endsWith(d))&&(isItaly||!u.hostname.endsWith('.it'))&&(isItaly||((it.title+' '+it.description+' '+it.url).toLowerCase().includes(city.toLowerCase())&&(it.title+' '+it.description+' '+it.url).toLowerCase().includes(countryEn.toLowerCase())))&&/casa|immobil|appart|villa|property|home|house|apartment|vendita|affitto|sale|rent|prezzo|price/i.test(it.title+' '+it.description)}catch(e){return false}});
 const results=await Promise.all(items.slice(0,60).map(async it=>{
  let image='',desc=it.description;
  try{const r=await fetch(it.url,{headers:{'user-agent':'Mozilla/5.0'},signal:AbortSignal.timeout(5000)});const h=await r.text();const metas=[...h.matchAll(/<meta[^>]+>/gi)].map(m=>m[0]);const meta=k=>{const m=metas.find(x=>new RegExp('(property|name)=["\']'+k+'["\']','i').test(x));return m?dec((m.match(/content=["\']([^"\']+)/i)||[])[1]||''):''};image=meta('og:image')||meta('twitter:image');desc=meta('og:description')||desc;if(!image){const im=h.match(/https?:\/\/[^"' ]+\.(?:jpg|jpeg|png|webp)(?:\?[^"' ]*)?/i);image=im?im[0]:''}}catch(e){}
  const all=it.title+' '+desc;return{title:it.title,url:it.url,description:desc.slice(0,420),image,price:price(all),sqm:(all.match(/\d{2,4}\s?(?:m²|mq|sqm)/i)||[])[0]||'',rooms:(all.match(/\d+\s?(?:locali|camere|bedrooms?)/i)||[])[0]||'',source:new URL(it.url).hostname.replace(/^www\./,'')}
 }));
 return{city,country,count:results.length,results,updated:new Date().toISOString()};
}
http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://x');
 if(u.pathname==='/api/search'){try{const j=await search(u.searchParams);res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(j))}catch(e){res.writeHead(500,{'content-type':'application/json'});res.end(JSON.stringify({error:String(e),results:[]}))}return}
 const f=u.pathname==='/'?'index.html':u.pathname.slice(1);
 if(!/^[\w.-]+$/.test(f)||!fs.existsSync(path.join(__dirname,f))){res.writeHead(404);res.end('not found');return}
 res.writeHead(200,{'content-type':f.endsWith('.js')?'text/javascript':f.endsWith('.xml')?'application/xml':'text/html; charset=utf-8'});
 fs.createReadStream(path.join(__dirname,f)).pipe(res);
}).listen(process.env.PORT||3000);
