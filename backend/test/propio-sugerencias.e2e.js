// En navegador (celular de 390 px): sugerencias según el tipo de establecimiento, explicación del inventario inicial,
// costeo de cada plato, ingredientes faltantes y cambio de tipo sin perder datos. Capturas en docs/capturas-sugerencias/.
// Uso: node test/propio-sugerencias.e2e.js
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('OMITIDA: Playwright no está instalado. Esta prueba no se ejecutó.'); process.exit(0); }
const { spawn } = require('child_process'), path = require('path'), fs = require('fs');
const PORT = 3993, URL = 'http://localhost:' + PORT, SHOTS = path.join(__dirname, '..', '..', 'docs', 'capturas-sugerencias');
fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { cond ? pass++ : fail++; console.log((cond ? 'PASA  ' : 'FALLA ') + name + (!cond && extra !== undefined ? '  → ' + JSON.stringify(extra).slice(0, 400) : '')); };

(async () => {
  const srv = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT, SQLITE_PATH: ':memory:', DATABASE_URL: '', NODE_ENV: 'development' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => srv.stdout.once('data', r));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined }).catch(() => chromium.launch());
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.route('**/*', r => (r.request().url().startsWith(URL) ? r.continue() : r.abort()));
  const p = await ctx.newPage(); p.setDefaultTimeout(15000); const errores = []; p.on('pageerror', e => errores.push(e.message));
  await p.goto(URL); await p.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready);
  const foto = (n, sel) => sel ? p.locator(sel).first().screenshot({ path: path.join(SHOTS, n + '.png') }) : p.screenshot({ path: path.join(SHOTS, n + '.png'), fullPage: true });
  const ir = async k => { await p.evaluate(k => { ui.crear.max = Math.max(ui.crear.max, k); ui.crear.paso = k; render() }, k) };
  const nombres = () => p.evaluate(() => ui.crear.cfg.insumos.map(x => x.n));
  const texto = sel => p.textContent(sel);
  const desborde = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

  await p.click('[data-np=abrir]'); await p.click('[data-np=ejemplo]');
  // 1. hamburguesería
  await ir(1);
  ok('Insumos de una hamburguesería: carne, pan, queso, lechuga, tomate, cebolla, papa, aceite, salsas y envases', (await nombres()).join('|') === 'Carne para hamburguesa|Pan de hamburguesa|Queso en láminas|Lechuga|Tomate|Cebolla|Papa|Aceite|Salsas (kétchup, mayonesa, mostaza)|Envase descartable');
  ok('la pantalla dice que los precios son valores ilustrativos y marca cada insumo como «Sugerencia»', /valores ilustrativos/.test(await texto('#app')) && (await p.$$('.np-item .np-tag.sug')).length === 10 && /Precio ilustrativo/.test(await texto('#app')));
  // 2. explicaciones del inventario inicial
  // V5.3.1: las explicaciones están en «¿Qué significan estas cifras?» (desplegable)
  const exp = await p.$eval('[data-pid=como-inv]', e => e.textContent.replace(/\s+/g, ' '));
  ok('«Valor de lo que anotaste» explica: existencias × precio de compra de todos los insumos', /Valor de lo que anotaste: existencias × precio de compra de todos tus insumos/.test(exp));
  ok('«Platos completos» explica que depende del insumo que primero se agota', /Platos completos: cuántos platos alcanzas a preparar; manda el insumo que se acaba primero/.test(exp));
  ok('«Lo que realmente se compra» explica que solo se compran los ingredientes de los platos completos', /Lo que realmente se compra: solo los ingredientes de esos platos completos/.test(exp));
  const det = await p.$$eval('.np-inv small', els => els.map(e => e.textContent.trim()));
  ok('cada monto muestra además el dato de tu negocio: el insumo que se agota y cuánto menos se compra', /Se agota primero: Carne para hamburguesa \(25 kg/.test(det[1]) && /menos: los ingredientes que sobran/.test(det[2]), det);
  await foto('03-inventario-explicado-movil', '.np-live');
  await p.evaluate(() => window.scrollTo(0, 0)); await foto('02-insumos-sugeridos-hamburgueseria-movil');
  // 3. costeo del plato y efecto de cambiar el precio de un insumo
  await ir(2); await p.evaluate(() => document.querySelectorAll('details.np-item')[0].open = true);
  const costo0 = await p.evaluate(() => NP.calcular(ui.crear.cfg).productos[0].costo);
  const tabla = await p.$$eval('details.np-item[open] .np-cost tbody tr', trs => trs.map(t => t.textContent.replace(/\s+/g, ' ').trim()));
  ok('cada plato muestra su receta con cantidad × precio de compra = costo utilizado y el costo de preparación', tabla.some(t => /Carne para hamburguesa\s*0,12 kg × Bs 52,00\s*Bs 6,24/.test(t)) && tabla.some(t => /Costo de preparación\s*Bs 10,76/.test(t)), tabla);
  const rent0 = await texto('details.np-item[open] .np-rent');
  ok('muestra costo, precio de venta, ganancia por unidad y margen sobre ventas (Bs 20 − Bs 10,76 = Bs 9,24; 46,20 %)', /Costo de preparación\s*Bs 10,76/.test(rent0) && /Precio de venta\s*Bs 20,00/.test(rent0) && /Ganancia estimada por unidad\s*Bs 9,24/.test(rent0) && /46,20 %/.test(rent0), rent0);
  await foto('04-costeo-plato-movil', 'details.np-item[open]');
  await p.fill('[data-cf="menu.0.precio"]', '24');
  ok('al cambiar el precio de venta se recalculan al instante la ganancia (Bs 13,24) y el margen (55,17 %)', /Bs 13,24/.test(await texto('details.np-item[open] .np-rent')) && /55,17 %/.test(await texto('details.np-item[open] .np-rent')));
  await ir(1); await p.evaluate(() => { const i = ui.crear.cfg.insumos.findIndex(x => x.n === 'Carne para hamburguesa'); document.querySelectorAll('details.np-item')[i].open = true });
  const iCarne = await p.evaluate(() => ui.crear.cfg.insumos.findIndex(x => x.n === 'Carne para hamburguesa'));
  await p.fill(`[data-cf="insumos.${iCarne}.costo"]`, '60');
  ok('al editar una sugerencia, su etiqueta pasa a «Sugerencia editada»', await p.evaluate(i => ui.crear.cfg.insumos[i].editado === true, iCarne) && /Sugerencia editada/.test(await texto(`details.np-item[data-pid="carne_hamb"]`)));
  await ir(2);
  const costo1 = await p.evaluate(() => NP.calcular(ui.crear.cfg).productos.map(x => x.costo));
  ok('subir la carne de Bs 52 a Bs 60 sube el costo de cada hamburguesa en «kg de carne de su receta × Bs 8»', Math.abs(costo1[0] - (costo0 + .12 * 8)) < 1e-9 && /Bs 11,72/.test(await texto('[data-live="p0"]')), { costo0, costo1 });
  // 4. idea con ingrediente faltante
  ok('las ideas de la hamburguesería incluyen «Salchipapa» y avisan que falta «Salchicha»', /Salchipapa/.test(await texto('.np-ideas')) && /Falta en tus insumos: Salchicha/.test(await texto('.np-ideas')));
  await foto('05-ideas-ingrediente-faltante-movil', '.np-ideas');
  await p.click('.np-ideas [data-np=idea][data-con="1"]');
  ok('«Agregar con el insumo que falta» agrega el plato y la salchicha a los insumos', await p.evaluate(() => ui.crear.cfg.menu.some(m => m.n === 'Salchipapa') && ui.crear.cfg.insumos.some(x => x.n === 'Salchicha' && x.cantidad === 0)));
  // 5. receta con un ingrediente inexistente
  await p.evaluate(() => { ui.crear.cfg.menu[0].receta.push({ ins: 'borrado', q: 1 }); render() }); await p.evaluate(() => document.querySelectorAll('details.np-item')[0].open = true);
  ok('una receta con un ingrediente que no existe se marca como faltante', /Falta: elige un insumo/.test(await texto('details.np-item[open] .np-rec')) && /no está en tus insumos/.test(await texto('details.np-item[open] .np-cost')));
  await p.click('[data-np=sig]');
  ok('y no deja avanzar hasta corregirla, con un mensaje claro', await p.evaluate(() => ui.crear.paso === 2) && /hay un ingrediente que no está en tus insumos/.test(await texto('#np-msgs')));
  await p.evaluate(() => { ui.crear.cfg.menu[0].receta.pop(); render() });
  // 6. eliminar un insumo que usan las recetas
  await ir(1); const iPan = await p.evaluate(() => ui.crear.cfg.insumos.findIndex(x => x.n === 'Pan de hamburguesa'));
  await p.evaluate(i => { const d = document.querySelectorAll('details.np-item')[i]; d.open = true; d.querySelector('.np-mas').open = true }, iPan); await p.click(`[data-np=delIns][data-k="${iPan}"]`);
  ok('eliminar un insumo que usan los platos pide confirmación y dice en qué platos se usa', /se usa en 4 platos/.test(await texto(`details.np-item[data-pid="pan_hamb"]`)) && /Hamburguesa clásica/.test(await texto(`details.np-item[data-pid="pan_hamb"] .np-msg`)));
  await foto('06-eliminar-insumo-usado-movil', 'details.np-item[data-pid="pan_hamb"]');
  await p.click('[data-np=delInsNo]'); ok('«Cancelar» no borra nada', (await nombres()).includes('Pan de hamburguesa'));
  // 7. cambiar de tipo: se actualizan las sugerencias y se conserva lo personalizado
  await ir(0); await p.selectOption('[data-cf="identidad.tipo"]', 'pizzeria');
  const aviso = await texto('#np-aviso-tipo');
  ok('al cambiar a pizzería aparece un aviso con lo que se cargó, lo que se quitó y lo que se conservó', /Cambiaste a Pizzería/.test(aviso) && /Cargamos 9 insumos y 4 platos sugeridos/.test(aviso) && /Conservamos/.test(aviso), aviso);
  await foto('01-cambio-de-tipo-movil', '#np-aviso-tipo');
  const n2 = await nombres();
  ok('llegan los insumos de pizzería; se conservan la carne editada y los insumos que usa la hamburguesa clásica editada; se quita el queso en láminas, que solo usaban hamburguesas sin cambios', n2.includes('Harina') && n2.includes('Queso mozzarella') && n2.includes('Carne para hamburguesa') && n2.includes('Pan de hamburguesa') && n2.includes('Lechuga') && !n2.includes('Queso en láminas'), n2);
  ok('la hamburguesa clásica editada (precio Bs 24) se conserva en el menú junto a las pizzas', await p.evaluate(() => ui.crear.cfg.menu.some(m => m.n === 'Hamburguesa clásica' && m.precio === 24) && ui.crear.cfg.menu.some(m => m.n === 'Pizza margarita')));
  await p.click('[data-np=deshacerTipo]');
  ok('«Deshacer el cambio» vuelve a la hamburguesería con todos sus datos', await p.evaluate(() => ui.crear.cfg.identidad.tipo === 'hamburgueseria' && ui.crear.cfg.insumos.some(x => x.n === 'Lechuga') && !ui.crear.cfg.insumos.some(x => x.n === 'Harina')));
  await p.selectOption('[data-cf="identidad.tipo"]', 'cafeteria'); await ir(1);
  const caf = await nombres();
  ok('al elegir cafetería se sugieren café, leche, azúcar, chocolate, té, harina, huevos, mantequilla, vasos y servilletas', ['Café molido', 'Leche', 'Azúcar', 'Chocolate en polvo', 'Té (sobres)', 'Harina', 'Huevos', 'Mantequilla', 'Vasos descartables', 'Servilletas'].every(n => caf.includes(n)), caf);
  await p.evaluate(() => window.scrollTo(0, 0)); await foto('07-insumos-sugeridos-cafeteria-movil');
  await ir(0); await p.selectOption('[data-cf="identidad.tipo"]', 'saltenas'); await ir(2);
  ok('en la venta de salteñas el menú sugiere salteña de carne, de pollo y mixta', await p.evaluate(() => ['Salteña de carne', 'Salteña de pollo', 'Salteña mixta'].every(n => ui.crear.cfg.menu.some(m => m.n === n))));
  await ir(0); await p.selectOption('[data-cf="identidad.tipo"]', 'otro'); await ir(1);
  ok('con «Otro negocio gastronómico» no se cargan sugerencias: queda solo lo que el usuario hizo', await p.evaluate(() => ui.crear.cfg.insumos.every(x => x.origen !== 'sugerido' || x.editado || ui.crear.cfg.menu.some(m => (m.receta || []).some(r => r.ins === x.id)))));
  // 8. en blanco: el cambio de tipo ofrece cargar las sugerencias, no las impone
  await ir(0); await p.click('[data-np=propioDesdeEjemplo]'); await p.selectOption('[data-cf="identidad.tipo"]', 'almuerzos');
  ok('empezando en blanco, elegir un tipo ofrece cargar sus sugerencias sin imponerlas', /Empezaste en blanco/.test(await texto('#np-aviso-tipo')) && await p.evaluate(() => ui.crear.cfg.insumos.length === 0));
  await p.click('[data-np=cargarSug]');
  ok('«Cargar las sugerencias» trae los insumos y platos del negocio de almuerzos', await p.evaluate(() => ui.crear.cfg.insumos.some(x => x.n === 'Arroz') && ui.crear.cfg.menu.some(m => m.n === 'Pollo al horno con arroz')));
  ok('sin desplazamiento horizontal en el asistente', (await desborde()) <= 0);
  // 9. crear y jugar un mes con el menú sugerido
  await p.evaluate(() => { ui.crear.elegir = true; render() }); await p.click('[data-np=ejemplo]'); await ir(7); await p.click('[data-np=crear]'); await p.click('.modal [data-np=confirmar]'); await p.waitForFunction(() => s && s.biz === 'propio');
  for (let i = 0; i < 30 && await p.evaluate(() => s.phase) !== 'month'; i++) { const f = await p.evaluate(() => s.phase); if (f === 'intro') await p.click('#stage [data-act=go]'); else if (f === 'dec') { await p.locator('.opt').first().click(); await p.waitForFunction(() => s.phase !== 'dec') } else if (f === 'res') await p.click('[data-act=next]') }
  ok('el negocio creado con las sugerencias cierra su primer mes con el balance cuadrado', await p.evaluate(() => s.phase === 'month' && Math.abs(balance(s).dif) < .01 && NP.insumosMes(s, s.hist[1]).length === 10));
  ok('sin errores de JavaScript', errores.length === 0, errores);
  await browser.close(); srv.kill();
  console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1) });
