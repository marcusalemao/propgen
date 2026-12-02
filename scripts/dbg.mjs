import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox'],defaultViewport:{width:1440,height:980}});
const p = await b.newPage();
const logs=[]; p.on('pageerror',e=>logs.push('pageerror: '+e.message));
await p.goto('http://127.0.0.1:8080/#admin',{waitUntil:'networkidle2'});
for (const t of [300, 1200, 3000]) {
  await new Promise(r=>setTimeout(r,t));
  console.log(t, await p.evaluate(()=>location.hash + ' | titulo=' + document.querySelector('#title').textContent + ' | tour=' + document.querySelector('#tour').classList.contains('on')));
}
console.log(logs);
await b.close();
