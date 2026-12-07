// V5.3 en el navegador: ubicación y alquileres, modalidades A/B, frecuencia por insumo, unidades y plan de compras.
// Uso: node test/compras-ubicacion.e2e.js   (capturas en docs/capturas-v53/)
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('OMITIDA: Playwright no está instalado. Esta prueba no se ejecutó.'); process.exit(0); }
const { spawn } = require('child_process'), path = require('path'), fs = require('fs');
const PORT = 3996, URL = 'http://localhost:' + PORT, OUT = path.join(__dirname, '..', '..', 'docs', 'capturas-v53');
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0, srv = null;
const ok = (name, cond, extra) => { cond ? pass++ : fail++; console.log((cond ? 'PASA  ' : 'FALLA ') + name + (!cond && extra !== undefined ? '  → ' + JSON.stringify(extra).slice(0, 400) : '')); };

(async () => {
  srv = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT, SQLITE_PATH: ':memory:', NODE_ENV: 'development' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => srv.stdout.once('data', r));
  const browser = await chromium.launch();
  const nuevo = async (w, h, movil) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: movil, hasTouch: movil, deviceScaleFactor: 2 }); await ctx.route('**/*', r => (r.request().url().startsWith(URL) ? r.continue() : r.abort())); const p = await ctx.newPage(); p.setDefaultTimeout(15000); return p };
  const p = await nuevo(390, 844, true), errores = []; p.on('pageerror', e => errores.push(e.message));
  const foto = async (pg, n, sel) => { await pg.evaluate(() => { const b = document.getElementById('toasts'); if (b) b.innerHTML = '' }); if (sel) { const el = await pg.$(sel); if (el) return el.screenshot({ path: path.join(OUT, n + '.png') }) } return pg.screenshot({ path: path.join(OUT, n + '.png'), fullPage: true }) };
  const desborde = pg => pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const ir = (pg, k) => pg.evaluate(k => { ui.crear.max = Math.max(ui.crear.max, k); ui.crear.paso = k; render() }, k);
  const cf = k => `[data-cf="${k}"]`, T = sel => p.textContent(sel).then(t => t.replace(/\s+/g, ' '));
  const abrir = async pg => { await pg.goto(URL); await pg.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready); await pg.click('[data-np=abrir]'); await pg.click('[data-np=ejemplo]') };

  /* ---- ubicación y alquileres ---- */
  await abrir(p);
  ok('el primer paso pregunta la ubicación: departamento, ciudad, zona, distrito, barrio, ubicación precisa y tipo de local', await p.evaluate(() => ['depto', 'ciudad', 'zona', 'distrito', 'barrio', 'precisa', 'tipoLocal', 'm2', 'presupuesto'].every(k => document.querySelector(`[data-cf="ubicacion.${k}"]`))));
  ok('tipos de local: puesto de mercado, local comercial, restaurante, espacio compartido y otro', await p.$$eval(cf('ubicacion.tipoLocal') + ' option', o => o.map(x => x.value).join()) === 'puesto,local,restaurante,compartido,otro');
  await p.selectOption(cf('ubicacion.zona'), 'centro'); await p.fill(cf('ubicacion.m2'), '60'); await p.fill(cf('ubicacion.presupuesto'), '3000'); await p.fill(cf('ubicacion.barrio'), 'Casco Viejo'); await p.click('.np-ubic h3'); await p.waitForTimeout(450);
  const zonas = await p.$$eval('.np-zonas tbody tr', r => r.map(x => x.innerText.replace(/\s+/g, ' ')));
  ok('compara las 12 zonas con rango mínimo – mediano – máximo y número de anuncios', zonas.length === 12 && /Centro/.test(zonas[0]) && /\d+ .*en Bs/.test(zonas[0]) && /Bs [\d.]+ – Bs [\d.]+ – Bs [\d.]+/.test(zonas[0]), zonas[0]);
  ok('Plan Tres Mil, Villa Primero de Mayo, Pampa de la Isla y Los Lotes aparecen «sin datos», sin monto inventado', zonas.filter(z => /Plan Tres Mil|Villa Primero|Pampa de la Isla|Los Lotes/.test(z)).every(z => /Sin datos suficientes/.test(z) && /sin datos/.test(z)));
  ok('con presupuesto, indica en qué zonas alcanza', /¿Te alcanza\?/.test(await T('.np-zonas thead')) && zonas.some(z => /✓ Sí|Justo|✗ No/.test(z)));
  ok('la zona elegida muestra el detalle con sus anuncios, fecha, fuente y enlace', await p.evaluate(() => { const a = [...document.querySelectorAll('.np-zona table a')]; return a.length >= 5 && a.every(x => /^https:\/\/(www\.infocasas\.com\.bo|mobiliario\.app)\//.test(x.href)) && /17\/06\/2025/.test(document.querySelector('.np-zona').textContent) }));
  ok('explica los costos de entrada (garantía, comisión, mes adelantado)', /garantía/.test(await T('.np-zona')) && /comisión/.test(await T('.np-zona')) && /no se suma dos veces/.test(await T('.np-zona')));
  ok('la recomendación da ventajas, desventajas o riesgos y separa el alquiler del precio de venta', /Riesgos:/.test(await T('.np-recz')) && /no indica cuánto pueden pagar tus clientes/.test(await T('.np-recz')) && /No se usan niveles de demanda/.test(await T('.np-recz')));
  ok('declara fuentes, fecha de consulta y falta de datos', /InfoCasas/.test(await T('.np-fuentes')) && /17\/11\/2026/.test(await T('.np-alq')) && /no se encontraron anuncios comparables/i.test(await T('.np-fuentes')));
  ok('sin desplazamiento horizontal en el celular (paso 1)', (await desborde(p)) <= 0, await desborde(p));
  await foto(p, '01-ubicacion-alquileres-movil');
  const med = await p.$eval('[data-nx=usarAlq]', b => +b.dataset.v); await p.click('[data-nx=usarAlq]');
  ok('«Usar como mi alquiler» lleva la mediana al gasto mensual del negocio (decisión del usuario)', await p.evaluate(m => ui.crear.cfg.gastos.alquiler === m && m > 0, med));
  ok('la zona y el barrio pasan a la descripción de la ubicación del negocio', await p.evaluate(() => /Casco Viejo/.test(ui.crear.cfg.identidad.zona) && /Centro/.test(ui.crear.cfg.identidad.zona)));
  const c0 = await p.evaluate(() => NP.calcular(ui.crear.cfg).caja0); await p.click('[data-nx=usarIngreso]');
  ok('garantía y comisión se suman a la inversión inicial y bajan la caja al empezar', await p.evaluate(c0 => { const c = NP.calcular(ui.crear.cfg); return c.local === 2 * ui.crear.cfg.gastos.alquiler && Math.abs(c0 - c.caja0 - c.local) < .01 }, c0));
  await p.selectOption(cf('ubicacion.tc'), '11.67');
  ok('con el tipo de cambio oficial, los anuncios en dólares suben y los publicados en Bs no', await p.$eval('[data-nx=usarAlq]', b => +b.dataset.v) > med);
  await p.selectOption(cf('ubicacion.tc'), '6.96');
  await p.selectOption(cf('ubicacion.zona'), 'plan3000');
  ok('zona sin anuncios: lo dice y no estima', /sin datos suficientes/i.test(await T('.np-alq .np-msg')) && !(await p.$('[data-nx=usarAlq]')));
  await p.selectOption(cf('ubicacion.tipoLocal'), 'puesto');
  ok('puesto de mercado: informa que no hay anuncios publicados y no estima', /Puestos de mercado: sin anuncios publicados/.test(await T('.np-ubic')));
  await p.selectOption(cf('ubicacion.depto'), 'La Paz'); await p.fill(cf('ubicacion.ciudad'), 'El Alto'); await p.click('.np-ubic h3'); await p.waitForTimeout(450);
  ok('otra ciudad: avisa que no hay base de alquileres', /Sin base de alquileres para El Alto/.test(await T('.np-ubic')));
  await p.selectOption(cf('ubicacion.depto'), 'Santa Cruz'); await p.fill(cf('ubicacion.ciudad'), 'Santa Cruz de la Sierra'); await p.selectOption(cf('ubicacion.tipoLocal'), 'local'); await p.selectOption(cf('ubicacion.zona'), 'equipetrol');

  /* ---- insumos: modalidad A, unidades, frecuencias ---- */
  await p.click('.np-nav [data-np=sig]');
  ok('el paso 2 ofrece las dos modalidades (A por plato, B compra general)', await p.evaluate(() => document.querySelectorAll('.np-modo').length === 2 && ui.crear.paso === 1 && document.querySelector('.np-modo.on input').value === 'receta'));
  ok('cada insumo tiene su propia frecuencia con las 7 opciones', await p.$$eval(cf('insumos.0.frec') + ' option', o => o.map(x => x.value).join()) === ',diaria,2d,3d,semanal,quincenal,mensual,pers');
  const idx = await p.evaluate(() => { const I = ui.crear.cfg.insumos, f = n => I.findIndex(x => new RegExp(n).test(x.n)); return { carne: f('Carne'), papa: f('Papa'), aceite: f('Aceite'), pan: f('Pan'), envase: f('Envase') } });
  const antes = await p.evaluate(() => NP.calcular(ui.crear.cfg).productos.map(x => x.costo));
  const abrirTodo = () => p.evaluate(() => { ui.crear.abiertos = {}; ui.crear.cfg.insumos.forEach(x => { ui.crear.abiertos[x.id] = 1; ui.crear.abiertos['mas-' + x.id] = 1 }); ui.crear.cfg.menu.forEach(x => ui.crear.abiertos[x.id] = 1); render() }); await abrirTodo();
  await p.selectOption(cf(`insumos.${idx.carne}.frec`), 'diaria'); await p.selectOption(cf(`insumos.${idx.pan}.frec`), 'diaria'); await p.selectOption(cf(`insumos.${idx.papa}.frec`), 'semanal'); await p.selectOption(cf(`insumos.${idx.aceite}.frec`), 'quincenal'); await p.selectOption(cf(`insumos.${idx.envase}.frec`), 'mensual');
  ok('cambiar frecuencias no cambia el costo de ningún plato', await p.evaluate(a => NP.calcular(ui.crear.cfg).productos.every((x, i) => Math.abs(x.costo - a[i]) < 1e-9), antes));
  // papa: de kg a arroba (Bs 5 el kg = Bs 62,50 la arroba de 12,5 kg) → mismo costo por plato
  await p.evaluate(i => { document.querySelector(`details[data-pid="${ui.crear.cfg.insumos[i].id}"]`).open = true }, idx.papa);
  await p.selectOption(`[data-un="${idx.papa}"]`, 'arroba'); await p.evaluate(i => { ui.crear.abiertos['mas-' + ui.crear.cfg.insumos[i].id] = 1; ui.crear.abiertos[ui.crear.cfg.insumos[i].id] = 1; render() }, idx.papa); await p.fill(cf(`insumos.${idx.papa}.costo`), '62.5'); await p.fill(cf(`insumos.${idx.papa}.cantidad`), '4'); await p.click('.np-plan h3'); await p.waitForTimeout(450);
  await p.evaluate(i => ui.crear.cfg.menu.forEach(m => m.receta.forEach(r => { if (r.ins === ui.crear.cfg.insumos[i].id) r.u = 'kg' })), idx.papa); await ir(p, 1);
  ok('papa comprada por arroba y receta en kg: el costo de los platos es el mismo que comprándola por kg', await p.evaluate(a => NP.calcular(ui.crear.cfg).productos.every((x, i) => Math.abs(x.costo - a[i]) < 1e-9), antes));
  ok('el insumo muestra su precio equivalente por kg y por g', /Bs 5,00 por kg/.test(await p.evaluate(i => document.querySelector(`details[data-pid="${ui.crear.cfg.insumos[i].id}"] .np-pm`).innerText, idx.papa)));
  ok('el insumo permite su propia equivalencia de la arroba', !!(await p.$(cf(`insumos.${idx.papa}.eq.arroba.n`))));
  await p.evaluate(() => { document.querySelector('.np-opc').open = true; document.querySelector('.np-fac').open = true });
  const fac = await T('.np-fac');
  ok('tabla de equivalencias consultable: libra internacional 453,59237 g, libra comercial, arroba 12,5 kg, quintal 50 kg, cuartilla sin definir', /453,59237 g/.test(fac) && /12,5000/.test(fac) && /50,0000/.test(fac) && /sin definir/.test(fac) && /Falta definir/.test(fac));
  await foto(p, '02-equivalencias-movil', '.np-fac');
  await p.fill(cf('factores.arroba.n'), '23'); await p.click('.np-plan h3'); await p.waitForTimeout(450);
  ok('cambiar la equivalencia general de la arroba (23 lb comerciales = 11,5 kg) cambia el costo de los platos con papa', await p.evaluate(a => { const c = NP.calcular(ui.crear.cfg); return c.F.arroba.n === 23 && c.productos.some((x, i) => x.costo > a[i] + 1e-6) }, antes));
  await p.evaluate(() => { document.querySelector('.np-opc').open = true; document.querySelector('.np-fac').open = true }); await p.click('[data-nx=facReset]');
  ok('se puede volver a las referencias iniciales', await p.evaluate(a => NP.calcular(ui.crear.cfg).productos.every((x, i) => Math.abs(x.costo - a[i]) < 1e-9), antes));
  // cuartilla sin definir
  await p.evaluate(i => { document.querySelector(`details[data-pid="${ui.crear.cfg.insumos[i].id}"]`).open = true }, idx.aceite);
  await p.evaluate(i => { ui.crear.cfg.insumos[i].unidad = 'cuartilla'; render() }, idx.papa);
  await p.click('.np-nav [data-np=sig]');
  ok('insumo por cuartilla sin equivalencia: bloquea el avance y explica qué falta', await p.evaluate(() => ui.crear.paso === 1) && /cuartilla/.test(await T('#np-msgs')) && /indica a cuánto equivale/.test(await T('#np-msgs')));
  await p.evaluate(i => { ui.crear.cfg.insumos[i].unidad = 'arroba'; ui.crear.intento = {}; render() }, idx.papa);
  const plan = await T('.np-plan');
  ok('plan de compras: consumo, compras, inventario y próxima compra por separado, con control de inventario', /Costo de lo que se consume/.test(plan) && /Dinero que sale en compras/.test(plan) && /Inventario al cerrar el mes/.test(plan) && /Próxima compra/.test(plan) && /Control: inventario inicial/.test(plan) && /✓/.test(plan));
  ok('el plan lista cada insumo con su frecuencia, compras, fecha de la próxima compra y alertas', await p.evaluate(() => { const r = [...document.querySelectorAll('.np-plan-t tbody tr')]; return r.length === NP.calcular(ui.crear.cfg).usados.filter(Boolean).length && r.some(x => /Todos los días/.test(x.textContent)) && r.some(x => /Una vez al mes/.test(x.textContent)) && r.every(x => /\d{2}\/\d{2}/.test(x.textContent)) }));
  ok('compara comprar a diario, cada semana y cada mes con el mismo costo de lo consumido', await p.evaluate(() => { const r = [...document.querySelectorAll('.np-plan [data-pid=plan-poco] tbody tr')].map(x => [...x.cells].map(c => c.textContent)); return r.length === 3 && r[0][4] === r[1][4] && r[1][4] === r[2][4] && r[0][1] !== r[2][1] }));
  ok('sin desplazamiento horizontal en el celular (paso 2)', (await desborde(p)) <= 0, await desborde(p));
  await foto(p, '03-insumos-frecuencias-movil'); await foto(p, '04-plan-compras-movil', '.np-plan');

  /* ---- menú: unidad de la receta ---- */
  await p.click('.np-nav [data-np=sig]');
  ok('pasa al menú', await p.evaluate(() => ui.crear.paso === 2), await p.evaluate(() => document.getElementById('np-msgs').innerText));
  const rp = await p.evaluate(i => { const id = ui.crear.cfg.insumos[i].id; for (let a = 0; a < ui.crear.cfg.menu.length; a++) for (let b = 0; b < ui.crear.cfg.menu[a].receta.length; b++) if (ui.crear.cfg.menu[a].receta[b].ins === id) return [a, b, ui.crear.cfg.menu[a].receta[b].q]; return null }, idx.papa);
  await p.evaluate(a => { document.querySelector(`details[data-pid="${ui.crear.cfg.menu[a].id}"]`).open = true }, rp[0]);
  ok('la receta deja elegir la unidad entre las compatibles (masa) y no ofrece litros ni unidades', await p.$$eval(cf(`menu.${rp[0]}.receta.${rp[1]}.u`) + ' option', o => o.map(x => x.value).join()) === 'g,kg,lb,lbc,arroba,mediaArroba,cuartilla,quintal');
  const cAntes = await p.evaluate(a => NP.calcular(ui.crear.cfg).productos[a].costo, rp[0]);
  await p.selectOption(cf(`menu.${rp[0]}.receta.${rp[1]}.u`), 'g'); await p.fill(cf(`menu.${rp[0]}.receta.${rp[1]}.q`), String(rp[2] * 1000));
  ok('la misma cantidad escrita en gramos da el mismo costo', await p.evaluate(([a, c]) => Math.abs(NP.calcular(ui.crear.cfg).productos[a].costo - c) < 1e-6, [rp[0], cAntes]));
  ok('el costeo muestra la conversión a la unidad de compra', /\(= [\d,]+ arroba\)/.test(await p.evaluate(a => document.querySelector(`[data-live="c${a}"]`).textContent, rp[0])));
  await foto(p, '05-receta-unidades-movil', `details[data-pid="${await p.evaluate(a => ui.crear.cfg.menu[a].id, rp[0])}"]`);
  await p.evaluate(([a, b]) => { ui.crear.cfg.menu[a].receta[b].u = 'litro'; render() }, rp);
  ok('una receta en litros de un insumo comprado por peso queda bloqueada', await p.evaluate(() => NP.calcular(ui.crear.cfg).errores.some(e => /distinta clase/.test(e.t))));
  await p.evaluate(([a, b]) => { ui.crear.cfg.menu[a].receta[b].u = 'g'; render() }, rp);

  /* ---- evaluación con frecuencias propias ---- */
  await ir(p, 7); await p.waitForSelector('#np-informe', { state: 'attached' });
  const evA = await p.evaluate(() => { const e = EVA.evaluar(ui.crear.cfg); return { ok: e.ok, g: e.esp.normal.ganancia, pe: e.esp.pe, roi: e.roi.v, ct: e.capitalTrabajo.valor, inv: e.inversion } });
  ok('la evaluación funciona con unidades y frecuencias propias, y el capital de trabajo lo indica', evA.ok && /frecuencia de cada insumo/.test(evA.ct), evA);
  ok('la inversión del informe incluye la garantía y comisión del local', await p.evaluate(() => { const e = EVA.evaluar(ui.crear.cfg); return Math.abs(e.inversion - (e.c.equipos + e.c.acond + e.c.local + e.c.invCosto)) < .01 && e.c.local > 0 && e.roiSep.cuentas.cuadra }));
  ok('el informe no muestra NaN ni «undefined»', !/NaN|undefined|Infinity/.test(await T('#np-informe')));

  /* ---- modalidad B ---- */
  await ir(p, 1); await p.click('.np-modo:nth-child(2)'); await p.waitForTimeout(200);
  ok('al elegir «Compra general» pide los platos al día y avisa que las recetas se conservan', await p.evaluate(() => ui.crear.cfg.modoInsumos === 'compra' && !!document.querySelector('[data-cf="compraGeneral.platosDia"]')) && /Tus recetas se conservan/.test(await T('.crea')));
  await p.click('.np-nav [data-np=sig]');
  ok('sin cantidades de compra no deja continuar (no hay resultados definitivos con datos esenciales faltantes)', await p.evaluate(() => ui.crear.paso === 1) && /Compra general/.test(await T('#np-msgs')));
  await p.click('[data-nx=desdeRecetas]');
  const evB = await p.evaluate(() => { const c = NP.calcular(ui.crear.cfg), e = EVA.evaluar(ui.crear.cfg); return { ok: c.ok && e.ok, vc: c.vc, g: e.esp.normal.ganancia, pe: e.esp.pe, rec: ui.crear.cfg.menu.every(m => m.receta.length > 0), q: ui.crear.cfg.insumos.filter(x => x.qCompra > 0).length } });
  const vcA = await p.evaluate(() => { const k = JSON.parse(JSON.stringify(ui.crear.cfg)); k.modoInsumos = 'receta'; return NP.calcular(k).vc });
  ok('«Calcular mis compras a partir de mis recetas»: el costo promedio por plato coincide con la modalidad A y las recetas no se pierden', evB.ok && evB.rec && evB.q >= 9 && Math.abs(evB.vc - vcA) < .01, [evB, vcA]);
  ok('en la modalidad B cada insumo pide la cantidad que se compra cada vez', !!(await p.$(cf('insumos.0.qCompra'))));
  await foto(p, '06-modalidad-b-movil');
  await p.click('.np-nav [data-np=sig]');
  ok('en el menú, la modalidad B explica que no hacen falta recetas y muestra el costo promedio repartido', /modalidad B/.test(await T('.crea .np-msg.av')) && /promedio de tus compras/.test(await T('.np-cost')));
  await ir(p, 7); await p.waitForSelector('#np-informe', { state: 'attached' });
  ok('la evaluación completa funciona en la modalidad B', await p.evaluate(() => { const e = EVA.evaluar(ui.crear.cfg); return e.ok && e.rec.length > 0 && e.criterios.length >= 11 }) && !/NaN|undefined/.test(await T('#np-informe')));
  await p.evaluate(() => { ui.crear.cfg.modoInsumos = 'receta'; render() });
  ok('volver a la modalidad A conserva las recetas y las cantidades de compra', await p.evaluate(() => NP.calcular(ui.crear.cfg).ok && ui.crear.cfg.insumos.some(x => x.qCompra > 0) && ui.crear.cfg.menu.every(m => m.receta.length)));

  /* ---- partida ---- */
  await p.evaluate(() => { ui.crear.cfg.insumos.forEach(x => { if (x.unidad === 'arroba') { } }); render() });
  await p.click('.np-nav [data-np=crear]'); await p.click('.modal [data-np=confirmar]');
  ok('se puede crear y jugar la partida con unidades y frecuencias propias', await p.evaluate(() => !!s && s.biz === 'propio' && s.cash > 0 && isFinite(proj(s).units)));
  ok('el borrador viejo (sin ubicación ni frecuencias) sigue abriendo', await p.evaluate(() => { const k = NP.ejemplo(); return NP.calcular(k).ok && EVA.evaluar(k).ok }));
  ok('sin errores de JavaScript', errores.length === 0, errores.slice(0, 3));

  /* ---- escritorio ---- */
  const d = await nuevo(1280, 900, false); const errD = []; d.on('pageerror', e => errD.push(e.message));
  await abrir(d); await d.selectOption(cf('ubicacion.zona'), 'norte'); await d.fill(cf('ubicacion.presupuesto'), '4000'); await d.click('.np-ubic h3'); await d.waitForTimeout(450);
  await foto(d, '07-ubicacion-alquileres-escritorio', '.np-ubic');
  await d.click('.np-nav [data-np=sig]'); await d.evaluate(() => { ui.crear.cfg.insumos.forEach((x, i) => x.frec = ['diaria', 'diaria', '2d', '3d', 'semanal', 'semanal', 'semanal', 'quincenal', 'mensual', 'mensual'][i] || 'semanal'); render() });
  await foto(d, '08-plan-compras-escritorio', '.np-plan'); await foto(d, '09-modalidades-escritorio', '.np-modos');
  ok('escritorio: sin desplazamiento horizontal ni errores', (await desborde(d)) <= 0 && errD.length === 0, errD);

  await browser.close(); srv.kill();
  console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FALLA (excepción) ' + e.message.split('\n').slice(0, 4).join(' | ')); if (srv) srv.kill(); process.exit(1) });
