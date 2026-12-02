import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox'],
  defaultViewport:{width:1440,height:1000,deviceScaleFactor:2}});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const p = await b.newPage();
await p.goto('http://127.0.0.1:8080/#painel',{waitUntil:'networkidle2'});
await wait(1700);
await p.screenshot({path:'shots/29-tour-rodape.png'});
// recorte do cartão para ver de perto
const r = await p.evaluate(()=>{const c=document.querySelector('#tour-card').getBoundingClientRect();
  return {x:Math.round(c.left)-8,y:Math.round(c.top)-8,width:Math.round(c.width)+16,height:Math.round(c.height)+16};});
await p.screenshot({path:'shots/30-tour-cartao.png', clip:r});
// último passo, o caso mais apertado ("Começar a usar")
for (let i = 1; i < 17; i++) { await p.click('#tour-next'); await wait(620); }
await wait(1200);
const r2 = await p.evaluate(()=>{const c=document.querySelector('#tour-card').getBoundingClientRect();
  return {x:Math.round(c.left)-8,y:Math.round(c.top)-8,width:Math.round(c.width)+16,height:Math.round(c.height)+16};});
await p.screenshot({path:'shots/31-tour-ultimo.png', clip:r2});
await b.close();
