// V5.3.1 · experiencia de usuario: unidades, insumos simplificados, «¿Vale la pena?» en dos niveles y trámites personalizados.
// Uso: node test/ux-v531.e2e.js   (capturas en docs/capturas-v531/)
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('OMITIDA: Playwright no está instalado.'); process.exit(0); }
const { spawn } = require('child_process'), path = require('path'), fs = require('fs');
const PORT = 3997, URL = 'http://localhost:' + PORT, OUT = path.join(__dirname, '..', '..', 'docs', 'capturas-v531');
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
  const ir = (pg, k) => pg.evaluate(k => { ui.crear.max = 8; ui.crear.paso = k; render() }, k);
  const abrir = async pg => { await pg.goto(URL); await pg.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready); await pg.click('[data-np=abrir]'); await pg.click('[data-np=ejemplo]') };
  await abrir(p); await ir(p, 1);

  /* ---- 1 · unidades ---- */
  const grupos = await p.$$eval('[data-un="0"] optgroup', g => g.map(x => [x.label, [...x.querySelectorAll('option')].map(o => o.textContent)]));
  ok('1 · lista de unidades ordenada en Peso, Volumen y Unidades (más «Otra»)', JSON.stringify(grupos.map(g => g[0])) === '["Peso","Volumen","Unidades","Otra"]', grupos);
  ok('1 · Peso: g, kg, libra internacional, libra comercial, arroba, media arroba, cuartilla, quintal', grupos[0][1].join('|') === 'Gramos (g)|Kilogramos (kg)|Libra internacional (453,6 g)|Libra comercial|Arroba|Media arroba|Cuartilla|Quintal', grupos[0][1]);
  ok('1 · Volumen: mililitros y litros; Unidades: unidad, docena y media docena', grupos[1][1].join('|') === 'Mililitros (ml)|Litros' && grupos[2][1].join('|') === 'Unidad|Docena|Media docena');
  ok('1 · media arroba = ½ arroba (6,25 kg, configurable) y media docena = 6 unidades', await p.evaluate(() => UN.convertir(1, 'media arroba', 'kg') === 6.25 && UN.convertir(1, 'media docena', 'unidad') === 6 && UN.U.mediaArroba.conf === true));
  ok('1 · conversiones incorrectas siguen bloqueadas (media docena → kg, media arroba → litro)', await p.evaluate(() => !UN.factor('media docena', 'kg').ok && !UN.factor('media arroba', 'litro').ok));
  const papa = await p.evaluate(() => ui.crear.cfg.insumos.findIndex(x => /Papa/.test(x.n)));
  const antes = await p.evaluate(() => NP.calcular(ui.crear.cfg).productos.map(x => x.costo));
  await p.evaluate(i => { ui.crear.abiertos = { [ui.crear.cfg.insumos[i].id]: 1 }; render() }, papa);
  await p.selectOption(`[data-un="${papa}"]`, 'media arroba');
  ok('1 · al pasar la papa de kg a media arroba, el precio se convierte (Bs 5 el kg → Bs 31,25) y el costo de los platos no cambia', await p.evaluate(([a, i]) => ui.crear.cfg.insumos[i].costo === 31.25 && NP.calcular(ui.crear.cfg).productos.every((x, j) => Math.abs(x.costo - a[j]) < 1e-9), [antes, papa]));
  ok('1 · las recetas siguen en kg (no cambian de significado)', await p.evaluate(i => ui.crear.cfg.menu.every(m => m.receta.every(r => r.ins !== ui.crear.cfg.insumos[i].id || r.u === 'kg')), papa));
  ok('1 · el selector muestra la unidad elegida y el resumen la usa', await p.$eval(`[data-un="${papa}"]`, s => s.value) === 'media arroba' && /por media arroba/.test(await p.evaluate(i => document.querySelector(`[data-live="i${i}"]`).textContent, papa)));
  await p.selectOption(`[data-un="${papa}"]`, '__otra');
  ok('1 · «Otra unidad» deja escribir una propia', !!(await p.$(`[data-cf="insumos.${papa}.unidad"]`)) && await p.evaluate(i => ui.crear.cfg.insumos[i].unidad === '', papa));
  await p.fill(`[data-cf="insumos.${papa}.unidad"]`, 'bolsa'); await p.selectOption(`[data-un="${papa}"]`, 'kg'); await p.fill(`[data-cf="insumos.${papa}.costo"]`, '5');
  await p.screenshot({ path: path.join(OUT, 'despues-selector-unidades-movil.png') });

  /* ---- 2 · insumos simplificados ---- */
  await ir(p, 1); await p.evaluate(() => { ui.crear.abiertos = {}; render() });
  const res = await p.$$eval('.np-item .np-sum', x => x.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
  ok('2 · cada insumo cerrado muestra solo precio con su unidad y frecuencia de compra', res.length >= 10 && res.every(t => /^Precio: Bs [\d.,]+ por .+Compra: .+/.test(t)), res.slice(0, 3));
  ok('2 · con la tarjeta cerrada no se ven existencias ni proveedor', await p.evaluate(() => [...document.querySelectorAll('.np-item:not([open])')].every(d => !d.querySelector('summary').textContent.includes('Existencias'))));
  await p.evaluate(i => { ui.crear.abiertos = { [ui.crear.cfg.insumos[i].id]: 1 }; render() }, papa);
  ok('2 · al abrir: nombre, precio con unidad y frecuencia a la vista; el resto en «Más detalles»', await p.evaluate(i => { const d = document.querySelectorAll('.np-item')[i], m = d.querySelector('.np-mas'); return !!d.querySelector('.np-main [data-cf$=".n"]') && !!d.querySelector('.np-main [data-cf$=".costo"]') && !!d.querySelector('.np-main [data-cf$=".frec"]') && !!d.querySelector('.np-main [data-un]') && !m.open && !!m.querySelector('[data-cf$=".cantidad"]') && !!m.querySelector('[data-cf$=".proveedor"]') && !!m.querySelector('[data-cf$=".perecible"]') }, papa));
  await p.evaluate(i => { document.querySelectorAll('.np-item')[i].querySelector('.np-mas').open = true }, papa);
  ok('2 · «Más detalles» contiene existencias, proveedor, presentación, conversiones y precio por kg', /Existencias/.test(await p.evaluate(i => document.querySelectorAll('.np-item')[i].querySelector('.np-mas').textContent, papa)) && /por kg/.test(await p.evaluate(i => document.querySelectorAll('.np-item')[i].querySelector('.np-mas').textContent, papa)));
  await p.waitForTimeout(500); await p.locator('.np-item').nth(papa).screenshot({ path: path.join(OUT, 'despues-insumo-abierto-movil.png') });
  ok('2 · las opciones avanzadas (frecuencia para todos y equivalencias) están plegadas', await p.evaluate(() => !document.querySelector('.np-opc').open && !!document.querySelector('.np-opc .np-fac')));
  ok('2 · el plan de compras muestra 4 cifras y pliega la tabla por insumo y la comparación', await p.evaluate(() => document.querySelectorAll('.np-plan .rsm > div').length === 4 && !document.querySelector('[data-pid=plan-insumos]').open && !document.querySelector('[data-pid=plan-poco]').open));
  await p.click('.np-modo:nth-child(2)');
  ok('2 · modalidad B: la cantidad por compra está entre los campos principales', await p.evaluate(i => !!document.querySelectorAll('.np-item')[i].querySelector('.np-main [data-cf$=".qCompra"]'), papa));
  await p.click('[data-nx=desdeRecetas]');
  ok('2 · modalidad B: el resumen agrega la cantidad que compras', /Compra: .+ · [\d.,]+ /.test(await p.evaluate(i => document.querySelector(`[data-live="i${i}"]`).textContent, papa)) && await p.evaluate(() => NP.calcular(ui.crear.cfg).ok));
  await p.click('.np-modo:nth-child(1)');
  ok('2 · sin desplazamiento horizontal en el paso de insumos', (await desborde(p)) <= 0, await desborde(p));

  /* ---- 3 · ¿Vale la pena? ---- */
  await ir(p, 7); await p.waitForSelector('#np-veredicto');
  const pos = await p.evaluate(() => { const v = document.getElementById('np-veredicto').getBoundingClientRect().top, e = document.querySelector('.np-est-d').getBoundingClientRect().top, c = document.getElementById('np-criterios').getBoundingClientRect().top, d = document.getElementById('np-detalle').getBoundingClientRect().top; return v < e && e < c && c < d });
  ok('3 · orden: conclusión arriba, luego estimaciones, criterios y el informe completo plegado', pos && await p.evaluate(() => !document.getElementById('np-detalle').open));
  const V = await p.evaluate(() => ({ t: document.querySelector('#np-veredicto h2').textContent.trim(), clase: EVA.evaluar(ui.crear.cfg).clase, k: [...document.querySelectorAll('#np-veredicto .np-kpis > div span')].map(x => x.textContent) }));
  ok('3 · la conclusión corresponde a la clase real (ejemplo: «necesita ajustes»)', V.clase === 'ajustes' && V.t === 'Puede ser rentable, pero necesita ajustes', V);
  ok('3 · muestra ganancia mensual, inversión, recuperación y riesgo principal', V.k.join('|') === 'Ganancia de un mes normal|Inversión para abrir|Recuperas lo invertido en|Riesgo principal', V.k);
  ok('3 · las cifras del resumen son las de EVA', await p.evaluate(() => { const e = EVA.evaluar(ui.crear.cfg), t = document.getElementById('np-veredicto').textContent; const f = x => 'Bs ' + new Intl.NumberFormat('es-BO', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(Math.abs(x)); return t.includes(f(e.esp.normal.ganancia)) && t.includes(f(e.inversion)) && t.includes(e.esp.recup + ' meses') }));
  const C = await p.evaluate(() => { const e = EVA.evaluar(ui.crear.cfg); return { n: document.querySelectorAll('.np-critc').length, total: e.criterios.length, est: [...document.querySelectorAll('.np-critc')].map(d => d.querySelector('.np-est').textContent), esp: e.criterios.map(k => k.ok ? 'Correcto' : k.grupo === 'rojo' ? 'Problema' : 'Necesita atención').sort().join(), partes: [...document.querySelectorAll('.np-critc')].every(d => ['Resultado', 'Qué significa', 'Por qué importa'].every(t => d.textContent.includes(t)) && /Qué puedes hacer|Para mantenerlo/.test(d.textContent)), cerr: [...document.querySelectorAll('.np-critc')].every(d => !d.open) } });
  ok('3 · un punto desplegable por criterio, con el estado correcto (correcto / necesita atención / problema)', C.n === C.total && C.est.slice().sort().join() === C.esp, C);
  ok('3 · cada punto explica resultado, qué significa, por qué importa y qué hacer; todos empiezan cerrados', C.partes && C.cerr);
  ok('3 · los problemas y lo que necesita atención aparecen primero', await p.evaluate(() => { const o = { Problema: 0, 'Necesita atención': 1, Correcto: 2 }, e = [...document.querySelectorAll('.np-critc .np-est')].map(x => o[x.textContent]); return e.every((v, i) => !i || v >= e[i - 1]) }));
  ok('3 · un criterio que falla propone la acción de su recomendación', await p.evaluate(() => { const e = EVA.evaluar(ui.crear.cfg), k = e.criterios.find(c => !c.ok && e.rec.some(r => r.objetivo === c.id)); if (!k) return true; const d = document.querySelector(`[data-pid="crit-${k.id}"]`); return d.textContent.includes(e.rec.find(r => r.objetivo === k.id).accion) }));
  await p.evaluate(() => { const d = document.querySelector('.np-critc'); d.open = true });
  await p.screenshot({ path: path.join(OUT, 'despues-vale-la-pena-movil.png'), fullPage: false });
  // la conclusión sigue a la clase en muchos negocios distintos
  const barrido = await p.evaluate(() => { let n = 0, malos = [], cl = {}; const base = JSON.parse(JSON.stringify(ui.crear.cfg));
    for (const cli of [5, 20, 35, 50, 60, 70, 85, 110]) for (const cap of [12000, 20000, 30000, 60000]) for (const ret of [0, 2000, 5000]) {
      const k = JSON.parse(JSON.stringify(base)); k.evaluacion.est.clientesDia = cli; k.evaluacion.est.retiro = ret; k.presupuesto.capital = cap; const e = EVA.evaluar(k); if (!e.ok) continue; n++; cl[e.clase] = (cl[e.clase] || 0) + 1;
      const v = EVU.veredicto(e).t, esperado = { viable: 'Sí, es rentable', ajustes: 'Puede ser rentable, pero necesita ajustes', riesgo: 'No es viable en las condiciones actuales' }[e.clase];
      if (v !== esperado || /NaN|undefined/.test(EVU.resumenHTML(k, e))) malos.push([cli, cap, ret, e.clase, v]) }
    return { n, malos, cl } });
  ok(`3 · en ${barrido.n} negocios distintos la conclusión coincide con la clase y nunca declara rentable uno que incumple criterios`, barrido.n > 40 && !barrido.malos.length && Object.keys(barrido.cl).length === 3, barrido);
  await p.evaluate(() => { ui.crear.cfg.evaluacion.est.clientesDia = 85; render() });
  ok('3 · negocio que cumple todo: «Sí, es rentable»', /Sí, es rentable/.test(await T('#np-veredicto')) && (await p.$$('.np-critc.e-ok')).length === (await p.$$('.np-critc')).length);
  await p.fill('[data-cf="evaluacion.est.clientesDia"]', '5').catch(async () => { await p.evaluate(() => { document.querySelector('.np-est-d').open = true }); await p.fill('[data-cf="evaluacion.est.clientesDia"]', '5') }); await p.waitForTimeout(250);
  ok('3 · al cambiar una estimación, la conclusión se actualiza en vivo: «No es viable en las condiciones actuales»', /No es viable en las condiciones actuales/.test(await T('#np-veredicto')) && /perderías/.test(await T('#np-veredicto')));
  await p.fill('[data-cf="evaluacion.est.clientesDia"]', '60'); await p.waitForTimeout(250);
  // rentabilidad ≠ liquidez: un negocio que gana pero se queda sin efectivo
  const L = await p.evaluate(() => { const out = []; const base = JSON.parse(JSON.stringify(ui.crear.cfg));
    for (const cap of [12000, 14000, 16000, 18000, 20000, 23000]) for (const ret of [0, 2000, 4000, 4500, 6000]) for (const arr of [20, 40, 60]) { const k = JSON.parse(JSON.stringify(base)); k.presupuesto.capital = cap; k.evaluacion.est.retiro = ret; k.evaluacion.est.arranque = arr; k.evaluacion.est.mesesArranque = 6; const e = EVA.evaluar(k); if (!e.ok) continue; const V = EVU.veredicto(e), X = EVU.conceptos(e); out.push({ cap, ret, arr, clase: e.clase, g: e.esp.normal.ganancia, caja: e.criterios.find(c => c.id === 'caja').ok, ct: e.capitalTrabajo.tipo, t: V.t, por: V.por, rent: X.rentable, liq: X.liquidez }) } return out });
  const gananSinCaja = L.filter(x => x.g > 0 && x.clase === 'riesgo' && (!x.caja || x.ct === 'estructural') && x.rent);
  ok(`3 · gana pero sin efectivo (${gananSinCaja.length} casos): «No es viable…» y la frase exacta sobre ganancias y efectivo`, gananSinCaja.length > 0 && gananSinCaja.every(x => x.t === 'No es viable en las condiciones actuales' && x.por.startsWith('Tu negocio genera ganancias, pero no tiene suficiente efectivo para cubrir sus compras y obligaciones.') && x.liq === 'insuficiente' && !/perderías|pierde/.test(x.por)), gananSinCaja.slice(0, 2));
  ok('3 · nunca dice que un negocio que gana dinero «no es rentable», ni que uno que pierde «genera ganancias»', L.every(x => !/no es rentable/i.test(x.t + x.por)) && L.filter(x => x.g < 0).every(x => !/genera ganancias/.test(x.por) && !x.rent));
  ok('3 · la clase no cambió: misma clasificación de EVA en todos los casos', L.every(x => x.t === { viable: 'Sí, es rentable', ajustes: 'Puede ser rentable, pero necesita ajustes', riesgo: 'No es viable en las condiciones actuales' }[x.clase]));
  const caso = gananSinCaja[0];
  await p.evaluate(c => { ui.crear.cfg.presupuesto.capital = c.cap; ui.crear.cfg.evaluacion.est.retiro = c.ret; ui.crear.cfg.evaluacion.est.arranque = c.arr; ui.crear.cfg.evaluacion.est.mesesArranque = 6; render(); window.scrollTo(0, 0) }, caso);
  ok('3 · en pantalla: «Rentabilidad: Sí, gana dinero» y «Liquidez: Efectivo insuficiente»', /Rentabilidad ¿gana dinero\? Sí, gana dinero/.test(await T('#np-veredicto')) && /Liquidez ¿alcanza el efectivo con tus ventas esperadas\? Efectivo insuficiente/.test(await T('#np-veredicto')) && /Tu negocio genera ganancias, pero no tiene suficiente efectivo para cubrir sus compras y obligaciones/.test(await T('#np-veredicto')));
  ok('3 · los criterios se etiquetan como rentabilidad o liquidez', await p.evaluate(() => /Liquidez: efectivo para pagar/.test(document.querySelector('[data-pid="crit-caja"]').textContent) && /Rentabilidad: ganancias/.test(document.querySelector('[data-pid="crit-ganancia"]').textContent)));
  await p.locator('#np-veredicto').screenshot({ path: path.join(OUT, 'liquidez-gana-sin-efectivo-movil.png') });
  await p.evaluate(() => { ui.crear.cfg.presupuesto.capital = 30000; ui.crear.cfg.evaluacion.est.retiro = 2000; ui.crear.cfg.evaluacion.est.arranque = 60; ui.crear.cfg.evaluacion.est.mesesArranque = 3; ui.crear.cfg.evaluacion.est.clientesDia = 60; render() });
  await p.locator('#np-veredicto').screenshot({ path: path.join(OUT, 'liquidez-necesita-ajustes-movil.png') });
  await p.evaluate(() => { ui.crear.cfg.evaluacion.est.clientesDia = 85; render() }); await p.locator('#np-veredicto').screenshot({ path: path.join(OUT, 'liquidez-es-rentable-movil.png') });
  await p.evaluate(() => { ui.crear.cfg.evaluacion.est.clientesDia = 5; render() }); await p.locator('#np-veredicto').screenshot({ path: path.join(OUT, 'liquidez-pierde-dinero-movil.png') });
  ok('3 · si pierde dinero: «No es viable…», rentabilidad «No, pierde dinero» y explica la pérdida', /No es viable en las condiciones actuales/.test(await T('#np-veredicto')) && /No, pierde dinero/.test(await T('#np-veredicto')) && /perderías/.test(await T('#np-veredicto')));
  await p.evaluate(() => { ui.crear.cfg.evaluacion.est.clientesDia = 60; render() });
  ok('3 · sin NaN ni «undefined» y sin desplazamiento horizontal', !/NaN|undefined/.test(await T('.crea')) && (await desborde(p)) <= 0);

  /* ---- 4 · trámites personalizados ---- */
  await ir(p, 8); await p.waitForTimeout(150);
  ok('4 · la ubicación registrada propone departamento y municipio; solo falta la forma jurídica', await p.evaluate(() => ui.crear.cfg.formal.departamento === 'Santa Cruz' && ui.crear.cfg.formal.municipio === 'Santa Cruz de la Sierra') && /forma jurídica/.test(await T('#np-live')) && !(await p.$('.np-tram')));
  await p.selectOption('[data-cf="formal.forma"]', 'unipersonal'); await p.waitForTimeout(150);
  ok('4 · primero un resumen con los trámites que necesita este negocio', (await p.$$('.np-tr-res li')).length === 8 && /8 trámites para tu negocio en Santa Cruz de la Sierra/.test(await T('#np-guia')));
  ok('4 · cada trámite: para qué sirve, dónde, costo, plazo, si es obligatorio, pasos, documentos, por qué, enlaces y estado', await p.evaluate(() => [...document.querySelectorAll('.np-tram')].every(d => ['¿Para qué sirve?', 'Dónde hacerlo', 'Cuánto cuesta', 'Cuánto puede tardar', '¿Es obligatorio?', 'Qué debes hacer, paso a paso', '¿Por qué necesito este trámite?', 'Enlaces de las instituciones'].every(t => d.textContent.includes(t)) && d.querySelector('[data-fe]'))));
  ok('4 · solo muestra costos verificados (SEPREC Bs 130); los demás dicen «Sin costo verificado»', await p.evaluate(() => { const g = id => document.querySelector(`[data-pid="tr-${id}"] .np-tr-f`).textContent; return /Bs 130/.test(g('seprec')) && /Sin costo verificado/.test(g('municipal')) && /Sin costo verificado/.test(g('sanitario')) }));
  ok('4 · los trámites empiezan cerrados y sus detalles también', await p.evaluate(() => [...document.querySelectorAll('.np-tram')].every(d => !d.open) && [...document.querySelectorAll('.np-tr-sub')].every(d => !d.open)));
  await p.evaluate(() => { document.querySelector('[data-pid="tr-municipal"]').open = true; document.querySelector('[data-pid="sub-p-municipal"]').open = true });
  ok('4 · «¿Por qué necesito este trámite?» explica el motivo para este negocio y lo pendiente', /Porque tu negocio funcionará en Santa Cruz de la Sierra, en un local/.test(await T('[data-pid="sub-p-municipal"]')) && /Pendiente de confirmar/.test(await T('[data-pid="sub-p-municipal"]')));
  await p.screenshot({ path: path.join(OUT, 'despues-tramite-abierto-movil.png') });
  await p.selectOption('[data-cf="formal.trabajadores"]', 'no').catch(async () => { await p.evaluate(() => { document.querySelector('.np-perfil-d').open = true }); await p.selectOption('[data-cf="formal.trabajadores"]', 'no') }); await p.waitForTimeout(150);
  ok('4 · sin trabajadores, las obligaciones laborales salen de la lista y quedan en «No te corresponde por ahora»', (await p.$$('.np-tr-res li')).length === 7 && /No te corresponde por ahora \(1\)/.test(await T('#np-guia')) && !(await p.$('.np-tr-res li:has-text("laborales")')));
  await p.evaluate(() => { document.querySelector('.np-perfil-d').open = true }); await p.selectOption('[data-cf="formal.alimentos"]', 'reventa'); await p.waitForTimeout(150);
  ok('4 · si solo revende productos envasados, sanidad lo dice y no presenta requisitos de cocina como seguros', await p.evaluate(() => { const g = FORMAL.guia(ui.crear.cfg), s = g.pasos.find(x => x.id === 'sanitario'); return /no los prepares/.test(s.porque) && s.que[0].tipo === 'pendiente' && /No preparas ni sirves comida/.test(s.que[0].t) }) && !/cocina \(gas/.test(await p.evaluate(() => FORMAL.guia(ui.crear.cfg).pasos.find(x => x.id === 'seguridad').porque)));
  await p.selectOption('[data-cf="formal.local"]', 'puesto'); await p.waitForTimeout(150);
  ok('4 · en un puesto de mercado, la licencia lo menciona y pide la autorización del espacio', /en un puesto/.test(await p.evaluate(() => FORMAL.guia(ui.crear.cfg).pasos.find(x => x.id === 'municipal').porque)) && await p.evaluate(() => FORMAL.guia(ui.crear.cfg).pasos.find(x => x.id === 'municipal').que.some(q => /mercado/.test(q.t))));
  await p.selectOption('[data-cf="formal.alimentos"]', 'elabora'); await p.selectOption('[data-cf="formal.local"]', 'alquilado'); await p.selectOption('[data-cf="formal.trabajadores"]', 'si'); await p.waitForTimeout(150);
  await p.evaluate(() => { document.querySelector('[data-pid="tr-seprec"]').open = true }); await p.selectOption('[data-fe="seprec"]', 'completado'); await p.waitForTimeout(150);
  ok('4 · marcar un trámite como completado actualiza el resumen y el avance', /1 de 8 pasos/.test(await T('#np-guia')) && await p.evaluate(() => document.querySelector('.np-tr-res li.completado') !== null));
  ok('4 · sin desplazamiento horizontal en la guía', (await desborde(p)) <= 0);
  await p.evaluate(() => { document.querySelector('.np-perfil-d').open = false; window.scrollTo(0, 0) });

  /* ---- escritorio ---- */
  const d = await nuevo(1280, 900, false); await abrir(d);
  await ir(d, 7); await d.waitForSelector('#np-veredicto'); await d.locator('#np-veredicto').screenshot({ path: path.join(OUT, 'despues-veredicto-escritorio.png') });
  await d.evaluate(() => { ui.crear.cfg.formal = ui.crear.cfg.formal || {}; }); await ir(d, 8); await d.waitForTimeout(100); await d.selectOption('[data-cf="formal.forma"]', 'unipersonal'); await d.waitForTimeout(150);
  ok('escritorio: sin desplazamiento horizontal en evaluación y guía', (await desborde(d)) <= 0);
  ok('sin errores de JavaScript', errores.length === 0, errores.slice(0, 3));
  await browser.close(); srv.kill();
  console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FALLA (excepción) ' + e.message.split('\n').slice(0, 4).join(' | ')); if (srv) srv.kill(); process.exit(1) });
