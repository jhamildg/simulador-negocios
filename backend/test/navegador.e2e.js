// Pruebas de integración en un navegador real: finanzas personales dentro del juego, en las tres modalidades,
// con guardado y carga a través del servidor. V5: calendario de 12 meses; el panel personal está en la pestaña Finanzas.
// Requiere Playwright (no es una dependencia del proyecto):
//   npm install --no-save playwright && npx playwright install chromium
//   node test/navegador.e2e.js
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('OMITIDA: Playwright no está instalado. Esta prueba no se ejecutó.'); process.exit(0); }
const abrirNegocio = async (p, biz) => { if (biz === 'comida') await p.click('[data-act=negocio][data-k=comida]'); else await p.evaluate(b => { ui.biz = b; ui.setup = {}; ui.info = true; ui.crear = null; render() }, biz) }; // Delivery y Venta en línea están «PRÓXIMAMENTE» en la portada; las pruebas siguen abriéndolas por código
const { spawn } = require('child_process');
const path = require('path');
const PORT = 3977, URL = 'http://localhost:' + PORT;
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : fail++; console.log((cond ? 'PASA  ' : 'FALLA ') + name); };
const eq = (a, b, t = 0.005) => Math.abs(a - b) < t;

(async () => {
  const srv = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(__dirname, '..', 'server.js')],
    { env: { ...process.env, PORT, SQLITE_PATH: ':memory:', DATABASE_URL: '', NODE_ENV: 'development', AUTH_RATE_LIMIT: '500' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => srv.stdout.once('data', r));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined }).catch(() => chromium.launch());
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  await ctx.route('**/*', r => (r.request().url().startsWith(URL) ? r.continue() : r.abort()));
  const page = await ctx.newPage(); const errores = [];
  page.on('pageerror', e => errores.push(e.message));
  const abrir = async () => { await page.goto(URL); await page.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready); };
  const st = () => page.evaluate(() => ({ cash: s.cash, saldo: s.pf.saldo, ahorro: s.pf.ahorro, mov: s.pf.mov.length, profit: met(s).profit, sales: met(s).sales, phase: s.phase, month: s.month, qi: s.qi }));
  const mover = async (tipo, importe, extra) => {
    if (!(await page.$('#pf-amt'))) { await page.click('[data-tab=fin]'); await page.waitForSelector('#pf-amt') }
    await page.fill('#pf-amt', String(importe));
    if (extra) await page.selectOption('#pf-cat', extra);
    await page.click(`[data-pf="${tipo}"]`);
  };
  const jugarHastaElFinal = async (retiroPorMes) => {
    await page.click('[data-tab=sim]');
    for (let i = 0; i < 600; i++) {
      const f = await page.evaluate(() => s && s.phase);
      if (!f || f === 'end') break;
      if (f === 'intro' && retiroPorMes) { const max = await page.evaluate(() => FinanzasPersonales.maximoRetiro(s)); if (max > 500) { await mover('retiro', 100); await page.click('[data-tab=sim]') } }
      if (f === 'dec') { await page.locator('.opt').nth(i % 3).click(); await page.waitForFunction(() => s && s.phase !== 'dec'); }
      else if (f === 'intro') await page.click('[data-act=go]');
      else if (f === 'res') await page.click('[data-act=next]');
      else if (f === 'month') await page.click('[data-act=month]');
    }
  };
  try {
    await abrir();
    ok('el módulo de finanzas personales se carga en la página', await page.evaluate(() => typeof FinanzasPersonales === 'object'));
    for (const biz of ['delivery', 'ecommerce', 'comida']) {
      await abrirNegocio(page, biz); await page.click('[data-act=start]'); await page.click('[data-act=go]');
      const a = await st();
      await mover('retiro', 1000);
      const b = await st();
      ok(`[${biz}] 1-2. el retiro baja la caja en 1.000 y sube el saldo personal en 1.000`, eq(b.cash, a.cash - 1000) && eq(b.saldo, a.saldo + 1000));
      ok(`[${biz}] 3. el retiro no cambia las ventas ni la utilidad proyectadas (salvo el interés que la caja dejaría de ganar: ≤ Bs 2,50)`, eq(b.sales, a.sales) && Math.abs(b.profit - a.profit) <= 1000 * .03 / 12 + .01);
      await mover('gasto', 700, 'Transporte');
      const c = await st();
      ok(`[${biz}] 4-5. el gasto baja el saldo personal a 300 y no toca la caja`, eq(c.saldo, b.saldo - 700) && eq(c.cash, b.cash));
      await mover('retiro', 999999999);
      const d = await st(), msg = await page.textContent('#pf-msg');
      ok(`[${biz}] 6. un retiro mayor que la caja muestra un aviso y no cambia nada`, /No puedes retirar más de lo que hay/.test(msg) && eq(d.cash, c.cash) && d.mov === c.mov);
      ok(`[${biz}] 9. los movimientos aparecen en el historial de la pantalla`, (await page.locator('.pfmov li').count()) === 2);
      // 3. Mismo mes con y sin retiro, con el mismo azar: el resultado del cierre solo difiere por el interés de la caja.
      const cmp = await page.evaluate(() => {
        const base = serialize(), seed = () => { let x = 12345; Math.random = () => (x = (x * 16807) % 2147483647) / 2147483647; };
        const orig = Math.random, run = withdraw => { s = restore(base); seed(); if (withdraw) FinanzasPersonales.retirar(s, 1000); s.qi = s.queue.length - 1; closeMonth(); const h = s.hist[s.hist.length - 1]; return { profit: h.profit, sales: h.sales, cash: s.cash, fin: h.finIng } };
        const conRetiro = run(true), sinRetiro = run(false); Math.random = orig; s = restore(base); s.phase = 'dec'; return { conRetiro, sinRetiro };
      });
      ok(`[${biz}] 3. al cerrar el mes, ventas iguales y resultado igual salvo el interés de la caja (${(cmp.sinRetiro.profit - cmp.conRetiro.profit).toFixed(2)})`, eq(cmp.conRetiro.sales, cmp.sinRetiro.sales) && Math.abs(cmp.sinRetiro.profit - cmp.conRetiro.profit - (cmp.sinRetiro.fin - cmp.conRetiro.fin) * (biz === 'comida' ? 1 : .75)) < .01);
      const diff = cmp.sinRetiro.cash - cmp.conRetiro.cash;
      ok(`[${biz}]    la caja al cierre difiere en el retiro más el interés perdido (diferencia ${diff.toFixed(2)})`, Math.abs(diff - 1000 - (cmp.sinRetiro.fin - cmp.conRetiro.fin)) < .01);
      await page.evaluate(() => render());
      await jugarHastaElFinal(true);
      const fin = await page.evaluate(() => ({ phase: s.phase, ok: FinanzasPersonales.verificar(s).ok, n: s.log.filter(x => !x.yr).length, bankrupt: !!s.bankrupt, res: finalResult(), bal: Math.abs(balance(s).dif) }));
      ok(`[${biz}] 10-12. la partida completa termina (${fin.res.final}) con ${fin.n} situaciones, finanzas personales cuadradas y balance cuadrado`, fin.phase === 'end' && fin.ok && (fin.n === 25 || fin.bankrupt) && fin.res.pf && fin.res.pf.recibido >= 1000 && fin.bal < .01);
      await page.click('[data-tab=sim]'); await page.click('[data-act=quit]');
    }
    // Persistencia con cuenta: guardar, recargar, continuar y terminar.
    await page.click('#acct [data-k=register]');
    await page.fill('#au-name', 'Prueba V5'); await page.fill('#au-username', 'pruebav5'); await page.fill('#au-email', 'pruebav5@ejemplo.test');
    await page.fill('#au-password', 'clave-segura-1'); await page.fill('#au-password2', 'clave-segura-1'); await page.click('#authform button[type=submit]');
    await page.waitForFunction(() => ACC.me);
    await page.click('[data-tab=inicio]'); await page.click('[data-act=negocio][data-k=comida]'); await page.click('[data-act=start]'); await page.click('[data-act=go]');
    await mover('retiro', 1000); await mover('gasto', 700, 'Alimentación'); await mover('ahorro', 100);
    await page.fill('#pf-budget', '1800'); await page.click('[data-pf=presupuesto]');
    await page.waitForFunction(() => !ACC.busy); await page.waitForTimeout(300);
    const antes = await page.evaluate(() => JSON.stringify({ cash: s.cash, pf: s.pf, inv: s.inv, month: s.month }));
    await abrir();
    await page.click('[data-pact=resume]'); await page.waitForFunction(() => s && s.pf);
    const despues = await page.evaluate(() => JSON.stringify({ cash: s.cash, pf: s.pf, inv: s.inv, month: s.month }));
    ok('8. al recargar y continuar, la caja, el inventario, los saldos, el presupuesto y el historial personal son idénticos', antes === despues);
    await abrir(); await page.click('[data-pact=resume]'); await page.waitForFunction(() => s && s.pf);
    ok('8. continuar dos veces no duplica movimientos', await page.evaluate(() => s.pf.mov.length === 4 && s.pf.saldo === 200 && s.pf.ahorro === 100 && s.pf.presupuestoMensual === 1800));
    await jugarHastaElFinal(false); await page.waitForFunction(() => !ACC.busy); await page.waitForTimeout(300);
    await page.waitForFunction(async () => { const g = (await (await fetch('/api/games')).json()).games[0]; return g && g.status === 'completada' }, null, { timeout: 15000 }).catch(() => {});
    const g = await page.evaluate(async () => (await (await fetch('/api/games')).json()).games[0]), esperado = await page.evaluate(() => s.pf.recibido); // el reparto de utilidades también pasa a dinero personal
    ok('8. la partida terminada guarda en el servidor el resumen personal y el mes alcanzado', g.status === 'completada' && g.result.pf && g.result.pf.recibido === esperado && esperado >= 1000 && g.result.pf.gastado === 700 && g.result.pf.ahorro === 100 && g.result.yearReached === 12);
    await page.locator('#acct [data-k=games]').click(); await page.locator('[data-pact=detail]').first().click(); await page.waitForSelector('.tl li');
    ok('9. "Ver partida" muestra las finanzas personales y los meses', (await page.innerText('#app')).includes('Retiros recibidos') && (await page.innerText('#app')).includes('Mes 12'));
    await page.setViewportSize({ width: 400, height: 800 });
    await page.click('[data-tab=inicio]'); await page.click('[data-act=negocio][data-k=comida]'); await page.click('[data-act=start]'); await page.click('[data-act=go]'); await page.click('[data-tab=fin]');
    ok('    en pantalla de teléfono la pestaña Finanzas (con "Mi dinero") no provoca desplazamiento horizontal', await page.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 0));
    ok('    sin errores de JavaScript en la página', errores.length === 0);
    if (errores.length) console.log(errores.slice(0, 5));
  } catch (e) { fail++; console.log('FALLA (excepción) ' + e.message.split('\n')[0]); }
  await browser.close(); srv.kill();
  console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`);
  process.exit(fail ? 1 : 0);
})();
