import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox'],
  defaultViewport:{width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true}});
const p = await b.newPage();
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('propgen_tour_v1','1'); } catch (e) {} });
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://127.0.0.1:8080/',{waitUntil:'networkidle2'});
await p.evaluate(()=>localStorage.clear());
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,2600));
const info = await p.evaluate(()=>({
  overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
  tour: document.querySelector('#tour').classList.contains('on'),
  card: (()=>{const r=document.querySelector('#tour-card').getBoundingClientRect();return {l:Math.round(r.left),t:Math.round(r.top),r:Math.round(r.right),b:Math.round(r.bottom)}})(),
  navItens: document.querySelectorAll('nav a').length,
}));
await p.screenshot({path:'shots/12-tour-mobile.png',fullPage:false});
await p.click('#tour-next'); await new Promise(r=>setTimeout(r,700));
await p.screenshot({path:'shots/13-tour-mobile-lugares.png',fullPage:false});
const c2 = await p.evaluate(()=>{const r=document.querySelector('#tour-card').getBoundingClientRect();return {l:Math.round(r.left),t:Math.round(r.top),r:Math.round(r.right),b:Math.round(r.bottom)}});
console.log(JSON.stringify({...info, card2:c2, errs},null,1));
await b.close();
