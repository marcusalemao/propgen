import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox'],
  defaultViewport:{width:1440,height:1000,deviceScaleFactor:2}});
const p = await b.newPage();   // primeira visita de verdade
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
await p.goto('http://127.0.0.1:8080/#painel',{waitUntil:'networkidle2'});
await wait(1500);

const total = await p.evaluate(()=>TOUR.length);
const vistos = [];
for (let i = 0; i < total; i++) {
  await wait(1100);
  vistos.push(await p.evaluate(()=>{
    const step = TOUR[tourIdx];
    const hole = document.querySelector('#tour-hole');
    const alvo = step.sel ? document.querySelector(step.sel) : null;
    const r = alvo?.getBoundingClientRect();
    return {
      n: tourIdx + 1,
      titulo: document.querySelector('#tour-title').textContent.slice(0,34),
      view: (location.hash||'').slice(1),
      alvoExiste: !!alvo,
      alvoTemTamanho: !!r && r.width > 0 && r.height > 0,
      buracoVisivel: hole.style.opacity === '1',
      cardNaTela: (()=>{const c=document.querySelector('#tour-card').getBoundingClientRect(); return c.top >= 0 && c.left >= 0 && c.bottom <= innerHeight + 2 && c.right <= innerWidth + 2;})(),
    };
  }));
  if (i < total - 1) await p.click('#tour-next');
}
await p.screenshot({path:'shots/23-tour-admin-evals.png'});
const fim = await p.evaluate(()=>({tour: document.querySelector('#tour').classList.contains('on'), hash: location.hash}));
const problemas = vistos.filter(v => (v.titulo.startsWith('Bem-vindo') ? false : (!v.alvoTemTamanho || !v.buracoVisivel || !v.cardNaTela)));
console.log(JSON.stringify({total, problemas, fim, errs}, null, 1));
console.log(vistos.map(v=>`${String(v.n).padStart(2)} ${v.view.padEnd(11)} ${v.titulo}`).join('\n'));
await b.close();
