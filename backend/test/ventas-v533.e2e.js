// V5.3.3 en el navegador: proyección de ventas para un negocio nuevo y uno en funcionamiento.
// Uso: node test/ventas-v533.e2e.js   (capturas en docs/capturas-v533/)
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('OMITIDA: Playwright no está instalado.'); process.exit(0); }
const { spawn } = require('child_process'), path = require('path'), fs = require('fs');
const PORT = 3999, URL = 'http://localhost:' + PORT, OUT = path.join(__dirname, '..', '..', 'docs', 'capturas-v533');
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0, srv = null;
const ok = (n, c, x) => { c ? pass++ : fail++; console.log((c ? 'PASA  ' : 'FALLA ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x).slice(0, 400) : '')) };

(async () => {
  srv = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT, SQLITE_PATH: ':memory:', NODE_ENV: 'development' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => srv.stdout.once('data', r));
  const browser = await chromium.launch(), errores = [];
  const nuevo = async (w, h, movil) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: movil, hasTouch: movil, deviceScaleFactor: 2 }); await ctx.route('**/*', r => (r.request().url().startsWith(URL) ? r.continue() : r.abort())); const p = await ctx.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => errores.push(e.message)); return p };
  const p = await nuevo(390, 844, true), T = sel => p.textContent(sel).then(t => t.replace(/\s+/g, ' ')), cf = k => `[data-cf="${k}"]`;
  const desborde = pg => pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const ir = k => p.evaluate(k => { ui.crear.max = 7; ui.crear.paso = k; render(); scrollTo(0, 0) }, k);
  const shot = (n, sel) => sel ? p.locator(sel).first().screenshot({ path: path.join(OUT, n + '.png') }) : p.screenshot({ path: path.join(OUT, n + '.png'), fullPage: true });
  await p.goto(URL); await p.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready); await p.click('[data-np=abrir]'); await p.click('[data-np=ejemplo]');
  await ir(9);

  /* ---- negocio nuevo ---- */
  ok('primera pregunta: ¿negocio nuevo o en funcionamiento?', /Voy a abrir un negocio nuevo/.test(await T('.np-modos')) && /Mi negocio ya está funcionando/.test(await T('.np-modos')));
  ok('negocio nuevo: distingue meta, ventas al abrir y capacidad', /Tu meta: las ventas de un mes normal/.test(await T('.crea')) && !!(await p.$(cf('evaluacion.est.inicioDia'))) && /No tiene que ser lo máximo que puedes producir \(132 platos al día\)/.test(await T('.crea')));
  ok('sin ventas al abrir escritas, muestra el supuesto en gris (60 % de la meta) para cambiarlo', await p.$eval(cf('evaluacion.est.inicioDia'), i => i.placeholder) === '39,6 (60 % de tu meta)');
  ok('la progresión es orientativa y lo dice', /Estimación orientativa, no garantía/.test(await T('.np-progr')) && /no como una promesa/.test(await T('.np-progr')) && (await p.$$('.np-prog i')).length === 12);
  await p.fill(cf('evaluacion.est.inicioDia'), '20'); await p.fill(cf('evaluacion.est.mesesArranque'), '6'); await p.click('.np-progr h4'); await p.waitForTimeout(400);
  ok('ventas al abrir 20 y meta en 6 meses: la progresión lo refleja (meta 66 en el mes 7)', /Empiezas con 20 platos al día y llegas a tu meta de 66 en el mes 7/.test(await T('.np-progr')));
  await p.selectOption(cf('evaluacion.est.curva'), 'crecimiento'); await p.fill(cf('evaluacion.est.crec'), '15'); await p.click('.np-progr h4'); await p.waitForTimeout(400);
  ok('crecimiento personalizado: 15 % al mes desde 20 → llega a la meta en el mes 10', await p.evaluate(() => NP.curvaVentas(ui.crear.cfg.evaluacion.est).mesMeta) === 10 && /llegas a tu meta de 66 en el mes 10/.test(await T('.np-progr')));
  await p.selectOption(cf('evaluacion.est.crecPeriodo'), 'semana'); await p.waitForTimeout(200);
  ok('crecimiento semanal: se convierte a mensual y la meta llega antes', await p.evaluate(() => NP.curvaVentas(ui.crear.cfg.evaluacion.est).mesMeta) < 10);
  await p.selectOption(cf('evaluacion.est.curva'), 'manual'); await p.waitForTimeout(200);
  ok('progresión editable mes a mes: 12 casillas precargadas con la curva anterior', (await p.$$('[data-cf^="evaluacion.est.manual."]')).length === 12 && await p.evaluate(() => Array.isArray(ui.crear.cfg.evaluacion.est.manual) && ui.crear.cfg.evaluacion.est.manual[0] === 20));
  for (const [i, v] of [[1, 25], [2, 28], [3, 32]]) await p.fill(cf(`evaluacion.est.manual.${i}`), String(v));
  await p.click('.np-progr h4'); await p.waitForTimeout(300);
  ok('al editar un mes, la evaluación usa ese valor (mes 2 = 25 platos al día)', await p.evaluate(() => { const e = EVA.evaluar(ui.crear.cfg); return Math.abs(e.esp.doce[1].u / e.dias - 25) < 1e-9 }));
  ok('comparación de escenarios: tu estimación, el doble de tiempo y quedarse en el inicio', await p.evaluate(() => document.querySelectorAll('.np-comp-t thead th').length === 4) && /Si tardas el doble en llegar a tu meta/.test(await T('.np-comp-t')) && /Si te quedas en tus ventas al abrir/.test(await T('.np-comp-t')));
  ok('la comparación muestra mes 1, caja más baja, ganancia del año, recuperación y conclusión', await T('.np-comp-t').then(t => ['Ventas del mes 1', 'Resultado del mes 1', 'Punto más bajo de tu caja', 'Ganancia del primer año', 'Recuperas lo invertido', 'Conclusión'].every(x => t.includes(x))));
  await shot('01-negocio-nuevo-progresion-movil');
  ok('sin desplazamiento horizontal (negocio nuevo)', (await desborde(p)) <= 0);

  /* ---- resultado con primer mes y evolución ---- */
  await ir(7); await p.waitForSelector('#np-evolucion');
  const evo = await p.evaluate(() => { const e = EVA.evaluar(ui.crear.cfg), t = document.getElementById('np-evolucion').textContent; return { m1: e.esp.doce[0], txt: t, barras: document.querySelectorAll('.np-evo-g span').length } });
  ok('resultado: «Tu primer mes y los siguientes» con ventas y resultado del mes 1 y 12 barras', /Tu primer mes y los siguientes/.test(evo.txt) && /Ventas del mes 1/.test(evo.txt) && evo.barras === 12);
  ok('las cifras del mes 1 son las de la proyección (no las del mes normal)', evo.txt.includes(new Intl.NumberFormat('es-BO', { maximumFractionDigits: 0 }).format(Math.round(Math.abs(evo.m1.ventas)))));
  await p.evaluate(() => { document.querySelector('[data-pid=evo-tabla]').open = true; document.querySelector('[data-pid=evo-comp]').open = true }); await p.waitForTimeout(400);
  ok('mes a mes: ventas, compras de ingredientes, resultado y caja', (await p.$$('[data-pid=evo-tabla] tbody tr')).length === 12 && /Compras de ingredientes/.test(await T('[data-pid=evo-tabla]')));
  ok('la comparación de escenarios también está en el resultado (se calcula al abrirla)', (await p.$$('[data-pid=evo-comp] .np-comp-t thead th')).length === 4);
  await shot('02-resultado-evolucion-movil', '#np-evolucion');

  /* ---- negocio en funcionamiento ---- */
  await ir(9); await p.check('[name=np-etapa][value=funcionando]', { force: true }); await p.waitForTimeout(200);
  ok('en funcionamiento: pide ventas actuales y registros, y no aplica curva de arranque', /Tus ventas actuales/.test(await T('.crea')) && !(await p.$(cf('evaluacion.est.inicioDia'))) && await p.evaluate(() => { const e = EVA.evaluar(ui.crear.cfg); return e.esp.doce.every(m => m.f === 1) }));
  await p.evaluate(() => { document.querySelector('[data-pid=ventas-registros]').open = true });
  for (const [i, v] of [[0, 1500], [1, 1650], [2, 1560]]) await p.fill(cf(`evaluacion.est.registros.${i}`), String(v));
  await p.click('.np-sec h3'); await p.waitForTimeout(300);
  ok('registros reales: calcula el promedio diario (1.570 platos al mes ÷ 26 días = 60,4)', /Promedio de 3 meses: 60,4 platos al día/.test(await T('[data-pid=ventas-registros]')));
  await p.click('[data-np=usarRegistros]'); await p.waitForTimeout(200);
  ok('«Usar este promedio» lo vuelve tus ventas actuales', await p.evaluate(() => { const x = ui.crear.cfg.evaluacion.est; return Math.abs(x.clientesDia * x.platosCliente - 1570 / 26) < .2 }));
  ok('la progresión dice que parte de lo actual, sin crecimiento', /Partimos de 60,\d platos al día, sin crecimiento/.test(await T('.np-progr')));
  ok('comparación para un negocio que ya funciona: ventas −10 % y −25 %', /Si tus ventas bajan 10 %/.test(await T('.np-comp-t')) && /Si bajan 25 %/.test(await T('.np-comp-t')));
  await p.fill(cf('evaluacion.est.crecFunc'), '3'); await p.click('.np-sec h3'); await p.waitForTimeout(300);
  ok('cambio mensual opcional del 3 %: compuesto y sin pasar la capacidad', await p.evaluate(() => { const e = EVA.evaluar(ui.crear.cfg); return Math.abs(e.esp.doce[2].f - 1.0609) < 1e-9 && e.esp.doce.every(m => m.u <= e.B.capMes + 1e-9) }));
  await shot('03-negocio-funcionando-movil');
  await ir(7); await p.waitForSelector('#np-evolucion');
  ok('resultado de un negocio en funcionamiento: «Ventas: desde hoy»', /Desde hoy/.test(await T('#np-evolucion')));
  ok('sin NaN ni «undefined» en las pantallas', !/NaN|undefined/.test(await T('.crea')));

  /* ---- escritorio ---- */
  const d = await nuevo(1280, 900, false); await d.goto(URL); await d.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready); await d.click('[data-np=abrir]'); await d.click('[data-np=ejemplo]');
  await d.evaluate(() => { ui.crear.max = 7; ui.crear.paso = 9; const x = EVA.asegurar(ui.crear.cfg).est; x.etapa = 'nuevo'; x.inicioDia = 20; x.mesesArranque = 6; render(); scrollTo(0, 0) });
  await d.screenshot({ path: path.join(OUT, '04-ventas-escritorio.png'), fullPage: true });
  await d.evaluate(() => { ui.crear.paso = 7; ui.crear.abiertos = { 'evo-comp': 1 }; render(); scrollTo(0, 0) }); await d.waitForTimeout(300);
  await d.locator('#np-evolucion').screenshot({ path: path.join(OUT, '05-evolucion-escritorio.png') });
  ok('escritorio: sin desplazamiento horizontal', (await desborde(d)) <= 0);
  ok('sin errores de JavaScript', errores.length === 0, errores.slice(0, 3));
  await browser.close(); srv.kill();
  console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FALLA (excepción) ' + e.message.split('\n').slice(0, 4).join(' | ')); if (srv) srv.kill(); process.exit(1) });
