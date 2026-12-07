// Pruebas en un navegador real de «Crea tu propio negocio» y de la nueva portada (Comida rápida primero,
// Delivery y Venta de productos con la cinta PRÓXIMAMENTE). Requiere Playwright. Uso: node test/propio.e2e.js
// Guarda capturas en docs/capturas-propio/.
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('OMITIDA: Playwright no está instalado. Esta prueba no se ejecutó.'); process.exit(0); }
const { spawn } = require('child_process'), path = require('path'), fs = require('fs');
const PORT = 3988, URL = 'http://localhost:' + PORT, SHOTS = path.join(__dirname, '..', '..', 'docs', 'capturas-propio');
fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { cond ? pass++ : fail++; console.log((cond ? 'PASA  ' : 'FALLA ') + name + (!cond && extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); };

(async () => {
  const srv = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(__dirname, '..', 'server.js')],
    { env: { ...process.env, PORT, SQLITE_PATH: ':memory:', DATABASE_URL: '', NODE_ENV: 'development', AUTH_RATE_LIMIT: '500' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => srv.stdout.once('data', r));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined }).catch(() => chromium.launch());
  const errores = [];
  const nueva = async (w, h, ctx) => {
    const c = ctx || await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 500, hasTouch: w < 500 });
    if (!ctx) await c.route('**/*', r => (r.request().url().startsWith(URL) ? r.continue() : r.abort()));
    const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => errores.push(e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
    await p.goto(URL); await p.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready); return p;
  };
  const desborde = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const foto = (p, n, full = true) => p.screenshot({ path: path.join(SHOTS, n + '.png'), fullPage: full });
  const paso = p => p.evaluate(() => ui.crear && ui.crear.paso);
  const sig = async p => { await p.click('[data-np=sig]'); };
  const llenar = async (p, sel, v) => { await p.fill(sel, String(v)); };
  const cf = path => `[data-cf="${path}"]`;

  // ---------- 1. Portada en celular y escritorio ----------
  for (const [w, h, tag] of [[360, 740, 'movil-360'], [390, 844, 'movil-390'], [768, 1024, 'tableta-768'], [1280, 900, 'escritorio-1280']]) {
    const p = await nueva(w, h);
    const t = await p.$$eval('.pick', els => els.map(e => ({ n: e.querySelector('b').textContent, soon: e.classList.contains('soon'), cinta: !!e.querySelector('.cinta'), boton: e.tagName === 'BUTTON', top: e.getBoundingClientRect().top, left: e.getBoundingClientRect().left })));
    ok(`[${tag}] «Crea tu propio negocio» aparece primero y Comida rápida (juego de práctica) junto a ella`, t[0].n === 'Crea tu propio negocio' && t[1].n === 'Comida rápida' && t[0].boton && t[1].boton && !t[0].soon && !t[1].soon);
    ok(`[${tag}] Delivery y Venta de productos siguen visibles, con cinta PRÓXIMAMENTE y sin botón`, t.length === 4 && t[2].soon && t[3].soon && t[2].cinta && t[3].cinta && !t[2].boton && !t[3].boton);
    const cinta = await p.$eval('.pick.soon .cinta', e => { const r = e.getBoundingClientRect(), c = e.closest('.pick').getBoundingClientRect(), cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2; return { txt: e.textContent, dentro: cx > c.left && cx < c.right && cy > c.top && cy < c.bottom } });
    ok(`[${tag}] la cinta dice PRÓXIMAMENTE y está sobre la tarjeta`, cinta.txt === 'PRÓXIMAMENTE' && cinta.dentro);
    await p.click('.pick.soon[data-k=delivery]', { force: true });
    ok(`[${tag}] tocar Delivery no abre la modalidad`, await p.evaluate(() => !ui.info && ui.tab === 'inicio' && !s));
    ok(`[${tag}] la portada no tiene desplazamiento horizontal`, (await desborde(p)) <= 0);
    if (w === 390 || w === 1280) await foto(p, `01-portada-${tag}`);
    await p.context().close();
  }

  // ---------- 2. Asistente completo en celular, empezando en blanco ----------
  const p = await nueva(390, 844);
  await p.click('[data-np=abrir]');
  ok('el asistente empieza explicando qué obtendrás y ofrece empezar con tu negocio o ver un ejemplo', !!(await p.$('.np-start')) && (await p.$$('.np-start-b')).length === 2 && /Cuánto necesitas invertir/.test(await p.textContent('.np-start')));
  await foto(p, '02-inicio-asistente-movil');
  await p.click('[data-np=blanco]');
  ok('el asistente abre en el paso 1 de 8 con barra de progreso', (await paso(p)) === 0 && (await p.$$('.np-pasos li')).length === 8 && !!(await p.$('.np-barra')) && /Paso 1 de 8/.test(await p.textContent('.crea-h')));
  await sig(p);
  ok('no deja avanzar sin nombre de empresa y explica por qué', (await paso(p)) === 0 && /nombre de tu empresa/.test(await p.textContent('#np-msgs')));
  await llenar(p, cf('identidad.empresa'), 'Salteñería Doña Rosa'); await p.evaluate(() => { document.querySelector('[data-pid=marca]').open = true }); await llenar(p, cf('identidad.dueno'), 'Rosa');
  await p.selectOption(cf('identidad.tipo'), 'saltenas'); await llenar(p, cf('ubicacion.precisa'), 'Mercado Los Pozos');
  await llenar(p, cf('identidad.descripcion'), 'Salteñas de pollo y carne recién horneadas.');
  await p.check('[data-cf="identidad.emblema"][value=saltena]', { force: true });
  await sig(p); ok('con los datos completos pasa al paso 2 (Insumos)', (await paso(p)) === 1);
  // insumos
  const insumos = [['Masa preparada', 'kg', 12, 20, true], ['Relleno de pollo', 'kg', 38, 8, true], ['Relleno de carne', 'kg', 45, 8, true], ['Refresco de 500 ml', 'unidad', 4, 60, false], ['Bolsa de papel', 'unidad', .3, 300, false]];
  for (let i = 0; i < insumos.length; i++) {
    await p.click('[data-np=addIns]'); const [n, u, c, q, per] = insumos[i];
    await llenar(p, cf(`insumos.${i}.n`), n); await p.selectOption(`[data-un="${i}"]`, u); await llenar(p, cf(`insumos.${i}.costo`), c); await p.evaluate(i => { const d = document.querySelectorAll('details.np-item')[i]; d.open = true; d.querySelector('.np-mas').open = true }, i); await llenar(p, cf(`insumos.${i}.cantidad`), q);
    if (!per) await p.uncheck(cf(`insumos.${i}.perecible`));
  }
  await p.click('[data-np=addIns]'); await p.evaluate(() => { const d = document.querySelectorAll('details.np-item')[5]; d.open = true; d.querySelector('.np-mas').open = true }); await p.click('[data-np=delIns][data-k="5"]');
  ok('se pueden agregar y eliminar insumos', await p.evaluate(() => ui.crear.cfg.insumos.length === 5 && ui.crear.cfg.insumos[1].costo === 38 && ui.crear.cfg.insumos[3].perecible === false));
  await foto(p, '03-paso2-insumos-movil');
  await sig(p); ok('pasa al paso 3 (Menú)', (await paso(p)) === 2);
  // menú: 3 platos con receta
  const platos = [['Salteña de pollo', 7, 45, 3, [[0, .08], [1, .06], [4, 1]]], ['Salteña de carne', 8, 35, 3, [[0, .08], [2, .06], [4, 1]]], ['Refresco', 6, 20, 1, [[3, 1]]]];
  for (let i = 0; i < platos.length; i++) {
    await p.click('[data-np=addProd]'); const [n, pr, mix, prep, rec] = platos[i];
    await p.evaluate(i => { const d = document.querySelectorAll('details.np-item')[i]; if (d) d.open = true }, i);
    await llenar(p, cf(`menu.${i}.n`), n); await llenar(p, cf(`menu.${i}.precio`), pr); await llenar(p, cf(`menu.${i}.mix`), mix); await llenar(p, cf(`menu.${i}.prep`), prep);
    for (let j = 0; j < rec.length; j++) {
      await p.evaluate(i => { const d = document.querySelectorAll('details.np-item')[i]; if (d) d.open = true }, i);
      await p.click(`[data-np=addRec][data-k="${i}"]`);
      await p.evaluate(i => { const d = document.querySelectorAll('details.np-item')[i]; if (d) d.open = true }, i);
      await p.selectOption(cf(`menu.${i}.receta.${j}.ins`), await p.evaluate(k => ui.crear.cfg.insumos[k].id, rec[j][0]));
      await llenar(p, cf(`menu.${i}.receta.${j}.q`), rec[j][1]);
    }
  }
  const costoPollo = await p.evaluate(() => NP.calcular(ui.crear.cfg).productos[0].costo);
  ok('el costo de la salteña de pollo se calcula con su receta (0,08 kg × 12 + 0,06 kg × 38 + 1 bolsa × 0,30 = Bs 3,54)', Math.abs(costoPollo - 3.54) < 1e-9, costoPollo);
  ok('la tabla de costos se actualiza mientras escribes', /3,54/.test(await p.textContent('#np-live')));
  await foto(p, '04-paso3-menu-movil');
  await sig(p); ok('después del menú pregunta tus ventas (paso «Tus ventas»)', (await paso(p)) === 9 && /Paso 4 de 8/.test(await p.textContent('.crea-h')));
  await sig(p); ok('sin ventas estimadas no avanza', (await paso(p)) === 9);
  await p.fill('[data-cf="evaluacion.est.clientesDia"]', '60'); await p.fill('[data-cf="evaluacion.est.platosCliente"]', '1.5'); await p.fill('[data-cf="evaluacion.est.diasMes"]', '26'); await p.waitForTimeout(150);
  ok('al escribir tus ventas ves platos al día y ventas del mes', /90/.test(await p.textContent('#np-live')) && /Ventas de un mes normal/.test(await p.textContent('#np-live')));
  await foto(p, '04b-paso-ventas-movil');
  await sig(p); ok('pasa a Personal y gastos', (await paso(p)) === 3);
  await llenar(p, cf('personal.capLocal'), 220);
  await p.click('[data-np=addPuesto]'); await llenar(p, cf('personal.puestos.0.n'), 'Hornera'); await llenar(p, cf('personal.puestos.0.sueldo'), 2500);
  await sig(p); ok('un sueldo menor al salario mínimo bloquea el paso con un mensaje claro', (await paso(p)) === 3 && /salario mínimo/.test(await p.textContent('#np-msgs')));
  await llenar(p, cf('personal.puestos.0.sueldo'), 3400);
  await p.evaluate(() => { document.querySelector('[data-pid=gastos-otros]').open = true });
  for (const [k, v] of [['alquiler', 1200], ['luz', 250], ['agua', 60], ['gas', 300], ['internet', 80], ['transporte', 200], ['publicidad', 100], ['mantenimiento', 80], ['otros', 50], ['patente', 400]]) await llenar(p, cf('gastos.' + k), v);
  await foto(p, '05-paso4-personal-movil');
  await sig(p); ok('pasa a «Dinero para empezar»', (await paso(p)) === 4);
  await llenar(p, cf('presupuesto.capital'), 15000); await llenar(p, cf('presupuesto.equipos'), 20000);
  await sig(p); ok('un presupuesto imposible (gastos mayores al dinero) muestra una advertencia clara y no avanza', (await paso(p)) === 4 && /superan el dinero disponible/.test(await p.textContent('#np-msgs')));
  await foto(p, '06-paso5-capital-error-movil');
  await llenar(p, cf('presupuesto.equipos'), 8000); await llenar(p, cf('presupuesto.acondicionamiento'), 1500); await llenar(p, cf('presupuesto.reserva'), 1000);
  await sig(p); ok('con un presupuesto posible pasa directo al resultado «¿Te conviene?»', (await paso(p)) === 7 && !!(await p.$('#np-veredicto')));
  ok('el resultado muestra la conclusión y lo que puedes hacer', /Ganancia de un mes normal/.test(await p.textContent('#np-veredicto')));
  await foto(p, '08-resultado-movil');
  await p.click('[data-np=ir][data-k="2"]'); ok('se puede regresar a un paso anterior', (await paso(p)) === 2);
  ok('en los pasos anteriores se ve el marcador con la ganancia y la conclusión', !!(await p.$('.np-marc')) && /Ganarías al mes/.test(await p.textContent('.np-marc')));
  await p.click('.np-marc'); ok('tocar el marcador lleva al resultado', (await paso(p)) === 7);
  ok('el asistente no tiene desplazamiento horizontal', (await desborde(p)) <= 0);
  // borrador: recargar no pierde lo escrito
  await p.waitForTimeout(500); await p.reload(); await p.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready);
  await p.click('[data-np=abrir]'); await p.click('[data-np=seguirBorrador]'); ok('el borrador del asistente se recupera al recargar la página', await p.evaluate(() => ui.crear.cfg.identidad.empresa === 'Salteñería Doña Rosa' && ui.crear.cfg.menu.length === 3 && ui.crear.borrador));
  await p.evaluate(() => { ui.crear.max = 7; ui.crear.paso = 7; ui.crear.cfg.evaluacion.est.clientesDia = null; render() });
  ok('sin estimaciones de ventas el resultado las pide', (await paso(p)) === 7 && /Completa tus estimaciones/.test(await p.textContent('#np-live')));
  ok('el botón «Practicar 12 meses» aparece desactivado', await p.evaluate(() => document.querySelector('.np-nav [data-np=crear]').getAttribute('aria-disabled') === 'true')); await p.click('[data-np=crear]', { force: true }); ok('sin estimaciones no deja crear la partida', await p.evaluate(() => !document.querySelector('.modal [data-np=confirmar]')));
  await p.evaluate(() => { ui.crear.paso = 7; render() }); await p.fill('[data-cf="evaluacion.est.clientesDia"]', '60'); await p.waitForTimeout(150);
  ok('con las estimaciones aparece el informe «Así podría funcionar tu negocio»', !!(await p.$('#np-informe')) && /Así podría funcionar tu negocio/.test(await p.textContent('#np-informe')));
  await p.click('[data-np=crear]'); await p.waitForSelector('.modal [data-np=confirmar]');
  ok('antes de crear explica que es una práctica de 12 meses y pide confirmación', /¿Simulamos 12 meses de Salteñería Doña Rosa\?/.test(await p.textContent('.modal')) && /No crea ningún negocio real/.test(await p.textContent('.modal')));
  await p.selectOption('.modal [data-np-esc]', 'pequeno'); await p.waitForTimeout(100);
  ok('la situación inicial de la práctica se elige al crearla', await p.evaluate(() => ui.crear.cfg.escenario === 'pequeno') && !!(await p.$('.modal [data-np=confirmar]')));
  await foto(p, '09-confirmacion-movil', false);
  await p.click('.modal [data-np=confirmar]'); await p.waitForFunction(() => s && s.biz === 'propio');
  const ini = await p.evaluate(() => { const c = NP.calcular(s.cfg); return { caja: s.cash, c0: c.caja0, inv: valorInv(s), ic: c.invCosto, tab: ui.tab, nombre: s.name, rev: s.rep, bal: balance(s).dif } });
  ok('al confirmar empieza la partida con la caja y el inventario calculados', ini.tab === 'sim' && Math.abs(ini.caja - ini.c0) < .01 && Math.abs(ini.inv - ini.ic) < .01 && ini.nombre === 'Salteñería Doña Rosa' && ini.rev === 50 && Math.abs(ini.bal) < .01, ini);
  ok('la simulación muestra los precios del menú y los ingredientes a comprar', !!(await p.$('.np-aj [data-npp="0"]')) && /Salteña de pollo/.test(await p.textContent('.np-aj')));
  await foto(p, '10-simulacion-mes1-movil');
  // precios por plato
  const d0 = await p.evaluate(() => proj(s).demand);
  await p.fill('[data-npp="0"]', '8'); await p.click('[data-np=precios]');
  ok('subir el precio de un plato sube el precio promedio y baja la demanda (regla de demanda)', await p.evaluate(d0 => Math.abs(NP.precios(s)[0] - 8) < 1e-9 && proj(s).demand < d0, d0));
  // jugar 12 meses
  const balances = []; let mesesCerrados = 0;
  for (let i = 0; i < 900; i++) {
    const f = await p.evaluate(() => s && s.phase); if (!f || f === 'end') break;
    if (f === 'intro') await p.click('#stage [data-act=go]');
    else if (f === 'dec') { await p.locator('.opt').nth(i % 3).click(); await p.waitForFunction(() => s && s.phase !== 'dec') }
    else if (f === 'res') await p.click('[data-act=next]');
    else if (f === 'month') {
      balances.push(await p.evaluate(() => Math.abs(balance(s).dif))); mesesCerrados++;
      if (mesesCerrados === 1) {
        await p.click('.bnav [data-tab=fin]');
        ok('Finanzas muestra el menú por plato y el consumo de insumos del mes cerrado', /Consumo de insumos · mes 1/.test(await p.textContent('#app')) && /Salteña de carne/.test(await p.textContent('#app')));
        const ctrl = await p.evaluate(() => NP.insumosMes(s, s.hist[1]).every(x => Math.abs(x.inicial + x.comprado - x.consumido - x.perdido - x.final) < 1e-6));
        ok('en pantalla, cada insumo cumple: inicial + comprado − usado − perdido = final', ctrl);
        ok('Finanzas no tiene desplazamiento horizontal en celular', (await desborde(p)) <= 0);
        await foto(p, '11-finanzas-menu-insumos-movil');
        await p.click('.bnav [data-tab=det]'); ok('el Detalle contable funciona con el negocio propio y cuadra', await p.evaluate(() => /Cada subtotal coincide/.test(document.body.innerText)));
        await p.click('.bnav [data-tab=sim]');
      }
      if (mesesCerrados === 3) {
        // guardado en el navegador sin cuenta: recargar y continuar
        const antes = await p.evaluate(() => JSON.stringify({ cash: s.cash, month: s.month, inv: s.inv, phase: s.phase, precio: s.price }));
        await p.reload(); await p.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready);
        ok('sin cuenta, la portada ofrece continuar el negocio propio guardado en el navegador', !!(await p.$('[data-np=continuarLocal]')));
        await p.click('[data-np=continuarLocal]'); await p.waitForFunction(() => s && s.biz === 'propio');
        const despues = await p.evaluate(() => JSON.stringify({ cash: s.cash, month: s.month, inv: s.inv, phase: s.phase, precio: s.price }));
        ok('al recargar la página y continuar, la partida del negocio propio es idéntica', antes === despues, { antes, despues });
      }
      await p.click('[data-act=month]');
    }
  }
  ok(`los 12 meses se juegan completos desde la interfaz (${mesesCerrados} cierres)`, (await p.evaluate(() => s.phase)) === 'end' && (mesesCerrados === 12 || await p.evaluate(() => !!s.bankrupt)));
  ok('el balance cuadró en todos los cierres', balances.length > 0 && balances.every(x => x < .01), balances);
  await foto(p, '12-final-movil');
  await p.context().close();

  // ---------- 3. Con cuenta: el negocio propio se guarda en el servidor y se recupera ----------
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }); await ctx.route('**/*', r => (r.request().url().startsWith(URL) ? r.continue() : r.abort()));
  const q = await nueva(1280, 900, ctx);
  await q.click('#acct [data-k=register]');
  await q.fill('#au-name', 'Prueba Propio'); await q.fill('#au-username', 'pruebapropio'); await q.fill('#au-email', 'propio@ejemplo.test');
  await q.fill('#au-password', 'clave-segura-1'); await q.fill('#au-password2', 'clave-segura-1'); await q.click('#authform button[type=submit]');
  await q.waitForFunction(() => ACC.me);
  await q.click('[data-tab=inicio]'); await q.click('[data-np=abrir]'); await q.click('[data-np=ejemplo]');
  await foto(q, '13-paso1-identidad-escritorio');
  for (let i = 0; i < 7; i++) { await sig(q); if (i === 1) await foto(q, '14-paso3-menu-escritorio'); }
  await foto(q, '15-paso7-revision-escritorio');
  await q.click('[data-np=crear]'); await q.click('.modal [data-np=confirmar]'); await q.waitForFunction(() => s && s.biz === 'propio');
  await q.click('#stage [data-act=go]'); await q.locator('.opt').first().click(); await q.waitForFunction(() => s.phase === 'res');
  await q.waitForFunction(() => !ACC.busy); await q.waitForTimeout(400);
  await foto(q, '16-simulacion-escritorio');
  const g = await q.evaluate(async () => (await (await fetch('/api/games')).json()).games[0]);
  ok('con cuenta, el servidor guarda la partida del negocio propio (modalidad «propio»)', g && g.biz === 'propio' && g.company === 'Burger del Barrio' && g.status === 'en_curso', g && { biz: g.biz, company: g.company });
  const antes = await q.evaluate(() => JSON.stringify({ cash: s.cash, qi: s.qi, phase: s.phase, cfg: s.cfg.identidad.empresa }));
  await q.goto(URL); await q.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready);
  await q.click('[data-pact=resume]'); await q.waitForFunction(() => s && s.biz === 'propio');
  const despues = await q.evaluate(() => JSON.stringify({ cash: s.cash, qi: s.qi, phase: s.phase, cfg: s.cfg.identidad.empresa }));
  ok('al volver a entrar y continuar, la partida del negocio propio es idéntica', antes === despues, { antes, despues });
  await q.click('[data-tab=fin]'); await foto(q, '17-finanzas-escritorio');
  ok('Finanzas en escritorio sin desplazamiento horizontal', (await desborde(q)) <= 0);
  // una partida de Comida rápida en la misma cuenta no se mezcla con el negocio propio
  await q.click('[data-tab=inicio]'); await q.click('[data-act=negocio][data-k=comida]'); await q.click('[data-act=start]'); await q.waitForFunction(() => !ACC.busy); await q.waitForTimeout(300);
  const gs = await q.evaluate(async () => (await (await fetch('/api/games')).json()).games.map(x => x.biz + ':' + x.status).join('|'));
  ok('una partida nueva de Comida rápida no interfiere: el negocio propio queda registrado aparte', /comida:en_curso/.test(gs) && /propio:abandonada/.test(gs), gs);
  await ctx.close();

  ok('sin errores de JavaScript en ninguna pantalla', errores.length === 0, errores);
  await browser.close(); srv.kill();
  console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1) });
