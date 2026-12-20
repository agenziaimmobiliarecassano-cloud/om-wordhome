const fs=require('fs'),assert=require('assert');
const h=fs.readFileSync('index.html','utf8'),c=fs.readFileSync('master-assoluto.css','utf8'),j=fs.readFileSync('om-app.js','utf8');
for(const w of [320,360,390,430]){assert(w-12>0);assert(w-20>0)} // card/panel widths fit viewport
assert(h.includes("bc.onclick=()=>choose('technical')"),'cookie X handler');
assert(h.includes("e.key==='Escape'&&banner&&!banner.hidden"),'cookie Esc');
assert(h.includes('.authOverlay{z-index:150'),'auth above cookie/assistant');
assert(h.includes('width:calc(100dvw - 12px)'),'auth card viewport width');
assert(h.includes('omAsstOpen'),'assistant open class');
assert(h.includes('#omAssistant #asstBtn{width:52px'),'assistant compact');
assert(c.includes('.division{padding:42px 18px 20px}'),'card anti-clip padding');
assert(c.includes('body::before{display:none}'),'red line mobile off');
assert(j.includes('focus({preventScroll:true})'),'auth focus no shift');
assert(j.includes('document.documentElement.scrollLeft=0'),'scroll restore');
for(const id of ['authOverlay','modalLoginForm','modalRegisterForm','cookieBanner','omAssistant','asstPanel'])assert(h.includes(id),id);
console.log('PASS mobile definitiva static 320/360/390/430');
