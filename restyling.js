/* OMHOME.IT restyling: nav a tendina, social a icone, accordion contenuti lunghi. Nessuna funzione rimossa. */
(function(){
"use strict";
var FB='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 21v-7h2.4l.4-3h-2.8V9.1c0-.9.3-1.5 1.6-1.5h1.3V4.9c-.3 0-1.1-.1-2-.1-2 0-3.4 1.2-3.4 3.5V11H8.5v3H11v7h2.5z"/></svg>';
var IG='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.8A3.2 3.2 0 1 0 12 15.2 3.2 3.2 0 0 0 12 8.8zm0-2.1a5.3 5.3 0 1 1 0 10.6 5.3 5.3 0 0 1 0-10.6zm6.9-.3a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 0 1 2.4 0zM12 4.2c2.5 0 2.8 0 3.8.1 2.6.1 3.8 1.3 3.9 3.9 0 1 .1 1.3.1 3.8s0 2.8-.1 3.8c-.1 2.6-1.3 3.8-3.9 3.9-1 .1-1.3.1-3.8.1s-2.8 0-3.8-.1c-2.6-.1-3.8-1.3-3.9-3.9C4.2 14.8 4.2 14.5 4.2 12s0-2.8.1-3.8C4.4 5.6 5.6 4.4 8.2 4.3 9.2 4.2 9.5 4.2 12 4.2z"/></svg>';
function socialIcons(scope){
 (scope||document).querySelectorAll('a[href*="facebook.com/profile.php?id=61597810350794"],a[href*="instagram.com/om.wordhome"]').forEach(function(a){
  var ig=a.href.indexOf('instagram')>-1;
  a.innerHTML=ig?IG:FB;a.setAttribute('aria-label',ig?'Instagram OMHOME.IT':'Facebook OMHOME.IT');
  a.classList.add('om-soc-a');if(!a.parentNode.classList.contains('om-soc'))a.parentNode.classList.add('om-soc');
 });
}
function dropdowns(){
 var nav=document.getElementById('mainNav');if(!nav||nav.dataset.omRestyled)return;nav.dataset.omRestyled='1';
 var groups={
  estate:{label:'ESTATE',items:[['Compra','#ricerca','sale'],['Affitta','#ricerca','rent'],['Pubblica','/onboarding'],['Investi','#ricerca'],['Valutazione','#ricerca'],['Mutuo','#ricerca']]},
  stay:{label:'STAY',items:[['Prenota B&B','#ricerca'],['Case vacanza','/case-vacanza'],['Pubblica struttura','/strutture']]},
  professional:{label:'PROFESSIONAL',items:[['Servizi','#servizi'],['Agenzie e partner','/agenzie-immobiliari'],['Primi operatori','/primi-operatori']]},
  market:{label:'MARKET',items:[['Prodotti e servizi casa','#om-market'],['Primi operatori','/primi-operatori']]}
 };
 Object.keys(groups).forEach(function(k){
  var orig=nav.querySelector('a[data-division="'+k+'"]');if(!orig)return;
  var wrap=document.createElement('span');wrap.className='om-menu';
  var btn=document.createElement('button');btn.type='button';btn.textContent=groups[k].label+' ▾';
  btn.setAttribute('aria-haspopup','true');btn.setAttribute('aria-expanded','false');
  var drop=document.createElement('span');drop.className='om-drop';drop.setAttribute('role','menu');
  var main=document.createElement('a');main.href=orig.getAttribute('href');main.textContent=groups[k].label+' — panoramica';
  if(orig.dataset.omAction)main.dataset.omAction=orig.dataset.omAction;
  drop.appendChild(main);
  groups[k].items.forEach(function(it){var a=document.createElement('a');a.href=it[1];a.textContent=it[0];if(it[2])a.dataset.mode=it[2];drop.appendChild(a);});
  wrap.appendChild(btn);wrap.appendChild(drop);orig.replaceWith(wrap);
  btn.addEventListener('click',function(){var open=wrap.classList.toggle('open');btn.setAttribute('aria-expanded',String(open));});
  wrap.addEventListener('keydown',function(e){if(e.key==='Escape'){wrap.classList.remove('open');btn.setAttribute('aria-expanded','false');btn.focus();}});
 });
 /* voci secondarie duplicate nel menu principale: restano nelle tendine/footer */
 nav.querySelectorAll(':scope > a').forEach(function(a){
  if(/^(Compra|Affitta|Pubblica|Prenota B&B|Investi|Valutazione|Mutuo|Servizi)$/.test(a.textContent.trim()))a.remove();
 });
 document.addEventListener('click',function(e){document.querySelectorAll('.om-menu.open').forEach(function(w){if(!w.contains(e.target)){w.classList.remove('open');w.querySelector('button').setAttribute('aria-expanded','false');}});});
}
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

function accountPill(){
 var crea=document.getElementById('btnCreaAccount'),accedi=document.getElementById('btnAccedi');
 var pub=document.querySelector('.topbar .pub');if(!crea||!accedi||!pub||pub.dataset.omPill)return;pub.dataset.omPill='1';
 var wrap=document.createElement('span');wrap.className='omAccount';
 /* ordine approvato: Accedi, Crea account, Pubblica annuncio, uguali e piccoli */
 [[accedi,'omAccIcLogin','🔑'],[crea,'omAccIcCreate','👤'],[pub,'omAccIcPublish','📣']].forEach(function(x){
  var el=x[0];el.classList.remove('primary');
  if(!el.querySelector('.omAccIc')){var ic=document.createElement('span');ic.className='omAccIc '+x[1];ic.setAttribute('aria-hidden','true');ic.textContent=x[2];el.insertBefore(ic,el.firstChild);}
  wrap.appendChild(el);
 });

function omBarFix(){var h=document.querySelector('header.topbar');if(h&&document.body&&document.body.firstElementChild!==h)document.body.insertBefore(h,document.body.firstElementChild);var bar=document.querySelector('header.topbar .bar');if(!bar)return;['.langBox','.om-soc','.authBtns','.omAccount'].forEach(function(s){document.querySelectorAll(s).forEach(function(el){if(el.parentNode!==bar)bar.appendChild(el);});});var pub=document.querySelector('header.topbar .pub');if(pub&&pub.parentNode!==bar&&!pub.closest('.omAccount'))bar.appendChild(pub);}
omBarFix();setTimeout(omBarFix,900);setTimeout(omBarFix,2200);document.addEventListener('DOMContentLoaded',omBarFix);
 var bar=document.querySelector('.topbar .bar');if(bar)bar.appendChild(wrap);
}
function quickShortcuts(){
 document.querySelectorAll('[data-om-quick]').forEach(function(b){
  if(b.dataset.omQuickBound)return;b.dataset.omQuickBound='1';
  b.addEventListener('click',function(){
   var k=b.dataset.omQuick;
   if(k==='ai'){var f=document.getElementById('aiForm');if(f){f.scrollIntoView({behavior:'smooth',block:'center'});var q=document.getElementById('aiQ');if(q)setTimeout(function(){q.focus({preventScroll:true});},450);}return;}
   var sel=k==='auction'?'.tabs [data-search-mode="auction"]':(k==='valuta'?'.tabs [data-open-valuta]':'.tabs [data-open-mutuo]');
   var t=document.querySelector(sel);if(t){t.scrollIntoView({behavior:'smooth',block:'center'});t.click();}
  });
 });
}

function init(){dropdowns();socialIcons(document);accordions();accountPill();quickShortcuts();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

setTimeout(function(){try{init();}catch(e){}},900);setTimeout(function(){try{init();}catch(e){}},2200);

function omBarFix2(){var h=document.querySelector('header.topbar');if(!h)return;if(document.body&&document.body.firstElementChild!==h)document.body.insertBefore(h,document.body.firstElementChild);var bar=h.querySelector('.bar');if(!bar)return;var logo=document.querySelector('a.logo');if(logo&&logo.parentNode!==bar)bar.insertBefore(logo,bar.firstChild);['#mainNav','.langBox','.om-soc','.authBtns','.omAccount'].forEach(function(s){document.querySelectorAll(s).forEach(function(el){if(el.parentNode!==bar)bar.appendChild(el);});});}
omBarFix2();setTimeout(omBarFix2,900);setTimeout(omBarFix2,2200);

/* perfetto30: wrapper nella barra, overlay chiusi non bloccano scroll */
(function(){function fix(){var bar=document.querySelector('header.topbar .bar');if(bar){['.omAccount','.langBox','.om-soc','.authBtns'].forEach(function(s){document.querySelectorAll('header.topbar > '+s).forEach(function(el){bar.appendChild(el);});});}document.querySelectorAll('.authOverlay:not(.open),.publishOverlay:not(.open)').forEach(function(el){el.style.display='none';el.style.pointerEvents='none';});document.documentElement.style.overflowY='auto';document.body.style.overflowY='visible';document.body.style.paddingTop='0';}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',fix);else fix();setTimeout(fix,1000);setTimeout(fix,2400);})();

/* perfetto32 overlay chiusi all'avvio */
(function(){function close(){document.querySelectorAll('.authOverlay,.publishOverlay,.om-overlay').forEach(function(el){el.classList.remove('open');el.style.display='none';el.style.pointerEvents='none';});}setTimeout(close,300);setTimeout(close,1200);document.addEventListener('click',function(e){if(e.target.closest('[data-open-publish],#btnAccedi,#btnCreaAccount,.pub')){document.querySelectorAll('.authOverlay,.publishOverlay').forEach(function(el){el.style.display='';el.style.pointerEvents='';});}},true);})();

/* perfetto34 inline */
(function(){function fix(){var h=document.querySelector('header.topbar');if(h){h.style.setProperty('display','block','important');h.style.setProperty('position','fixed','important');h.style.setProperty('top','0','important');h.style.setProperty('background','#fff','important');}document.querySelectorAll('.hero,.hero .in').forEach(function(el){el.style.setProperty('background-image','none','important');});}setTimeout(fix,200);setTimeout(fix,1000);setTimeout(fix,2500);})();

/* perfetto35 barra pulita */
(function(){function fix(){if(document.getElementById('om-perfetto-bar'))return;var s=document.createElement('style');s.textContent='#om-perfetto-bar{position:fixed;top:0;left:0;right:0;z-index:99999;background:#fff;color:#16181d;display:flex;align-items:center;gap:10px;padding:10px 14px;box-shadow:0 1px 8px rgba(0,0,0,.12);font-family:Arial,sans-serif}#om-perfetto-bar a{color:#16181d;text-decoration:none;font-weight:800}#om-perfetto-bar .sp{flex:1}#om-perfetto-bar .pub{border:1.5px solid #16181d;border-radius:999px;padding:7px 12px;background:#fff}header.topbar{display:none!important}#ricerca-compra,.hero{background-image:none!important;background-color:#0b1020!important}body{padding-top:58px!important}';document.body.appendChild(s);var bar=document.createElement('div');bar.id='om-perfetto-bar';bar.innerHTML='<a href="/">OMHOME.IT</a><span class="sp"></span><a href="#divisioni">Divisioni</a><a href="#servizi">Servizi</a><a class="pub" href="#pubblica">Pubblica annuncio</a>';document.body.appendChild(bar);}setTimeout(fix,200);setTimeout(fix,1000);})();

/* perfetto40 header prima schermata e hero leggibile, bozza approvata */
(function(){function fix(){var h=document.querySelector('header.topbar');if(h){h.style.setProperty('background','#ffffff','important');h.style.setProperty('color','#16181d','important');h.querySelectorAll('a,button,span,small').forEach(function(el){if(!el.classList.contains('pub'))el.style.setProperty('color','#16181d','important');});}var hero=document.querySelector('div.hero');if(hero){hero.style.setProperty('background','#0b1020','important');hero.style.setProperty('color','#ffffff','important');var t=hero.querySelector('h1');if(t)t.style.setProperty('color','#ffffff','important');}document.querySelectorAll('main .quick button.pub').forEach(function(el){el.style.setProperty('width','100%','important');el.style.setProperty('height','auto','important');el.style.setProperty('white-space','normal','important');});}fix();setTimeout(fix,1000);setTimeout(fix,2400);document.addEventListener('DOMContentLoaded',fix);})();

/* perfetto41 header contenuti visibili, hero span leggibile */
(function(){function fix(){var h=document.querySelector('header.topbar');if(h){['display','opacity','visibility'].forEach(function(p){h.style.setProperty(p,p==='display'?'flex':'1','important');});h.style.setProperty('visibility','visible','important');h.querySelectorAll('*').forEach(function(el){el.style.setProperty('opacity','1','important');el.style.setProperty('visibility','visible','important');if(!el.classList.contains('pub'))el.style.setProperty('color','#16181d','important');});}document.querySelectorAll('div.hero h1,div.hero h1 span,div.hero h1 em').forEach(function(el){el.style.setProperty('color','#ffffff','important');});}fix();setTimeout(fix,1200);setTimeout(fix,2600);})();

/* perfetto42 header prima schermata visibile su hero */
(function(){function fix(){var h=document.querySelector('header.topbar');if(!h)return;h.style.setProperty('position','relative','important');h.style.setProperty('z-index','50','important');h.style.setProperty('background','#0b1020','important');h.style.setProperty('color','#ffffff','important');h.style.setProperty('min-height','64px','important');h.querySelectorAll('.logo,.omAccount').forEach(function(el){el.style.setProperty('display','flex','important');el.style.setProperty('opacity','1','important');el.style.setProperty('visibility','visible','important');});h.querySelectorAll('a,button,span,small').forEach(function(el){if(!el.classList.contains('pub'))el.style.setProperty('color','#ffffff','important');});}fix();setTimeout(fix,1300);setTimeout(fix,2700);})();

/* perfetto43 barra bianca vuota rimossa, chip e tab hero leggibili */
(function(){function fix(){document.querySelectorAll('#om-perfetto-bar,.om-perfetto-bar').forEach(function(el){el.style.setProperty('display','none','important');});document.querySelectorAll('div.hero .chip,div.hero .tabs button').forEach(function(el){if(!el.classList.contains('on'))el.style.setProperty('color','#16181d','important');});}fix();setTimeout(fix,1400);setTimeout(fix,2800);})();

/* perfetto44: via barra bianca vuota sopra hero mobile, chip fiducia leggibili */
(function(){function p44(){try{document.querySelectorAll('.heroTrust span').forEach(function(s){s.style.setProperty('background','#ffffff','important');s.style.setProperty('color','#0b1220','important');s.style.setProperty('border','1px solid rgba(11,18,32,.18)','important');s.style.setProperty('opacity','1','important')});if(window.matchMedia('(max-width:800px)').matches){document.querySelectorAll('header.topbar,.om-perfetto-bar').forEach(function(h){h.style.setProperty('display','none','important')});document.body.style.setProperty('padding-top','0','important');var hero=document.querySelector('.hero');if(hero)hero.style.setProperty('padding-top','28px','important')}}catch(e){}}[0,300,1500,3000].forEach(function(t){setTimeout(p44,t)});window.addEventListener('resize',p44)})();

/* perfetto44b: chip fiducia testo scuro anche con text-fill */
(function(){function p44b(){try{document.querySelectorAll('.heroTrust span,.heroTrust>*').forEach(function(s){s.style.setProperty('background','#ffffff','important');s.style.setProperty('color','#0b1220','important');s.style.setProperty('-webkit-text-fill-color','#0b1220','important');s.querySelectorAll('*').forEach(function(c){c.style.setProperty('color','#0b1220','important');c.style.setProperty('-webkit-text-fill-color','#0b1220','important')})})}catch(e){}}var n=0;var iv=setInterval(function(){p44b();if(++n>20)clearInterval(iv)},500);p44b()})();

/* perfetto44c: niente overlay beige, contenuto visibile */
(function(){function p44c(){try{document.body.style.setProperty('opacity','1','important');document.body.style.setProperty('visibility','visible','important');document.querySelectorAll('.om-intro,.intro,.splash,#intro,#splash,[class*="intro"],[class*="splash"]').forEach(function(el){el.style.setProperty('display','none','important')});document.querySelectorAll('main,.hero').forEach(function(el){el.style.setProperty('opacity','1','important');el.style.setProperty('visibility','visible','important')})}catch(e){}}[0,500,1500,3000,5000].forEach(function(t){setTimeout(p44c,t)})})();

/* perfetto44d: contenuto sempre visibile */
(function(){function p44d(){try{document.documentElement.style.setProperty('opacity','1','important');document.body.classList.remove('om-loading','loading','intro','om-intro','splash');document.querySelectorAll('body>main,body>section,main,.hero,section,footer').forEach(function(el){el.style.setProperty('opacity','1','important');el.style.setProperty('visibility','visible','important');if(getComputedStyle(el).display==='none'&&!el.classList.contains('authOverlay')&&!el.classList.contains('publishOverlay'))el.style.setProperty('display','block','important')})}catch(e){}}[0,500,1500,3000,5000,8000].forEach(function(t){setTimeout(p44d,t)})})();

/* perfetto44e: niente overlay a tutto schermo sopra la home */
(function(){function p44e(){try{document.querySelectorAll('body *').forEach(function(el){var cs=getComputedStyle(el);if(cs.position!=='fixed')return;var r=el.getBoundingClientRect();if(r.width>innerWidth*.9&&r.height>innerHeight*.8&&!el.querySelector('.hero'))el.style.setProperty('display','none','important')})}catch(e){}}[500,1500,3000,5000].forEach(function(t){setTimeout(p44e,t)})})();

/* perfetto44f: niente velo beige sopra la home */
(function(){var st=document.createElement('style');st.textContent='html::before,html::after,body::before,body::after{display:none!important;content:none!important}';document.head.appendChild(st);function p44f(){try{document.querySelectorAll('body *').forEach(function(el){var cs=getComputedStyle(el);if(cs.position!=='fixed'&&cs.position!=='absolute')return;var r=el.getBoundingClientRect();if(r.width>innerWidth*.9&&r.height>innerHeight*.8&&!el.querySelector('.hero')&&!el.classList.contains('hero'))el.style.setProperty('display','none','important')})}catch(e){}}[500,1500,3000,5000].forEach(function(t){setTimeout(p44f,t)})})();

/* RIPARATO45: apertura in cima, niente barra perfetto, niente inline che coprono titoli/card */
(function(){try{if('scrollRestoration' in history)history.scrollRestoration='manual';}catch(e){}var top0=!location.hash;function clean(){var b=document.getElementById('om-perfetto-bar');if(b)b.remove();document.querySelectorAll('header.topbar,.hero,.hero h1,.hero .sub,main,main section,.quick,.quick>a,.quick>button,.quick span,#il-titolare .contact,#il-titolare .contact img,footer,footer a').forEach(function(el){el.removeAttribute('style');});if(top0&&window.scrollY>0&&performance.now()<2500)window.scrollTo(0,0);}clean();document.addEventListener('DOMContentLoaded',clean);window.addEventListener('load',clean);var n=0,t=setInterval(function(){clean();if(++n>24)clearInterval(t);},500);})();

/* RIPARATO47 */
(function(){var user=false;addEventListener('wheel',function(){user=true},{passive:true});addEventListener('touchmove',function(){user=true},{passive:true});function c(){document.documentElement.removeAttribute('style');if(document.body)document.body.removeAttribute('style');document.querySelectorAll('body>*').forEach(function(el){if(el.id!=='omAssistant')el.removeAttribute('style');});document.querySelectorAll('main .quick,main .quick>*,main section,#il-titolare .contact,#il-titolare .contact img,footer').forEach(function(el){el.removeAttribute('style');});if(!location.hash&&!user&&performance.now()<6000)window.scrollTo(0,0);}c();var n=0,t=setInterval(function(){c();if(++n>24)clearInterval(t);},400);})();

/* RIPARATO48 inline important */
(function(){function S(el,o){if(!el)return;Object.keys(o).forEach(function(k){el.style.setProperty(k,o[k],'important');});}function c(){var mob=innerWidth<=800;S(document.body,{'background':'#f8f5ef','color':'#16181d','max-width':'none','width':'100%','margin':'0','overflow-y':'visible','opacity':'1','filter':'none','transform':'none'});S(document.querySelector('main'),{'display':'block','max-width':'1240px','width':'100%','margin':'0 auto','padding':mob?'8px 12px 26px':'10px 18px 34px','box-sizing':'border-box','background':'transparent','opacity':'1','transform':'none'});var q=document.querySelector('main .quick');S(q,{'display':'grid','grid-template-columns':mob?'repeat(2,minmax(0,1fr))':'repeat(4,minmax(0,1fr))','gap':'14px','width':'100%','margin':'18px 0 6px','opacity':'1'});if(q)Array.prototype.forEach.call(q.children,function(el){S(el,{'display':'block','grid-column':'auto','width':'auto','min-width':'0','max-width':'none','min-height':mob?'128px':'148px','height':'auto','background':'#fff','color':'#16181d','border':'1px solid #e3e7ee','border-radius':'20px','padding':mob?'14px':'20px','text-align':'left','font-size':mob?'15px':'18px','font-weight':'800','line-height':'1.3','white-space':'normal','opacity':'1','transform':'none'});el.querySelectorAll('span').forEach(function(s){S(s,{'display':'block','color':'#526173','font-size':mob?'13px':'15px','font-weight':'600','margin-top':'6px','line-height':'1.45'});});});S(document.querySelector('header.topbar'),{'position':mob?'static':'sticky','top':'0','z-index':'90','background':'#fff8ec','color':'#16181d','width':'100%','max-width':'none','opacity':'1'});S(document.querySelector('.hero'),{'width':'100%','max-width':'none','text-align':'center','opacity':'1'});S(document.querySelector('.hero h1'),{'color':'#16181d','text-align':'center','opacity':'1','text-shadow':'none'});document.querySelectorAll('main h2').forEach(function(h){S(h,{'color':'#16181d','opacity':'1','text-shadow':'none'});});var img=document.querySelector('#il-titolare .contact img');S(img,{'display':'block','width':mob?'100%':'320px','height':mob?'340px':'380px','max-width':'100%','object-fit':'cover','object-position':'top center','border-radius':'20px','opacity':'1','filter':'none'});S(document.getElementById('omAssistant'),{'position':'fixed','right':'18px','bottom':'18px','z-index':'120','opacity':'1','visibility':'visible'});S(document.querySelector('footer'),{'background':'#f3ecdd','color':'#2b2f36','width':'100%','max-width':'none','opacity':'1','text-align':'center'});var b=document.getElementById('om-perfetto-bar');if(b)b.remove();}c();document.addEventListener('DOMContentLoaded',c);addEventListener('load',c);addEventListener('resize',c);var n=0,t=setInterval(function(){c();if(++n>40)clearInterval(t);},400);})();

/* RIPARATO49 overlay fondo sezioni footer */
(function(){function S(el,o){if(!el)return;Object.keys(o).forEach(function(k){el.style.setProperty(k,o[k],'important');});}function c(){document.querySelectorAll('body *').forEach(function(el){try{var st=getComputedStyle(el),r=el.getBoundingClientRect();if(st.position==='fixed'&&r.width>innerWidth*.9&&r.height>innerHeight*.85&&el.id!=='omAssistant'&&!el.closest('header')&&el.tagName!=='HEADER')el.style.setProperty('display','none','important');}catch(e){}});document.querySelectorAll('main section,main>div').forEach(function(el){S(el,{'width':'100%','max-width':'none','margin-left':'0','margin-right':'0','opacity':'1','filter':'none','transform':'none','background':'transparent','color':'#16181d'});});document.querySelectorAll('main .cities,main .divisions,main .trust,main .serv,main .how').forEach(function(el){S(el,{'width':'100%','max-width':'none'});});var ct=document.querySelector('#il-titolare .contact');S(ct,{'display':'grid','grid-template-columns':innerWidth<=800?'1fr':'320px 1fr','gap':'28px','align-items':'center','width':'100%','background':'#fff','border-radius':'26px','padding':'26px','opacity':'1'});var f=document.querySelector('footer');S(f,{'display':'block','height':'auto','min-height':'0','max-height':'none','background':'#f3ecdd','color':'#2b2f36','padding':innerWidth<=800?'30px 14px 86px':'38px 18px','margin-top':'36px','opacity':'1','overflow':'visible'});if(f)f.querySelectorAll('a,p,b,nav,div').forEach(function(el){S(el,{'color':'#2b2f36','opacity':'1','max-width':'1240px'});});}c();document.addEventListener('DOMContentLoaded',c);addEventListener('load',c);var n=0,t=setInterval(function(){c();if(++n>60)clearInterval(t);},500);})();

/* RIPARATO50 larghezza antenati apertura cima */
(function(){var user=false;['wheel','touchmove','keydown'].forEach(function(ev){addEventListener(ev,function(){user=true},{passive:true});});function S(el,o){if(!el)return;Object.keys(o).forEach(function(k){el.style.setProperty(k,o[k],'important');});}function c(){var m=document.querySelector('main');var el=m;while(el&&el!==document.documentElement){S(el,{'width':'100%','max-width':el===m?'1240px':'none','margin-left':'auto','margin-right':'auto','float':'none','transform':'none'});el=el.parentElement;}if(!location.hash&&!user&&performance.now()<12000){if(document.activeElement&&document.activeElement!==document.body)document.activeElement.blur();window.scrollTo(0,0);}}c();document.addEventListener('DOMContentLoaded',c);addEventListener('load',c);var n=0,t=setInterval(function(){c();if(++n>40)clearInterval(t);},400);})();

/* RIPARATO51 contenitore scroll e body block */
(function(){var user=false;['wheel','touchmove','keydown'].forEach(function(ev){addEventListener(ev,function(){user=true},{passive:true});});function S(el,o){if(!el)return;Object.keys(o).forEach(function(k){el.style.setProperty(k,o[k],'important');});}function c(){S(document.documentElement,{'display':'block','width':'100%','max-width':'none','overflow-y':'auto','height':'auto'});S(document.body,{'display':'block','width':'100%','max-width':'none','margin':'0','overflow-y':'visible','height':'auto','position':'static'});var m=document.querySelector('main'),el=m;while(el&&el!==document.documentElement){S(el,{'display':'block','width':'100%','max-width':el===m?'1240px':'none','margin-left':'auto','margin-right':'auto','overflow-y':'visible','height':'auto','max-height':'none','float':'none','grid-column':'auto'});el=el.parentElement;}if(!location.hash&&!user&&performance.now()<15000){window.scrollTo(0,0);document.querySelectorAll('body *').forEach(function(x){if(x.scrollTop>0&&x.scrollHeight>x.clientHeight+50)x.scrollTop=0;});}}c();document.addEventListener('DOMContentLoaded',c);addEventListener('load',c);var n=0,t=setInterval(function(){c();if(++n>50)clearInterval(t);},400);})();

/* RIPARATO52 hero chiara desktop mobile */
(function(){function S(el,o){if(!el)return;Object.keys(o).forEach(function(k){el.style.setProperty(k,o[k],'important');});}function c(){var h=document.querySelector('.hero');S(h,{'background':"linear-gradient(180deg,rgba(255,253,248,.88),rgba(255,253,248,.70)),url('/hero-om-1200.jpg') center 38%/cover no-repeat",'color':'#16181d','opacity':'1','filter':'none'});if(h){h.querySelectorAll('h1,h1 *').forEach(function(el){S(el,{'color':'#16181d','opacity':'1','text-shadow':'none'});});h.querySelectorAll('.sub,.sub *').forEach(function(el){S(el,{'color':'#3d4654','opacity':'1'});});}S(document.querySelector('header.topbar'),{'background':'#fff8ec','color':'#16181d','opacity':'1','overflow':'visible','height':'auto','min-height':'64px'});}c();document.addEventListener('DOMContentLoaded',c);addEventListener('load',c);var n=0,t=setInterval(function(){c();if(++n>50)clearInterval(t);},400);})();

/* RIPARATO53 bozza approvata header slogan categorie */
(function(){function S(el,o){if(!el)return;Object.keys(o).forEach(function(k){el.style.setProperty(k,o[k],'important');});}function c(){var hd=document.querySelector('header.topbar')||document.querySelector('header');S(hd,{'display':'block','position':'sticky','top':'0','z-index':'200','width':'100%','max-width':'none','height':'auto','min-height':'72px','max-height':'none','overflow':'visible','background':'#fff8ec','color':'#16181d','opacity':'1','visibility':'visible','transform':'none','padding':'8px 18px','box-sizing':'border-box'});if(hd){hd.querySelectorAll('*').forEach(function(el){S(el,{'opacity':'1','visibility':'visible','max-height':'none'});});var bar=hd.querySelector('.bar')||hd.firstElementChild;S(bar,{'display':'flex','flex-wrap':'wrap','align-items':'center','justify-content':'space-between','gap':'8px 16px','width':'100%','max-width':'1320px','margin':'0 auto','height':'auto','overflow':'visible'});var nav=document.getElementById('mainNav');S(nav,{'display':'flex','flex-wrap':'wrap','align-items':'center','gap':'6px 14px','position':'static','width':'auto','height':'auto','overflow':'visible'});hd.querySelectorAll('a,button,select').forEach(function(el){S(el,{'display':'inline-flex','align-items':'center','color':'#16181d','font-size':'15px','font-weight':'700','text-decoration':'none','white-space':'nowrap'});});var logo=hd.querySelector('a');S(logo,{'font-size':'30px','font-weight':'900','letter-spacing':'-1px'});}document.querySelectorAll('h1').forEach(function(h){S(h,{'color':'#ffffff','opacity':'1','visibility':'visible','text-shadow':'0 2px 18px rgba(0,0,0,.55)'});h.querySelectorAll('*').forEach(function(el){S(el,{'color':'#ffffff','opacity':'1'});});});document.querySelectorAll('[role="tablist"] button,[role="tablist"] [role="tab"]').forEach(function(el){S(el,{'opacity':'1','visibility':'visible','pointer-events':'auto'});});}c();document.addEventListener('DOMContentLoaded',c);addEventListener('load',c);var n=0,t=setInterval(function(){c();if(++n>80)clearInterval(t);},500);})();

/* RIPARATO54 header completo bozza approvata */
(function(){function S(el,o){if(!el)return;Object.keys(o).forEach(function(k){el.style.setProperty(k,o[k],'important');});}function last(sel){var a=document.querySelectorAll(sel);return a.length?a[a.length-1]:null;}function c(){var hd=document.querySelector('header.topbar')||document.querySelector('header');if(!hd)return;var bar=hd.querySelector('.bar')||hd;S(hd,{'display':'block','height':'auto','min-height':'72px','overflow':'visible','background':'#fff8ec','opacity':'1','visibility':'visible','padding':'8px 18px'});S(bar,{'display':'flex','flex-wrap':'wrap','align-items':'center','gap':'8px 14px','width':'100%','max-width':'1320px','margin':'0 auto','height':'auto','overflow':'visible'});var nav=document.querySelector('nav[aria-label="Navigazione principale"]')||document.getElementById('mainNav');var lang=document.querySelector('select[aria-label^="Lingua"]');var menu=last('button');document.querySelectorAll('button').forEach(function(b){if(b.textContent.indexOf('Menu')>-1&&!hd.contains(b))menu=b;});var ig=last('a[href*="instagram.com"]'),fb=last('a[href*="facebook.com"]');[nav,lang,menu,ig,fb].forEach(function(el){if(el&&!hd.contains(el))bar.appendChild(el);});document.querySelectorAll('body>button').forEach(function(b){var t=b.textContent.trim();if(t==='Esci'||t.indexOf('Test')>-1||t==='Pubblica annuncio'){bar.appendChild(b);S(b,{'display':'inline-flex','border-radius':'999px','padding':'8px 16px','background':'#16181d','color':'#fff','font-weight':'800','opacity':'1','visibility':'visible','position':'static'});}});S(nav,{'display':'flex','flex-wrap':'wrap','gap':'6px 14px','position':'static','opacity':'1','visibility':'visible','height':'auto','width':'auto'});[lang,menu,ig,fb].forEach(function(el){S(el,{'display':'inline-flex','position':'static','opacity':'1','visibility':'visible','color':'#16181d','font-weight':'800'});});document.querySelectorAll('h1').forEach(function(h){S(h,{'color':'#ffffff','opacity':'1','visibility':'visible'});h.querySelectorAll('*').forEach(function(el){S(el,{'color':'#ffffff','opacity':'1'});});});}c();document.addEventListener('DOMContentLoaded',c);addEventListener('load',c);var n=0,t=setInterval(function(){c();if(++n>120)clearInterval(t);},250);try{new MutationObserver(function(){c();}).observe(document.documentElement,{attributes:true,attributeFilter:['style','class'],subtree:true});}catch(e){}})();
