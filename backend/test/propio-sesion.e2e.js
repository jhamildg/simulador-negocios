// Negocio propio con cuenta: guardar, cerrar sesión, volver a ingresar, continuar y terminar los 12 meses.
// Usa SQLite en memoria por defecto. Con PRUEBA_PG=postgres://... usa esa base PostgreSQL (necesita el paquete «pg»).
// Uso: node test/propio-sesion.e2e.js
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('OMITIDA: Playwright no está instalado. Esta prueba no se ejecutó.'); process.exit(0); }
const { spawn } = require('child_process'), path = require('path');
const PORT = 3991, URL = 'http://localhost:' + PORT, PG = process.env.PRUEBA_PG || '';
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { cond ? pass++ : fail++; console.log((cond ? 'PASA  ' : 'FALLA ') + name + (!cond && extra !== undefined ? '  → ' + JSON.stringify(extra).slice(0, 400) : '')); };

(async () => {
  let motor = '';
  const srv = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(__dirname, '..', 'server.js')],
    { env: { ...process.env, PORT, SQLITE_PATH: ':memory:', DATABASE_URL: PG, NODE_ENV: 'development', AUTH_RATE_LIMIT: '500' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => srv.stdout.once('data', d => { motor = String(d); r() }));
  console.log('Servidor:', motor.trim());
  ok(`la base de datos es ${PG ? 'PostgreSQL' : 'SQLite'}`, PG ? /PostgreSQL/.test(motor) : /SQLite/.test(motor), motor);
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined }).catch(() => chromium.launch());
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.route('**/*', r => (r.request().url().startsWith(URL) ? r.continue() : r.abort()));
  const p = await ctx.newPage(); p.setDefaultTimeout(20000); const errores = []; p.on('pageerror', e => errores.push(e.message));
  const abrir = async () => { await p.goto(URL); await p.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready) };
  const foto = () => p.evaluate(() => JSON.stringify({ cash: s.cash, debt: s.debt, month: s.month, qi: s.qi, phase: s.phase, inv: s.inv, price: s.price, precios: s.precios, hist: s.hist.length, pf: s.pf, cfg: s.cfg, rep: s.rep, sat: s.sat, cola: s.queue.map(d => d.id), af: s.af, deuda: s.debt, compra: s.compraManual }));
  const guardado = () => p.waitForFunction(() => !ACC.busy).then(() => p.waitForTimeout(400));
  const usuario = 'sesion' + Date.now().toString(36);

  await abrir();
  await p.click('#acct [data-k=register]');
  await p.fill('#au-name', 'Prueba Sesión'); await p.fill('#au-username', usuario); await p.fill('#au-email', usuario + '@ejemplo.test');
  await p.fill('#au-password', 'clave-segura-1'); await p.fill('#au-password2', 'clave-segura-1'); await p.click('#authform button[type=submit]');
  await p.waitForFunction(() => ACC.me);
  await p.click('[data-tab=inicio]'); await p.click('[data-np=abrir]'); await p.click('[data-np=ejemplo]');
  for (let i = 0; i < 7; i++) await p.click('[data-np=sig]');
  await p.click('[data-np=crear]'); await p.click('.modal [data-np=confirmar]'); await p.waitForFunction(() => s && s.biz === 'propio');
  // cambiar un precio, tomar decisiones y cerrar el mes 1; quedar a mitad del mes 2
  await p.fill('[data-npp="1"]', '30'); await p.click('[data-np=precios]');
  ok('el precio editado de un plato queda aplicado', await p.evaluate(() => Math.abs(NP.precios(s)[1] - 30) < 1e-6));
  await p.fill('#plan-u', '900'); await p.check('input[name=plan][value=man]', { force: true }); await p.click('[data-act=plan]');
  for (let i = 0; i < 60; i++) {
    const f = await p.evaluate(() => s.phase), m = await p.evaluate(() => s.month);
    if (m === 2 && f === 'res') break; // el progreso se guarda después de cada decisión
    if (f === 'intro') await p.click('#stage [data-act=go]');
    else if (f === 'dec') { await p.locator('.opt').nth(i % 3).click(); await p.waitForFunction(() => s.phase !== 'dec') }
    else if (f === 'res') await p.click('[data-act=next]');
    else if (f === 'month') await p.click('[data-act=month]');
  }
  await guardado();
  const antes = await foto();
  ok('la partida queda a mitad del mes 2 (después de una decisión) con un precio y un plan de compra propios', await p.evaluate(() => s.month === 2 && s.phase === 'res' && s.qi === 0 && Array.isArray(s.precios) && s.compraManual === 900));

  // cerrar sesión
  await p.click('#acct [data-pact=logout]'); await p.waitForFunction(() => !ACC.me);
  ok('al cerrar sesión no queda ninguna partida abierta en la pantalla', await p.evaluate(() => s === null && ui.tab === 'inicio'));
  ok('sin sesión, la API ya no entrega las partidas', await p.evaluate(async () => (await fetch('/api/games')).status === 401));
  // volver a ingresar (otra visita: se recarga la página)
  await abrir();
  await p.click('#acct [data-k=login]'); await p.fill('#au-ident', usuario); await p.fill('#au-password', 'clave-segura-1'); await p.click('#authform button[type=submit]');
  await p.waitForFunction(() => ACC.me);
  await p.click('[data-tab=inicio]'); await p.waitForSelector('[data-pact=resume]', { timeout: 10000 }).catch(() => {});
  ok('al volver a ingresar, Inicio ofrece continuar el negocio propio', /Burger del Barrio/.test(await p.textContent('#app')) && !!(await p.$('[data-pact=resume]')));
  await p.click('[data-pact=resume]'); await p.waitForFunction(() => s && s.biz === 'propio');
  const despues = await foto();
  const A = JSON.parse(antes), Bq = JSON.parse(despues), dif = Object.keys(A).filter(k => JSON.stringify(A[k]) !== JSON.stringify(Bq[k])).map(k => ({ k, antes: JSON.stringify(A[k]).slice(0, 160), despues: JSON.stringify(Bq[k]).slice(0, 160) }));
  ok('el estado recuperado es idéntico: caja, deuda, inventario, precios, plan de compra, historial, finanzas personales, configuración y situación pendiente', antes === despues, dif);
  ok('la ficha del motor se reconstruyó desde la configuración guardada', await p.evaluate(() => BIZ.propio && BIZ.propio.def === 'Burger del Barrio' && Math.abs(balance(s).dif) < .01));
  // continuar hasta el final, volviendo a la compra automática
  await p.click('#stage [data-act=next]'); await p.waitForFunction(() => s.phase === 'dec');
  ok('después de continuar, la siguiente situación del mes 2 se abre normalmente', await p.evaluate(() => s.month === 2 && s.qi === 1));
  await p.click('.bnav [data-tab=fin]'); await p.check('input[name=plan][value=auto]', { force: true }); await p.click('[data-act=plan]'); await p.click('.bnav [data-tab=sim]');
  let cierres = 0;
  for (let i = 0; i < 900; i++) {
    const f = await p.evaluate(() => s && s.phase); if (!f || f === 'end') break;
    if (f === 'intro') await p.click('#stage [data-act=go]');
    else if (f === 'dec') { await p.locator('.opt').nth(i % 2).click(); await p.waitForFunction(() => s.phase !== 'dec') }
    else if (f === 'res') await p.click('[data-act=next]');
    else if (f === 'month') { cierres++; if (await p.evaluate(() => Math.abs(balance(s).dif) > .01)) ok('balance cuadrado al cierre', false); await p.click('[data-act=month]') }
  }
  await guardado();
  ok(`la partida continuada termina los 12 meses (${cierres} cierres después de volver a ingresar)`, await p.evaluate(() => s.phase === 'end' && (s.month === 12 || s.bankrupt)));
  const g = await p.evaluate(async () => (await (await fetch('/api/games')).json()).games.find(x => x.biz === 'propio'));
  ok('el servidor registra la partida del negocio propio como completada', g && g.status === 'completada' && g.result && typeof g.result.index === 'number', g);
  const full = await p.evaluate(async id => (await (await fetch('/api/games/' + id)).json()).game, g.id);
  const st = JSON.parse(full.state);
  ok('el estado guardado en la base contiene la configuración completa y el historial de 12 meses', st.biz === 'propio' && st.cfg && st.cfg.menu.length === 4 && st.cfg.insumos.length === 10 && st.hist.length === st.month + 1 && (st.month === 12 || st.bankrupt) && full.biz === 'propio', { biz: st.biz, hist: st.hist.length, mes: st.month, quiebra: st.bankrupt, fase: st.phase, enPagina: await p.evaluate(() => [s.month, s.bankrupt, s.phase, s.hist.length]) });
  ok('la partida terminada se puede ver en «Mis partidas»', await (async () => { await p.click('#acct [data-k=games]'); return /Burger del Barrio/.test(await p.textContent('#app')) && /Tu propio negocio/.test(await p.textContent('#app')) })());
  ok('sin errores de JavaScript', errores.length === 0, errores);
  await browser.close(); srv.kill();
  console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1) });
