(()=>{try{
 if(navigator.doNotTrack==='1'||window.doNotTrack==='1')return;
 if(localStorage.getItem('omCookieChoice')==='reject-non-technical')return;
 let last='';
 const post=(path,body)=>{const s=JSON.stringify(body);
  if(navigator.sendBeacon)navigator.sendBeacon(path,new Blob([s],{type:'application/json'}));
  else fetch(path,{method:'POST',headers:{'content-type':'application/json'},body:s,keepalive:true}).catch(()=>{});};
 const send=()=>{const page=location.pathname+(location.hash||'');if(page===last)return;last=page;
  post('/api/analytics/pageview',{page,referrer:document.referrer||'',language:navigator.language||'',width:innerWidth||0});};
 addEventListener('load',()=>setTimeout(send,300));addEventListener('hashchange',()=>setTimeout(send,300));
 // Conversioni aggregate, nessun dato personale: solo nome evento in whitelist
 // lato server + percorso pagina senza query string. Rispetta DNT e rifiuto cookie.
 const EVENTS=new Set(['cta_primi_operatori','cta_pubblica','cta_registrati','cta_cerca','search_submit','register_start','publish_start','contact_click','division_click','city_click','onboarding_start']);
 window.OMTrack=(event)=>{if(!EVENTS.has(event))return;
  post('/api/analytics/event',{event,page:location.pathname,language:navigator.language||'',width:innerWidth||0});};
 document.addEventListener('click',e=>{const el=e.target.closest&&e.target.closest('[data-om-event]');
  if(el)window.OMTrack(el.getAttribute('data-om-event'));},true);
 document.addEventListener('submit',e=>{const id=(e.target&&e.target.id)||'';
  if(id==='searchForm'||id==='omStayForm')window.OMTrack('search_submit');
  else if(id==='modalRegisterForm')window.OMTrack('register_start');
  else if(id==='omPublishForm')window.OMTrack('publish_start');},true);
}catch(e){}})();
