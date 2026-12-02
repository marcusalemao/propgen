import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox'],
  defaultViewport:{width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true}});
const p = await b.newPage();
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('propgen_tour_v1','1'); } catch (e) {} });
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
const out = {};
for (const v of ['painel','fila','admin','custos']) {
  await p.goto('http://127.0.0.1:8080/#'+v,{waitUntil:'networkidle2'});
  await new Promise(r=>setTimeout(r,1800));
  out[v] = await p.evaluate(()=>({overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    largura: document.documentElement.scrollWidth}));
}
console.log(JSON.stringify({out, errs}));
await b.close();
