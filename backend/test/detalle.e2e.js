// Pruebas en navegador de la revisión 5.2: pantalla «Detalle contable», navegación con 5 secciones, textos corregidos
// de las situaciones, guardado y continuación, y capturas. Ejecutar DESPUÉS de v5.e2e.js (esa prueba vacía docs/capturas).
// Requiere Playwright: npm install --no-save playwright && npx playwright install chromium. Uso: node test/detalle.e2e.js
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('OMITIDA: Playwright no está instalado. Esta prueba no se ejecutó.'); process.exit(0); }
const abrirNegocio = async (p, biz) => { if (biz === 'comida') await p.click('[data-act=negocio][data-k=comida]'); else await p.evaluate(b => { ui.biz = b; ui.setup = {}; ui.info = true; ui.crear = null; render() }, biz) }; // Delivery y Venta en línea están «PRÓXIMAMENTE» en la portada; las pruebas siguen abriéndolas por código
const { spawn } = require('child_process');
const path = require('path'), fs = require('fs');
const PORT = 3978, URL = 'http://localhost:' + PORT, SHOTS = path.join(__dirname, '..', '..', 'docs', 'capturas');
fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { cond ? pass++ : fail++; console.log((cond ? 'PASA  ' : 'FALLA ') + name + (!cond && extra !== undefined ? '  → ' + JSON.stringify(extra).slice(0, 300) : '')); };

(async () => {
  const srv = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(__dirname, '..', 'server.js')],
    { env: { ...process.env, PORT, SQLITE_PATH: ':memory:', DATABASE_URL: '', NODE_ENV: 'development', AUTH_RATE_LIMIT: '500' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => srv.stdout.once('data', r));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined }).catch(() => chromium.launch());
  const errores = [];
  const nueva = async (w, h) => {
    const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 500, hasTouch: w < 500 });
    await c.route('**/*', r => (r.request().url().startsWith(URL) ? r.continue() : r.abort()));
    const p = await c.newPage(); p.on('pageerror', e => errores.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|net::/.test(m.text())) errores.push(m.text()) });
    await p.goto(URL); await p.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready); return p;
  };
  const desborde = p => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const foto = async (p, nombre, completa) => { await p.waitForTimeout(400); const st = await p.addStyleTag({ content: '#toasts{display:none!important}' + (completa ? ' .bnav{position:static!important} body{padding-bottom:0!important}' : '') }); await p.screenshot({ path: path.join(SHOTS, nombre + '.png'), fullPage: !!completa }); await st.evaluate(e => e.remove()) };
  const fotoEl = async (loc, nombre) => { const st = await loc.page().addStyleTag({ content: '#toasts,.bnav{display:none!important}' }); await loc.screenshot({ path: path.join(SHOTS, nombre + '.png') }); await st.evaluate(e => e.remove()) };
  const fase = p => p.evaluate(() => s && s.phase);
  const empezar = async (p, biz) => { await p.click('.bnav [data-tab=inicio]'); await abrirNegocio(p, biz); await p.click('[data-act=start]') };
  // juega hasta cerrar n meses (elige la opción k de cada situación)
  const jugarMeses = async (p, n, k = 0, alEntrar) => {
    await p.click('.bnav [data-tab=sim]');
    for (let i = 0; i < 400; i++) {
      const f = await fase(p), cerrados = await p.evaluate(() => s.hist.length - 1);
      if (!f || f === 'end' || (cerrados >= n && f === 'month')) break;
      if (alEntrar) await alEntrar(p, f);
      if (f === 'dec') { await p.locator('.opt').nth(k).click(); await p.waitForFunction(() => s && s.phase !== 'dec') }
      else if (f === 'intro') await p.click('[data-act=go]'); else if (f === 'res') await p.click('[data-act=next]'); else if (f === 'month') await p.click('[data-act=month]');
    }
  };
  const texto = (p, sel) => p.$eval(sel, e => e.innerText);
  try {
    // --- Escritorio: detalle de un mes cerrado y del mes en curso ---
    const d = await nueva(1280, 900);
    await empezar(d, 'comida'); await jugarMeses(d, 2);
    await d.click('.bnav [data-tab=det]'); await d.waitForSelector('#det-mes');
    const r1 = await d.evaluate(() => { const D = detalleContable(s, ui.det), txt = document.querySelector('.det').innerText, h = s.hist.find(x => x.m === D.mes);
      return { mes: D.mes, cerrado: D.cerrado, ventas: txt.includes(money(h.sales)), resultado: txt.includes(money(h.profit)), cuadra: D.cuadra, ok: /Cada subtotal coincide/.test(txt) && /Activo = Pasivo \+ Patrimonio/.test(txt), secciones: [...document.querySelectorAll('.det .panel h2')].map(x => x.textContent) } });
    ok('Detalle contable abre en el último mes cerrado y muestra ventas y resultado del registro del motor', r1.cerrado && r1.mes === 2 && r1.ventas && r1.resultado && r1.cuadra && r1.ok, r1);
    ok('tiene las secciones pedidas: ingresos, costos y gastos, cálculo del resultado, situación financiera, impuestos, movimientos de la caja y evolución', ['Ingresos', 'Costos y gastos', 'Cálculo del resultado', 'Situación financiera', 'Impuestos', 'Movimientos de la caja', 'Evolución mensual'].every(x => r1.secciones.includes(x)), r1.secciones);
    const filas = await d.evaluate(() => { const D = detalleContable(s, ui.det); return [...document.querySelectorAll('.ftbl.cascada tr')].map((tr, i) => tr.cells[1].textContent === money(D.cascada[i].v)).every(Boolean) && document.querySelectorAll('.ftbl.cascada tr').length === D.cascada.length });
    ok('cada línea del cálculo del resultado en pantalla es la cifra del motor', filas);
    await foto(d, '15-detalle-contable-escritorio', true);
    await fotoEl(d.locator('.det .panel:has(h2:text-is("Movimientos de la caja"))'), '17-detalle-movimientos-caja');
    await d.selectOption('#det-mes', '1'); await d.waitForFunction(() => ui.det === 1);
    ok('el selector de período muestra el mes 1 con sus propias cifras', await d.evaluate(() => document.querySelector('.det').innerText.includes(money(s.hist[1].sales)) && detalleContable(s, 1).mes === 1));
    // mes en curso: decisión, retiro y actualización
    await d.click('.bnav [data-tab=sim]'); await d.click('[data-act=month]'); await d.click('[data-act=go]');
    await d.locator('.opt').first().click(); await d.waitForFunction(() => s.phase === 'res');
    await d.click('.bnav [data-tab=det]'); await d.waitForSelector('#det-mes');
    const r2 = await d.evaluate(() => ({ actual: ui.det === 'actual', ventas: document.querySelector('.det-res').innerText.includes(money(met(s).sales)), res: document.querySelector('.det-res').innerText.includes(money(met(s).profit)) }));
    ok('después de una decisión, el detalle del mes en curso muestra la proyección actualizada (la misma del motor)', r2.actual && r2.ventas && r2.res, r2);
    await d.click('.bnav [data-tab=fin]'); await d.fill('#pf-amt', '300'); await d.click('[data-pf=retiro]');
    await d.click('.bnav [data-tab=det]'); await d.waitForSelector('#det-mes');
    const r3 = await d.evaluate(() => { const t = document.querySelector('.det').innerText; return { caja: t.includes(money(s.cash)), retiro: t.includes(smoney(-300)) } });
    ok('un retiro hecho en Finanzas se refleja en el detalle (caja y retiros del dueño)', r3.caja && r3.retiro, r3);
    // navegación entre las 5 secciones
    const nav = [];
    for (const t of ['inicio', 'sim', 'fin', 'det', 'prog', 'det']) { await d.click(`.bnav [data-tab=${t}]`); nav.push(await d.evaluate(t => ui.tab === t && document.querySelector(`.bnav [data-tab=${t}]`).getAttribute('aria-current') === 'page', t)) }
    ok('la navegación pasa por Inicio, Simulación, Finanzas, Detalle y Progreso y marca la sección activa', nav.every(Boolean), nav);
    await d.click('.bnav [data-tab=fin]');
    ok('Finanzas conserva sus paneles y enlaza al detalle contable', await d.evaluate(() => !!document.querySelector('.fin [data-tab=det]') && /Balance general/.test(document.body.innerText) && /Estado de resultados/.test(document.body.innerText)));
    // --- Delivery: impuestos del régimen general ---
    await empezar(d, 'delivery'); await jugarMeses(d, 1); await d.click('.bnav [data-tab=det]');
    const imp = await d.evaluate(() => { const t = document.querySelector('.det').innerText; return { iue: /IUE/.test(t) && t.includes(money(s.iueProv)), it: /Impuesto a las Transacciones \(IT\)[\s\S]*No modelado/.test(t), iva: /Impuesto al Valor Agregado \(IVA\)[\s\S]*No modelado/.test(t), oficial: /no una declaración ni una liquidación tributaria oficial/.test(t) } });
    ok('delivery: muestra la provisión del IUE pendiente y dice que el IVA y el IT no se calculan', imp.iue && imp.it && imp.iva && imp.oficial, imp);
    await fotoEl(d.locator('.det .panel:has(h2:text-is("Impuestos"))'), '18-detalle-impuestos-delivery');
    // --- Situaciones corregidas (capturas) ---
    await empezar(d, 'comida');
    await d.evaluate(() => { s.queue[0] = D.find(x => x.id === 'riesgos') }); await d.click('[data-act=go]');
    ok('comida: la situación de riesgos ya no habla de un directorio', await d.evaluate(() => /robaron su carrito/.test(document.querySelector('.card').innerText) && !/directorio/i.test(document.body.innerText)));
    await foto(d, '19-situacion-riesgos-comida');
    await d.locator('.opt').first().click(); await d.waitForFunction(() => s.phase === 'res'); await d.evaluate(() => { s.queue[1] = D.find(x => x.id === 'contratar') }); await d.click('[data-act=next]');
    ok('comida: la situación de contratación usa «horas pico» y explica que trabajas solo', await d.evaluate(() => /horas pico/.test(document.querySelector('.card').innerText) && /Atiendes solo/.test(document.querySelector('.card').innerText)));
    await foto(d, '20-situacion-contratar-horas-pico');
    // --- Recorrido de contenido en las 3 modalidades ---
    const malos = [];
    for (const biz of ['delivery', 'ecommerce', 'comida']) {
      await empezar(d, biz);
      await jugarMeses(d, 4, 1, async (p, f) => { const r = await p.evaluate(() => ({ t: document.getElementById('app').innerText, solo: BIZ[s.biz].duenoTrabaja && s.emp - 1 < .05 })); if (/directorio|junta directiva|gerencia|\bpado\b|horas? punta|Fernando/i.test(r.t) || (r.solo && /\btu equipo\b|tus empleados|tu ayudante|te faltan manos/i.test(r.t))) malos.push(biz + ' ' + f + ': ' + r.t.slice(0, 120)) });
    }
    ok('recorrido de 4 meses por modalidad: ninguna pantalla menciona directorio, gerencias, "horas punta/pado" ni empleados inexistentes', malos.length === 0, malos.slice(0, 2));
    await d.context().close();
    // --- Celular ---
    for (const [w, h, tag] of [[360, 740, '360'], [390, 844, '390']]) {
      const m = await nueva(w, h);
      await empezar(m, 'comida'); await jugarMeses(m, 2); await m.click('.bnav [data-tab=det]'); await m.waitForSelector('#det-mes');
      const nv = await m.$$eval('.bnav button', els => els.map(e => ({ h: e.getBoundingClientRect().height, w: e.getBoundingClientRect().width, t: e.textContent.trim() })));
      ok(`[celular ${tag}] la barra inferior muestra las 5 secciones con botones de 44 px o más de alto`, nv.length === 5 && nv.every(x => x.h >= 44 && x.w >= 60), nv);
      ok(`[celular ${tag}] el detalle contable no provoca desplazamiento horizontal`, (await desborde(m)) <= 0, await desborde(m));
      ok(`[celular ${tag}] la tabla de evolución se convierte en tarjetas legibles (sin encabezado de 10 columnas)`, await m.evaluate(() => getComputedStyle(document.querySelector('.ftbl.evol thead')).display === 'none'));
      if (tag === '390') { await foto(m, '16-detalle-contable-celular', true); await foto(m, '21-navegacion-5-secciones-celular') }
      await m.context().close();
    }
    // --- Cuenta: guardar, recargar, continuar: el detalle es idéntico ---
    const c = await nueva(1280, 900);
    await c.click('#acct [data-k=register]');
    await c.fill('#au-name', 'Prueba Detalle'); await c.fill('#au-username', 'pruebadet'); await c.fill('#au-email', 'pruebadet@ejemplo.test');
    await c.fill('#au-password', 'clave-segura-1'); await c.fill('#au-password2', 'clave-segura-1'); await c.click('#authform button[type=submit]');
    await c.waitForFunction(() => ACC.me);
    await empezar(c, 'ecommerce'); await jugarMeses(c, 3);
    await c.waitForFunction(() => !ACC.busy); await c.waitForTimeout(400);
    const antes = await c.evaluate(() => JSON.stringify([1, 2, 3].map(m => detalleContable(s, m))));
    await c.goto(URL); await c.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready);
    await c.click('[data-pact=resume]'); await c.waitForFunction(() => s && s.pf);
    const despues = await c.evaluate(() => JSON.stringify([1, 2, 3].map(m => detalleContable(s, m))));
    ok('partida guardada: al recargar y continuar, el detalle contable de cada mes cerrado es idéntico', antes === despues);
    await jugarMeses(c, 4); await c.click('.bnav [data-tab=det]');
    ok('la partida continuada sigue cerrando meses con el detalle cuadrado', await c.evaluate(() => { const D = detalleContable(s, 4); return D.cuadra && Math.abs(D.situacion.dif) < .01 && Math.abs(D.flujo.dif) < .01 }));
    // partida guardada con la V5.1 (sin los campos nuevos): se abre y el detalle funciona
    const mig = await c.evaluate(() => { const o = JSON.parse(serialize()); o.resAcum += (o.aguiPorPagar || 0) + (o.rtsPorPagar || 0); /* en la V5.1 no existían estas provisiones */ for (const k of ['rev', 'persO', 'tribO', 'aguiPorPagar', 'rtsPorPagar', 'rtsCuotaBim', 'noDedAnio', 'mesNoDed', 'mesFin', 'mesItems', 'ventasAnio', 'flujo']) delete o[k]; o.hist.forEach(h => { for (const k of ['personal', 'fijosOp', 'trib', 'sueldos', 'cargas', 'aguinaldo', 'comision', 'flujo', 'bal', 'items', 'rts']) delete h[k] }); s = restore(JSON.stringify(o)); ui.det = 2; render(); const D = detalleContable(s, 2); return { antiguo: D.antiguo, cuadra: D.cuadra, aviso: /antes de la revisión 5\.2/.test(document.body.innerText), bal: Math.abs(balance(s).dif) < .01 } });
    ok('una partida de la V5.1 se abre: los meses antiguos se muestran sin desglose, con aviso, y el cálculo cuadra', mig.antiguo && mig.cuadra && mig.aviso && mig.bal, mig);
    await c.context().close();
    ok('sin errores de JavaScript ni de consola', errores.length === 0, errores.slice(0, 3));
  } catch (e) { fail++; console.log('FALLA (excepción) ' + e.message.split('\n').slice(0, 10).join(' | ')); }
  await browser.close(); srv.kill();
  console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`);
  process.exit(fail ? 1 : 0);
})();
