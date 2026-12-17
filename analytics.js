(()=>{try{
 if(navigator.doNotTrack==='1'||window.doNotTrack==='1')return;
 if(localStorage.getItem('omCookieChoice')==='reject-non-technical')return;
 let last='';
 const send=()=>{const page=location.pathname+(location.hash||'');if(page===last)return;last=page;
  const body=JSON.stringify({page,referrer:document.referrer||'',language:navigator.language||'',width:innerWidth||0});
  if(navigator.sendBeacon)navigator.sendBeacon('/api/analytics/pageview',new Blob([body],{type:'application/json'}));
  else fetch('/api/analytics/pageview',{method:'POST',headers:{'content-type':'application/json'},body,keepalive:true}).catch(()=>{});
 };
 addEventListener('load',()=>setTimeout(send,300));addEventListener('hashchange',()=>setTimeout(send,300));
}catch(e){}})();
