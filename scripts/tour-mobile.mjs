import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox'],
  defaultViewport:{width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true}});
const p = await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
await p.goto('http://127.0.0.1:8080/#painel',{waitUntil:'networkidle2'});
await wait(1600);
const total = await p.evaluate(()=>TOUR.length);
const fora = [];
for (let i = 0; i < total; i++) {
  await wait(900);
  const st = await p.evaluate(()=>{
    const c = document.querySelector('#tour-card').getBoundingClientRect();
    return {n: tourIdx+1, t: document.querySelector('#tour-title').textContent.slice(0,26),
      dentro: c.left >= -1 && c.top >= -1 && c.right <= innerWidth + 1 && c.bottom <= innerHeight + 1,
      l: Math.round(c.left), r: Math.round(c.right), vw: innerWidth};
  });
  if (!st.dentro) fora.push(st);
  if (i < total - 1) await p.tap('#tour-next');
}
await p.screenshot({path:'shots/24-tour-mobile.png'});
console.log(JSON.stringify({total, fora, errs}));
await b.close();
