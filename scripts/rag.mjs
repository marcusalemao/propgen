import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox'],
  defaultViewport:{width:1440,height:980,deviceScaleFactor:2}});
const p = await b.newPage();
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('propgen_tour_v1','1'); } catch (e) {} });
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
await p.goto('http://127.0.0.1:8080/#admin',{waitUntil:'networkidle2'});
await p.evaluate(()=>localStorage.setItem('propgen_tour_v1','1'));
await p.reload({waitUntil:'networkidle2'});
await wait(2000);
await p.click('#adm-tabs button[data-tab="conhecimento"]');
await wait(2200);
const antes = await p.evaluate(()=>({
  stats: document.querySelectorAll('#rag-box .kv dt').length,
  trechos: document.querySelector('#rag-box .kv dd')?.textContent.trim(),
  temInput: !!document.querySelector('#rag-q'),
  overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
}));
await p.screenshot({path:'shots/17-rag-motor.png'});
await p.click('#rag-q');
await p.type('#rag-q','desconto para plano dental com 1.200 vidas');
await p.click('#rag-btn');
await wait(6000);
const depois = await p.evaluate(()=>({
  resultados: document.querySelectorAll('#rag-box .tag.aprovada').length,
  scores: [...document.querySelectorAll('#rag-box .mono')].slice(0,6).map(x=>x.textContent.trim()),
  erro: document.querySelector('#rag-box .footnote[style*="warn"]')?.textContent ?? null,
}));
await p.screenshot({path:'shots/18-rag-busca.png', fullPage:true});
console.log(JSON.stringify({...antes, ...depois, errs},null,1));
await b.close();
