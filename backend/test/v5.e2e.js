// Pruebas en navegador de la V5: identidad (logo, ícono, manifiesto), navegación inferior, presentación de cada negocio,
// simulación de 12 meses, Finanzas y Progreso, escenas que reaccionan a cada decisión, plan de compras, consecuencias de
// todas las opciones, uso en celular y capturas de pantalla. Reemplaza a v4.e2e.js (sus comprobaciones siguen aquí).
// Requiere Playwright (no es dependencia del proyecto): npm install --no-save playwright && npx playwright install chromium
// Uso: node test/v5.e2e.js   (las capturas quedan en docs/capturas/)
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('OMITIDA: Playwright no está instalado. Esta prueba no se ejecutó.'); process.exit(0); }
const abrirNegocio = async (p, biz) => { if (biz === 'comida') await p.click('[data-act=negocio][data-k=comida]'); else await p.evaluate(b => { ui.biz = b; ui.setup = {}; ui.info = true; ui.crear = null; render() }, biz) }; // Delivery y Venta en línea están «PRÓXIMAMENTE» en la portada; las pruebas siguen abriéndolas por código
const { spawn } = require('child_process');
const path = require('path'), fs = require('fs');
const PORT = 3976, URL = 'http://localhost:' + PORT, SHOTS = path.join(__dirname, '..', '..', 'docs', 'capturas');
fs.mkdirSync(SHOTS, { recursive: true });
for (const f of fs.readdirSync(SHOTS)) if (f.endsWith('.png')) fs.unlinkSync(path.join(SHOTS, f));
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : fail++; console.log((cond ? 'PASA  ' : 'FALLA ') + name); };

(async () => {
  const srv = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(__dirname, '..', 'server.js')],
    { env: { ...process.env, PORT, SQLITE_PATH: ':memory:', DATABASE_URL: '', NODE_ENV: 'development' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => srv.stdout.once('data', r));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined }).catch(() => chromium.launch());
  const errores = [];
  const nueva = async (w, h) => {
    const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 500, hasTouch: w < 500 });
    await c.route('**/*', r => (r.request().url().startsWith(URL) ? r.continue() : r.abort())); const p = await c.newPage(); p.on('pageerror', e => errores.push(e.message));
    await p.goto(URL); await p.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready); return p;
  };
  const desborde = p => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  // captura: en página completa la barra inferior fija se pone al final para no tapar el contenido
  const foto = async (p, nombre, completa) => { await p.waitForTimeout(500); const st = await p.addStyleTag({ content: '#toasts{display:none!important}' + (completa ? ' .bnav{position:static!important} body{padding-bottom:0!important}' : '') }); await p.screenshot({ path: path.join(SHOTS, nombre + '.png'), fullPage: !!completa }); await st.evaluate(e => e.remove()) };
  const fotoPanel = async (p, nombre) => { await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(600); await p.locator('.vis .panel').screenshot({ path: path.join(SHOTS, nombre + '.png') }) };
  const fase = p => p.evaluate(() => s && s.phase);
  try {
    // --- Identidad: archivos del logo, ícono y manifiesto ---
    const p0 = await nueva(1280, 900);
    const recursos = await p0.evaluate(async () => { const r = {}; for (const u of ['assets/logo.webp', 'assets/logo.png', 'assets/icono.svg', 'assets/icono-192.png', 'assets/icono-512.png', 'assets/apple-touch-icon.png', 'assets/favicon-32.png', 'manifest.webmanifest']) { const x = await fetch(u); r[u] = x.status + ' ' + x.headers.get('content-type') } const m = await (await fetch('manifest.webmanifest')).json(); r.icons = m.icons.length; r.nombre = m.name; return r });
    ok('el logo, el ícono (SVG y PNG 32/180/192/512) y el manifiesto se sirven con su tipo correcto', Object.entries(recursos).filter(([k]) => k.includes('.')).every(([, v]) => v.startsWith('200 image/') || v.startsWith('200 application/manifest+json')) && recursos.icons === 3 && recursos.nombre === 'Simulador de Negocios');
    ok('el encabezado muestra el ícono compacto y el nombre en versión horizontal', await p0.evaluate(() => { const i = document.querySelector('.brand img'), w = document.querySelector('.brand .wm b'); return i.complete && i.naturalWidth > 0 && /Simulador de/.test(w.textContent) }));
    await p0.context().close();
    // --- Portada, navegación y presentación en varios anchos ---
    for (const [w, h, tag] of [[360, 740, 'movil-360'], [390, 844, 'movil-390'], [412, 915, 'movil-412'], [768, 1024, 'tableta-768'], [1280, 900, 'escritorio-1280']]) {
      const p = await nueva(w, h);
      await p.waitForFunction(() => { const i = document.querySelector('.hero img'); return i && i.complete && i.naturalWidth > 0 });
      const portada = await p.evaluate(() => { const img = document.querySelector('.hero img'), r = img.getBoundingClientRect(); return { cargado: img.complete && img.naturalWidth > 0, ancho: r.width, alt: img.alt } });
      ok(`[${tag}] la portada muestra el logo completo y legible (ancho ${Math.round(portada.ancho)} px, con texto alternativo)`, portada.cargado && portada.ancho >= Math.min(300, w - 40) && /Simulador de Negocios/.test(portada.alt));
      const tarjetas = await p.$$eval('.pick', els => els.map(e => ({ biz: e.dataset.k, svg: e.querySelector('svg') && e.querySelector('svg').dataset.biz, nombre: e.querySelector('b').textContent, alto: e.getBoundingClientRect().height })));
      ok(`[${tag}] la portada ya no muestra la frase «Dirige un negocio durante 12 meses…» ni textos sobre Fernando`, await p.evaluate(() => !/Dirige un negocio durante 12 meses/.test(document.body.innerText) && !/Fernando/.test(document.body.innerText) && !document.querySelector('.hero p')));
      ok(`[${tag}] la portada muestra primero «Crea tu propio negocio», luego Comida rápida y Delivery y Venta de productos con la cinta PRÓXIMAMENTE`, tarjetas.length === 4 && tarjetas.map(t => t.nombre).join('|') === 'Crea tu propio negocio|Comida rápida|Taxi y delivery|Venta de productos' && tarjetas[0].svg === 'propio' && tarjetas[1].svg === 'comida' && tarjetas[2].svg === 'delivery' && tarjetas[3].svg === 'ecommerce' && await p.evaluate(() => [...document.querySelectorAll('.pick.soon')].map(e => e.dataset.k + (e.querySelector('.cinta') ? ':cinta' : '') + (e.querySelector('button') ? ':boton' : '')).join('|') === 'delivery:cinta|ecommerce:cinta'));
      const nav = await p.$$eval('.bnav button', els => els.map(e => ({ t: e.textContent.trim(), h: e.getBoundingClientRect().height, off: e.getAttribute('aria-disabled') === 'true', vis: e.getBoundingClientRect().bottom <= innerHeight + 1 })));
      ok(`[${tag}] la navegación inferior tiene Inicio, Simulación, Finanzas, Detalle y Progreso, visibles y de 44 px o más`, nav.map(x => x.t).join('|') === 'Inicio|Simulación|Finanzas|Detalle|Progreso' && nav.every(x => x.h >= 44 && x.vis));
      ok(`[${tag}] sin partida, Simulación, Finanzas y Detalle aparecen deshabilitadas y no hay desplazamiento horizontal`, nav[1].off && nav[2].off && nav[3].off && !nav[0].off && !nav[4].off && (await desborde(p)) <= 0);
      await p.click('.bnav [data-tab=fin]', { force: true }); // un usuario sí puede tocarlo; Playwright no hace clic en elementos aria-disabled sin force
      ok(`[${tag}] tocar Finanzas sin partida no lleva a una pantalla vacía: se queda en Inicio con las modalidades`, await p.evaluate(() => ui.tab === 'inicio' && document.querySelectorAll('.pick').length === 4));
      await p.click('.bnav [data-tab=prog]');
      ok(`[${tag}] Progreso sin partida muestra contenido (logros y cómo empezar), no una pantalla vacía`, await p.evaluate(() => ui.tab === 'prog' && document.querySelectorAll('.achs .ach').length === 9 && !!document.querySelector('[data-tab=inicio].btn')));
      await p.click('.bnav [data-tab=inicio]');
      if (w === 390 || w === 1280) await foto(p, `01-portada-${tag}`);
      await p.click('[data-act=negocio][data-k=comida]');
      const info = await p.evaluate(() => ({ biz: document.querySelector('.info-art svg').dataset.biz, nivel: document.querySelector('.info-art svg').dataset.nivel, start: !!document.querySelector('[data-act=start]'), back: !!document.querySelector('[data-act=back]'), objetivo: !!document.querySelector('.goal'), hipotetico: /Supuesto del simulador/.test(document.querySelector('.info-txt').textContent) }));
      ok(`[${tag}] la presentación de Comida rápida muestra el carrito, el objetivo, los supuestos documentados y los botones Comenzar y Volver`, info.biz === 'comida' && info.nivel === '0' && info.start && info.back && info.objetivo && info.hipotetico && (await desborde(p)) <= 0);
      if (w === 390) await foto(p, `02-presentacion-comida-${tag}`, true);
      const botones = await p.$$eval('.btn', els => els.filter(e => e.offsetParent).map(e => e.getBoundingClientRect().height));
      ok(`[${tag}] todos los botones visibles miden al menos 40 px de alto`, botones.length > 0 && botones.every(x => x >= 40));
      await p.click('[data-act=back]');
      ok(`[${tag}] "Volver" regresa a la elección de negocio`, (await p.$$('.pick')).length === 4);
      await p.context().close();
    }
    // --- Cada modalidad en celular: simulación, finanzas, progreso, decisión con cambio visible ---
    const p = await nueva(390, 844);
    for (const biz of ['delivery', 'ecommerce', 'comida']) {
      await p.click('.bnav [data-tab=inicio]'); await abrirNegocio(p, biz); await p.click('[data-act=start]');
      const sim = await p.evaluate(() => ({ tab: ui.tab, hud: document.querySelector('.hud-l b').textContent, meses: document.querySelectorAll('.hud .mo').length, svg: document.querySelector('.vis svg').dataset.biz, nivel: document.querySelector('.vis svg').dataset.nivel, mini: document.querySelectorAll('.mini div').length, sbiz: s.biz }));
      ok(`[${biz}] al comenzar ya no aparece el bloque «Bienvenido a tu negocio» con el nombre del negocio`, await p.evaluate(() => !/Bienvenido a tu negocio/i.test(document.body.innerText) && !document.querySelector('#stage .banner')));
      const anim = await p.evaluate(() => document.querySelector('.vis svg').getAnimations({ subtree: true }).filter(a => a.playState === 'running').length);
      ok(`[${biz}] la escena del negocio está animada (${anim} animaciones en curso)`, anim >= 3);
      ok(`[${biz}] al comenzar se abre Simulación con el mes 1 de 12, 12 casillas de meses, la escena de la modalidad e indicadores propios`, sim.tab === 'sim' && sim.hud === 'MES 1 / 12' && sim.meses === 12 && sim.svg === biz && sim.nivel === '0' && sim.mini === 6);
      if (biz === 'comida') await foto(p, '03-simulacion-comida-movil-390');
      await p.click('.bnav [data-tab=fin]');
      const fin = await p.evaluate(() => ({ filas: [...document.querySelectorAll('.fin .ftbl')[0].querySelectorAll('tbody tr td:first-child')].map(td => td.firstChild.textContent.trim()), cuadra: /Activo = Pasivo \+ Patrimonio/.test(document.querySelector('.fin').textContent), dinero: !!document.querySelector('.pfme'), inv: !!document.querySelector('.plan') }));
      const esperado = { comida: ['Platos vendidos (comensales atendidos)', 'Precio promedio por plato', 'Ventas del período', 'Costo de ingredientes', 'Otros gastos operativos', 'Resultado del negocio', 'Caja disponible del negocio', 'Finanzas personales del dueño', 'Capacidad de reposición de insumos'], delivery: ['Pedidos y viajes atendidos', 'Comisión promedio por pedido', 'Ingresos por comisiones', 'Costos operativos por pedidos', 'Uso de la capacidad de la red', 'Resultado', 'Caja'], ecommerce: ['Unidades vendidas', 'Precio promedio de venta', 'Costo de compra de lo vendido', 'Ingresos', 'Inventario disponible', 'Resultado', 'Efectivo disponible para reposición'] }[biz];
      ok(`[${biz}] Finanzas muestra los indicadores propios de la modalidad, el balance que cuadra y el dinero personal`, esperado.every(x => fin.filas.includes(x)) && fin.cuadra && fin.dinero && fin.inv === (biz !== 'delivery'));
      ok(`[${biz}] Finanzas no provoca desplazamiento horizontal en el celular`, (await desborde(p)) <= 0);
      if (biz === 'comida') await foto(p, '06-finanzas-comida-movil-390', true);
      await p.click('.bnav [data-tab=prog]');
      ok(`[${biz}] Progreso muestra el índice, las metas, los logros y la historia`, await p.evaluate(() => !!document.querySelector('.ring') && !!document.querySelector('.tasks') && document.querySelectorAll('.achs .ach').length === 9 && /Historia del negocio/.test(document.body.textContent)));
      await p.click('.bnav [data-tab=sim]'); await p.click('[data-act=go]');
      await p.locator('.opt').first().click(); await p.waitForTimeout(500);
      const res = await p.evaluate(() => ({ phase: s.phase, cambio: !!document.querySelector('.cambio svg'), asiento: !!document.querySelector('details.more .asiento, details.more .note') }));
      ok(`[${biz}] se toma una decisión y el resultado muestra "Lo que cambió en tu negocio" y cómo se registra en las cuentas`, res.phase === 'res' && res.cambio && res.asiento);
      if (biz === 'comida') { await p.evaluate(() => { const d = document.querySelector('details.more:has(.asiento)'); if (d) d.open = true }); await foto(p, '04-resultado-decision-comida-movil-390', true) }
      ok(`[${biz}] la pantalla de resultado no tiene desplazamiento horizontal`, (await desborde(p)) <= 0);
      while (await fase(p) !== 'month') { const f = await fase(p); if (f === 'res') await p.click('[data-act=next]'); else if (f === 'dec') { await p.locator('.opt').nth(1).click(); await p.waitForFunction(() => s && s.phase !== 'dec') } }
      const cierre = await p.evaluate(() => ({ eerr: !!document.querySelector('.card .ftbl'), cuadra: /Activo = Pasivo \+ Patrimonio/.test(document.querySelector('#stage').textContent), btn: document.querySelector('[data-act=month]').textContent }));
      ok(`[${biz}] el cierre del mes 1 muestra el estado de resultados del mes y el balance cuadrado`, cierre.eerr && cierre.cuadra && /Pasar al mes 2/.test(cierre.btn));
      if (biz === 'comida') await foto(p, '05-cierre-mes-comida-movil-390', true);
      await p.click('[data-act=month]');
      ok(`[${biz}] al pasar de mes el contador avanza a MES 2 / 12`, await p.evaluate(() => document.querySelector('.hud-l b').textContent === 'MES 2 / 12'));
      if (biz === 'comida') { await p.click('.bnav [data-tab=prog]'); await foto(p, '07-progreso-comida-movil-390', true); await p.click('.bnav [data-tab=sim]') }
      // Recorre 3 meses más revisando todas las pantallas: no debe aparecer «Fernando» en ningún texto visible
      let vistos = 0, conNombre = [];
      const revisar = async donde => { vistos++; const tx = await p.evaluate(() => document.body.innerText); if (/Fernando/.test(tx)) conNombre.push(donde) };
      for (let i = 0; i < 80 && (await p.evaluate(() => s.month)) <= 4; i++) {
        const f = await fase(p); await revisar(f);
        if (f === 'intro') await p.click('[data-act=go]'); else if (f === 'dec') { await p.locator('.opt').nth(i % 3).click(); await p.waitForFunction(() => s && s.phase !== 'dec') } else if (f === 'res') await p.click('[data-act=next]'); else if (f === 'month') { await p.click('.bnav [data-tab=fin]'); await revisar('finanzas'); await p.click('.bnav [data-tab=prog]'); await revisar('progreso'); await p.click('.bnav [data-tab=sim]'); await p.click('[data-act=month]') } else break;
      }
      ok(`[${biz}] ${vistos} pantallas revisadas en 4 meses (simulación, decisiones, resultados, cierres, finanzas, progreso) sin ninguna mención visible a Fernando`, conNombre.length === 0 && vistos > 15, conNombre);
    }
    // --- Las escenas reaccionan a variables reales del motor ---
    const vis = await p.evaluate(() => {
      const leer = () => { render(); const v = document.querySelector('.vis svg'); return { cli: +v.dataset.clientes, cajas: +v.dataset.cajas, eq: v.dataset.equipos } };
      newGame('comida', {}); s.phase = 'dec'; const base = serialize(), out = {}; // partida nueva de Fernando: escena sin equipos extra
      s = restore(base); out.base = leer();
      s = restore(base); s.rep = clamp(s.rep + 15); s.inno = 40; out.sinDemanda = leer(); // mejoran reputación y tecnología, la demanda casi no cambia
      s = restore(base); s.compraManual = 0; s.inv.u = 0; out.sinCompra = leer();      // sin compras: no hay platos que vender
      s = restore(base); apply(s, { cap: .3 }, 'inversion', 'prueba'); out.equipo = leer();
      s = restore(base); apply(s, { cust: .3 }); out.masDemanda = leer();
      s = restore(base); render(); return out;
    });
    ok('una mejora que no aumenta la demanda no agrega clientes a la escena', vis.sinDemanda.cli === vis.base.cli);
    ok('sin compra de ingredientes no hay platos vendidos: la escena queda sin clientes ni cajas', vis.sinCompra.cli === 0 && vis.sinCompra.cajas === 0);
    ok('una inversión en capacidad hace aparecer equipamiento en el carrito', vis.equipo.eq.split('|').filter(Boolean).length > vis.base.eq.split('|').filter(Boolean).length && /conservadora|plancha/.test(vis.equipo.eq));
    ok('más demanda atendida se ve como más clientes', vis.masDemanda.cli > vis.base.cli);
    const est = await p.evaluate(() => {
      newGame('comida', {}); s.phase = 'dec'; const base = serialize(), leer = () => { render(); const v = document.querySelector('.vis svg'); return { e: v.dataset.estado, vel: getComputedStyle(v).getPropertyValue('--v').trim(), chip: document.querySelector('.chip[class*=est-]').textContent } }, o = {};
      s = restore(base); o.inicial = leer();
      s = restore(base); apply(s, { cust: .3 }); o.crece = leer();             // más clientes, resultado positivo
      s = restore(base); apply(s, { price: .7 }); o.precio = leer();           // precio que espanta clientes: pérdida
      s = restore(base); s.cash = -500; o.caja = leer();                       // caja en rojo
      s = restore(base); render(); return o;
    });
    ok(`el desempeño visual sigue al motor: inicial (${est.inicial.e}) → crece con resultado positivo (${est.crece.e}) → pérdida por precio (${est.precio.e}) → caja en rojo (${est.caja.e})`, est.inicial.e === 'inicial' && est.crece.e === 'favorable' && est.precio.e === 'desfavorable' && est.caja.e === 'critico');
    ok('la velocidad de la animación cambia con el desempeño (favorable más rápida, crítica casi detenida) y hay un indicador de texto', +est.crece.vel > +est.inicial.vel && +est.caja.vel < +est.precio.vel && /Favorable/.test(est.crece.chip) && /Crítico/.test(est.caja.chip));
    await p.evaluate(() => { newGame('comida', {}); s.phase = 'dec'; apply(s, { cust: .3 }); ui.tab = 'sim'; render() }); await fotoPanel(p, '11-estado-favorable-comida-movil-390');
    await p.evaluate(() => { newGame('comida', {}); s.phase = 'dec'; apply(s, { price: .7 }); render() }); await fotoPanel(p, '12-estado-desfavorable-comida-movil-390');
    await p.evaluate(() => { newGame('delivery', {}); s.phase = 'dec'; s.cash = -5000; render() }); await fotoPanel(p, '13-estado-critico-delivery-movil-390');
    await p.emulateMedia({ reducedMotion: 'reduce' }); await p.evaluate(() => render());
    ok('con «reducir movimiento» del sistema no queda ninguna animación en curso', await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('svg.scene')).length === 0));
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await p.evaluate(() => { newGame('comida', {}); s.phase = 'intro'; ui.tab = 'sim'; s = restore(serialize()); render() }); await p.waitForTimeout(100);
    ok('las animaciones siguen funcionando después de cargar una partida guardada', await p.evaluate(() => document.querySelector('.vis svg').getAnimations({ subtree: true }).filter(a => a.playState === 'running').length > 0));
    ok('una partida guardada con el calendario de 5 años (V4) no se carga a medias: restore() la rechaza como versión anterior', await p.evaluate(() => { try { restore(JSON.stringify({ year: 2, queue: [], log: [] })); return false } catch (e) { return e.message === 'version' } }));
    // --- Plan de compras manual ---
    await p.evaluate(() => { newGame('comida', {}); s.phase = 'intro'; ui.tab = 'sim'; render() });
    await p.check('input[name=plan][value=man]'); await p.fill('#plan-u', '0'); await p.click('[data-act=plan]');
    const plan0 = await p.evaluate(() => ({ man: s.compraManual, units: met(s).units }));
    await p.check('input[name=plan][value=auto]'); await p.click('[data-act=plan]');
    ok('el plan de compra manual se guarda y cambia lo que se puede vender; volver a automático lo restablece', plan0.man === 0 && plan0.units < 60 && await p.evaluate(() => s.compraManual === null && met(s).units > 400));
    // --- Todas las decisiones y eventos: la consecuencia aplicada coincide con la documentada ---
    const cons = await p.evaluate(() => {
      const fallos = []; let opciones = 0;
      const lee = (st, k) => ({ cash: st.cash, debt: st.debt, cust: st.cust, price: st.price, vc: st.vc, cap: st.cap, upe: st.upe, emp: st.emp, empP: st.emp, empN: st.emp, rep: st.rep, sat: st.sat, prod: st.prod, inno: st.inno, g: st.g, rate: st.rate, own: st.own, fixed: st.fixedO, pers: st.persO, trib: st.tribO, pay: st.debt, pref: st.pref }[k]);
      for (const biz of ['delivery', 'ecommerce', 'comida']) { // cada modalidad con sus propios textos, efectos y tipos contables
        newGame(biz, {}); const base = serialize();
        for (const d of [...D, ...EV.map(e => ({ ...e, ev: true }))]) d.o.forEach((_, i) => {
          if ((BIZ[biz].excluir || []).includes(d.id)) return;
          s = restore(base); const o = opcion(d, i), tipo = tipoOpcion(d, i); opciones++; s.debt = s.S * 0.3; s.cash = s.S * 0.5; s.rep = 50; s.sat = 50; s.prod = 50; s.inno = 40; s.rate = 0.15; s.persO = s.S * .01; s.tribO = s.S * .01;
          s.capital += s.cash - restore(base).cash - s.debt; const d0 = balance(s).dif; const antes = JSON.parse(JSON.stringify(s)); apply(s, o.e || {}, tipo, 'prueba');
          for (const [k, v] of Object.entries(o.e || {})) {
            if (!v) continue; const a = lee(antes, k), b = lee(s, k);
            const esperado = k === 'pay' ? -1 : Math.sign(v), real = Math.sign(Math.round((b - a) * 1e6));
            const sinEquipos = tipo === 'ventaActivo' && (k === 'cash' || k === 'debt') && afNeto(antes) < 1 && real === 0; // no se puede vender lo que no está registrado
            if (real !== esperado && !(tipo === 'distribucion' && k === 'cash') && !sinEquipos) fallos.push(`${biz} ${d.id}/${'ABCD'[i]}: ${k} esperaba ${esperado} y dio ${real}`);
          }
          if (Math.abs(balance(s).dif - d0) > .01 || Math.abs(d0) > .01) fallos.push(`${biz} ${d.id}/${'ABCD'[i]}: balance descuadrado`);
        });
      }
      s = null; return { opciones, fallos, nd: D.length, ne: EV.length };
    });
    ok(`las ${cons.opciones} opciones (3 modalidades, ${cons.nd} decisiones y ${cons.ne} eventos) mueven cada variable en la dirección documentada y mantienen el balance cuadrado`, cons.fallos.length === 0);
    if (cons.fallos.length) console.log(cons.fallos.slice(0, 10));
    await p.context().close();
    // --- Escritorio: partidas completas de taxi y delivery y de venta de productos ---
    for (const biz of ['delivery', 'ecommerce']) {
      const d = await nueva(1280, 900);
      await abrirNegocio(d, biz); await d.click('[data-act=start]'); await d.click('[data-act=go]');
      if (biz === 'delivery') await foto(d, '08-simulacion-delivery-escritorio');
      for (let i = 0; i < 700; i++) { const f = await fase(d); if (!f || f === 'end') break; if (f === 'dec') { await d.locator('.opt').nth(i % 2).click(); await d.waitForFunction(() => s && s.phase !== 'dec') } else if (f === 'intro') await d.click('[data-act=go]'); else if (f === 'res') await d.click('[data-act=next]'); else await d.click('[data-act=month]') }
      const fin = await d.evaluate(() => ({ phase: s.phase, svg: document.querySelector('.final svg[data-biz]').dataset.biz, nivel: document.querySelector('.final svg[data-biz]').dataset.nivel, dif: document.querySelector('.final svg[data-biz]').dataset.dificultades, quiebra: !!s.bankrupt, meses: s.hist.length - 1, n: s.log.filter(x => !x.yr).length, titulo: document.querySelector('.final h3').textContent }));
      ok(`una partida completa de ${biz} termina con su ilustración (etapa ${fin.nivel}${fin.dif === 'true' ? ', en dificultades' : ''}, final: ${fin.titulo}), ${fin.meses} meses y ${fin.n} situaciones`, fin.phase === 'end' && fin.svg === biz && (fin.quiebra || (fin.meses === 12 && fin.n === 25)) && (!fin.quiebra || fin.dif === 'true'));
      if (biz === 'delivery') await foto(d, '10-resultado-final-delivery-escritorio');
      if (biz === 'ecommerce') { await d.click('.bnav [data-tab=fin]'); await foto(d, '09-finanzas-venta-productos-escritorio', true) }
      await d.context().close();
    }
    ok('sin errores de JavaScript en ninguna pantalla', errores.length === 0);
    if (errores.length) console.log(errores.slice(0, 5));
  } catch (e) { fail++; console.log('FALLA (excepción) ' + e.message.split('\n').slice(0, 14).join(' | ')); }
  await browser.close(); srv.kill();
  console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`);
  process.exit(fail ? 1 : 0);
})();
