// Master Final: restyling internazionale + conservazione sicurezza
const fs=require('fs');const html=fs.readFileSync(__dirname+'/index.html','utf8');const server=fs.readFileSync(__dirname+'/server.js','utf8');const sw=fs.readFileSync(__dirname+'/sw.js','utf8');
let pass=0,fail=0;const ok=(n,c)=>{console.log((c?'OK   ':'FAIL ')+n);c?pass++:fail++};
ok('restyling css presente',html.includes('MASTER FINAL')&&html.includes('--om-navy'));
ok('hero eyebrow+trust',html.includes('heroEyebrow')&&html.includes('heroTrust'));
ok('destinazioni card immagini reali senza Molfetta promozionale', (html.match(/class="destCard"/g)||[]).length===4 && !html.includes('class="destCard" href="#ricerca"><picture><img width="900" height="600" src="/city-molfetta.jpg"')&&html.includes('/city-dubai.jpg'));
ok('come funziona 3 step',html.includes('id="come-funziona"')&&(html.match(/howStep/g)||[]).length>=3);
for(const d of ['om-stay','om-estate','om-professional','om-market'])ok('divisione '+d,html.includes('id="'+d+'"'));
for(const k of ['heroEyebrow','trustAccount','destTitle','howTitle','how1','how2','how3'])ok('i18n chiave x5 '+k,(html.match(new RegExp(k+":",'g'))||[]).length>=5);
ok('responsive mobile+reduced motion',html.includes('@media(max-width:700px)')&&html.includes('prefers-reduced-motion'));
ok('focus visibile',html.includes(':focus-visible'));
ok('nessun handler inline HTML',!/\son(click|change|submit|input|error)=/.test(html));
ok('style nonce CSP',html.includes('<style nonce="__OM_CSP_NONCE__">')&&server.includes('nonce-'));
ok('cache bump uifix',sw.includes('om-v20261225-aiboxhidden2')&&html.includes('macro13.js?v=20261225-aiboxhidden2'));
ok('budget campi presenti',html.includes('id="sBudget"')&&html.includes('data-mode="sale"'));
console.log('\n'+pass+' passati, '+fail+' falliti');process.exit(fail?1:0);
