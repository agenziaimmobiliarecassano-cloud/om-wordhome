'use strict';
const OM_FACEBOOK_ID='61597810350794';
const OM_PUBBLICATO_FB='PUBBLICATO_FB';
const OM_PUBLISH_STEPS=['Dati','Foto e contatti','Revisione'];
function omMapPublishStep(s){return [1,2,2,3][Math.min(4,Math.max(1,Number(s)||1))-1];}
function omIsPubblicatoFb(i){if(!i)return false;const t=[].concat(i.tags||[],i.tag||[],i.stato||[]);return t.includes(OM_PUBBLICATO_FB)||String(i.facebook_id||i.fb_id||'')===OM_FACEBOOK_ID;}
function omFilterPubblicatoFb(a){return (a||[]).filter(omIsPubblicatoFb);}
function omDedupeById(a){const s=new Set();return (a||[]).filter(i=>{const k=String((i&&(i.id||i.url||i.title))||'');if(!k||s.has(k))return false;s.add(k);return true;});}
function omInit3Screens(){
 const titles=[...document.querySelectorAll('h1,h2,h3,div,span')].filter(e=>e.children.length===0&&e.textContent.trim().startsWith('Pubblica il tuo annuncio'));
 for(const title of titles){
  let box=title; while(box&&box!==document.body&&!(box.textContent.includes('Dati annuncio')&&box.textContent.includes('Prezzo e contatti')&&box.textContent.includes('Foto')))box=box.parentElement;
  if(!box||box.dataset.om3)return;
  const heads=[...box.querySelectorAll('h1,h2,h3,h4,legend,div,span,p,strong')].filter(e=>['Dati annuncio','Descrizione e dettagli','Prezzo e contatti','Foto'].includes(e.textContent.trim()));
  if(heads.length<3)continue;
  let container=heads[0]; while(container&&!heads.every(h=>container.contains(h)))container=container.parentElement;
  if(!container)continue;
  box.dataset.om3='1'; let step=1;
  const nav=document.createElement('div'); nav.id='om-publish-nav'; nav.style.cssText='display:flex;gap:8px;align-items:center;justify-content:space-between;margin:12px 0;font-weight:700';
  const label=document.createElement('span'); const back=document.createElement('button'); const next=document.createElement('button');
  back.type='button'; next.type='button'; back.textContent='Indietro'; next.textContent='Avanti';
  nav.append(back,label,next); title.after(nav);
  const groups=[[],[],[]]; let cur=0;
  [...container.children].forEach(child=>{
   const t=child.textContent||'';
   if(t.includes('Prezzo e contatti'))cur=1;
   if([...child.querySelectorAll('*')].some(e=>e.textContent.trim()==='Foto')||t.trim()==='Foto')cur=2;
   if(child.contains(title)||child===nav)return;
   groups[cur].push(child);
  });
  function show(){label.textContent='Passo '+step+' di 3 — '+OM_PUBLISH_STEPS[step-1];back.disabled=step===1;next.disabled=step===3;groups.forEach((g,i)=>g.forEach(el=>{el.style.display=i===step-1?'':'none';}));}
  back.onclick=()=>{if(step>1){step--;show();}}; next.onclick=()=>{if(step<3){step++;show();}}; show();
 }
}
const OM_PUBLISH_3_STEPS={facebookId:OM_FACEBOOK_ID,tag:OM_PUBBLICATO_FB,steps:OM_PUBLISH_STEPS,mapStep:omMapPublishStep,isPubblicatoFb:omIsPubblicatoFb,filterPubblicatoFb:omFilterPubblicatoFb,dedupeById:omDedupeById};
if(typeof window!=='undefined'&&typeof document!=='undefined'){window.OM_PUBLISH_3_STEPS=OM_PUBLISH_3_STEPS;const run=()=>omInit3Screens();if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();new MutationObserver(run).observe(document.documentElement,{childList:true,subtree:true});}
if(typeof module!=='undefined')module.exports=OM_PUBLISH_3_STEPS;
