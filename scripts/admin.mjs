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
await wait(2600);
const info = await p.evaluate(()=>({
  regras: document.querySelectorAll('#adm-papeis tbody tr').length,
  papeis: document.querySelectorAll('#adm-papeis .card.flat').length,
  overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  titulo: document.querySelector('#title').textContent,
  amostra: document.querySelector('#adm-papeis table tbody tr')?.innerText.replace(/\s+/g,' ').slice(0,90),
}));
await p.screenshot({path:'shots/14-admin-papeis.png'});
await p.click('#adm-tabs button[data-tab="conhecimento"]'); await wait(500);
const docs = await p.evaluate(()=>document.querySelectorAll('#adm-conhecimento tbody tr').length);
await p.screenshot({path:'shots/15-admin-conhecimento.png'});
await p.click('#adm-tabs button[data-tab="ia"]'); await wait(500);
const ia = await p.evaluate(()=>({
  modelos: document.querySelectorAll('#adm-ia tbody tr').length,
  kpis: document.querySelectorAll('#adm-ia .card.flat').length,
  custo: document.querySelector('#adm-ia .card.flat:nth-child(3) .big')?.textContent,
  chaves: [...document.querySelectorAll('#adm-ia .tag')].map(t=>t.textContent.trim()),
}));
await p.screenshot({path:'shots/16-admin-ia.png', fullPage:true});
console.log(JSON.stringify({...info, docs, ...ia, errs},null,1));
await b.close();
