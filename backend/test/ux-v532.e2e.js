// V5.3.2 · recorrido de un emprendedor sin conocimientos: inicio, orden de pasos, marcador en vivo, gastos, resultado y acciones.
// Uso: node test/ux-v532.e2e.js   (capturas en docs/capturas-v532/)
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('OMITIDA: Playwright no está instalado.'); process.exit(0); }
const { spawn } = require('child_process'), path = require('path'), fs = require('fs');
const PORT = 3998, URL = 'http://localhost:' + PORT, OUT = path.join(__dirname, '..', '..', 'docs', 'capturas-v532');
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0, srv = null;
const ok = (n, c, x) => { c ? pass++ : fail++; console.log((c ? 'PASA  ' : 'FALLA ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x).slice(0, 400) : '')) };

(async () => {
  srv = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT, SQLITE_PATH: ':memory:', NODE_ENV: 'development' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => srv.stdout.once('data', r));
  const browser = await chromium.launch(), errores = [];
  const nuevo = async (w, h, movil) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: movil, hasTouch: movil, deviceScaleFactor: 2 }); await ctx.route('**/*', r => (r.request().url().startsWith(URL) ? r.continue() : r.abort())); const p = await ctx.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => errores.push(e.message)); return p };
  const p = await nuevo(390, 844, true), T = sel => p.textContent(sel).then(t => t.replace(/\s+/g, ' '));
  const desborde = pg => pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const paso = () => p.evaluate(() => ui.crear && ui.crear.paso);
  const sig = async () => { await p.click('.np-nav [data-np=sig]'); await p.waitForTimeout(120) };
  const shot = n => p.screenshot({ path: path.join(OUT, n + '.png') });
  await p.goto(URL); await p.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready);

  /* ---- portada ---- */
  ok('portada: «Crea tu propio negocio» es lo primero y promete invertir, ganar y trámites', await p.evaluate(() => document.querySelector('.pick').dataset.np === 'abrir') && /cuánto necesitas invertir, cuánto podrías ganar y qué trámites/.test(await T('.pick')));
  await p.click('[data-np=abrir]');
  ok('inicio del asistente: explica qué obtendrás y ofrece dos caminos claros', /¿Te conviene abrir tu negocio de comida\?/.test(await T('.np-start')) && (await p.$$('.np-start-l li')).length === 4 && (await p.$$('.np-start-b')).length === 2);
  ok('durante el asistente se oculta la barra inferior de la aplicación', await p.evaluate(() => getComputedStyle(document.querySelector('.bnav')).display === 'none'));
  await shot('01-inicio-asistente-movil');

  /* ---- recorrido de un emprendedor que empieza con su propio negocio ---- */
  await p.click('[data-np=blanco]');
  ok('primer paso corto: solo tipo de comida, nombre y ubicación (lo demás es opcional y está plegado)', await p.evaluate(() => { const v = [...document.querySelectorAll('.crea input,.crea select,.crea textarea')].filter(e => e.checkVisibility() && !e.closest('.np-alq')).map(e => e.dataset.cf).filter(Boolean); return v.includes('identidad.tipo') && v.includes('identidad.empresa') && !v.includes('identidad.dueno') && !v.includes('identidad.descripcion') }));
  ok('el progreso dice «Paso 1 de 8» y muestra el nombre de cada paso', /Paso 1 de 8/.test(await T('.crea-h')) && (await p.$$eval('.np-pasos li span', x => x.map(e => e.textContent))).join('|') === 'Tu negocio|Ingredientes|Menú y precios|Tus ventas|Personal y gastos|Dinero para empezar|¿Te conviene?|Trámites');
  await p.selectOption('[data-cf="identidad.tipo"]', 'almuerzos'); await p.waitForTimeout(150);
  await p.click('[data-np=cargarSug]').catch(() => {}); await p.fill('[data-cf="identidad.empresa"]', 'Almuerzos Doña Ana');
  await shot('02-paso1-tu-negocio-movil');
  await sig(); ok('pasa a Ingredientes', (await paso()) === 1);
  ok('los ingredientes sugeridos se ven como lista compacta (precio y frecuencia)', (await p.$$('.np-item')).length >= 5 && await p.evaluate(() => [...document.querySelectorAll('.np-item')].every(d => !d.open)));
  await sig(); ok('pasa a Menú y precios', (await paso()) === 2);
  ok('el resumen del menú es una tabla corta: vendes a, te cuesta, te queda', /Lo vendes a\s*Te cuesta\s*Te queda/.test(await T('.np-menu-t thead')));
  await sig(); ok('después del menú pregunta las ventas, antes de los gastos', (await paso()) === 9 && /Paso 4 de 8/.test(await T('.crea-h')));
  ok('primero pregunta si el negocio es nuevo o ya funciona (nuevo por defecto)', (await p.$$('[name=np-etapa]')).length === 2 && await p.evaluate(() => document.querySelector('[name=np-etapa][value=nuevo]').checked));
  await p.fill('[data-cf="evaluacion.est.clientesDia"]', '45'); await p.fill('[data-cf="evaluacion.est.platosCliente"]', '1'); await p.fill('[data-cf="evaluacion.est.diasMes"]', '26'); await p.waitForTimeout(150);
  ok('al escribir las ventas ve platos al día y ventas del mes', /Tu meta: platos al día\s*45/.test(await T('#np-live')) && /Ventas de un mes normal/.test(await T('#np-live')));
  await shot('03-paso-ventas-movil');
  await sig(); ok('pasa a Personal y gastos', (await paso()) === 3);
  ok('gastos: 4 principales a la vista (alquiler, luz, agua, gas) y el resto plegado con su total', await p.evaluate(() => { const v = [...document.querySelectorAll('[data-cf^="gastos."]')].filter(e => e.checkVisibility()).map(e => e.dataset.cf); return v.join() === 'gastos.alquiler,gastos.luz,gastos.agua,gastos.gas' }) && /Otros gastos/.test(await T('[data-pid=gastos-otros] summary')));
  ok('muestra el total de gastos fijos del mes en grande', /Tus gastos fijos al mes\s*Bs/.test(await T('.np-total')));
  await p.fill('[data-cf="gastos.alquiler"]', '1500'); await p.fill('[data-cf="gastos.luz"]', '200'); await p.fill('[data-cf="gastos.gas"]', '250');
  await sig(); ok('pasa a Dinero para empezar', (await paso()) === 4);
  await p.fill('[data-cf="presupuesto.capital"]', '15000'); await p.fill('[data-cf="presupuesto.equipos"]', '6000'); await p.waitForTimeout(150);
  ok('el marcador en vivo aparece cuando hay datos suficientes y coincide con la evaluación', await p.evaluate(() => { const e = EVA.evaluar(ui.crear.cfg), m = document.querySelector('.np-marc'); return e.ok && !!m && m.textContent.includes(EVU.veredicto(e).t) && m.textContent.includes(new Intl.NumberFormat('es-BO', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(Math.abs(e.esp.normal.ganancia))) }));
  await shot('04-paso-dinero-marcador-movil');
  ok('el botón de este paso dice qué viene: «Ver si me conviene»', /Ver si me conviene/.test(await T('.np-nav')));
  await sig(); ok('llega al resultado sin pasar por «Situación inicial» ni «Revisión»', (await paso()) === 7);
  const visitados = await p.evaluate(() => ui.crear.max); ok('el recorrido completo hasta el resultado son 7 pasos', visitados === 6, visitados);
  ok('el resultado empieza con la conclusión, cuatro cifras y «Lo que puedes hacer ahora» (si hay algo que mejorar)', await p.evaluate(() => { const e = EVA.evaluar(ui.crear.cfg); return !!document.getElementById('np-veredicto') && document.querySelectorAll('#np-veredicto .np-kpis > div').length === 4 && (e.clase === 'viable' || !!document.getElementById('np-acciones')) }));
  const acc = await p.evaluate(() => { const e = EVA.evaluar(ui.crear.cfg), R = e.rec.filter(r => r.p <= 3).slice(0, 3); return { n: document.querySelectorAll('#np-acciones li').length, esp: R.length, txt: document.getElementById('np-acciones') ? document.getElementById('np-acciones').textContent : '', acc: R.map(r => r.accion) } });
  ok('cada acción es la de la evaluación (con su monto) y su resultado calculado', acc.n === acc.esp && acc.acc.every(a => acc.txt.includes(a)), acc);
  ok('la práctica de 12 meses está separada del resultado (plegada)', await p.evaluate(() => !!document.querySelector('[data-pid=ev-practica]') && !document.querySelector('[data-pid=ev-practica]').open));
  await shot('05-resultado-movil'); await p.screenshot({ path: path.join(OUT, '05b-resultado-completo-movil.png'), fullPage: true });
  ok('sin desplazamiento horizontal en el recorrido', (await desborde(p)) <= 0);
  await p.click('[data-np=ir][data-k="3"]'); await p.waitForTimeout(100);
  ok('al volver a un paso, el marcador sigue a la vista y lleva al resultado', !!(await p.$('.np-marc')));
  await p.fill('[data-cf="gastos.alquiler"]', '6000'); await p.waitForTimeout(200);
  ok('el marcador se actualiza en vivo al cambiar un gasto', await p.evaluate(() => { const e = EVA.evaluar(ui.crear.cfg); return document.querySelector('.np-marc').textContent.includes(EVU.veredicto(e).t) }));
  await p.fill('[data-cf="gastos.alquiler"]', '1500'); await p.waitForTimeout(150);
  await p.click('.np-marc'); ok('tocar el marcador abre el resultado', (await paso()) === 7);
  await sig(); ok('del resultado pasa a Trámites', (await paso()) === 8);
  await p.click('.np-nav [data-np=crear]'); await p.waitForSelector('.modal [data-np-esc]');
  ok('practicar 12 meses: explica que es un juego y pide la situación inicial ahí', /Es un juego de práctica/.test(await T('.modal')) && /No crea ningún negocio real/.test(await T('.modal')) && await p.evaluate(() => document.querySelector('.modal [data-np-esc]').value === 'nuevo'));
  await shot('06-practica-modal-movil');
  await p.selectOption('.modal [data-np-esc]', 'consolidado'); await p.waitForTimeout(100);
  ok('cambiar la situación en la ventana actualiza la configuración y la evaluación mostrada', await p.evaluate(() => ui.crear.cfg.escenario === 'consolidado') && /Tu evaluación:/.test(await T('.modal')));
  await p.selectOption('.modal [data-np-esc]', 'nuevo'); await p.click('.modal [data-act=close]');

  /* ---- ejemplo ---- */
  await p.evaluate(() => { ui.crear.elegir = true; render() }); await p.click('[data-np=ejemplo]');
  ok('con el ejemplo, cada paso avisa que los datos son ilustrativos y ofrece empezar con el negocio propio', /Ejemplo con datos ilustrativos/.test(await T('.crea-h')) && !!(await p.$('[data-np=propioDesdeEjemplo]')));
  await p.click('[data-np=propioDesdeEjemplo]');
  ok('«Empezar con mi negocio» deja el asistente en blanco en el paso 1', await p.evaluate(() => ui.crear.paso === 0 && !ui.crear.ejemplo && ui.crear.cfg.insumos.length === 0 && ui.crear.cfg.identidad.empresa === ''));

  /* ---- cálculos sin cambios ---- */
  const calc = await p.evaluate(() => { const k = NP.ejemplo(); Object.assign(EVA.asegurar(k).est, { clientesDia: 60, platosCliente: 1.1, diasMes: 26, arranque: 60, mesesArranque: 3, retiro: 2000 }); const e = EVA.evaluar(k); return { g: Math.round(e.esp.normal.ganancia), pe: +e.esp.peDia.toFixed(1), roiN: +(e.roiSep.negocio.v * 100).toFixed(1), roiD: +(e.roiSep.dueno.v * 100).toFixed(1), ct: Math.round(e.capitalTrabajo.min), clase: e.clase } });
  ok('el ejemplo da las mismas cifras de siempre (ganancia Bs 2.118, equilibrio 51,9, ROI 90,5 % / 58,3 %, capital de trabajo Bs 8.517, «ajustes»)', calc.g === 2118 && calc.pe === 51.9 && calc.roiN === 90.5 && calc.roiD === 58.3 && calc.ct === 8517 && calc.clase === 'ajustes', calc);

  /* ---- escritorio ---- */
  const d = await nuevo(1280, 900, false); await d.goto(URL); await d.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready);
  await d.screenshot({ path: path.join(OUT, '07-portada-escritorio.png') });
  await d.click('[data-np=abrir]'); await d.screenshot({ path: path.join(OUT, '08-inicio-asistente-escritorio.png') });
  await d.click('[data-np=ejemplo]'); await d.evaluate(() => { ui.crear.max = 7; ui.crear.paso = 3; render() }); await d.screenshot({ path: path.join(OUT, '09-gastos-marcador-escritorio.png') });
  await d.evaluate(() => { ui.crear.paso = 7; render(); scrollTo(0, 0) }); await d.screenshot({ path: path.join(OUT, '10-resultado-escritorio.png') });
  ok('escritorio: sin desplazamiento horizontal', (await desborde(d)) <= 0);
  ok('sin errores de JavaScript', errores.length === 0, errores.slice(0, 3));
  await browser.close(); srv.kill();
  console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FALLA (excepción) ' + e.message.split('\n').slice(0, 4).join(' | ')); if (srv) srv.kill(); process.exit(1) });
