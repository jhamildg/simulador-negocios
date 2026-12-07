// Evaluación antes de abrir, informe «Así podría funcionar tu negocio» y guía de formalización, en el navegador.
// Uso: node test/evaluacion.e2e.js   (capturas en docs/capturas-evaluacion/)
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('OMITIDA: Playwright no está instalado. Esta prueba no se ejecutó.'); process.exit(0); }
const { spawn } = require('child_process'), path = require('path'), fs = require('fs');
const PORT = 3993, URL = 'http://localhost:' + PORT, OUT = path.join(__dirname, '..', '..', 'docs', 'capturas-evaluacion');
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0, srv = null;
const ok = (name, cond, extra) => { cond ? pass++ : fail++; console.log((cond ? 'PASA  ' : 'FALLA ') + name + (!cond && extra !== undefined ? '  → ' + JSON.stringify(extra).slice(0, 400) : '')); };

(async () => {
  srv = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT, SQLITE_PATH: ':memory:', NODE_ENV: 'development' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => srv.stdout.once('data', r));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined }).catch(() => chromium.launch());
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await ctx.route('**/*', r => (r.request().url().startsWith(URL) ? r.continue() : r.abort()));
  const p = await ctx.newPage(); p.setDefaultTimeout(20000); const errores = []; p.on('pageerror', e => errores.push(e.message));
  const abrir = async () => { await p.goto(URL); await p.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready) };
  const texto = sel => p.textContent(sel).then(t => t.replace(/\s+/g, ' '));
  const desborde = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  // los avisos emergentes que la prueba provoca a propósito (bloqueos) no deben tapar la captura
  const foto = async (n, full = true) => { await p.evaluate(() => { const b = document.getElementById('toasts'); if (b) b.innerHTML = '' }); return p.screenshot({ path: path.join(OUT, n + '.png'), fullPage: full }) };
  const ir = k => p.evaluate(k => { ui.crear.max = Math.max(ui.crear.max, k); ui.crear.paso = k; render() }, k);

  await abrir(); await p.click('[data-np=abrir]'); await p.click('[data-np=ejemplo]');
  for (let i = 0; i < 5; i++) await p.click('[data-np=sig]');
  ok('después de «Dinero para empezar» el botón lleva al resultado (paso 7 de 8)', /Ver si me conviene/.test(await texto('.np-nav')) && await p.evaluate(() => ui.crear.paso === 4));
  await p.click('[data-np=sig]');
  // V5.3.1: el informe completo y las estimaciones están en secciones desplegables; la prueba las abre
  await p.evaluate(() => { ui.crear.abiertos = { ...(ui.crear.abiertos || {}), 'ev-detalle': 1, 'ev-estimaciones': 1, 'ev-practica': 1, 'ev-mas': 1 }; render() });
  ok('la evaluación aparece después de la revisión y antes de crear la partida', await p.evaluate(() => ui.crear.paso === 7 && s === null));
  const secciones = await p.$$eval('#np-informe .np-inf-s', x => x.map(e => e.id));
  ok('el informe tiene los 11 apartados pedidos', ['resumen', 'dinero', 'ventas', 'equilibrio', 'ganancia', 'roi', 'recuperacion', 'escenarios', 'riesgos', 'recomendaciones', 'conclusion'].every(k => secciones.includes('inf-' + k)), secciones);
  ok('se titula «Así podría funcionar tu negocio» y muestra la clasificación', /Así podría funcionar tu negocio/.test(await texto('#np-informe')) && /Puede ser rentable, pero necesita ajustes/.test(await texto('.np-inf-h')));
  ok('explica en lenguaje sencillo cuántos platos al día necesita vender', /Necesitas vender aproximadamente \d+ platos al día para cubrir tus gastos/.test(await texto('#inf-ventas')));
  ok('dice cuánto aporta un plato para cubrir los gastos', /Con estos precios, cada «Hamburguesa clásica» aporta Bs [\d,]+ para cubrir los gastos del negocio/.test(await texto('#inf-equilibrio')));
  ok('advierte que con menos ventas podría perder', /Si vendes menos de lo esperado, podrías terminar el mes con pérdidas/.test(await texto('#inf-ventas')));
  ok('distingue ganancia de dinero en caja', /Ganancia no es lo mismo que dinero en caja/.test(await texto('#inf-ganancia')) && /Dinero que deja el mes/.test(await texto('#inf-ganancia')));
  ok('ofrece «¿Cómo se calculó?» en los cálculos', (await p.$$('#np-informe details.np-como')).length >= 7);
  ok('portada: los 7 meses de recuperación se aclaran como «sin retiros» y con retiros de Bs 2.000 son unos 27 meses', /7 meses\s*Bs 19\.313 invertidos · sin retiros\. Retirando Bs 2\.000 al mes: unos 27 meses/.test(await texto('.np-inf-h')));
  ok('criterio J: aparece en la conclusión, en negativo para el ejemplo, y se explica en «¿Cómo se calculó?» con las tres condiciones', /En el escenario pesimista perderías demasiado o tu caja no resistiría/.test(await texto('#inf-conclusion')) && await p.evaluate(() => { const t = document.querySelector('#inf-conclusion details.np-como').textContent; return /Resistencia al escenario pesimista/.test(t) && /10 %/.test(t) && /1 mes de pagos fijos/.test(t) && /6 meses/.test(t) && /no se reduce/.test(t) && /pierde Bs 2\.209 al mes/.test(t) }));
  ok('etapa 1: el informe muestra el aporte de cada plato al mes, con el más y el menos rentable', /Lo que aporta cada plato al mes/.test(await texto('#inf-equilibrio')) && /Hamburguesa clásica\s*Más rentable/.test(await texto('#inf-equilibrio')) && /Hamburguesa doble\s*Menos rentable/.test(await texto('#inf-equilibrio')));
  ok('etapa 1: indicador «¿Y si pagaras tu propio trabajo?» con el salario mínimo por defecto, marcado como informativo', /¿Y si pagaras tu propio trabajo\?/.test(await texto('#inf-ganancia')) && /−Bs 1\.319/.test(await texto('#inf-ganancia')) && /no cambia la clasificación/.test(await texto('#inf-ganancia')));
  ok('etapa 1: tabla de sensibilidad ±10 % con el aviso de que no considera la elasticidad de la demanda', /¿Qué pasa si cambia una sola cosa\? \(±10 %\)/.test(await texto('#inf-escenarios')) && (await p.$$('#inf-escenarios .np-sens-t tbody tr')).length === 5 && /no se considera que un precio más alto aleje clientes/.test(await texto('#inf-escenarios')));
  ok('etapa 1: alerta de crecimiento alto en la conclusión y uso de la capacidad en «Ventas que necesitas»', /crezcan cerca de 18,6 % cada mes/.test(await texto('#inf-conclusion')) && /usan el 49,9 % de tu capacidad/.test(await texto('#inf-ventas')));
  const claseAntes = await p.evaluate(() => EVA.evaluar(ui.crear.cfg).clase);
  await p.fill('[data-cf="evaluacion.est.sueldoDueno"]', '2000'); await p.waitForTimeout(200);
  ok('etapa 1: el sueldo de referencia se puede editar y no cambia la clasificación', await p.evaluate(c => { const e = EVA.evaluar(ui.crear.cfg); return e.sueldoDueno.sueldo === 2000 && e.clase === c }, claseAntes) && /sueldo Bs 2\.000/.test(await texto('#inf-ganancia')));
  await p.fill('[data-cf="evaluacion.est.sueldoDueno"]', ''); await p.waitForTimeout(200);
  ok('etapa 1: vacío vuelve al salario mínimo', await p.evaluate(() => EVA.evaluar(ui.crear.cfg).sueldoDueno.porDefecto === true));
  ok('el criterio pesimista que falla se lee «te quedarías sin efectivo» (sin contradicción con la caja mínima negativa)', /En el escenario pesimista te quedarías sin efectivo/.test(await texto('#inf-conclusion')) && !/Aun en el escenario pesimista no te quedas sin efectivo/.test(await texto('#inf-conclusion')));
  ok('pregunta si quieres comenzar con tus ventas estimadas, con las dos alternativas y sus consecuencias', /¿Quieres comenzar con las ventas que estimaste para el primer mes\?/.test(await texto('#np-inicio')) && /Comenzar con mis ventas estimadas: 39,6 platos al día/.test(await texto('#np-inicio')) && /Comenzar con la situación inicial habitual: 46 platos al día/.test(await texto('#np-inicio')) && /dependerá de cómo juegues/.test(await texto('#np-inicio')) && /punto de partida estándar/.test(await texto('#np-inicio')));
  ok('la opción no se fuerza: queda marcada la situación habitual y la configuración no registra ninguna elección', await p.evaluate(() => document.querySelector('input[name=np-inicio][value=habitual]').checked && ui.crear.cfg.inicio === undefined));
  await p.check('input[name=np-inicio][value=estimado]', { force: true }); await p.waitForTimeout(150);
  ok('al elegir tus ventas estimadas, la partida y la comparación del informe se actualizan', await p.evaluate(() => ui.crear.cfg.inicio === 'estimado' && NP.calcular(ui.crear.cfg).platosDia === 39.6) && /Elegiste empezar la partida con tus ventas estimadas/.test(await texto('#inf-ventas')));
  await foto('10-opcion-arranque-movil', false);
  await p.check('input[name=np-inicio][value=habitual]', { force: true }); await p.waitForTimeout(150);
  ok('y se puede volver a la situación habitual', await p.evaluate(() => ui.crear.cfg.inicio === 'habitual' && NP.calcular(ui.crear.cfg).platosDia === 46));
  ok('muestra las ventas que estima el emprendedor frente a las de la partida, con la tabla por mes y las condiciones para alcanzarlas', /Lo que estimas y lo que muestra la partida/.test(await texto('#inf-ventas')) && /La partida empieza con 46,\d platos al día; tú esperas llegar a 66/.test(await texto('#inf-ventas')) && (await p.$$('#inf-ventas .np-comp tbody tr')).length === 4 && /Para alcanzar tus ventas previstas/.test(await texto('#inf-ventas')));
  ok('calcular la comparación en el navegador no crea ni cambia ninguna partida (s sigue vacío y no hay ficha propia registrada)', await p.evaluate(() => s === null && !BIZ.propio));
  ok('cada concepto clave tiene su explicación «En palabras simples» con un ejemplo numérico', await p.evaluate(() => { const t = [...document.querySelectorAll('#np-informe .np-simple')].map(x => x.textContent); return ['punto de equilibrio', 'margen de contribución', 'ganancia neta', 'flujo de caja', 'ROI', 'recuperación de la inversión', 'escenarios'].every(k => t.some(x => x.includes(k) && /Bs \d/.test(x))) }));
  ok('la conclusión explica expresamente las situaciones dudosas («Ten en cuenta»)', /Ten en cuenta/.test(await texto('#inf-conclusion')) && /pesimista perderías/.test(await texto('#inf-conclusion')));
  ok('el informe avisa cuánto IVA e IT descuenta que la partida todavía no cobra', /Diferencia con la partida/.test(await texto('#inf-ganancia')));
  ok('la evaluación no tiene desplazamiento horizontal en un celular de 390 px', (await desborde()) <= 0, await desborde());
  // las cifras de la pantalla son las de EVA (no hay un segundo cálculo)
  const cifras = await p.evaluate(() => { const ev = EVA.evaluar(ui.crear.cfg); return { pe: Math.ceil(ev.esp.peDia), g: ev.esp.normal.ganancia } });
  ok('las cifras en pantalla coinciden con el módulo de evaluación', (await texto('.np-inf-h')).includes(cifras.pe + ' platos/día'), cifras);
  await foto('01-estimaciones-e-informe-movil');
  await p.evaluate(() => document.querySelector('#inf-escenarios').scrollIntoView()); await foto('02-escenarios-riesgos-movil', false);

  // abrir «¿Cómo se calculó?» y cambiar una estimación: el informe se recalcula y el detalle sigue abierto
  await p.click('#inf-equilibrio details.np-como > summary');
  await p.waitForFunction(() => (ui.crear.abiertos || {})['como-pe'] === 1); // el evento «toggle» del navegador es asíncrono: se espera a que quede registrado
  const peAntes = await texto('#inf-ventas');
  await p.fill('[data-cf="evaluacion.est.clientesDia"]', '45'); await p.waitForTimeout(150);
  ok('al cambiar los clientes por día el informe se recalcula al instante', (await texto('#inf-ventas')) !== peAntes && /Estimas vender 49,5/.test(await texto('#inf-ventas')));
  ok('el detalle «¿Cómo se calculó?» abierto sigue abierto después de recalcular', await p.evaluate(() => document.querySelector('#inf-equilibrio details.np-como').open));
  await p.fill('[data-cf="evaluacion.est.clientesDia"]', ''); await p.waitForTimeout(150);
  ok('si falta un dato, se pide en lugar de inventar ventas', /Completa tus estimaciones/.test(await texto('#np-live')) && /cuántos clientes esperas atender por día/i.test(await texto('#np-live')) && !(await p.$('#np-informe')));
  await p.click('.np-nav [data-np=sig]'); ok('sin estimaciones no se puede seguir a la guía', await p.evaluate(() => ui.crear.paso === 7));
  ok('el botón «Crear mi negocio» se desactiva al instante', await p.evaluate(() => document.querySelector('.np-nav [data-np=crear]').getAttribute('aria-disabled') === 'true')); await p.click('.np-nav [data-np=crear]', { force: true }); ok('ni crear la partida', !(await p.$('.modal [data-np=confirmar]')) && await p.evaluate(() => ui.crear.paso === 7));
  await p.fill('[data-cf="evaluacion.est.clientesDia"]', '60'); await p.waitForTimeout(150);
  await p.click('summary:has-text("Supuestos de los escenarios")'); const pes0 = await texto('#inf-escenarios');
  await p.fill('[data-cf="evaluacion.sup.pesVentas"]', '10'); await p.waitForTimeout(150);
  ok('los supuestos de los escenarios se pueden cambiar y el escenario pesimista cambia', (await texto('#inf-escenarios')) !== pes0 && /10 % menos ventas/.test(await texto('#inf-escenarios')));
  await p.fill('[data-cf="evaluacion.sup.pesVentas"]', '25'); await p.waitForTimeout(150);

  // imprimir o guardar el informe
  await p.evaluate(() => { window.__impreso = 0; window.print = () => { window.__impreso++; window.__durante = { clase: document.body.classList.contains('imprimir-informe'), abiertos: [...document.querySelectorAll('#np-informe details')].every(d => d.open) } } });
  await p.click('[data-np=imprimirInf]');
  const imp = await p.evaluate(() => ({ n: window.__impreso, d: window.__durante, despues: document.body.classList.contains('imprimir-informe') }));
  ok('«Imprimir o guardar en PDF» abre la impresión con todo el detalle desplegado', imp.n === 1 && imp.d.clase && imp.d.abiertos, imp);
  await p.evaluate(() => document.body.classList.add('imprimir-informe')); await p.emulateMedia({ media: 'print' });
  const vis = await p.evaluate(() => ({ inf: getComputedStyle(document.querySelector('#np-informe h2')).visibility, nav: getComputedStyle(document.querySelector('.np-nav')).visibility, form: getComputedStyle(document.querySelector('[data-cf="evaluacion.est.clientesDia"]')).visibility }));
  ok('al imprimir solo se ve el informe (no el formulario ni los botones)', vis.inf === 'visible' && vis.nav === 'hidden' && vis.form === 'hidden', vis);
  ok('al imprimir, las secciones largas pueden continuar en la página siguiente (sin medias páginas vacías) y los títulos van con su contenido', await p.evaluate(() => getComputedStyle(document.querySelector('.np-inf-s')).breakInside === 'auto' && getComputedStyle(document.querySelector('.np-inf-s h3')).breakAfter === 'avoid' && getComputedStyle(document.querySelector('#np-informe tr')).breakInside === 'avoid'), await p.evaluate(() => [getComputedStyle(document.querySelector('.np-inf-s')).breakInside, getComputedStyle(document.querySelector('.np-inf-s h3')).breakAfter, getComputedStyle(document.querySelector('#np-informe tr')).breakInside]));
  const pdf = await p.pdf({ format: 'A4', printBackground: true }).catch(e => null);
  ok('el informe se puede guardar como PDF', pdf && pdf.length > 20000, pdf && pdf.length);
  if (pdf) fs.writeFileSync(path.join(OUT, 'informe-ejemplo.pdf'), pdf);
  // auditoría del PDF: texto completo (sin cortes) y cifras iguales a las del simulador, si pdftotext está disponible
  if (pdf) {
    const { execFileSync } = require('child_process'); let txt = null;
    try { txt = execFileSync('pdftotext', ['-q', path.join(OUT, 'informe-ejemplo.pdf'), '-'], { encoding: 'utf8' }) } catch (e) { console.log('OMITIDA: pdftotext no está instalado; no se revisó el texto del PDF.') }
    if (txt) {
      const cifras = await p.evaluate(() => { const ev = EVA.evaluar(ui.crear.cfg), f = (x, d = 0) => new Intl.NumberFormat('es-BO', { minimumFractionDigits: d, maximumFractionDigits: d }).format(x); return { gan: 'Bs ' + f(ev.esp.normal.ganancia), inv: 'Bs ' + f(ev.inversion, 2), pe: f(Math.ceil(ev.esp.pe)), recs: ev.rec.map(r => r.resultado.slice(-40)).concat(ev.rec.map(r => r.accion.slice(-40))), alertas: ev.alertas.length } });
      const plano = txt.replace(/\s+/g, ' ');
      ok('PDF: están las 11 secciones del informe', ['Resumen del negocio', 'Dinero necesario para comenzar', 'Ventas que necesitas', 'Punto de equilibrio', 'Ganancia o pérdida estimada', 'Retorno sobre la inversión', 'Recuperación de la inversión', 'Comparación de escenarios', 'Principales riesgos', 'Recomendaciones para mejorar', 'Conclusión'].every(x => plano.includes(x)));
      ok('PDF: las cifras clave coinciden con el simulador (ganancia, inversión con centavos, punto de equilibrio)', plano.includes(cifras.gan) && plano.includes(cifras.inv) && plano.includes(cifras.pe), cifras);
      ok('PDF: las recomendaciones aparecen completas (acción y resultado esperado, hasta su última palabra)', cifras.recs.every(r => plano.includes(r.replace(/\s+/g, ' ').trim())), cifras.recs);
      ok('PDF: incluye la comparación con la partida, las explicaciones sencillas y el detalle «¿Cómo se calculó?»', plano.includes('Lo que estimas y lo que muestra la partida') && (plano.match(/En palabras simples:/g) || []).length >= 6 && plano.includes('¿Cómo se calculó?'));
    }
  }
  await p.emulateMedia({ media: 'screen' }); await p.evaluate(() => document.body.classList.remove('imprimir-informe'));

  // ajustar la configuración y recalcular antes de jugar
  const g0 = await p.evaluate(() => EVA.evaluar(ui.crear.cfg).esp.normal.ganancia);
  await p.click('#np-informe [data-np=ir][data-k="2"]');
  ok('desde el informe se puede volver a ajustar precios y recetas', await p.evaluate(() => ui.crear.paso === 2));
  await p.evaluate(() => { ui.crear.cfg.menu.forEach(m => m.precio = +(m.precio * 1.15).toFixed(2)); ui.crear.cfg.evaluacion.est.clientesDia = 85; ui.crear.cfg.evaluacion.est.platosCliente = 1.2; ui.crear.cfg.evaluacion.est.retiro = 1500 });
  await ir(7);
  ok('al volver, el informe se recalcula con la nueva configuración', await p.evaluate(g0 => EVA.evaluar(ui.crear.cfg).esp.normal.ganancia > g0, g0) && /Sí, es rentable/.test(await texto('.np-inf-h')));
  ok('si es potencialmente viable, la guía para formalizarlo se destaca', await p.evaluate(() => { const b = document.querySelector('.np-nav [data-np=sig]'); return !b.classList.contains('ghost') && /trámites para abrirlo/.test(b.textContent) && document.querySelector('.np-nav [data-np=crear]').classList.contains('ghost') }));
  ok('y el informe empieza por el resumen', await p.evaluate(() => document.querySelector('#np-informe .np-inf-s').id === 'inf-resumen'));
  await foto('03-informe-viable-movil');
  // caso desfavorable: primero la conclusión y las recomendaciones; la guía sigue disponible como información
  await p.evaluate(() => { ui.crear.cfg.evaluacion.est.clientesDia = 25; render() });
  ok('si es desfavorable, el informe empieza por la conclusión y las recomendaciones', await p.evaluate(() => { const s = [...document.querySelectorAll('#np-informe .np-inf-s')].map(x => x.id); return s[0] === 'inf-conclusion' && s[1] === 'inf-recomendaciones' }) && /No es viable en las condiciones actuales/.test(await texto('.np-inf-h')));
  ok('y la guía legal queda como opción informativa', await p.evaluate(() => { const b = document.querySelector('.np-nav [data-np=sig]'); return b.classList.contains('ghost') && /informativo/.test(b.textContent) }));
  await p.evaluate(() => document.querySelector('#inf-conclusion').scrollIntoView()); await foto('04-informe-riesgo-elevado-movil', false);
  await p.click('.np-nav [data-np=sig]');
  ok('la guía desfavorable avisa primero y lleva a las recomendaciones', /Antes de hacer trámites o invertir/.test(await texto('.crea')) && !!(await p.$('.np-msg [data-np=ir][data-k="7"]')));
  await p.evaluate(() => { ui.crear.cfg.evaluacion.est.clientesDia = 85; render() });

  // guía de formalización
  ok('la guía propone la ubicación registrada y pide lo que falta (forma jurídica) antes de mostrar trámites', /Para mostrarte tus trámites/.test(await texto('#np-live')) && /forma jurídica/.test(await texto('#np-live')) && !(await p.$('.np-tram')) && await p.evaluate(() => ui.crear.cfg.formal.departamento === 'Santa Cruz'));
  await p.selectOption('[data-cf="formal.departamento"]', 'Santa Cruz');
  const munis = await p.$$eval('[data-cf="formal.municipio"] option', x => x.map(o => o.value));
  ok('al elegir el departamento se ofrecen sus municipios y «Otro municipio»', munis.includes('Santa Cruz de la Sierra') && munis.includes('Montero') && munis.includes('otro'), munis);
  await p.selectOption('[data-cf="formal.municipio"]', 'Santa Cruz de la Sierra'); await p.selectOption('[data-cf="formal.forma"]', 'unipersonal');
  ok('muestra 8 trámites con su tipo (obligatorio, condicionado…) y su estado', (await p.$$('.np-tram')).length === 8 && (await p.$$('.np-tram .np-tt')).length >= 8);
  const enlaces = await p.$$eval('.np-tram a', a => a.map(x => ({ h: x.href, t: x.target, r: x.rel })));
  ok('cada enlace a una institución abre en otra pestaña, con https y rel="noopener"', enlaces.length >= 10 && enlaces.every(x => /^https:\/\//.test(x.h) && x.t === '_blank' && /noopener/.test(x.r)), enlaces.slice(0, 3));
  ok('indica la fecha de verificación y que marcar un paso no equivale a la autorización', /verificada el 11\/11\/2026/.test(await texto('#np-guia')) && /no equivale a tener la autorización/.test(await texto('#np-guia')));
  await p.evaluate(() => document.querySelectorAll('.np-tram').forEach(d => d.open = true));
  ok('cada trámite dice qué hacer, para qué sirve, dónde, documentos, costo, plazo y enlaces', await p.evaluate(() => [...document.querySelectorAll('.np-tram')].every(d => ['Qué debes hacer', 'Para qué sirve', 'Dónde hacerlo', 'Cuánto cuesta', 'Cuánto puede tardar', 'Enlaces de las instituciones'].every(t => d.textContent.includes(t)))));
  ok('lo no verificado se marca como «Pendiente de confirmar»', /Pendiente de confirmar/.test(await texto('#np-guia')) && /Requisitos documentales, costo y plazo de la licencia nueva en Santa Cruz de la Sierra: pendientes de confirmar/.test(await texto('#np-guia')));
  ok('la guía no tiene desplazamiento horizontal', (await desborde()) <= 0, await desborde());
  await foto('05-guia-formalizacion-movil');
  await p.selectOption('[data-fe="seprec"]', 'completado'); await p.selectOption('[data-fe="sin"]', 'proceso');
  ok('el estado de cada trámite se puede marcar (pendiente, en proceso, completado)', /1 de 8 pasos marcados como completados/.test(await texto('#np-guia')) && await p.evaluate(() => ui.crear.cfg.formal.estados.seprec === 'completado'));
  await p.selectOption('[data-cf="formal.municipio"]', 'otro'); await p.fill('[data-cf="formal.municipioOtro"]', 'San Ignacio de Velasco'); await p.waitForTimeout(150);
  ok('se puede escribir otro municipio: sus requisitos quedan pendientes y no se inventan', /San Ignacio de Velasco/.test(await texto('#np-guia')) && /No se verificó un enlace oficial del Gobierno Autónomo Municipal de San Ignacio de Velasco/.test(await texto('#np-guia')));
  await p.waitForTimeout(500); await abrir(); await p.click('[data-np=abrir]'); await p.click('[data-np=seguirBorrador]');
  ok('el progreso de la guía se conserva al recargar (borrador)', await p.evaluate(() => ui.crear.cfg.formal.estados.seprec === 'completado' && ui.crear.cfg.formal.municipioOtro === 'San Ignacio de Velasco'));

  // crear la partida: la evaluación queda guardada y se consulta durante el juego
  await ir(8); await p.click('.np-nav [data-np=crear]');
  ok('la confirmación recuerda la clasificación de la evaluación', /Tu evaluación: Sí, es rentable/.test(await texto('.modal')));
  await p.click('.modal [data-np=confirmar]'); await p.waitForFunction(() => s && s.biz === 'propio');
  ok('la partida guarda la fecha y la clasificación del informe', await p.evaluate(() => !!s.cfg.evaluacion.fecha && s.cfg.evaluacion.clase === 'viable' && s.cfg.formal.estados.seprec === 'completado'));
  await p.click('.bnav [data-tab=fin]');
  ok('en Finanzas se compara lo estimado antes de abrir', /Lo que estimaste antes de abrir/.test(await texto('#app')));
  await p.click('[data-np=verInforme]');
  ok('«Ver el informe completo» abre el informe guardado', /Así podría funcionar tu negocio/.test(await texto('.modal')) && /Sí, es rentable/.test(await texto('.modal')));
  await foto('06-informe-en-la-partida-movil', false);
  await p.click('.np-modal-h [data-act=close]'); await p.click('[data-np=verGuia]'); await p.evaluate(() => document.querySelectorAll('.modal .np-tram').forEach(d => d.open = true));
  await p.selectOption('.modal [data-fe="municipal"]', 'proceso');
  ok('la guía también se usa durante la partida y guarda el avance', await p.evaluate(() => s.cfg.formal.estados.municipal === 'proceso') && /1 de 8/.test(await texto('.modal')));
  await foto('07-guia-en-la-partida-movil', false);
  await p.waitForTimeout(400); await abrir();
  await p.click('[data-np=continuarLocal]'); await p.waitForFunction(() => s && s.biz === 'propio');
  ok('al recargar y continuar, el informe y el avance de la guía siguen guardados', await p.evaluate(() => s.cfg.formal.estados.municipal === 'proceso' && EVA.evaluar(s.cfg).clase === 'viable'));

  // partida guardada con la versión anterior (sin evaluación)
  const fx = fs.readFileSync(path.join(__dirname, 'fixtures', 'partida-propio-v1.json'), 'utf8');
  await p.evaluate(fx => localStorage.setItem('sn-propio-partida', fx), fx); await abrir();
  await p.click('[data-np=continuarLocal]'); await p.waitForFunction(() => s && s.biz === 'propio');
  await p.click('.bnav [data-tab=fin]');
  ok('una partida anterior se abre y explica que se creó antes de la evaluación', /se creó antes de la evaluación financiera previa/.test(await texto('#app')));
  await p.click('[data-np=verGuia]'); await p.selectOption('.modal [data-fp="departamento"]', 'La Paz');
  await p.selectOption('.modal [data-fp="municipio"]', 'La Paz'); await p.selectOption('.modal [data-fp="forma"]', 'sociedad');
  ok('la partida anterior conserva su arranque: no tiene la opción y su demanda es la de la situación habitual', await p.evaluate(() => s.cfg.inicio === undefined && NP.calcular(s.cfg).inicio === 'habitual' && Math.abs(BIZ.propio.cust - NP.calcular(s.cfg).platosDia * NP.DIAS * 12 / NP.FREQ) < 1e-6));
  ok('esa partida también puede usar la guía (La Paz, sociedad)', (await p.$$('.modal .np-tram')).length === 8 && /455/.test(await texto('.modal')));

  // partida creada con arranque estimado: empieza con esas ventas y se recupera igual
  const r = await ctx.newPage(); r.on('pageerror', e => errores.push('arranque: ' + e.message));
  await r.goto(URL); await r.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready);
  await r.evaluate(() => { localStorage.removeItem('sn-propio-partida'); localStorage.removeItem('sn-propio-borrador') }); await r.reload(); await r.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready);
  await r.click('[data-np=abrir]'); await r.click('[data-np=ejemplo]'); for (let i = 0; i < 6; i++) await r.click('[data-np=sig]'); await r.evaluate(() => { ui.crear.abiertos = { 'ev-practica': 1 }; render() });
  await r.check('input[name=np-inicio][value=estimado]', { force: true }); await r.waitForTimeout(150);
  await r.click('[data-np=crear]'); ok('la confirmación dice con qué ventas arranca la partida', /arranca vendiendo unos 39,6 platos al día \(tus ventas estimadas del primer mes\)/.test(await r.textContent('.modal')));
  await r.click('.modal [data-np=confirmar]'); await r.waitForFunction(() => s && s.biz === 'propio');
  const d1 = await r.evaluate(() => ({ dem: proj(s).demand / NP.DIAS, cust: s.cust, inicio: s.cfg.inicio, rep: s.rep }));
  ok('la partida creada con arranque estimado empieza con unos 39,6 platos al día de demanda', d1.inicio === 'estimado' && Math.abs(d1.dem - 39.6) < 1, d1);
  await r.waitForTimeout(400); await r.reload(); await r.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready);
  await r.click('[data-np=continuarLocal]'); await r.waitForFunction(() => s && s.biz === 'propio');
  const d2 = await r.evaluate(() => ({ dem: proj(s).demand / NP.DIAS, cust: s.cust, inicio: s.cfg.inicio, rep: s.rep, bal: Math.abs(balance(s).dif) }));
  ok('al recuperarla, conserva su arranque estimado y el mismo estado', d2.inicio === 'estimado' && Math.abs(d2.cust - d1.cust) < 1e-9 && Math.abs(d2.dem - d1.dem) < 1e-9 && d2.rep === d1.rep && d2.bal < .01, d2);
  await r.close();

  // escritorio
  const d = await browser.newContext({ viewport: { width: 1280, height: 900 } }); await d.route('**/*', r => (r.request().url().startsWith(URL) ? r.continue() : r.abort()));
  const q = await d.newPage(); q.on('pageerror', e => errores.push('escritorio: ' + e.message));
  await q.goto(URL); await q.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready); await q.click('[data-np=abrir]'); await q.click('[data-np=ejemplo]');
  for (let i = 0; i < 6; i++) await q.click('[data-np=sig]');
  await q.evaluate(() => { const d = document.getElementById('np-detalle'); if (d) d.open = true }); await q.screenshot({ path: path.join(OUT, '08-informe-escritorio.png'), fullPage: true });
  ok('en escritorio el informe no tiene desplazamiento horizontal', await q.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0);
  // recomendaciones problema → acción → resultado y ROI separado
  const rec3 = await q.evaluate(() => { const L = [...document.querySelectorAll('#inf-recomendaciones .np-rec')], ev = EVA.evaluar(ui.crear.cfg); return { n: L.length, esperadas: ev.rec.length, tres: L.every(li => li.querySelectorAll('.np-rk').length === 3 && /Problema/.test(li.textContent) && /Acción/.test(li.textContent) && /Resultado esperado/.test(li.textContent)), texto: L.map(li => li.textContent).join(' | '), res: ev.rec.map(x => x.resultado) } });
  ok('cada recomendación se muestra como Problema → Acción → Resultado esperado', rec3.n === rec3.esperadas && rec3.n > 0 && rec3.tres, rec3);
  ok('el resultado esperado que se muestra es el calculado por la evaluación', rec3.res.every(t => rec3.texto.includes(t.slice(0, 60))));
  const roi2 = await q.evaluate(() => { const t = document.querySelector('#inf-roi .np-roi-t'), R = EVA.evaluar(ui.crear.cfg).roiSep; return { filas: t ? t.querySelectorAll('tbody tr').length : 0, txt: t ? t.textContent : '', neg: R.negocio.v, due: R.dueno.v, recN: R.negocio.recup, recD: R.dueno.recup } });
  const pcTxt = v => new Intl.NumberFormat('es-BO', { maximumFractionDigits: 1 }).format(v * 100);
  ok('el apartado de ROI muestra el ROI del negocio y el de tu dinero con sus recuperaciones', roi2.filas === 2 && /Del negocio/.test(roi2.txt) && /De tu dinero/.test(roi2.txt) && roi2.txt.includes(pcTxt(roi2.neg)) && roi2.txt.includes(pcTxt(roi2.due)) && roi2.txt.includes(roi2.recN + ' meses') && roi2.txt.includes(roi2.recD + ' meses'), roi2);
  // capital de trabajo: criterio visible, supuesto declarado y ajustable
  const ct = await q.evaluate(() => { const ev = EVA.evaluar(ui.crear.cfg), li = [...document.querySelectorAll('#inf-conclusion .np-crit li')].find(x => /comprar los ingredientes antes de venderlos/.test(x.textContent)); return { li: li ? li.textContent : '', campo: !!document.querySelector('[data-cf="evaluacion.sup.diasCompra"]'), como: document.querySelector('#inf-conclusion').textContent, n: ev.criterios.length, lis: document.querySelectorAll('#inf-conclusion .np-crit li').length } });
  ok('la conclusión muestra el criterio de capital de trabajo con su supuesto («perecibles cada 2 días (supuesto)»)', /perecibles cada 2 días \(supuesto\)/.test(ct.li) && ct.n === ct.lis && ct.n === 12, ct.li);
  ok('«¿Cómo se calculó?» explica que es un supuesto de la simulación y cuándo el faltante es temporal o estructural', /supuesto de la simulación, no un dato de tu mercado/.test(ct.como) && /temporal/.test(ct.como) && /estructural/.test(ct.como) && ct.campo);
  await q.evaluate(() => { ui.crear.cfg.evaluacion.sup.diasCompra = 7; render() });
  ok('el supuesto se puede cambiar: con 7 días el informe lo refleja', await q.evaluate(() => /perecibles cada 7 días \(supuesto\)/.test(document.querySelector('#inf-conclusion').textContent) && EVA.evaluar(ui.crear.cfg).capitalTrabajo.dias === 7));
  await q.evaluate(() => { ui.crear.cfg.evaluacion.sup.diasCompra = 2; render() });
  await q.evaluate(() => { const d = document.getElementById('np-detalle'); if (d) d.open = true }); await q.locator('#inf-roi').screenshot({ path: path.join(OUT, '10-roi-negocio-y-propietario-escritorio.png') }); await q.locator('#inf-recomendaciones').screenshot({ path: path.join(OUT, '11-recomendaciones-escritorio.png') });
  // con préstamo: las dos cifras se separan y el informe lo explica
  await q.evaluate(() => { ui.crear.cfg.presupuesto.capital = 10000; ui.crear.cfg.presupuesto.prestamo = 20000; render() });
  const roi3 = await q.evaluate(() => { const R = EVA.evaluar(ui.crear.cfg).roiSep, el = document.querySelector('#inf-roi'); return { hay: R.hayDeuda, txt: el.textContent, neg: R.negocio.v, due: R.dueno.v } });
  ok('con préstamo, el informe separa el ROI del negocio (sin deuda) del ROI del propietario (después del banco)', roi3.hay && /sin contar el préstamo/.test(roi3.txt) && /después de pagar al banco/.test(roi3.txt) && roi3.txt.includes(pcTxt(roi3.neg)) && roi3.txt.includes(pcTxt(roi3.due)) && /de intereses/.test(roi3.txt), [roi3.neg, roi3.due]);
  await q.evaluate(() => { const d = document.getElementById('np-detalle'); if (d) d.open = true }); await q.locator('#inf-roi').screenshot({ path: path.join(OUT, '12-roi-con-prestamo-escritorio.png') });
  ok('con préstamo el informe sigue sin desplazamiento horizontal', await q.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0);
  await q.evaluate(() => { ui.crear.cfg.presupuesto.capital = 30000; ui.crear.cfg.presupuesto.prestamo = 0; render() });
  // celular: sin desbordes en los apartados nuevos
  const mv = await browser.newContext({ viewport: { width: 390, height: 844 } }); await mv.route('**/*', r => (r.request().url().startsWith(URL) ? r.continue() : r.abort()));
  const m = await mv.newPage(); m.on('pageerror', e => errores.push('celular-r6: ' + e.message));
  await m.goto(URL); await m.waitForFunction(() => typeof ACC !== 'undefined' && ACC.ready); await m.click('[data-np=abrir]'); await m.click('[data-np=ejemplo]');
  for (let i = 0; i < 6; i++) await m.click('[data-np=sig]');
  await m.evaluate(() => { ui.crear.cfg.presupuesto.capital = 10000; ui.crear.cfg.presupuesto.prestamo = 20000; render() });
  const mov = await m.evaluate(() => ({ dx: document.documentElement.scrollWidth - innerWidth, fuera: [...document.querySelectorAll('#inf-roi .np-roi-t, #inf-recomendaciones .np-rec')].filter(e => { const r = e.getBoundingClientRect(), w = e.closest('.np-tw'); return !w && r.right > innerWidth + 1 }).length, recs: document.querySelectorAll('#inf-recomendaciones .np-rec').length }));
  ok('en el celular (390 px) el ROI separado y las recomendaciones no desbordan la pantalla', mov.dx <= 0 && mov.fuera === 0 && mov.recs > 0, mov);
  await m.evaluate(() => { const d = document.getElementById('np-detalle'); if (d) d.open = true }); await m.locator('#inf-roi').screenshot({ path: path.join(OUT, '13-roi-con-prestamo-movil.png') }); await m.locator('#inf-recomendaciones').screenshot({ path: path.join(OUT, '14-recomendaciones-movil.png') });
  await mv.close();
  await q.click('.np-nav [data-np=sig]'); await q.selectOption('[data-cf="formal.departamento"]', 'La Paz'); await q.selectOption('[data-cf="formal.municipio"]', 'La Paz'); await q.selectOption('[data-cf="formal.forma"]', 'unipersonal');
  await q.evaluate(() => document.querySelectorAll('.np-tram')[3].open = true);
  await q.screenshot({ path: path.join(OUT, '09-guia-escritorio.png'), fullPage: true });

  ok('sin errores de JavaScript', errores.length === 0, errores);
  await browser.close(); srv.kill();
  console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); if (srv) srv.kill(); process.exit(1) });
