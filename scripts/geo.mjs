import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox'],defaultViewport:{width:1440,height:1000}});
const p = await b.newPage();
await p.goto('http://127.0.0.1:8080/#painel',{waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,1700));
console.log(JSON.stringify(await p.evaluate(() => {
  const g = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect();
    return {l:Math.round(r.left), t:Math.round(r.top), r:Math.round(r.right), b:Math.round(r.bottom), w:Math.round(r.width)}; };
  return { card:g('#tour-card'), nav:g('#tour-card .nav'), dots:g('#tour-dots'), skip:g('#tour-skip'), prev:g('#tour-prev'), next:g('#tour-next') };
}), null, 1));
await b.close();
