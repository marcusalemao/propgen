import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox'],defaultViewport:{width:1440,height:1100}});
const p = await b.newPage();
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('propgen_tour_v1','1'); } catch (e) {} });
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://127.0.0.1:8080/#admin',{waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,2800));
await p.click('#adm-tabs button[data-tab="evals"]');
await new Promise(r=>setTimeout(r,800));
console.log(JSON.stringify(await p.evaluate(()=>({
  ultimaExiste: !!EVALS?.ultima,
  temDetalhe: Array.isArray(EVALS?.ultima?.detalhe) ? EVALS.ultima.detalhe.length : typeof EVALS?.ultima?.detalhe,
  idsCasos: EVALS?.casos?.slice(0,2).map(c=>c.id),
  idsDetalhe: (EVALS?.ultima?.detalhe ?? []).slice(0,2).map(r=>r.id),
  primeiraLinha: document.querySelector('#adm-evals tbody tr')?.innerText.replace(/\s+/g,' ').slice(0,120),
  linhas: document.querySelectorAll('#adm-evals tbody tr').length,
})),null,1));
console.log('errs', errs);
await b.close();
