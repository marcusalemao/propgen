import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox'],
  defaultViewport:{width:1440,height:980,deviceScaleFactor:2}});
const p = await b.newPage();
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('propgen_tour_v1','1'); } catch (e) {} });
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const bounds = () => p.evaluate(()=>{
  const c=document.querySelector('#tour-card').getBoundingClientRect();
  const h=document.querySelector('#tour-hole').getBoundingClientRect();
  return {card:{l:Math.round(c.left),t:Math.round(c.top),r:Math.round(c.right),b:Math.round(c.bottom)},
          hole:{l:Math.round(h.left),t:Math.round(h.top),w:Math.round(h.width),h:Math.round(h.height)},
          step:document.querySelector('#tour-step').textContent,
          title:document.querySelector('#tour-title').textContent,
          hash:location.hash, vw:innerWidth, vh:innerHeight};
});
await p.goto('http://127.0.0.1:8080/',{waitUntil:'networkidle2'});
await p.evaluate(()=>localStorage.clear());
await p.reload({waitUntil:'networkidle2'});
await wait(2200);
const s1 = await bounds();
await p.screenshot({path:'shots/07-tour-boasvindas.png',fullPage:false});
await p.click('#tour-next'); await wait(700);
const s2 = await bounds();
await p.screenshot({path:'shots/08-tour-lugares.png',fullPage:false});
await p.click('#tour-next'); await wait(700);
const s3 = await bounds();
await p.screenshot({path:'shots/09-tour-selos.png',fullPage:false});
await p.click('#tour-next'); await wait(600);
const s4 = await bounds();
await p.screenshot({path:'shots/10-tour-heroi.png',fullPage:false});
// vai até o fim
for (let i=0;i<5;i++){ await p.click('#tour-next'); await wait(500); }
const sLast = await bounds();
await p.screenshot({path:'shots/11-tour-auditoria.png',fullPage:false});
await p.click('#tour-next'); await wait(400);
const fim = await p.evaluate(()=>({aberto:document.querySelector('#tour').classList.contains('on'),
  flag:localStorage.getItem('propgen_tour_v1'), hash:location.hash}));
await p.click('#btn-tour'); await wait(500);
const reabriu = await p.evaluate(()=>document.querySelector('#tour').classList.contains('on'));
console.log(JSON.stringify({s1,s2,s3,s4,sLast,fim,reabriu,errs},null,1));
await b.close();
