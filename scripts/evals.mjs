import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox'],
  defaultViewport:{width:1440,height:1100,deviceScaleFactor:2}});
const p = await b.newPage();
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('propgen_tour_v1','1'); } catch (e) {} });
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
await p.goto('http://127.0.0.1:8080/#admin',{waitUntil:'networkidle2'});
await wait(2600);
await p.click('#adm-tabs button[data-tab="evals"]');
await wait(600);
const antes = await p.evaluate(()=>({
  guardrails: document.querySelectorAll('#adm-evals .card:first-child svg').length,
  casos: document.querySelectorAll('#adm-evals tbody tr').length,
  acuracia: document.querySelector('#adm-evals .big')?.textContent.trim(),
}));
await p.screenshot({path:'shots/19-evals-antes.png', fullPage:true});
await p.click('#evals-run');
await wait(24000);
const depois = await p.evaluate(()=>({
  acuracia: document.querySelector('#adm-evals .big')?.textContent.trim(),
  passou: [...document.querySelectorAll('#adm-evals tbody tr')].filter(t=>t.innerText.toLowerCase().includes('passou')).length,
  falhou: [...document.querySelectorAll('#adm-evals tbody tr')].filter(t=>t.innerText.toLowerCase().includes('falhou')).length,
  botao: document.querySelector('#evals-run')?.textContent.trim(),
}));
await p.screenshot({path:'shots/20-evals-depois.png', fullPage:true});
console.log(JSON.stringify({...antes, ...depois, errs},null,1));
await b.close();
