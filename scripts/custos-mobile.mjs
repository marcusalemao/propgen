import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox'],
  defaultViewport:{width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true}});
const p = await b.newPage();
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('propgen_tour_v1','1'); } catch (e) {} });
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://127.0.0.1:8080/#custos',{waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,2400));
const d = await p.evaluate(()=>({
  overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  largura: document.documentElement.scrollWidth,
  kpis: document.querySelectorAll('#custos-box .card.flat').length,
}));
await p.screenshot({path:'shots/22-custos-mobile.png', fullPage:true});
console.log(JSON.stringify({...d, errs}));
await b.close();
