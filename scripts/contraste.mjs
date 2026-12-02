import puppeteer from 'puppeteer-core';
import fs from 'fs';
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox'],
  defaultViewport:{width:1440,height:980,deviceScaleFactor:1}});
const p = await b.newPage();
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('propgen_tour_v1','1'); } catch (e) {} });
await p.goto('http://127.0.0.1:8080/',{waitUntil:'networkidle2'});
await p.evaluate(()=>localStorage.clear());
await p.reload({waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,2400));
await p.screenshot({path:'/tmp/tour-contraste.png'});
const d = await p.evaluate(()=>{
  const card=document.querySelector('#tour-card').getBoundingClientRect();
  const g=(s,prop)=>getComputedStyle(document.querySelector(s))[prop];
  return {
    card:{l:card.left,t:card.top,w:card.width,h:card.height},
    title:g('#tour-title','color'), text:g('#tour-text','color'), step:g('#tour-step','color'),
    nextBg:getComputedStyle(document.querySelector('#tour-next')).backgroundImage,
    nextRect:(()=>{const r=document.querySelector('#tour-next').getBoundingClientRect();return {l:r.left,t:r.top,w:r.width,h:r.height}})(),
    skipColor:g('#tour-skip','color'),
    skipRect:(()=>{const r=document.querySelector('#tour-skip').getBoundingClientRect();return {l:r.left,t:r.top,w:r.width,h:r.height}})(),
    nextColor:getComputedStyle(document.querySelector('#tour-next')).color,
  };
});
fs.writeFileSync('/tmp/tour-contraste.json',JSON.stringify(d));
await b.close();
console.log('capturado');
