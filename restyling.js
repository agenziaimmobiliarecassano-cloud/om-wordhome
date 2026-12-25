/* OMHOME.IT restyling: accordion contenuti lunghi e scorciatoie. Header statico: nessun nodo spostato/duplicato via JS. */
(function(){
"use strict";
function accordions(){
 ['privacy','termini','regole-clienti','cookie'].forEach(function(id){
  var sec=document.getElementById(id);if(!sec||sec.dataset.omAcc)return;sec.dataset.omAcc='1';
  var h=sec.querySelector('h2,h3');if(!h)return;
  var d=document.createElement('details');d.className='om-acc';
  var sum=document.createElement('summary');sum.textContent=h.textContent.trim();d.appendChild(sum);
  h.remove();
  while(sec.firstChild)d.appendChild(sec.firstChild);
  sec.appendChild(d);
 });
}

function quickShortcuts(){
 document.querySelectorAll('[data-om-quick]').forEach(function(b){
  if(b.dataset.omQuickBound)return;b.dataset.omQuickBound='1';
  b.addEventListener('click',function(){
   var k=b.dataset.omQuick;
   if(k==='ai'){var f=document.getElementById('aiForm');if(f){var show=f.hidden||f.style.display==='none';f.hidden=!show;f.style.display=show?'block':'none';b.setAttribute('aria-expanded',show?'true':'false');if(show){f.scrollIntoView({behavior:'smooth',block:'center'});var q=document.getElementById('aiQ');if(q)setTimeout(function(){q.focus({preventScroll:true});},450);}}return;}
   var sel=k==='auction'?'.tabs [data-search-mode="auction"]':(k==='valuta'?'.tabs [data-open-valuta]':'.tabs [data-open-mutuo]');
   var t=document.querySelector(sel);if(t){t.scrollIntoView({behavior:'smooth',block:'center'});t.click();}
  });
 });
}

function init(){accordions();quickShortcuts();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
