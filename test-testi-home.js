const {spawn}=require("child_process");const assert=require("assert");
(async()=>{const srv=spawn("node",["server.js"],{env:{...process.env,PORT:"3222"},stdio:"pipe"});
try{for(let i=0;i<40;i++){try{await fetch("http://127.0.0.1:3222/");break;}catch(e){await new Promise(r=>setTimeout(r,500));}}
const get=async u=>{const r=await fetch("http://127.0.0.1:3222"+u);assert.equal(r.status,200,u);return r.text();};
const home=await get("/");
assert(home.includes("OMHOME.IT: quattro divisioni")||home.includes("OMHOME.IT"),"marchio home");
assert(!home.includes("OMHOME: quattro divisioni"),"niente OMHOME da solo divisioni");
assert.equal((home.match(/<h2[^>]*>Chi siamo<\/h2>/g)||[]).length,1,"un solo titolo Chi siamo");
assert(home.includes('id="il-titolare"')&&home.includes(">Il titolare</h2>"),"sezione titolare");
assert(home.includes("avvisi email automatici non sono ancora attivi"),"avvisi ammorbiditi");
assert(!home.includes("ricevere avvisi automatici"),"niente promessa avvisi automatici");
assert(home.includes('href="/privacy"')&&home.includes('href="/termini"'),"link legali home");
assert(home.includes("<details><summary>Leggi qui il testo completo</summary>"),"legali compressi in home");
const privacy=await get("/privacy");
assert(privacy.includes("Privacy | OMHOME.IT"),"titolo privacy");
assert(!privacy.includes("<details>"),"privacy dedicata espansa");
assert(privacy.length>3000,"privacy completa");
const termini=await get("/termini");
assert(termini.includes("Termini d’uso | OMHOME.IT")&&!termini.includes("<details>"),"termini dedicati espansi");
for(const u of ["/puglia","/puglia/vendita","/puglia/bb-case-vacanza"]){
  const t=await get(u);
  assert(t.includes("OMHOME.IT"),u+" marchio");
  assert(!/OMHOME(?!\.IT)/.test(t.replaceAll("fase di lancio di OMHOME","fase di lancio")),u+" niente OMHOME da solo fuori formula ufficiale");
  assert(t.includes('/citta/bari')&&t.includes('/citta/lecce'),u+" link citta pugliesi");
}
const bb=await get("/puglia/bb-case-vacanza");
assert(bb.includes("ospitalità")&&bb.includes("disponibilità"),"accenti puglia");
assert(bb.includes("pagamenti online non sono ancora attivi"),"prenotazione ammorbidita");
console.log("test-testi-home: PASS");}finally{srv.kill();}})().catch(e=>{console.error(e);process.exit(1);});
