import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox'],
  defaultViewport:{width:1440,height:1050,deviceScaleFactor:2}});
const p = await b.newPage();
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('propgen_tour_v1','1'); } catch (e) {} });
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto('http://127.0.0.1:8080/#custos',{waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,2400));
const d = await p.evaluate(()=>({
  titulo: document.querySelector('#title').textContent,
  kpis: [...document.querySelectorAll('#custos-box .card.flat .big')].map(x=>x.textContent.trim()),
  tipos: document.querySelectorAll('#custos-box .card:nth-child(1) .footnote').length,
  projecao: [...document.querySelectorAll('#custos-box tbody tr')].slice(0,3).map(t=>t.innerText.replace(/\s+/g,' ')),
  infra: document.querySelectorAll('#custos-box .card:last-child tbody tr').length,
  overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
}));
await p.screenshot({path:'shots/21-custos.png', fullPage:true});
console.log(JSON.stringify({...d, errs},null,1));
await b.close();
