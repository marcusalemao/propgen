import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox'],defaultViewport:{width:1440,height:980}});
const p = await b.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://127.0.0.1:8080/#painel',{waitUntil:'networkidle2'});
await new Promise(r=>setTimeout(r,2500));
const info = await p.evaluate(()=>{
  const r = (s)=>{const n=document.querySelector(s); return n?n.getBoundingClientRect():null;};
  return {
    bg: getComputedStyle(document.body).backgroundColor,
    chartPaths: document.querySelectorAll('#hero-chart path').length,
    donutArcs: document.querySelectorAll('#donut circle').length,
    kpis: document.querySelectorAll('#kpis .card').length,
    recentes: document.querySelectorAll('#recentes tr.row').length,
    overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    heroH: Math.round((r('#hero-chart')?.height)||0),
    sideW: Math.round((r('aside')?.width)||0),
    title: document.querySelector('#title')?.textContent,
    valor: document.querySelector('#hero-valor')?.textContent,
  };
});
console.log(JSON.stringify({...info, errs}, null, 1));
await b.close();
