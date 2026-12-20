const fs=require('fs'),assert=require('assert');
const h=fs.readFileSync('index.html','utf8'),j=fs.readFileSync('om-app.js','utf8');
for(const w of [320,360,390,430]){assert(w-76-18>200,'content width '+w);assert(76>=48+12,'gutter>btn+right '+w)}
assert(h.includes("html{scroll-behavior:smooth}"));
assert(j.includes("behavior:'instant'")&&h.includes("behavior:'instant'"),'instant restore both paths');
assert(h.includes('.hero .in{padding-right:76px!important}'),'hero gutter (search form outside main)');
assert(h.includes('main{padding-right:76px!important}'));
assert(h.includes('#primi-operatori-home>p:last-child{display:flex!important;flex-direction:column!important'),'red btns column');
assert((h.match(/Diventa uno dei primi operatori/g)||[]).length>=1);
console.log('diagnosi-3fail PASS');
