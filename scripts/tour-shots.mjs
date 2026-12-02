import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox'],
  defaultViewport:{width:1440,height:1000,deviceScaleFactor:2}});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
for (const [alvo, nome] of [[11,'25-tour-custos'],[15,'26-tour-rag'],[17,'27-tour-evals']]) {
  const p = await b.newPage();
  await p.goto('http://127.0.0.1:8080/#painel',{waitUntil:'networkidle2'});
  await wait(1500);
  for (let i = 1; i < alvo; i++) { await p.click('#tour-next'); await wait(700); }
  await wait(1600);
  const st = await p.evaluate(()=>({n: tourIdx+1, t: document.querySelector('#tour-title').textContent,
    tab: [...document.querySelectorAll('#adm-tabs button')].find(b=>b.classList.contains('on'))?.textContent}));
  await p.screenshot({path:`shots/${nome}.png`});
  console.log(nome, JSON.stringify(st));
  await p.close();
}
await b.close();
