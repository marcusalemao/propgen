import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox'],
  defaultViewport:{width:1440,height:1000,deviceScaleFactor:2}});
const p = await b.newPage();
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
await p.goto('http://127.0.0.1:8080/#painel',{waitUntil:'networkidle2'});
await wait(1600);
const medir = () => p.evaluate(() => {
  const card = document.querySelector('#tour-card');
  const cs = getComputedStyle(card);
  const r = card.getBoundingClientRect();
  const dentro = r.left + parseFloat(cs.paddingLeft), dentroDir = r.right - parseFloat(cs.paddingRight);
  const itens = ['#tour-skip','#tour-prev','#tour-next'].map(s => {
    const el = document.querySelector(s); const b = el.getBoundingClientRect();
    return { id: s, dir: Math.round(b.right), sobra: Math.round(b.right - dentroDir) };
  });
  const nav = document.querySelector('#tour-card .nav');
  return { cardDir: Math.round(dentroDir), navLargura: Math.round(nav.scrollWidth), navCaixa: Math.round(nav.clientWidth),
    itens, dots: document.querySelectorAll('#tour-dots span').length,
    transborda: nav.scrollWidth > nav.clientWidth + 1 };
});
console.log('passo 1 :', JSON.stringify(await medir()));
for (let i = 1; i < 17; i++) { await p.click('#tour-next'); await wait(650); }
await wait(900);
console.log('passo 17:', JSON.stringify(await medir()));
await p.screenshot({path:'shots/28-tour-antes.png'});
await b.close();
