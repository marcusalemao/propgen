import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox'],defaultViewport:{width:1440,height:980}});
const p = await b.newPage();   // sem marcar o tour: primeira visita de verdade
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://127.0.0.1:8080/#admin',{waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,1800));
const durante = await p.evaluate(()=>({hash:location.hash, tour:document.querySelector('#tour').classList.contains('on')}));
await p.click('#tour-skip');
await new Promise(r=>setTimeout(r,900));
const depois = await p.evaluate(()=>({hash:location.hash, titulo:document.querySelector('#title').textContent,
  tour:document.querySelector('#tour').classList.contains('on'), flag:localStorage.getItem('propgen_tour_v1')}));
console.log(JSON.stringify({durante, depois, errs},null,1));
await b.close();
