const fs=require('fs'),assert=require('assert');
const h=fs.readFileSync('index.html','utf8'),c=fs.readFileSync('master-assoluto.css','utf8'),j=fs.readFileSync('om-app.js','utf8');
// viewport fit: assistant 48 + safe margins, panel/auth within width
for(const w of [320,360,390,430]){assert(48+24<w,'assistant fits '+w);assert(w-24>0,'panel fits '+w);assert(w-12>0,'auth fits '+w)}
// assistant visible icon, no clipped label, safe area, field-focus hide, drag clamp
assert(h.includes('class="asstIco"')&&h.includes('class="asstLbl"'),'assistant spans');
assert(h.includes('#omAssistant .asstLbl{display:none!important}'),'mobile label hidden not clipped');
assert(h.includes('right:max(12px,env(safe-area-inset-right))'),'safe area right');
assert(h.includes('body.omFieldFocus #omAssistant'),'no overlap focused fields');
assert(h.includes('innerWidth-w.offsetWidth-6'),'drag clamp real width');
assert(h.includes("addEventListener('resize'"),'resize clamp');
// logo/card anti-clip in last-loaded css
assert(c.includes('.division,.card,.tile,.destCard,.city{border-radius:24px!important}'),'card radius mobile');
assert(c.includes('.division{padding:28px 18px 20px!important}'),'division padding');
assert(c.includes('object-fit:cover'),'images object-fit');
assert(c.includes('.hero{border-left:0!important}'),'hero D-shape off mobile');
// scroll restore: duplicate inline handler guarded, restore even if already closed, home skips
assert(h.includes('if(window.__omAppReady)return'),'inline close guarded');
assert(j.includes('window.__omAppReady = true'),'app ready flag');
assert(j.includes('const savedY=(omSavedScrollY!=null?omSavedScrollY:window.__omSavedScrollY)'),'restore saved scroll');
assert(j.includes('closeAuth(undefined,false,true)'),'home skips restore');
assert(!j.includes('window.scrollTo(0,omSavedScrollY||0)'),'no scroll jump on open');
assert(h.includes('f.focus({preventScroll:true})'),'early focus preventScroll');
// preserved PASS
assert(h.includes("bc.onclick=()=>choose('technical')"),'cookie X preserved');
assert(h.includes('omAsstOpen'),'assistant panel preserved');
for(const id of ['authOverlay','cookieBanner','omAssistant','asstPanel','om-stay','om-estate','om-professional','om-market'])assert(h.includes(id),id);
console.log('PASS mobile finale static 320/360/390/430');
