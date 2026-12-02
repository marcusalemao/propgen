// Captura as seis telas do PropGen e reporta erros de console.
// uso: node scripts/shots.mjs [base]
import puppeteer from 'puppeteer-core';
import { mkdir } from 'node:fs/promises';

const BASE = process.argv[2] || 'http://127.0.0.1:8080';
const OUT = 'shots';
await mkdir(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
  defaultViewport: { width: 1440, height: 980, deviceScaleFactor: 2 },
});
const page = await browser.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

const go = async (hash) => {
  await page.goto(`${BASE}/#${hash}`, { waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 900));
};
const shot = async (name, full = true) => {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
  console.log('shot', name);
};

// 01 painel
await go('painel');
const kpi = await page.$eval('#kpis', (n) => n.innerText.replace(/\s+/g, ' ').slice(0, 120));
await shot('01-painel');

// 02 caso (clica em analisar)
await go('caso');
await page.click('#btn-caso');
await page.waitForFunction(() => document.querySelector('#caso-out').innerText.length > 60, { timeout: 45000 });
await new Promise((r) => setTimeout(r, 500));
const casoTxt = await page.$eval('#caso-out', (n) => n.innerText.replace(/\s+/g, ' ').slice(0, 220));
await shot('02-caso');

// 03 proposta
await go('proposta');
await page.click('#btn-proposta');
await page.waitForFunction(() => document.querySelector('#proposta-out').innerText.includes('Status'), { timeout: 20000 });
await new Promise((r) => setTimeout(r, 400));
const propTxt = await page.$eval('#proposta-out', (n) => n.innerText.replace(/\s+/g, ' ').slice(0, 160));
await shot('03-proposta');

// 04 fila
await go('fila');
await page.waitForFunction(() => document.querySelectorAll('#fila-out tr.row').length > 3, { timeout: 20000 });
const filaRows = await page.$$eval('#fila-out tr.row', (n) => n.length);
await shot('04-fila');

// 05 aprovacao (gestor levando 403)
await go('aprovacao');
await page.waitForFunction(() => document.querySelectorAll('#a-proposta option').length > 0, { timeout: 20000 });
await page.select('#a-papel', 'gestor');
await page.click('#btn-aprovacao');
await page.waitForFunction(() => /Alçada|Registrado/.test(document.querySelector('#aprovacao-out').innerText), { timeout: 20000 });
const aprovTxt = await page.$eval('#aprovacao-out', (n) => n.innerText.replace(/\s+/g, ' ').slice(0, 160));
await shot('05-aprovacao');

// 06 auditoria
await go('auditoria');
await page.waitForFunction(() => document.querySelectorAll('#au-proposta option').length > 0, { timeout: 20000 });
// escolhe uma proposta que já passou por gente, para a trilha ter mais de um evento
const ricas = await page.$$eval('#au-proposta option', (os) => os.map((o) => o.value));
let melhor = null, melhorN = 0;
for (const id of ricas.slice(0, 40)) {
  await page.select('#au-proposta', id);
  await page.click('#btn-auditoria');
  await new Promise((r) => setTimeout(r, 600));
  const n = await page.$$eval('#auditoria-out .ev', (e) => e.length).catch(() => 0);
  if (n > melhorN) { melhorN = n; melhor = id; }
  if (n >= 3) break;
}
if (melhor && melhorN < 3) {
  await page.select('#au-proposta', melhor);
  await page.click('#btn-auditoria');
  await new Promise((r) => setTimeout(r, 800));
}
await page.waitForFunction(() => document.querySelectorAll('#auditoria-out .ev').length > 0, { timeout: 20000 });
const evs = await page.$$eval('#auditoria-out .ev', (n) => n.length);
await shot('06-auditoria');

console.log(JSON.stringify({ kpi, caso: casoTxt, proposta: propTxt, filaRows, aprovacao: aprovTxt, eventos: evs, errors }, null, 2));
await browser.close();
