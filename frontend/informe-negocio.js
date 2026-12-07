/* Interfaz de la evaluación previa («¿Vale la pena abrir tu negocio?», informe «Así podría funcionar tu negocio») y de la
   guía «Cómo abrir tu negocio legalmente». Script clásico: usa EVA (evaluacion.js), FORMAL (formalizacion.js), NPU (asistente)
   y las funciones globales de index.html (esc, ico, iconize, toast, persist, render). No calcula cifras: todas vienen de EVA. */
(function () {
  const fijo = (x, d) => new Intl.NumberFormat('es-BO', { minimumFractionDigits: d, maximumFractionDigits: d }).format(x);
  const bs = (x, d = 0) => !isFinite(x) ? '—' : (x < -.0049 * (d ? 1 : 100) ? '−' : '') + 'Bs ' + fijo(Math.abs(x), d);
  const n1 = x => !isFinite(x) ? '—' : new Intl.NumberFormat('es-BO', { maximumFractionDigits: 1 }).format(x);
  const n0 = x => !isFinite(x) ? '—' : new Intl.NumberFormat('es-BO', { maximumFractionDigits: 0 }).format(x);
  const pc = (x, d = 1) => !isFinite(x) ? '—' : fijo(x * 100, d) + ' %';
  const ic = n => (typeof ico === 'function' ? ico(n) : '');
  const E = t => (typeof esc === 'function' ? esc(t) : String(t));
  const CLASES = {
    viable: { n: 'Sí, es rentable', cls: 'v-ok', ic: 'check', t: 'Con tus datos y supuestos, el negocio cubre sus gastos con margen, mantiene efectivo durante los 12 meses y su caja resiste el escenario pesimista. No es una garantía: revisa abajo qué pasaría si vendes menos.' },
    ajustes: { n: 'Puede ser rentable, pero necesita ajustes', cls: 'v-aj', ic: 'warn', t: 'Puede funcionar, pero algunos indicadores quedan justos. Revisa las recomendaciones antes de invertir dinero real.' },
    riesgo: { n: 'No es viable en las condiciones actuales', cls: 'v-mal', ic: 'warn', t: 'Con estos datos el negocio pierde dinero, no tiene suficiente efectivo para sostenerse o no puede producir lo necesario. Corrige el modelo antes de invertir.' }
  };
  const W = () => (typeof ui !== 'undefined' ? ui.crear : null);
  const abierto = pid => { const w = W(); return w && (w.abiertos || {})[pid] ? 'open' : '' };
  const como = (pid, html) => `<details class="np-como" data-pid="${pid}" ${abierto(pid)}><summary>¿Cómo se calculó?</summary><div>${html}</div></details>`;
  const simple = html => `<p class="np-simple"><b>En palabras simples:</b> ${html}</p>`;
  const hoy = () => new Date().toLocaleDateString('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric' });

  /* ---------- V5.3.1 · resumen en lenguaje cotidiano y criterios explicados ----------
     No calcula nada: traduce a palabras simples la clasificación (ev.clase) y los criterios (ev.criterios) de EVA.
     El veredicto nunca es más favorable que la clase: «Sí, es rentable» solo si la clase es «viable». */
  const CRIT = {
    margen: { n: 'Cada plato deja ganancia', ic: 'plate', sig: 'Lo que cobras por un plato, menos lo que te cuesta hacerlo (ingredientes, otros costos e impuestos), es lo que te queda para pagar alquiler, sueldos y servicios.', afecta: 'Si un plato no deja nada, cuanto más vendas, más pierdes.', mejora: 'Sube el precio, usa ingredientes más baratos o porciones más ajustadas, o vende más de los platos que dejan más.' },
    ganancia: { n: 'Ganas dinero en un mes normal', ic: 'coin', sig: 'Es lo que queda en un mes con tus ventas esperadas, después de pagar todo y los impuestos.', afecta: 'Si un mes normal deja pérdida, el negocio se come tu capital mes a mes.', mejora: 'Vende más, sube precios o baja gastos fijos (alquiler, personal, servicios).' },
    caja: { n: 'No te quedas sin dinero el primer año', ic: 'wallet', sig: 'Revisa mes a mes si el efectivo alcanza para pagar todo, contando lo que retiras para ti.', afecta: 'Un negocio puede ganar y aun así cerrar si se queda sin efectivo para pagar.', mejora: 'Empieza con más capital, retira menos al principio o reduce lo que inviertes antes de abrir.' },
    capacidad: { n: 'Puedes producir lo necesario', ic: 'users', sig: 'Compara los platos que necesitas vender para no perder con los que tu local y tu personal pueden preparar al día.', afecta: 'Si necesitas vender más de lo que puedes producir, nunca llegarás a ganar.', mejora: 'Aumenta tu capacidad (personal o equipos) o mejora el margen de cada plato para necesitar vender menos.' },
    seguridad: { n: 'Margen para vender menos', ic: 'shield', sig: 'Cuánto podrían bajar tus ventas antes de empezar a perder. Lo prudente es 20 % o más.', afecta: 'Si vendes apenas lo justo, un mes flojo ya te hace perder.', mejora: 'Baja tus gastos fijos o sube un poco tus precios para necesitar menos ventas.' },
    colchon: { n: 'Colchón de efectivo', ic: 'wallet', sig: 'Revisa si tu caja siempre tiene al menos lo que pagas en un mes de gastos fijos.', afecta: 'Sin colchón, un imprevisto (una reparación, un mes malo) te deja sin poder pagar.', mejora: 'Abre con una reserva más grande o retira menos los primeros meses.' },
    pesimista: { n: 'Aguanta si vendes menos', ic: 'warn', sig: 'Simula qué pasa si vendes menos y los ingredientes suben.', afecta: 'Los primeros meses casi nunca salen como se planearon.', mejora: 'Ten más reserva de dinero, baja gastos fijos o reduce tus retiros.' },
    uso: { n: 'No dependes de trabajar al límite', ic: 'bars', sig: 'Qué parte de tu capacidad de producción necesitas usar solo para no perder. Lo prudente es 70 % o menos.', afecta: 'Si necesitas trabajar casi al máximo para no perder, cualquier falla te deja en pérdida.', mejora: 'Mejora el margen por plato o baja gastos fijos.' },
    retiro: { n: 'Alcanza para lo que quieres retirar', ic: 'coin', sig: 'Compara lo que el negocio gana con lo que piensas sacar cada mes para tus gastos personales.', afecta: 'Si retiras más de lo que el negocio gana, la caja se va vaciando.', mejora: 'Retira menos los primeros meses o mejora la ganancia del negocio.' },
    recupera: { n: 'Recuperas lo que inviertes', ic: 'refresh', sig: 'En cuántos meses el negocio te devuelve el dinero que pusiste para abrir.', afecta: 'Si tarda demasiado, tu dinero queda atado mucho tiempo y el riesgo es mayor.', mejora: 'Invierte menos al inicio (equipos usados, local más pequeño) o mejora la ganancia mensual.' },
    resiste: { n: 'Resiste un mal momento', ic: 'shield', sig: 'Si en el escenario pesimista pierdes dinero, revisa cuánto pierdes y cuántos meses aguanta tu caja.', afecta: 'Un negocio que no resiste una mala racha puede cerrar aunque en promedio gane.', mejora: 'Reduce gastos fijos, ten más reserva o retira menos.' },
    capitalTrabajo: { n: 'Te alcanza para comprar antes de vender', ic: 'box', sig: 'Dentro de cada mes, primero compras ingredientes y después cobras. Revisa si tu caja aguanta ese momento.', afecta: 'Si no alcanza para comprar, no puedes cocinar ni vender aunque el negocio gane.', mejora: 'Compra con más frecuencia y en menor cantidad, negocia plazo con tus proveedores o empieza con más caja.' }
  };
  const ESTADO = { ok: ['Correcto', 'e-ok', 'check'], at: ['Necesita atención', 'e-at', 'warn'], mal: ['Problema', 'e-mal', 'warn'] };
  const estadoDe = k => k.ok ? 'ok' : k.grupo === 'rojo' ? 'mal' : 'at';
  /* Veredicto corto. Sigue exactamente la clase de EVA (viable / ajustes / riesgo) y separa dos conceptos:
     RENTABILIDAD (¿cada plato deja dinero y un mes normal gana?: criterios margen y ganancia) y
     LIQUIDEZ (¿hay efectivo para pagar compras y obligaciones?: criterios caja, capital de trabajo y colchón).
     Un negocio puede ganar y aun así no tener efectivo: el mensaje lo dice así. */
  const LIQ = ['caja', 'capitalTrabajo', 'colchon'];
  const MSG_LIQ = 'Tu negocio genera ganancias, pero no tiene suficiente efectivo para cubrir sus compras y obligaciones.';
  function conceptos(ev) {
    const K = id => ev.criterios.find(k => k.id === id) || { ok: true }, N = ev.esp.normal;
    const rentable = K('margen').ok && K('ganancia').ok && N.ganancia >= 0;
    const ct = ev.capitalTrabajo || {}, sinEfectivo = !K('caja').ok || (!K('capitalTrabajo').ok && ct.tipo === 'estructural');
    const justo = !sinEfectivo && (!K('capitalTrabajo').ok || !K('colchon').ok);
    return { rentable, liquidez: sinEfectivo ? 'insuficiente' : justo ? 'justa' : 'suficiente', capacidad: K('capacidad').ok };
  }
  function veredicto(ev) {
    const N = ev.esp.normal, fallan = ev.criterios.filter(k => !k.ok), rojos = fallan.filter(k => k.grupo === 'rojo'), nom = k => (CRIT[k.id] || {}).n || k.t, X = conceptos(ev);
    const cuando = k => { const t = { caja: `en el mes ${ev.esp.mesNegativo || ev.esp.mesCajaMin} la caja quedaría en rojo`, capitalTrabajo: `en el mes ${(ev.capitalTrabajo || {}).mes} faltarían ${bs((ev.capitalTrabajo || {}).falta)} para comprar ingredientes antes de vender` }; return t[k.id] };
    if (ev.clase === 'viable') return { t: 'Sí, es rentable', cls: 'v-ok', ic: 'check', ...X, por: `Con tus datos ganarías unos ${bs(N.ganancia)} al mes, cubres todos tus gastos con margen y tienes efectivo suficiente incluso si vendes menos de lo previsto.` };
    if (ev.clase === 'ajustes') {
      const liq = fallan.filter(k => LIQ.includes(k.id)), otros = fallan.filter(k => !LIQ.includes(k.id));
      const parte = liq.length && X.rentable ? `Tu negocio genera ganancias (unos ${bs(N.ganancia)} al mes), pero su efectivo queda justo en algunos momentos para cubrir sus compras y obligaciones. Se puede corregir.` : `Ganarías unos ${bs(N.ganancia)} al mes, pero ${fallan.length === 1 ? 'un punto necesita' : fallan.length + ' puntos necesitan'} atención: ${fallan.slice(0, 2).map(k => nom(k).toLowerCase()).join(' y ')}${fallan.length > 2 ? ', entre otros' : ''}.`;
      return { t: 'Puede ser rentable, pero necesita ajustes', cls: 'v-aj', ic: 'warn', ...X, por: parte + (liq.length && X.rentable && otros.length ? ` También revisa: ${otros.slice(0, 2).map(k => nom(k).toLowerCase()).join(' y ')}.` : '') };
    }
    // riesgo → no es viable: se explica la causa real (pérdidas, falta de efectivo o capacidad)
    let por;
    if (!X.rentable) por = (N.ganancia < 0 ? `En un mes normal perderías unos ${bs(-N.ganancia)}.` : 'Tus platos no dejan dinero suficiente para cubrir los gastos.') + ' Hay que cambiar precios, costos o gastos antes de invertir.';
    else if (X.liquidez === 'insuficiente') { const c = rojos.filter(k => LIQ.includes(k.id)).map(cuando).filter(Boolean); por = `${MSG_LIQ} ${c.length ? 'Por ejemplo, ' + c[0] + '.' : ''} Ganarías unos ${bs(N.ganancia)} al mes, pero sin efectivo no puedes seguir funcionando: empieza con más capital, retira menos al inicio o compra con más frecuencia y en menor cantidad.` }
    else if (!X.capacidad) por = `Ganarías unos ${bs(N.ganancia)} al mes con tus ventas estimadas, pero para no perder necesitas vender más platos de los que puedes producir: así no puedes sostener el negocio.`;
    else por = `Con estos datos no puedes sostener el funcionamiento del negocio: ${rojos.map(k => (k.texto || nom(k)).toLowerCase()).slice(0, 1).join('')}.`;
    return { t: 'No es viable en las condiciones actuales', cls: 'v-mal', ic: 'warn', ...X, por };
  }
  function resumenHTML(cfg, ev) {
    if (!ev.ok) return '';
    const V = veredicto(ev), e = ev.esp, N = e.normal, fallan = ev.criterios.filter(k => !k.ok).sort((a, b) => (a.grupo === 'rojo' ? 0 : 1) - (b.grupo === 'rojo' ? 0 : 1));
    const RIESGO_N = { caja: 'Falta de efectivo', capitalTrabajo: 'Sin efectivo para comprar ingredientes', margen: 'Platos que no dejan ganancia', ganancia: 'Pérdidas cada mes', capacidad: 'No puedes producir lo necesario', seguridad: 'Poco margen si vendes menos', colchon: 'Sin colchón de efectivo', pesimista: 'Si vendes menos, te quedas sin efectivo', uso: 'Dependes de trabajar al límite', retiro: 'Retiras más de lo que ganas', recupera: 'Recuperación muy lenta', resiste: 'No resiste una mala racha' };
    const riesgo = fallan.length ? { n: RIESGO_N[fallan[0].id] || fallan[0].t, t: fallan[0].texto } : ev.top && ev.top[0] ? { n: ev.top[0].n, t: ev.top[0].t } : { n: 'Sin riesgos destacados', t: '' };
    const recup = e.recup ? `${e.recup} ${e.recup === 1 ? 'mes' : 'meses'}` : `más de ${ev.MESES_RECUP} meses`;
    const recupR = ev.retiro > 0 && e.recup ? (e.recupConRetiro ? `con tus retiros: ${e.recupConRetiro} meses` : `con tus retiros: más de ${ev.MESES_RECUP} meses`) : 'sin contar tus retiros';
    const chip = (ok, at, t1, t2, t3) => `<span class="np-est ${ok ? 'e-ok' : at ? 'e-at' : 'e-mal'}">${ok ? t1 : at ? t2 : t3}</span>`;
    return `<div class="panel np-veredicto-g ${V.cls}" id="np-veredicto"><span class="eyebrow">¿Vale la pena abrirlo?</span><h2>${ic(V.ic)} ${V.t}</h2><p class="np-por">${V.por}</p>
      <p class="np-conc"><span class="np-conc-i"><b>Rentabilidad</b> <small>¿gana dinero?</small> ${chip(V.rentable, false, 'Sí, gana dinero', '', 'No, pierde dinero')}</span>
       <span class="np-conc-i"><b>Liquidez</b> <small>¿alcanza el efectivo con tus ventas esperadas?</small> ${chip(V.liquidez === 'suficiente', V.liquidez === 'justa', 'Efectivo suficiente', 'Efectivo justo', 'Efectivo insuficiente')}</span></p>
      <div class="np-kpis"><div><span>Ganancia de un mes normal</span><b class="${N.ganancia < 0 ? 'down' : 'up'}">${bs(N.ganancia)}</b><small>después de impuestos</small></div>
       <div><span>Inversión para abrir</span><b>${bs(ev.inversion)}</b><small>equipos, local e ingredientes</small></div>
       <div><span>Recuperas lo invertido en</span><b>${recup}</b><small>${recupR}</small></div>
       <div class="np-kpi-r"><span>Riesgo principal</span><b>${E(riesgo.n)}</b>${riesgo.t ? `<small>${E(riesgo.t)}</small>` : ''}</div></div></div>${accionesHTML(ev)}`;
  }
  function criteriosHTML(ev) {
    if (!ev.ok) return '';
    const orden = { mal: 0, at: 1, ok: 2 }, lista = ev.criterios.map(k => ({ k, e: estadoDe(k) })).sort((a, b) => orden[a.e] - orden[b.e]);
    const cuenta = x => lista.filter(y => y.e === x).length, recs = id => ev.rec.filter(r => r.objetivo === id);
    return `<div class="panel np-sec np-crit-g" id="np-criterios"><h3 class="np-h">${ic('check')} Los ${lista.length} puntos que revisamos</h3>
      <p class="np-crit-cnt"><span class="np-est e-ok">${cuenta('ok')} correctos</span><span class="np-est e-at">${cuenta('at')} necesitan atención</span><span class="np-est e-mal">${cuenta('mal')} ${cuenta('mal') === 1 ? 'problema' : 'problemas'}</span></p>
      <p class="note">Toca cada punto para ver qué significa y qué puedes hacer.</p>
      ${(() => { const tarjeta = ({ k, e }) => { const D = CRIT[k.id] || { n: k.t, sig: k.t, afecta: '', mejora: '' }, S = ESTADO[e], R = recs(k.id); return `<details class="np-critc ${S[1]}" data-pid="crit-${k.id}" ${abierto('crit-' + k.id)}><summary><span class="np-crit-i">${ic(S[2])}</span><span class="np-crit-t"><b>${E(D.n)}</b><small>${LIQ.includes(k.id) ? 'Liquidez: efectivo para pagar' : ['margen', 'ganancia', 'retiro', 'recupera'].includes(k.id) ? 'Rentabilidad: ganancias' : k.id === 'capacidad' ? 'Capacidad de producción' : 'Riesgo: si vendes menos'}</small></span><span class="np-est ${S[1]}">${S[0]}</span></summary>
        <div class="np-crit-b"><p class="np-crit-r"><b>Resultado:</b> ${E(k.texto)}.${k.valor ? ` <small class="np-crit-v">Dato: ${E(k.valor)}</small>` : ''}</p><dl><dt>Qué significa</dt><dd>${E(D.sig)}</dd><dt>Por qué importa</dt><dd>${E(D.afecta)}</dd>
        <dt>${k.ok ? 'Para mantenerlo' : 'Qué puedes hacer'}</dt><dd>${!k.ok && R.length ? R.map(r => `<p>${E(r.accion)}${r.resultado ? ` <small>${E(r.resultado)}</small>` : ''}</p>`).join('') : E(k.ok ? 'Vigílalo cuando cambies precios, gastos o retiros: ' + D.mejora.charAt(0).toLowerCase() + D.mejora.slice(1) : D.mejora)}</dd></dl></div></details>` }; const malos = lista.filter(x => x.e !== 'ok'), bien = lista.filter(x => x.e === 'ok');
        return malos.map(tarjeta).join('') + (bien.length ? `<details class="np-crit-ok" data-pid="crit-ok" ${abierto('crit-ok') || !malos.length ? 'open' : ''}><summary>${ic('check')} ${malos.length ? `Ver los ${bien.length} puntos que están bien` : `Los ${bien.length} puntos están bien`}</summary>${bien.map(tarjeta).join('')}</details>` : '') })()}</div>`;
  }

  /* Campos de ventas (V5.3.2): los tres datos esenciales a la vista; arranque, retiros y supuestos en «Más opciones». */
  function camposVentas(cfg) {
    const fld = NPU.fld;
    return `<div class="np-grid g3">${fld('¿Cuántos clientes esperas atender al día?', 'evaluacion.est.clientesDia', { t: 'n', step: '1', suf: 'clientes', nulo: 1, ph: 'Ej.: 40', help: 'Piensa en un día normal, no en el mejor día.' })}
      ${fld('¿Cuántos platos compra cada cliente?', 'evaluacion.est.platosCliente', { t: 'n', step: '0.1', suf: 'platos', nulo: 1, ph: 'Ej.: 1,2', help: '1 si cada cliente compra un plato; 1,5 si uno de cada dos lleva otro.' })}
      ${fld('¿Cuántos días abrirás al mes?', 'evaluacion.est.diasMes', { t: 'n', step: '1', suf: 'días', nulo: 1, ph: 'Ej.: 26' })}
      ${fld('¿Cuánto sacarás al mes para tus gastos personales?', 'evaluacion.est.retiro', { t: 'n', pre: 'Bs', step: '100', help: 'Lo que retiras del negocio para vivir. Sale de su caja.' })}</div>
      <details class="np-como" data-pid="ev-mas" ${abierto('ev-mas')}><summary>Más opciones: cómo arrancan las ventas y supuestos</summary><div>
      <div class="np-grid g3">${fld('Ventas del primer mes', 'evaluacion.est.arranque', { t: 'n', step: '5', suf: '% de lo esperado', help: 'Al abrir casi nadie te conoce: ¿qué parte de tus ventas esperadas tendrás el primer mes?' })}
      ${fld('Meses para llegar a tus ventas esperadas', 'evaluacion.est.mesesArranque', { t: 'n', step: '1', suf: 'meses' })}
      ${cfg.personal && cfg.personal.duenoTrabaja ? fld('Sueldo de referencia por tu trabajo', 'evaluacion.est.sueldoDueno', { t: 'n', pre: 'Bs', step: '100', nulo: 1, ph: String(EVA.SMN), help: `Solo informativo: cuánto costaría pagar a alguien por tu trabajo. Vacío = salario mínimo (Bs ${fijo(EVA.SMN, 0)}).` }) : ''}</div>
      <details class="np-como" data-pid="ev-supuestos" ${abierto('ev-supuestos')}><summary>Supuestos de los escenarios (puedes cambiarlos)</summary><div>
       <p class="note">Son supuestos, no predicciones: elige cuánto podrían variar tus ventas y costos.</p>
       <div class="np-grid g3">${fld('Pesimista: ventas menores en', 'evaluacion.sup.pesVentas', { t: 'n', step: '5', suf: '%' })}${fld('Pesimista: ingredientes más caros en', 'evaluacion.sup.pesCostos', { t: 'n', step: '5', suf: '%' })}
       ${fld('Optimista: ventas mayores en', 'evaluacion.sup.optVentas', { t: 'n', step: '5', suf: '%', help: 'Nunca más de lo que puedes producir.' })}${fld('Desperdicio de ingredientes', 'evaluacion.sup.desperdicio', { t: 'n', step: '0.5', suf: '% del costo' })}
       ${fld('Compras y servicios con factura', 'evaluacion.sup.factura', { t: 'n', step: '5', suf: '%', help: 'Solo en el régimen general: dan crédito fiscal del IVA.' })}
       ${fld('Compras ingredientes perecibles cada', 'evaluacion.sup.diasCompra', { t: 'n', step: '1', suf: 'días', help: 'Supuesto de la simulación, no un dato de tu mercado: cámbialo por lo que harás tú. Se usa para ver si tu caja alcanza para comprar antes de vender.' })}</div></div></details></div></details>`;
  }


  /* ---------- V5.3.2 · paso «Tus ventas» (antes de los gastos) ---------- */
  const ventasListas = cfg => { const e = EVA.asegurar(cfg).est; return ['clientesDia', 'platosCliente', 'diasMes'].every(k => e[k] !== null && e[k] !== '' && +e[k] > 0) };
  /* ---------- V5.3.3 · proyección de ventas: negocio nuevo o en funcionamiento ---------- */
  function pasoVentas(cfg) {
    const est = EVA.asegurar(cfg).est; if (!est.etapa) est.etapa = 'nuevo'; // la pantalla muestra «nuevo» marcado: queda registrado
    const c = NP.calcular(cfg), fld = NPU.fld, et = est.etapa === 'funcionando' ? 'funcionando' : 'nuevo';
    if (et === 'funcionando' && !Array.isArray(est.registros)) est.registros = [];
    if (et === 'nuevo' && est.curva === 'manual' && !Array.isArray(est.manual)) est.manual = NP.curvaVentas(est).dias.map(v => Math.round(v * 10) / 10);
    const card = (k, t, d) => `<label class="np-modo ${et === k ? 'on' : ''}"><input type="radio" name="np-etapa" data-cf="evaluacion.est.etapa" value="${k}" ${et === k ? 'checked' : ''}><b>${t}</b><span>${d}</span></label>`;
    return `<div class="panel np-sec"><h3 class="np-h">${ic('compass')} ¿En qué momento está tu negocio?</h3>
      <div class="np-modos" role="radiogroup" aria-label="Etapa del negocio">${card('nuevo', 'Voy a abrir un negocio nuevo', 'Al abrir casi nadie te conoce: tus ventas empiezan bajas y suben con el tiempo.')}${card('funcionando', 'Mi negocio ya está funcionando', 'Ya tienes clientes: partimos de tus ventas actuales, sin curva de arranque.')}</div></div>
      ${et === 'nuevo' ? ventasNuevo(cfg, est, c, fld) : ventasFuncionando(cfg, est, c, fld)}
      <div id="np-live">${ventasVivo(cfg, c)}</div>`;
  }
  function ventasNuevo(cfg, est, c, fld) {
    const cv = NP.curvaVentas(est), meta = cv.meta, inicioPh = meta > 0 ? `${n1(meta * NP.arranqueDe({ ...est, inicioDia: undefined }))} (${n0(+est.arranque || 0)} % de tu meta)` : 'Ej.: 20', curva = est.curva || 'lineal';
    return `<div class="panel np-sec"><h3 class="np-h">${ic('target')} Tu meta: las ventas de un mes normal</h3><p class="note">Cuando el negocio ya sea conocido. No tiene que ser lo máximo que puedes producir (${n0(Math.floor(c.capDia))} platos al día).</p>
      <div class="np-grid g3">${fld('Clientes al día cuando llegues a tu meta', 'evaluacion.est.clientesDia', { t: 'n', step: '1', suf: 'clientes', nulo: 1, ph: 'Ej.: 40' })}
      ${fld('¿Cuántos platos compra cada cliente?', 'evaluacion.est.platosCliente', { t: 'n', step: '0.1', suf: 'platos', nulo: 1, ph: 'Ej.: 1,2', help: '1 si cada cliente compra un plato; 1,5 si uno de cada dos lleva otro.' })}
      ${fld('¿Cuántos días abrirás al mes?', 'evaluacion.est.diasMes', { t: 'n', step: '1', suf: 'días', nulo: 1, ph: 'Ej.: 26' })}
      ${fld('¿Cuánto sacarás al mes para tus gastos personales?', 'evaluacion.est.retiro', { t: 'n', pre: 'Bs', step: '100', help: 'Lo que retiras del negocio para vivir. Sale de su caja.' })}</div></div>
      <div class="panel np-sec"><h3 class="np-h">${ic('up')} ¿Cómo arrancan tus ventas?</h3>
      <div class="np-grid g3">${fld('Platos al día que crees vender al abrir', 'evaluacion.est.inicioDia', { t: 'n', step: '1', suf: 'platos', nulo: 1, ph: inicioPh, help: 'Si lo dejas vacío usamos el valor gris (supuesto que puedes cambiar).' })}
      ${fld('¿Cómo crees que suben?', 'evaluacion.est.curva', { t: 'sel', opts: [['lineal', 'Poco a poco hasta la meta en un plazo'], ['crecimiento', 'Un porcentaje fijo cada semana o cada mes'], ['manual', 'Lo escribo mes a mes']] })}
      ${curva === 'lineal' ? fld('Meses para llegar a la meta', 'evaluacion.est.mesesArranque', { t: 'n', step: '1', suf: 'meses' }) : ''}
      ${curva === 'crecimiento' ? fld('Crecimiento de tus ventas', 'evaluacion.est.crec', { t: 'n', step: '1', suf: '%', nulo: 1, ph: 'Ej.: 10' }) + fld('Cada', 'evaluacion.est.crecPeriodo', { t: 'sel', opts: [['mes', 'Mes'], ['semana', 'Semana']] }) : ''}</div>
      ${progresionHTML(cfg, est, c, curva === 'manual')}</div>`;
  }
  function ventasFuncionando(cfg, est, c, fld) {
    const pr = NP.promedioRegistros(est), regs = Array.from({ length: 6 }, (_, i) => fld(`Mes ${i + 1}`, `evaluacion.est.registros.${i}`, { t: 'n', step: '1', suf: 'platos', nulo: 1, ph: '—' })).join('');
    return `<div class="panel np-sec"><h3 class="np-h">${ic('bars')} Tus ventas actuales</h3><p class="note">Cuéntanos cuánto vendes hoy en un mes normal. Partimos de ahí: no aplicamos la subida de un negocio nuevo.</p>
      <div class="np-grid g3">${fld('Clientes que atiendes al día hoy', 'evaluacion.est.clientesDia', { t: 'n', step: '1', suf: 'clientes', nulo: 1, ph: 'Ej.: 50' })}
      ${fld('¿Cuántos platos compra cada cliente?', 'evaluacion.est.platosCliente', { t: 'n', step: '0.1', suf: 'platos', nulo: 1, ph: 'Ej.: 1,2' })}
      ${fld('¿Cuántos días abres al mes?', 'evaluacion.est.diasMes', { t: 'n', step: '1', suf: 'días', nulo: 1, ph: 'Ej.: 26' })}
      ${fld('¿Cuánto sacas al mes para tus gastos personales?', 'evaluacion.est.retiro', { t: 'n', pre: 'Bs', step: '100' })}
      ${fld('¿Esperas que tus ventas cambien? (opcional)', 'evaluacion.est.crecFunc', { t: 'n', step: '1', suf: '% al mes', min: -50, help: '0 = se mantienen. Escribe un número negativo si esperas que bajen. Nunca se vende más de lo que puedes producir.' })}</div></div>
      <details class="panel np-sec np-como" data-pid="ventas-registros" ${abierto('ventas-registros') || (est.registros || []).some(v => +v > 0) ? 'open' : ''}><summary>${ic('receipt')} Usar tus registros reales (opcional): platos vendidos en tus últimos meses</summary><div>
      <div class="np-grid g3">${regs}</div>
      ${pr ? `<p class="note">Promedio de ${pr.n} ${pr.n === 1 ? 'mes' : 'meses'}: <b>${n1(pr.dia)} platos al día</b> (con ${n0(+est.diasMes || NP.DIAS)} días al mes).</p><div class="btns"><button class="btn ghost sm" data-np="usarRegistros">Usar este promedio como mis ventas actuales</button></div>` : '<p class="note">Escribe al menos un mes para calcular tu promedio.</p>'}</div></details>
      <div class="panel np-sec">${progresionHTML(cfg, est, c, false)}</div>`;
  }
  /* Progresión orientativa de 12 meses (editable si el emprendedor eligió escribirla mes a mes). */
  function progresionHTML(cfg, est, c, editable) {
    const cv = NP.curvaVentas(est), d = +est.diasMes > 0 ? +est.diasMes : NP.DIAS, cap = c.capDia;
    if (!(cv.meta > 0)) return '<p class="note">Escribe tus clientes y platos por cliente para ver la progresión de tus ventas.</p>';
    const filas = cv.dias.map((v, i) => { const vend = cap > 0 ? Math.min(v, cap) : v; return `<tr class="${v > cap && cap > 0 ? 'np-cap' : ''}"><td>Mes ${i + 1}</td><td>${editable ? `<span class="np-in"><input type="number" inputmode="decimal" min="0" step="1" data-cf="evaluacion.est.manual.${i}" data-t="n" value="${est.manual && est.manual[i] != null ? est.manual[i] : ''}" aria-label="Platos al día del mes ${i + 1}"></span>` : n1(v)}</td><td>${est.etapa === 'funcionando' ? pc(cv.factores[i], 0) + ' de hoy' : pc(cv.factores[i], 0)}</td><td>${bs(vend * d * c.precio)}${v > cap && cap > 0 ? '<small>tope de capacidad</small>' : ''}</td></tr>` }).join('');
    const max = Math.max(1, ...cv.dias, cap || 0), barras = `<div class="np-prog" aria-hidden="true">${cv.dias.map((v, i) => `<i style="height:${Math.max(3, Math.min(v, cap || v) / max * 100)}%" title="Mes ${i + 1}: ${n1(v)} platos al día"></i>`).join('')}${cap > 0 ? `<b style="bottom:${Math.min(92, cap / max * 100)}%">capacidad ${n0(Math.floor(cap))}</b>` : ''}</div>`;
    return `<div class="np-progr"><h4>${est.etapa === 'funcionando' ? 'Tus ventas en los próximos 12 meses' : 'Tu progresión de ventas'} <span class="np-tag sug">Estimación orientativa, no garantía</span></h4>
      <p class="note">${est.etapa === 'funcionando' ? `Partimos de ${n1(cv.inicio)} platos al día${num(est.crecFunc) ? ` y cambian ${n1(num(est.crecFunc))} % cada mes` : ', sin crecimiento'}.` : `Empiezas con ${n1(cv.inicio)} platos al día y ${cv.mesMeta ? `llegas a tu meta de ${n1(cv.meta)} en el mes ${cv.mesMeta}` : `no llegas a tu meta de ${n1(cv.meta)} en 12 meses`}.`} Nadie sabe cuánto venderá: úsala para ver qué pasa con tu dinero, no como una promesa.</p>
      ${barras}
      <details class="np-como" data-pid="prog-tabla" ${editable || abierto('prog-tabla') ? 'open' : ''}><summary>${editable ? 'Escribe los platos al día de cada mes' : 'Ver mes a mes'}</summary><div class="np-tw"><table class="ftbl np-prog-t"><thead><tr><th>Mes</th><th>Platos al día</th><th>${est.etapa === 'funcionando' ? 'Frente a hoy' : 'De tu meta'}</th><th>Ventas del mes</th></tr></thead><tbody>${filas}</tbody></table></div></details></div>`;
  }
  const num = v => { const x = +v; return isFinite(x) ? x : 0 };
  function descCurva(x) { const cv = NP.curvaVentas(x); return cv.etapa === 'funcionando' ? `negocio en funcionamiento: parte de sus ventas actuales (${n1(cv.meta)} platos al día)${num(x.crecFunc) ? `, que cambian ${n1(num(x.crecFunc))} % cada mes` : ', sin curva de arranque'}` : `negocio nuevo: empieza con ${n1(cv.inicio)} platos al día (${pc(cv.factores[0], 0)} de la meta) y ${cv.mesMeta ? `llega a la meta de ${n1(cv.meta)} en el mes ${cv.mesMeta}` : `no llega a la meta de ${n1(cv.meta)} en 12 meses`}` }
  /* Comparar escenarios de ventas (V5.3.3): misma configuración con otra progresión, evaluada completa por EVA. */
  function variantesVentas(cfg) {
    const e = EVA.asegurar(cfg).est, cp = () => JSON.parse(JSON.stringify(cfg)), out = [['Tu estimación', cp()]];
    if (e.etapa === 'funcionando') {
      const a = cp(); a.evaluacion.est.clientesDia = num(e.clientesDia) * .9; out.push(['Si tus ventas bajan 10 %', a]);
      const b = cp(); b.evaluacion.est.clientesDia = num(e.clientesDia) * .75; b.evaluacion.est.crecFunc = Math.min(0, num(e.crecFunc)); out.push(['Si bajan 25 % y no crecen', b]);
    } else {
      const cv = NP.curvaVentas(e), a = cp(), x = a.evaluacion.est;
      // el doble de tiempo para llegar a la meta (con el tope de 12 meses de la evaluación); con crecimiento %, la mitad del ritmo
      if (e.curva === 'crecimiento') { x.crec = num(e.crec) / 2 } else { x.etapa = 'nuevo'; x.curva = 'lineal'; x.inicioDia = cv.inicio; x.mesesArranque = Math.min(12, 2 * Math.max(1, (cv.mesMeta || 13) - 1)) }
      out.push(['Si tardas el doble en llegar a tu meta', a]);
      const b = cp(), y = b.evaluacion.est; y.etapa = 'nuevo'; y.curva = 'manual'; y.inicioDia = cv.inicio; y.manual = Array(12).fill(cv.inicio); out.push(['Si te quedas en tus ventas al abrir', b]);
    }
    return out.map(([n, k]) => ({ n, ev: EVA.evaluar(k) })).filter(x => x.ev.ok);
  }
  function compararVentasHTML(cfg) {
    const V = variantesVentas(cfg); if (V.length < 2) return '';
    const fila = (t, f) => `<tr><td>${t}</td>${V.map(v => `<td>${f(v.ev)}</td>`).join('')}</tr>`, d = v => v.esp.doce;
    return `<div class="np-comp-v"><h4>${ic('bars')} Compara: ¿y si tus ventas no salen como esperas?</h4><div class="np-tw"><table class="ftbl np-comp-t"><thead><tr><th></th>${V.map(v => `<th>${E(v.n)}</th>`).join('')}</tr></thead><tbody>
      ${fila('Ventas del mes 1', ev => bs(d(ev)[0].ventas))}${fila('Resultado del mes 1', ev => `<span class="${d(ev)[0].ganancia < 0 ? 'down' : 'up'}">${bs(d(ev)[0].ganancia)}</span>`)}
      ${fila('Punto más bajo de tu caja', ev => `<span class="${ev.esp.cajaMin < 0 ? 'down' : ''}">${bs(ev.esp.cajaMin)}</span><small>mes ${ev.esp.mesCajaMin}</small>`)}
      ${fila('Ganancia del primer año', ev => `<span class="${ev.esp.ganancia12 < 0 ? 'down' : 'up'}">${bs(ev.esp.ganancia12)}</span>`)}
      ${fila('Recuperas lo invertido', ev => ev.esp.recup ? `${ev.esp.recup} meses` : `más de ${ev.MESES_RECUP} meses`)}
      ${fila('Conclusión', ev => `<span class="np-est ${veredicto(ev).cls === 'v-ok' ? 'e-ok' : veredicto(ev).cls === 'v-aj' ? 'e-at' : 'e-mal'}">${veredicto(ev).t}</span>`)}</tbody></table></div>
      <p class="note">Mismos precios, costos y gastos; solo cambia cómo llegan las ventas. Sirve para saber cuánto colchón necesitas si el arranque es lento.</p></div>`;
  }
  /* Primer mes y evolución (V5.3.3): con las ventas de cada mes de la proyección, no solo con las ventas estables. */
  function evolucionHTML(ev) {
    if (!ev.ok) return ''; const d = ev.esp.doce, m1 = d[0], cv = NP.curvaVentas(ev.B.x), meta = d.find(m => m.f >= .999), neg = d.filter(m => m.ganancia < 0).length;
    const max = Math.max(1, ...d.map(m => Math.abs(m.ganancia)));
    return `<div class="panel np-evo" id="np-evolucion"><h3 class="np-h">${ic('calendar')} Tu primer mes y los siguientes</h3>
      <div class="np-kpis"><div><span>Ventas del mes 1</span><b>${bs(m1.ventas)}</b><small>${n1(m1.u / ev.dias)} platos al día</small></div>
       <div><span>Resultado del mes 1</span><b class="${m1.ganancia < 0 ? 'down' : 'up'}">${bs(m1.ganancia)}</b><small>${m1.ganancia < 0 ? 'normal al empezar: aún vendes poco' : 'ya cubres tus gastos'}</small></div>
       <div><span>${cv.etapa === 'funcionando' ? 'Ventas' : 'Llegas a tu meta'}</span><b>${cv.etapa === 'funcionando' ? 'Desde hoy' : meta ? 'Mes ' + meta.t : 'No en 12 meses'}</b><small>${neg ? `${neg} ${neg === 1 ? 'mes' : 'meses'} con pérdida en el primer año` : 'sin meses con pérdida'}</small></div>
       <div><span>Punto más bajo de tu caja</span><b class="${ev.esp.cajaMin < 0 ? 'down' : ''}">${bs(ev.esp.cajaMin)}</b><small>en el mes ${ev.esp.mesCajaMin}</small></div></div>
      <div class="np-evo-g" aria-label="Resultado de cada mes">${d.map(m => `<span class="${m.ganancia < 0 ? 'neg' : 'pos'}" title="Mes ${m.t}: ${bs(m.ganancia)}"><i style="height:${Math.max(3, Math.abs(m.ganancia) / max * 100)}%"></i><small>${m.t}</small></span>`).join('')}</div>
      <p class="note">Resultado de cada mes (verde gana, rojo pierde) con tus ventas proyectadas. La inversión, las compras de ingredientes y la caja se calculan mes a mes con estas ventas, no solo con las del mes normal.</p>
      <details class="np-como" data-pid="evo-tabla" ${abierto('evo-tabla')}><summary>Ver mes a mes: ventas, compras, resultado y caja</summary><div class="np-tw"><table class="ftbl np-prog-t"><thead><tr><th>Mes</th><th>Platos al día</th><th>Ventas</th><th>Compras de ingredientes</th><th>Resultado</th><th>Caja al cierre</th></tr></thead><tbody>
      ${d.map(m => `<tr><td>${m.t}</td><td>${n1(m.u / ev.dias)}</td><td>${bs(m.ventas)}</td><td>${bs(m.compras)}</td><td class="${m.ganancia < 0 ? 'down' : ''}">${bs(m.ganancia)}</td><td class="${m.caja < 0 ? 'down' : ''}">${bs(m.caja)}</td></tr>`).join('')}</tbody></table></div></details>
      <details class="np-como" data-pid="evo-comp" ${abierto('evo-comp')}><summary>¿Y si tus ventas no salen como esperas? Compara escenarios</summary><div class="np-comp-lazy">${abierto('evo-comp') ? compararVentasHTML(ev.__cfg || {}) : ''}</div></details></div>`;
  }
  function ventasVivo(cfg, c) {
    c = c && c.productos ? c : NP.calcular(cfg); const e = EVA.asegurar(cfg).est;
    if (!ventasListas(cfg)) return `<div class="np-msg av" role="status"><b>${ic('bulb')} Escribe cuántos clientes esperas, cuántos platos compra cada uno y cuántos días abres.</b></div>`;
    const dia = +e.clientesDia * +e.platosCliente, mes = dia * +e.diasMes, cap = c.capDia, ev = EVA.evaluar(cfg);
    const f1 = NP.factorVentas(e, 1);
    return `<div class="panel np-live"><div class="rsm rsm3"><div class="t-ing"><span>${e.etapa === 'funcionando' ? 'Platos al día hoy' : 'Tu meta: platos al día'}</span><b>${n1(dia)}</b><small>${e.etapa === 'funcionando' ? '' : `al abrir: ${n1(dia * f1)} platos al día · `}${n0(e.clientesDia)} clientes × ${n1(e.platosCliente)}</small></div>
      <div class="t-gan"><span>Ventas de un mes normal</span><b>${bs(mes * c.precio)}</b><small>${n0(mes)} platos × precio promedio ${bs(c.precio, 2)}</small></div>
      <div class="${cap > 0 && dia > cap ? 't-per' : 't-caja'}"><span>Puedes preparar al día</span><b>${n0(Math.floor(cap))}</b><small>${cap > 0 && dia > cap ? 'Esperas más de lo que puedes producir: se cuenta solo lo que puedes preparar.' : 'según tu local y tu personal'}</small></div></div>
      ${ev.ok ? compararVentasHTML(cfg) : ''}
      ${ev.ok ? `<p class="note">Con tus ventas de un mes normal ${ev.esp.normal.ganancia >= 0 ? `ganarías unos <b>${bs(ev.esp.normal.ganancia)}</b> al mes` : `perderías unos <b>${bs(-ev.esp.normal.ganancia)}</b> al mes`} con tus gastos actuales. En los próximos pasos revisas tus gastos y tu dinero para empezar.</p>` : '<p class="note">En los próximos pasos anotas tus gastos y tu dinero para empezar; después te mostramos si te conviene.</p>'}</div>`;
  }
  /* «Lo que puedes hacer ahora»: las recomendaciones más importantes de EVA, con la acción (y su monto) y el resultado
     que la evaluación calcula al aplicarla. No se promete nada que el cálculo no muestre. */
  function accionesHTML(ev) {
    if (!ev.ok) return '';
    const R = ev.rec.filter(r => r.p <= 3).slice(0, 3); if (!R.length) return '';
    const corto = t => { const x = String(t || '').split(/(?<=\.)\s/)[0]; return x.length > 220 ? x.slice(0, 217) + '…' : x };
    return `<div class="panel np-acc" id="np-acciones"><h3 class="np-h">${ic('target')} ${ev.clase === 'viable' ? 'Para que te vaya aún mejor' : 'Lo que puedes hacer ahora'}</h3><ol>${R.map(r => `<li><b>${E(r.accion)}</b>${r.resultado ? `<small>${E(corto(r.resultado))}</small>` : ''}${r.sim && r.sim.cumple === true ? '<span class="np-est e-ok">Lo resuelve</span>' : r.sim && r.sim.cumple === false ? '<span class="np-est e-at">Ayuda, pero no alcanza solo</span>' : ''}</li>`).join('')}</ol>
      <p class="note">Toca cada punto de la lista de abajo para ver todas las opciones.</p></div>`;
  }
  /* ---------- paso 8 del asistente: resumen, estimaciones, criterios e informe completo ---------- */
  function paso(cfg) {
    EVA.asegurar(cfg); const ev = EVA.evaluar(cfg), c = NP.calcular(cfg), fld = NPU.fld;
    return `<div id="np-resumen">${resumenHTML(cfg, ev)}</div><details class="panel np-sec np-est-d" data-pid="ev-estimaciones" ${!ev.ok || abierto('ev-estimaciones') ? 'open' : ''}><summary><h3 class="np-h">${ic('users')} Tus estimaciones de ventas</h3>${ev.ok ? `<span class="note">${n0(ev.B.x.clientesDia)} clientes al día · ${n1(ev.B.x.platosCliente)} platos por cliente · ${n0(ev.B.x.diasMes)} días al mes · cámbialas para ver otro resultado</span>` : ''}</summary>

      ${camposVentas(cfg)}</details>
      <div id="np-live">${vivo(cfg, ev, true)}</div>`;
  }
  function vivo(cfg, ev, inicial) {
    ev = ev || EVA.evaluar(cfg);
    if (!inicial && typeof document !== 'undefined') { const r = document.getElementById('np-resumen'); if (r) r.innerHTML = typeof iconize === 'function' ? iconize(resumenHTML(cfg, ev)) : resumenHTML(cfg, ev) }
    if (!ev.ok && ev.motivo === 'config') return `<div class="np-msg err" role="alert"><b>${ic('warn')} Primero corrige la configuración</b><ul>${ev.errores.map(x => `<li>${x.t} <button class="link" data-np="ir" data-k="${x.paso}">Ir al paso ${x.paso + 1}</button></li>`).join('')}</ul></div>`;
    if (!ev.ok) return `<div class="np-msg av" role="status"><b>${ic('bulb')} Completa tus estimaciones para ver el informe</b><ul>${ev.falta.map(x => `<li>${x.t}</li>`).concat(ev.err.map(t => `<li>${t}</li>`)).join('')}</ul></div>`;
    ev.__cfg = cfg;
    return evolucionHTML(ev) + criteriosHTML(ev) + `<details class="panel np-detalle" data-pid="ev-practica" ${abierto('ev-practica')}><summary><b>${ic('play')} Si vas a practicar 12 meses en la simulación</b><span class="note">con qué ventas empieza la práctica</span></summary>${inicioHTML(cfg, ev)}</details>` + (ev.bloqueaPartida ? `<div class="np-msg err" role="alert"><b>${ic('warn')} En promedio tus platos cuestan más de lo que cobras</b><p>No existe un punto de equilibrio: el informe muestra por qué. Corrige precios o recetas para poder crear el negocio.</p></div>` : '') + `<details class="panel np-detalle" id="np-detalle" data-pid="ev-detalle" ${abierto('ev-detalle')}><summary><b>${ic('receipt')} Ver el informe completo</b><span class="note">cifras, escenarios, punto de equilibrio, ROI y cómo se calculó cada dato</span></summary>${informe(ev, cfg, { modo: 'asistente' })}</details>`;
  }

  /* ---------- informe «Así podría funcionar tu negocio» ---------- */
  function informe(ev, cfg, o = {}) {
    const c = ev.c, e = ev.esp, N = e.normal, K = CLASES[ev.clase], id = cfg.identidad || {}, T = (NP.TIPOS[id.tipo] || NP.TIPOS.otro).n, gen = ev.regimen === 'general';
    const fecha = o.fecha || hoy(), dia = Math.min(ev.demDia, ev.capDia), dem = ev.demDia;
    const sec = (n, t, cuerpo, k) => `<section class="np-inf-s" id="inf-${k}"><h3><span class="np-inf-n">${n}</span>${t}</h3>${cuerpo}</section>`;
    const tabla = (rows, cls = '') => `<table class="ftbl np-inf-t ${cls}"><tbody>${rows.map(r => r ? `<tr class="${r[2] || ''}"><td>${r[0]}</td><td>${r[1]}</td></tr>` : '').join('')}</tbody></table>`;
    const pl = N.platos, plRow = p => `<tr><td>${E(p.n)} <small>${pc(p.w, 0)} de las ventas</small></td><td>${bs(p.precio, 2)}</td><td>${bs(p.cv, 2)}</td><td class="${p.mc < 0 ? 'down' : ''}">${bs(p.mc, 2)}</td></tr>`;
    const mejor = pl.slice().sort((a, b) => b.w - a.w)[0];

    const s1 = sec(1, 'Resumen del negocio', `<p>${E(id.empresa || 'Tu negocio')} (${E(T.toLowerCase())}${id.zona ? ', ubicación: ' + E(id.zona) : ''}) tiene ${pl.length} ${pl.length === 1 ? 'plato' : 'platos'} en el menú. Esperas atender <b>${n0(ev.B.x.clientesDia)} clientes al día</b>, que compran ${n1(ev.B.x.platosCliente)} platos cada uno: <b>${n1(dem)} platos al día</b>, ${n0(ev.dias)} días al mes. Puedes producir hasta ${n1(ev.capDia)} platos al día (límite: ${c.capPersonal < c.capLocal ? 'tu personal' : 'tu local'}).</p>
      ${e.perdidas > 0 ? `<p class="np-msg av">Esperas más clientes de los que puedes atender: el informe cuenta solo los ${n1(ev.capDia)} platos que puedes producir.</p>` : ''}
      <p class="note">Este informe usa tus estimaciones, sin eventos ni azar. La partida de 12 meses calcula su propia demanda: en el punto 3 comparamos ambas.</p>`, 'resumen');

    const s2 = sec(2, 'Dinero necesario para comenzar', `${tabla([
      ['Equipamiento', bs(c.equipos)], ['Acondicionamiento del local', bs(c.acond)], ['Primera compra de ingredientes', bs(c.invCosto, 2)],
      ['<b>Inversión inicial</b>', `<b>${bs(ev.inversion, 2)}</b>`, 'tot'], ['Tu capital', bs(c.capital)], c.prestamo ? ['Préstamo', bs(c.prestamo)] : null,
      ['Caja al abrir (lo que te queda)', bs(c.caja0, 2), c.caja0 < 0 ? 'down' : ''], ['de la cual, reserva para emergencias', bs(c.reserva)]])}
      <ul class="np-inf-l">${[
        [c.fuentes >= c.usos - .005, c.fuentes >= c.usos - .005 ? 'El dinero alcanza para abrir.' : `Faltan ${bs(c.usos - c.fuentes)} para abrir.`],
        [c.caja0 > 0, c.caja0 > 0 ? `Después de invertir te quedan ${bs(c.caja0)} en caja.` : 'No te queda efectivo después de invertir.'],
        [e.cajaMin >= 0, e.cajaMin >= 0 ? `Alcanza para reponer ingredientes y pagar los gastos mientras llegan los clientes: en el peor mes (mes ${e.mesCajaMin}) te quedan ${bs(e.cajaMin)}.` : `No alcanza para sostener el negocio mientras llegan los clientes: en el mes ${e.mesNegativo} la caja queda en rojo.`],
        [c.reserva >= e.pagosFijosMes, c.reserva >= e.pagosFijosMes ? `Tu reserva (${bs(c.reserva)}) cubre un mes de pagos fijos (${bs(e.pagosFijosMes)}).` : `Tu reserva (${bs(c.reserva)}) no cubre un mes de pagos fijos (${bs(e.pagosFijosMes)}).`]
      ].map(([ok, t]) => `<li class="${ok ? 'si' : 'no'}">${t}</li>`).join('')}</ul>`, 'dinero');

    const s3 = sec(3, 'Ventas que necesitas', `${isFinite(e.pe) ? `<p class="np-inf-frase">Necesitas vender aproximadamente <b>${n0(Math.ceil(e.peDia))} platos al día</b> para cubrir tus gastos. Estimas vender <b>${n1(dia)}</b>.</p>
      <p>${e.ms >= 0 ? `Tus ventas esperadas superan ese mínimo en ${pc(e.ms)} (margen de seguridad): podrías vender hasta ${pc(e.ms)} menos sin perder dinero.` : `Tus ventas esperadas no alcanzan ese mínimo: te faltan ${n1(Math.ceil(e.peDia) - dia)} platos al día.`}
      Si vendes menos de lo esperado, podrías terminar el mes con pérdidas.</p>
      <p>Tus ventas esperadas usan el <b>${pc(Math.min(ev.demDia, ev.capDia) / Math.max(ev.capDia, 1e-9))}</b> de tu capacidad (${n1(ev.capDia)} platos al día).${ev.demDia / Math.max(ev.capDia, 1e-9) > EVA.ALERTA_USO ? ` <b>Más del ${pc(EVA.ALERTA_USO, 0)}: es muy exigente</b> (ver «Ten en cuenta» en la conclusión).` : ''}</p>` : `<p class="np-inf-frase">Con estos precios y costos <b>no existe un número de platos que cubra tus gastos</b>: cada venta, en promedio, no deja dinero para pagarlos.</p>`}
      ${compHTML(ev, cfg)}`, 'ventas');

    const s4 = sec(4, 'Punto de equilibrio', `${isFinite(e.pe) ? `<div class="rsm np-inf-k"><div class="t-ing"><span>Platos al mes</span><b>${n0(Math.ceil(e.pe))}</b><small>${n1(e.peDia)} al día</small></div>
       <div class="t-ing"><span>Ventas al mes</span><b>${bs(e.peBs)}</b><small>para no ganar ni perder</small></div>
       <div class="${e.peCap > .7 ? 't-per' : 't-caja'}"><span>De tu capacidad</span><b>${pc(e.peCap, 0)}</b><small>de ${n0(Math.floor(c.capDia * ev.dias))} platos al mes</small></div></div>` : ''}
      ${isFinite(e.pe) ? simple(`el <b>punto de equilibrio</b> es la cantidad de platos con la que no ganas ni pierdes. Cada plato deja, en promedio, ${bs(e.mcP, 2)} después de pagar lo que cuesta prepararlo; tus gastos fijos son ${bs(e.F)} al mes. ${bs(e.F)} ÷ ${bs(e.mcP, 2)} ≈ ${n0(Math.ceil(e.pe))} platos al mes.`) : ''}
      ${mejor ? simple(`el <b>margen de contribución</b> (lo que «aporta» un plato) es lo que queda de su precio después de pagar sus ingredientes${gen ? ', el desperdicio y los impuestos sobre la venta' : ' y el desperdicio'}. «${E(mejor.n)}»: ${bs(mejor.precio, 2)} − ${bs(mejor.cv, 2)} = ${bs(mejor.mc, 2)}, que sirven para pagar alquiler, sueldos y servicios.`) : ''}
      <p>${mejor ? `Con estos precios, cada «${E(mejor.n)}» aporta <b>${bs(mejor.mc, 2)}</b> para cubrir los gastos del negocio. ` : ''}En promedio, cada plato aporta ${bs(e.mcP, 2)}. Los gastos fijos que hay que cubrir cada mes suman ${bs(e.F)}.</p>
      <div class="np-tw"><table class="ftbl np-inf-t"><thead><tr><th>Plato</th><th>Precio</th><th>Costo variable</th><th>Aporta</th></tr></thead><tbody>${pl.map(plRow).join('')}</tbody></table></div>
      ${platosHTML(ev)}
      ${como('como-pe', `<p><b>Costo variable</b> de cada plato = ingredientes de la receta + desperdicio (${n1(ev.B.s.desperdicio)} %) + otros costos directos${gen ? ' + impuestos sobre la venta (IVA neto e IT)' : ''}. Lo que <b>aporta</b> cada plato = precio − costo variable.</p>
        <p><b>Aporte promedio ponderado</b> = Σ (participación × aporte de cada plato) = ${bs(e.mcP, 2)}. No es un promedio simple: pesa más el plato que más se vende.</p>
        <p><b>Gastos fijos del mes</b> = personal ${bs(N.personal)} + gastos operativos ${bs(N.operativos)} + patente ${bs(N.patente)} + depreciación ${bs(N.dep)} + intereses ${bs(N.interes)}${N.cuotaRTS ? ` + cuota del RTS ${bs(N.cuotaRTS)}` : ''}${e.credFijo ? ` − crédito fiscal de los servicios ${bs(e.credFijo)}` : ''} = <b>${bs(e.F)}</b>.</p>
        <p><b>Punto de equilibrio</b> = gastos fijos ÷ aporte promedio = ${bs(e.F)} ÷ ${bs(e.mcP, 2)} = ${n1(e.pe)} platos al mes; ÷ ${n0(ev.dias)} días = ${n1(e.peDia)} al día. En bolivianos: platos × precio promedio (${bs(N.precio, 2)}).</p>
        <p>Equilibrio de caja (sin la depreciación ni el aguinaldo, que no salen de la caja cada mes, y sumando la cuota de capital del préstamo): ${n1(e.peCaja / ev.dias)} platos al día.</p>`)}`, 'equilibrio');

    const s5 = sec(5, 'Ganancia o pérdida estimada', `<p>En un mes normal (cuando ya llegas a tus ventas esperadas):</p>
      ${tabla([['Ventas', bs(N.ventas)], ['− Ingredientes de lo vendido', bs(-N.ing)], ['− Desperdicio', bs(-N.desp)], N.otros ? ['− Otros costos directos', bs(-N.otros)] : null,
        gen ? ['− IVA neto e IT (impuestos sobre las ventas)', bs(-N.impVentas)] : null, ['<b>Margen de contribución</b>', `<b>${bs(N.margen)}</b>`, 'tot'],
        ['− Personal (sueldos, aportes y aguinaldo)', bs(-N.personal)], ['− Gastos operativos y patente', bs(-(N.operativos + N.patente))], ['− Depreciación de equipos y local', bs(-N.dep)],
        ['<b>Resultado operativo</b>', `<b>${bs(N.operativo)}</b>`, 'tot'], ['− Intereses del préstamo', bs(-N.interes)],
        gen ? ['− Impuesto sobre las utilidades (IUE 25 %)', bs(-N.iue)] : ['− Cuota del Régimen Tributario Simplificado', bs(-N.cuotaRTS)],
        [`<b>${N.ganancia >= 0 ? 'Ganancia' : 'Pérdida'} estimada del mes</b>`, `<b>${bs(N.ganancia)}</b>`, `tot ${N.ganancia < 0 ? 'down' : ''}`]])}
      <p class="np-inf-frase">${N.ganancia >= 0 ? `Ganarías unos <b>${bs(N.ganancia)} al mes</b> después de impuestos.` : `Perderías unos <b>${bs(-N.ganancia)} al mes</b>.`} ${cfg.personal && cfg.personal.duenoTrabaja ? 'Como trabajas en el negocio sin sueldo, esa ganancia incluye el pago por tu trabajo.' : ''}</p>
      ${sueldoHTML(ev)}
      ${simple(`la <b>ganancia neta</b> es lo que queda después de pagar todo, también los impuestos: ${bs(N.ventas)} de ventas − ${bs(N.ventas - N.ganancia)} de costos, gastos e impuestos = ${bs(N.ganancia)}.`)}
      <h4>Ganancia no es lo mismo que dinero en caja</h4>
      ${simple(`el <b>flujo de caja</b> es el dinero que realmente entra menos el que sale. La depreciación (${bs(N.dep)}) es un gasto que no sale de la caja; la cuota de capital de un préstamo sale de la caja pero no es un gasto. Por eso un negocio puede ganar y quedarse sin efectivo, o al revés.`)}
      ${tabla([['Ganancia del mes', bs(N.ganancia)], ['+ Depreciación (es gasto, pero no sale de la caja)', bs(N.dep)], N.aguinaldo ? ['+ Aguinaldo provisionado (se paga en el mes 12)', bs(N.aguinaldo)] : null,
        N.iue ? ['+ IUE provisionado (se paga después del cierre de la gestión)', bs(N.iue)] : null, N.amort ? ['− Cuota de capital del préstamo (sale de la caja, no es gasto)', bs(-N.amort)] : null,
        ['<b>Dinero que deja el mes</b>', `<b>${bs(N.caja)}</b>`, 'tot'], ev.retiro ? ['− Tu retiro personal (no es gasto del negocio)', bs(-ev.retiro)] : null,
        ev.retiro ? ['<b>Lo que queda en la caja del negocio</b>', `<b>${bs(N.caja - ev.retiro)}</b>`, `tot ${N.caja - ev.retiro < 0 ? 'down' : ''}`] : null])}
      ${ev.impNoPartida && ev.impNoPartida.total > .005 ? `<p class="np-msg av">${ic('warn')} <b>Diferencia con la partida:</b> este informe descuenta ${bs(ev.impNoPartida.total)} al mes de IVA neto (${bs(ev.impNoPartida.iva)}) e IT (${bs(ev.impNoPartida.it)}), como corresponde al régimen general. La partida de 12 meses todavía no los cobra: con las mismas ventas, en el juego verías más ganancia que aquí. Esta cifra es la más cercana a la realidad.</p>` : ''}
      ${ev.excRTS.length && gen ? `<p class="note">Régimen general porque ${ev.excRTS.map(E).join('; ')}.</p>` : ''}
      ${ev.regimen !== ev.regimenJuego ? `<p class="note">Atención: con tus estimaciones corresponde el ${gen ? 'régimen general' : 'Régimen Tributario Simplificado'}, pero la partida usa el ${ev.regimenJuego === 'general' ? 'régimen general' : 'Régimen Tributario Simplificado'} según su propia demanda inicial.</p>` : ''}
      ${como('como-res', `<p>Mes normal con ${n0(e.u)} platos (${n1(dia)} al día × ${n0(ev.dias)} días). Ventas = platos × precio de cada plato según su participación.</p>
        ${gen ? `<p><b>IVA</b>: 13 % de las ventas (el precio incluye el IVA) menos el 13 % de las compras y servicios con factura (${n0(ev.B.s.factura)} % supuesto) = ${bs(N.ivaNeto)}. <b>IT</b>: 3 % de las ventas = ${bs(N.it)}. <b>IUE</b>: 25 % del resultado antes de impuestos, si es positivo = ${bs(N.iue)}. La Ley 1733 cambiará el IVA «por fuera» cuando se reglamente: este cálculo usa la forma vigente.</p>`
        : `<p><b>Régimen Tributario Simplificado</b>: capital (equipos, local e inventario) de ${bs(c.capitalRTS)}: cuota de ${bs(ev.B.cuotaBim)} por bimestre (tabla del DS 3698) = ${bs(N.cuotaRTS)} al mes. Reemplaza al IVA, el IT y el IUE.</p>`}
        <p>Personal = sueldos ${bs(c.planilla)} + aportes patronales + aguinaldo (1/12). Depreciación: equipos en 8 años, acondicionamiento en 5. Intereses: ${pc(N.tasa)} anual sobre la deuda (regla del simulador).</p>`)}`, 'ganancia');

    const r = ev.roi;
    const RS = ev.roiSep, dosROI = r.ok && RS && RS.hayDeuda && RS.negocio.ok && RS.dueno.ok; // con préstamo, la cifra única mezclaba la ganancia después de intereses con la inversión total
    const s6 = sec(6, 'Retorno sobre la inversión (ROI)', (dosROI ? `<p class="np-inf-frase">ROI estimado del primer año: <b class="${RS.negocio.v < 0 ? 'down' : ''}">${pc(RS.negocio.v)}</b> para el negocio y <b class="${RS.dueno.v < 0 ? 'down' : ''}">${pc(RS.dueno.v)}</b> para tu dinero.</p>
      <p>Como tienes un préstamo, hay dos respuestas: cuánto rinde el negocio por cada Bs 100 invertidos para abrir (Bs ${fijo(RS.negocio.v * 100, 0)}) y cuánto rinde cada Bs 100 que pones tú, después de pagar los intereses (Bs ${fijo(RS.dueno.v * 100, 0)}).</p>
      <p class="note">El ROI compara la ganancia con lo invertido. No es el margen sobre ventas (${pc(N.ventas > 0 ? N.ganancia / N.ventas : 0)} en un mes normal) ni el tiempo para recuperar el dinero.</p>` : r.ok ? `<p class="np-inf-frase">ROI estimado del primer año: <b class="${r.v < 0 ? 'down' : ''}">${pc(r.v)}</b>.</p>
      <p>${r.v >= 0 ? `Por cada Bs 100 que inviertes para abrir, el negocio ganaría unos Bs ${fijo(r.v * 100, 0)} en sus primeros 12 meses, ya descontados los impuestos y contando el arranque lento.` : `En sus primeros 12 meses el negocio perdería ${bs(-r.ganancia)}: no recupera nada de lo invertido en ese período.`}</p>
      ${simple(`el <b>ROI</b> responde «¿cuánto gané por cada Bs 100 que puse?». Invertiste ${bs(r.inversion)} y en 12 meses ganarías ${bs(r.ganancia)}: ${bs(r.ganancia)} ÷ ${bs(r.inversion)} = ${pc(r.v)}.`)}
      <p class="note">El ROI compara la ganancia con lo invertido. No es el margen sobre ventas (${pc(N.ventas > 0 ? N.ganancia / N.ventas : 0)} en un mes normal: cuánto queda de cada boliviano vendido) ni el tiempo para recuperar el dinero (siguiente punto).</p>
      ${como('como-roi', `<p>ROI = ganancia neta de los meses 1 a 12 ÷ inversión inicial = ${bs(r.ganancia)} ÷ ${bs(r.inversion, 2)} = ${pc(r.v)}.</p><p>Inversión inicial = equipamiento + acondicionamiento del local + primera compra de ingredientes. La reserva y el resto de la caja no se cuentan: siguen siendo tu dinero en el negocio.</p>`)}`
      : `<p class="np-inf-frase"><b>No se puede estimar con suficiente confianza.</b></p><p>${E(r.falta)}</p>`) + roiSepHTML(ev), 'roi');

    const s7 = sec(7, 'Recuperación de la inversión', `<p class="np-inf-frase">${e.recup ? `Recuperarías los ${bs(ev.inversion)} invertidos en unos <b>${e.recup} meses</b>.` : ev.inversion > 0 ? `<b>No recuperas la inversión en ${ev.MESES_RECUP} meses</b> con estas cifras.` : 'No registraste inversión inicial.'}</p>
      ${ev.inversion > 0 ? simple(`la <b>recuperación de la inversión</b> es el tiempo que tarda el dinero que deja el negocio en devolverte lo que pusiste para abrir. Se cuenta con el efectivo de cada mes (flujo de caja), no con la ganancia.${e.recup ? ` En tu caso, el flujo acumulado llega a ${bs(ev.inversion)} en el mes ${e.recup}.` : ''}`) : ''}
      ${RS && RS.hayDeuda && RS.negocio.ok && RS.dueno.ok && ev.inversion > 0 ? `<p class="np-msg av">Tienes un préstamo, así que hay tres formas de medir el plazo y las tres son correctas: ${e.recup ? `<b>${e.recup} meses</b>` : `más de ${ev.MESES_RECUP} meses`} para cubrir toda la inversión (${bs(ev.inversion)}) con el efectivo que queda después de pagar al banco (la de este apartado); <b>${RS.negocio.recup ? RS.negocio.recup + ' meses' : 'más de ' + ev.MESES_RECUP + ' meses'}</b> si se mira el negocio sin la deuda; y <b>${RS.dueno.recup ? RS.dueno.recup + ' meses' : 'más de ' + ev.MESES_RECUP + ' meses'}</b> para recuperar tu capital propio (${bs(RS.dueno.base)}). Las dos últimas están en el apartado 6.</p>` : ''}
      ${ev.retiro && ev.inversion > 0 ? `<p>Si además retiras ${bs(ev.retiro)} al mes, ${e.recupConRetiro ? `tardarías unos ${e.recupConRetiro} meses` : `no la recuperarías en ${ev.MESES_RECUP} meses`}.</p>` : ''}
      ${barras(e.doce)}
      ${como('como-rec', `<p>Se suma mes a mes el <b>flujo de caja</b> (lo que cobras menos todo lo que pagas: compras de ingredientes, sueldos, gastos, impuestos cuando vencen, intereses y cuotas del préstamo) hasta igualar la inversión inicial. Se usa el dinero, no la ganancia contable.</p>
        <div class="np-tw"><table class="ftbl np-inf-t"><thead><tr><th>Mes</th><th>Platos</th><th>Ganancia</th><th>Flujo de caja</th><th>Caja${ev.retiro ? ' (con retiros)' : ''}</th></tr></thead><tbody>${e.doce.map(m => `<tr><td>${m.t}</td><td>${n0(m.u)}</td><td class="${m.ganancia < 0 ? 'down' : ''}">${bs(m.ganancia)}</td><td class="${m.flujo < 0 ? 'down' : ''}">${bs(m.flujo)}</td><td class="${m.caja < 0 ? 'down' : ''}">${bs(m.caja)}</td></tr>`).join('')}</tbody></table></div>
        <p>Ventas: ${descCurva(ev.B.x)}. El inventario inicial ya se pagó al abrir; IVA e IT se pagan al mes siguiente, la cuota del RTS al terminar el bimestre, el aguinaldo en el mes 12 y el IUE 4 meses después del cierre del año.</p>`)}`, 'recuperacion');

    const bn = x => !isFinite(x) ? '—' : (x < -.49 ? '−' : '') + fijo(Math.abs(x), 0), ES = [['Pesimista', ev.pes], ['Esperado', ev.esp], ['Optimista', ev.opt]], RC = { alto: 'Alto', medio: 'Medio', bajo: 'Bajo' }, fila = (l, f, cls) => `<tr><td>${l}</td>${ES.map(([, x]) => `<td class="${cls ? cls(x) : ''}">${f(x)}</td>`).join('')}</tr>`;
    const s8 = sec(8, 'Comparación de escenarios', `<div class="np-tw"><table class="ftbl np-inf-t np-esc-t"><thead><tr><th><small>montos en Bs</small></th>${ES.map(([n]) => `<th>${n}</th>`).join('')}</tr></thead><tbody>
      ${fila('Platos vendidos al día', x => n1(x.u / ev.dias))}${fila('Ventas del mes', x => bn(x.normal.ventas))}${fila('Costos, gastos e impuestos', x => bn(x.normal.ventas - x.normal.ganancia))}
      ${fila('Ganancia o pérdida del mes', x => bn(x.normal.ganancia), x => x.normal.ganancia < 0 ? 'down' : '')}${fila('Flujo de caja en 12 meses', x => bn(x.flujo12), x => x.flujo12 < 0 ? 'down' : '')}
      ${fila('Caja al final del mes 12', x => bn(x.cajaFin12), x => x.cajaFin12 < 0 ? 'down' : '')}${fila('Punto de equilibrio (platos al día)', x => isFinite(x.pe) ? n1(x.peDia) : 'no existe')}
      ${fila('Riesgo de quedarse sin efectivo', x => RC[x.riesgoCaja], x => 'np-r-' + x.riesgoCaja)}</tbody></table></div>
      ${simple(`los <b>escenarios</b> son tres versiones del mismo negocio: si vendes menos y los ingredientes suben (pesimista), si se cumple lo que estimas (esperado) o si vendes más (optimista). En el pesimista ${ev.pes.normal.ganancia >= 0 ? `seguirías ganando ${bs(ev.pes.normal.ganancia)} al mes` : `perderías ${bs(-ev.pes.normal.ganancia)} al mes`}; en el optimista ${ev.opt.normal.ganancia >= 0 ? `ganarías ${bs(ev.opt.normal.ganancia)}` : `perderías ${bs(-ev.opt.normal.ganancia)}`}.`)}
      <p class="note">Supuestos: pesimista con ${n0(ev.B.s.pesVentas)} % menos ventas e ingredientes ${n0(ev.B.s.pesCostos)} % más caros; optimista con ${n0(ev.B.s.optVentas)} % más ventas, sin superar tu capacidad. No son probabilidades: muestran qué pasaría si se cumplen.</p>
      ${ev.esp.normal.ganancia >= 0 && ev.pes.normal.ganancia < 0 ? '<p class="np-msg av">Tu negocio gana en el escenario esperado pero pierde dinero en el pesimista: depende de que se cumplan tus ventas.</p>' : ''}
      ${sensHTML(ev)}
      ${como('como-esc', '<p>Cada escenario repite el cálculo del mes normal y la proyección de 12 meses cambiando solo las ventas (clientes por día) y el precio de compra de los ingredientes. Riesgo de quedarse sin efectivo: <b>alto</b> si la caja queda en rojo algún mes; <b>medio</b> si baja de medio mes de pagos fijos o de tu reserva; <b>bajo</b> en otro caso.</p>')}`, 'escenarios');

    const s9 = sec(9, 'Principales riesgos', `<div class="np-riesgos">${ev.top.map(x => `<div class="np-riesgo"><div class="np-riesgo-h"><b>${E(x.n)}</b><span class="np-nivel ${x.score >= 67 ? 'alto' : x.score >= 34 ? 'medio' : 'bajo'}">${x.score >= 67 ? 'Alto' : x.score >= 34 ? 'Medio' : 'Bajo'}</span></div><i class="np-riesgo-b" style="--v:${x.score}%"></i><p>${E(x.t)}</p></div>`).join('')}</div>
      ${como('como-riesgos', `<p>Se puntúan de 0 a 100 ocho factores con tus datos y se muestran los tres mayores: ${ev.riesgos.map(x => `${E(x.n)} ${x.score}`).join(' · ')}.</p>`)}`, 'riesgos');

    const s10 = sec(10, 'Recomendaciones para mejorar', `<p class="note">Cada recomendación dice qué problema ataca, qué hacer y qué resultado se espera. El resultado se calcula repitiendo la evaluación con ese cambio aplicado: es una estimación, no una promesa.</p>
      <ol class="np-recs np-recs3">${ev.rec.map(x => x.problema ? `<li class="np-rec"><p><span class="np-rk np-rk-p">Problema</span> ${E(x.problema)}</p><p><span class="np-rk np-rk-a">Acción</span> <b>${E(x.accion)}</b></p><p><span class="np-rk np-rk-r">Resultado esperado</span> ${E(x.resultado || '')}</p></li>` : `<li>${E(x.t)}</li>`).join('')}</ol>`, 'recomendaciones');

    const s11 = sec(11, 'Conclusión', `<div class="np-veredicto ${K.cls}"><b>${ic(K.ic)} ${K.n}</b><p>${K.t}</p></div>
      ${(ev.alertas || []).length ? `<div class="np-alertas"><h4>Ten en cuenta</h4><ul>${ev.alertas.map(a => `<li data-alerta="${a.id}">${E(a.t)}</li>`).join('')}</ul></div>` : ''}
      <ul class="np-crit">${ev.criterios.map(x => `<li class="${x.ok ? 'si' : 'no'} ${x.grupo}"><span>${E(x.texto)}</span><small>${E(x.valor)}</small></li>`).join('')}</ul>
      ${como('como-clase', `<p><b>Riesgo elevado</b> si falla cualquiera de los cuatro primeros criterios (margen por plato, ganancia, caja y capacidad) o si el faltante de capital de trabajo es estructural. <b>Potencialmente viable</b> si se cumplen todos. <b>Necesita ajustes</b> en los demás casos.</p>
        ${(T => !T ? '' : `<p><b>Capital de trabajo</b>: se busca el punto más bajo de la caja dentro de cada mes: la caja con que empiezas el mes menos los ingredientes que pagas antes de venderlos. <b>Es un supuesto de la simulación, no un dato de tu mercado:</b> se supone que compras los perecibles cada ${n1(T.dias)} días y el resto una vez por ciclo de compra, con ${pc(T.seg)} de stock de seguridad. Puedes cambiar los días en «Supuestos de los escenarios»; si compras a diario o a crédito necesitarás menos caja, y si compras para más días, más.
        Si falta dinero, el faltante es <b>temporal</b> (ámbar) cuando ese mismo mes el negocio genera, después de tus retiros, al menos lo que falta: lo repone con sus ventas y basta con abrir con algo más de caja. Es <b>estructural</b> (rojo) cuando ese mes el negocio no genera efectivo o genera menos de lo que falta: el problema volvería cada mes.
        ${T.cubierto ? 'En tu caso no se evalúa aparte: la caja de fin de mes ya está en rojo y se cuenta una sola vez.' : T.ok ? `En tu caso el punto más bajo es ${bs(T.min)}, en el mes ${T.mes}: no hay faltante.` : `En tu caso faltarían ${bs(T.falta)} en el mes ${T.mes} y ese mes el negocio ${T.flujoMes > 0 ? 'genera ' + bs(T.flujoMes) : 'no genera efectivo'}: faltante ${T.tipo}.`}</p>`)(ev.capitalTrabajo)}
        <p><b>Resistencia al escenario pesimista</b>: se revisa si en el pesimista el negocio pierde dinero o si consume caja (sale más efectivo del que entra, contando tus retiros). Si no pasa ninguna de las dos cosas, se cumple.
        <b>Si pierde</b>, se exigen las tres condiciones a la vez:
        (1) la pérdida mensual no supera el ${fijo(EVA.J_PERDIDA * 100, 0)} % de tus pagos fijos del mes (${bs(e.pagosFijosMes)});
        (2) en los 12 meses del pesimista la caja nunca baja de ${fijo(EVA.J_LIQUIDEZ, 0)} mes de pagos fijos;
        (3) con la caja del mes 12 aguantarías al menos ${fijo(EVA.J_AUTONOMIA, 0)} meses más el dinero que consume un mes normal del pesimista. Si ese mes no consume caja, la caja no se reduce y la condición se cumple.
        <b>Si no pierde pero consume caja</b> (por tus retiros o por pagos como la cuota del préstamo), solo se exige la (3): que la caja dure al menos esos meses al ritmo en que se consume. Si ese mismo problema ya aparece en otro criterio (la caja del pesimista en rojo, o retiros mayores que la ganancia), no se marca dos veces.</p>
        ${(R => !R || R.causa === null ? '' : `<p>Tu negocio en el pesimista: ${R.causa === 'perdida' ? `pierde ${bs(R.perdida)} al mes (${pc(R.ratio)} de los pagos fijos) ${R.c1 ? '✓' : '✗'}` : `no pierde (${bs(-R.perdida)} al mes)`}; caja mínima ${bs(R.cajaMin)}${R.causa === 'perdida' ? (R.c2 ? ' ✓' : ' ✗') : ' (se informa, no decide)'}; ${R.autonomia === null ? 'la caja no se reduce ✓' : `autonomía de ${R.autonomia > ev.MESES_RECUP ? 'más de ' + ev.MESES_RECUP : n1(R.autonomia)} meses ${R.c3 ? '✓' : '✗'}`}.
          ${R.consumo > 0 ? `Cada mes saldrían ${bs(R.consumo)} de la caja: ${bs(R.consumoOp)} por el negocio y ${bs(R.consumoRet)} por tus retiros.` : ''}${R.cubierto ? ` Este punto ya está señalado en «${R.cubierto === 'pesimista' ? 'caja del escenario pesimista' : 'retiros frente a la ganancia'}»: no se cuenta otra vez.` : ''}</p>`)(ev.resistencia)}`)}
      <p class="note">Es una estimación con tus datos y supuestos, no una garantía: un negocio rentable en el escenario esperado puede perder dinero si las ventas son menores. La evaluación del simulador no sustituye las autorizaciones legales para emprender.</p>`, 'conclusion');

    const acc = o.modo === 'asistente' ? `<div class="btns np-inf-acc no-print"><button class="btn ghost sm" data-np="imprimirInf">${ic('receipt')} Imprimir o guardar en PDF</button>
      <button class="btn ghost sm" data-np="ir" data-k="2">Ajustar precios y recetas</button><button class="btn ghost sm" data-np="ir" data-k="3">Ajustar personal y gastos</button><button class="btn ghost sm" data-np="ir" data-k="4">Ajustar capital</button></div>`
      : `<div class="btns np-inf-acc no-print"><button class="btn ghost sm" data-np="imprimirInf">${ic('receipt')} Imprimir o guardar en PDF</button></div>`;
    const orden = ev.clase === 'viable' ? [s1, s2, s3, s4, s5, s6, s7, s8, s9, s10, s11] : [s11, s10, s1, s2, s3, s4, s5, s6, s7, s8, s9]; // si no es viable, primero la conclusión y las recomendaciones
    return `<article class="panel np-informe" id="np-informe" aria-label="Informe: Así podría funcionar tu negocio">
      <header class="np-inf-h"><span class="eyebrow">Evaluación antes de abrir · ${E(fecha)}</span><h2>Así podría funcionar tu negocio</h2>
      <p class="sub">${E(id.empresa || 'Tu negocio')} · ${E(T)}${id.zona ? ' · ' + E(id.zona) : ''}</p>
      <div class="np-veredicto ${K.cls} np-v-mini"><b>${ic(K.ic)} ${K.n}</b></div>
      <div class="rsm np-inf-k"><div class="t-ing"><span>Para no perder</span><b>${isFinite(e.pe) ? n0(Math.ceil(e.peDia)) + ' platos/día' : '—'}</b><small>estimas ${n1(dia)}</small></div>
       <div class="${N.ganancia < 0 ? 't-per' : 't-gan'}"><span>Ganancia de un mes normal</span><b>${bs(N.ganancia)}</b><small>después de impuestos</small></div>
       <div class="t-caja"><span>Recuperas la inversión</span><b>${e.recup ? e.recup + (e.recup === 1 ? ' mes' : ' meses') : ev.inversion > 0 ? '—' : 'Sin inversión'}</b><small>${ev.inversion > 0 ? bs(ev.inversion) + ' invertidos' : 'no registraste inversión inicial'}${ev.retiro > 0 && ev.inversion > 0 ? ` · sin retiros. Retirando ${bs(ev.retiro)} al mes: ${e.recupConRetiro ? 'unos ' + e.recupConRetiro + ' meses' : 'no en ' + ev.MESES_RECUP + ' meses'}` : ''}</small></div></div>
      <p class="note">Basado en tus datos y en supuestos explícitos. Con los mismos datos, el informe es siempre el mismo.</p></header>
      ${orden.join('')}${acc}</article>`;
  }
  /* Opción voluntaria: con qué ventas empieza la partida de 12 meses (no cambia el informe, solo el arranque del juego). */
  function inicioHTML(cfg, ev) {
    const c = ev.c, escN = (NP.ESCENARIOS[cfg.escenario] || {}).n || '', k = ev.comp, sel = c.inicio;
    if (cfg.escenario === 'personalizado') return `<div class="panel np-sec np-inicio"><h3 class="np-h">${ic('play')} ¿Con qué ventas empieza tu partida?</h3><p class="note">Elegiste la situación «Personalizado»: la partida empieza con los ${n1(c.platosHabitual)} platos al día que escribiste en el paso 5.</p></div>`;
    const crec = k ? pc(k.crec, 1) : '';
    const op = (v, titulo, cuerpo) => `<label class="panel np-escc np-inicio-op ${sel === v ? 'on' : ''}"><input type="radio" name="np-inicio" data-cf="inicio" value="${v}" ${sel === v ? 'checked' : ''}><b>${titulo}</b><span>${cuerpo}</span></label>`;
    return `<div class="panel np-sec np-inicio" id="np-inicio"><h3 class="np-h">${ic('play')} ¿Quieres comenzar con las ventas que estimaste para el primer mes?</h3>
      <p class="note">Es opcional y solo cambia cómo empieza la partida de 12 meses: este informe no cambia. La reputación, la satisfacción de tus clientes y la deuda siguen la situación inicial «${E(escN)}».</p>
      <div class="np-esc" role="radiogroup" aria-label="Arranque de la partida">
      ${op('estimado', `Comenzar con mis ventas estimadas: ${n1(c.platosEstimado)} platos al día`, `${n0(ev.B.x.clientesDia)} clientes × ${n1(ev.B.x.platosCliente)} platos × ${n0(NP.factorVentas(ev.B.x, 1) * 100)} % del primer mes. El juego arranca donde tú dijiste. Desde el mes 2 la demanda cambia según tus decisiones y los eventos: sin campañas ni mejoras crece poco${crec && sel === 'estimado' ? ` (${crec} al mes)` : ''}, así que llegar a tus ${n1(Math.min(ev.demDia, ev.capDia))} platos dependerá de cómo juegues. Si tu estimación es optimista, el juego será más fácil que la realidad.${c.platosEstimado < c.platosHabitual ? ` En tu caso empezarías con menos ventas que en la situación habitual (${n1(c.platosEstimado)} frente a ${n1(c.platosHabitual)}).` : c.platosEstimado > c.platosHabitual ? ` En tu caso empezarías con más ventas que en la situación habitual (${n1(c.platosEstimado)} frente a ${n1(c.platosHabitual)}).` : ''}`)}
      ${op('habitual', `Comenzar con la situación inicial habitual: ${n1(c.platosHabitual)} platos al día`, `Tu capacidad (${n1(c.capDia)} al día) × el factor de la situación «${E(escN)}». Es el punto de partida estándar del simulador, el mismo para todos: sirve para comparar resultados. Tu estimación se usa solo en este informe.`)}
      </div></div>`;
  }
  /* Tus ventas estimadas frente a la demanda con la que arranca la partida (trayectoria de referencia del motor, sin decisiones). */
  function compHTML(ev, cfg) {
    const k = ev.comp; if (!k) return '';
    const escN = (NP.ESCENARIOS[cfg.escenario] || {}).n || '', igual = Math.abs(k.dif) <= k.objetivo * .1;
    const frase = igual ? `La partida empieza con unas ventas parecidas a las que estimas (${n1(k.iniDia)} frente a ${n1(k.objetivoDia)} platos al día).`
      : k.dif > 0 ? `La partida empieza con <b>${n1(k.iniDia)} platos al día</b>; tú esperas llegar a <b>${n1(k.objetivoDia)}</b> (${pc(k.difPct, 0)} más). ${k.alcanza ? `Sin tomar decisiones, la partida llega a tus ventas en el mes ${k.alcanza}.` : `Sin tomar decisiones, la partida no llega a tus ventas en 12 meses: termina el año con ${n1(k.finDia)} al día${k.extrapolado ? ` y, a ese ritmo (${pc(k.crec, 1)} al mes), tardaría unos ${k.extrapolado} meses` : ''}.`}`
      : `La partida empieza con <b>${n1(k.iniDia)} platos al día</b>, más de los ${n1(k.objetivoDia)} que estimas: tu estimación es prudente frente al juego.`;
    const arr = ev.c.inicio === 'estimado' ? '<p class="note">Elegiste empezar la partida con tus ventas estimadas del primer mes.</p>' : '';
    return `<div class="np-comp"><h4>Lo que estimas y lo que muestra la partida</h4>${arr}<p>${frase}</p>
      <div class="np-tw"><table class="ftbl np-inf-t"><thead><tr><th>Mes</th><th>Tu estimación (platos al mes)</th><th>Partida sin decisiones (platos al mes)</th><th>Diferencia (tu estimación − partida)</th></tr></thead><tbody>${k.tabla.map(x => `<tr><td>${x.t}</td><td>${n0(x.evaluacion)}</td><td>${n0(x.motor)}</td><td class="${x.evaluacion - x.motor > 0 ? 'down' : ''}">${(x.evaluacion - x.motor > 0 ? '+' : x.evaluacion - x.motor < 0 ? '−' : '') + n0(Math.abs(x.evaluacion - x.motor))}</td></tr>`).join('')}</tbody></table></div>
      ${!igual && k.dif > 0 ? `<p><b>Para alcanzar tus ventas previstas</b> en ${k.mesesArranque} ${k.mesesArranque === 1 ? 'mes' : 'meses'}, las ventas tendrían que crecer cerca de ${pc(k.crecNecesario, 0)} al mes; sin decisiones la partida crece ${pc(k.crec, 1)}. En el juego eso depende de: campañas y promociones (impulso comercial), una buena reputación y clientes satisfechos, precios que no ahuyenten a los clientes y capacidad para atender (${n1(k.capDia)} platos al día). En la vida real, de que tu ubicación y tu publicidad atraigan esos clientes.</p>` : ''}
      ${como('como-comp', `<p><b>Tu estimación</b>: clientes por día × platos por cliente × días que abres, con la progresión que indicaste (${descCurva(ev.B.x)}), sin superar tu capacidad.</p>
        <p><b>La partida</b> ${ev.c.inicio === 'estimado' ? `empieza con tus ventas estimadas del primer mes (${n1(ev.c.platosEstimado)} platos al día)` : `no usa tu estimación: empieza con tu capacidad diaria × el factor de la situación inicial «${E(escN)}»${k.factorEscenario ? ` (${n1(k.capDia)} × ${fijo(k.factorEscenario, 2)})` : ''}`} y cada mes crece según tu reputación, la satisfacción de tus clientes, tus campañas, tus precios y los eventos. La columna «Partida sin decisiones» es esa misma partida cerrada por el motor mes a mes sin decisiones, sin eventos y sin azar (${k.diasMotor} días de atención al mes). No es una predicción: es el punto de partida del juego.</p>`)}</div>`;
  }
  /* Lo que aporta cada plato al mes (escenario esperado). */
  function platosHTML(ev) {
    const k = ev.porPlato; if (!k || !k.platos.length) return '';
    const marca = i => i === k.mas ? ' <span class="np-tag np-mas">Más rentable</span>' : i === k.menos ? ' <span class="np-tag np-menos">Menos rentable</span>' : '';
    const gen = ev.regimen === 'general', dif = k.total - ev.esp.normal.margen;
    return `<h4>Lo que aporta cada plato al mes</h4>
      <div class="np-tw"><table class="ftbl np-inf-t np-plato-t"><thead><tr><th>Plato</th><th>Platos al mes</th><th>Aporta cada uno</th><th>Aporte del mes</th><th>Del total</th></tr></thead><tbody>${k.platos.map(p => `<tr><td>${E(p.n)}${marca(p.i)}</td><td>${n0(p.platosMes)}</td><td class="${p.mc < 0 ? 'down' : ''}">${bs(p.mc, 2)}</td><td class="${p.aporteMes < 0 ? 'down' : ''}">${bs(p.aporteMes)}</td><td>${pc(p.parte)}</td></tr>`).join('')}
      <tr class="tot"><td><b>Total</b></td><td>${n0(ev.esp.normal.u)}</td><td>${bs(ev.esp.mcP, 2)} <small>en promedio</small></td><td><b>${bs(k.total)}</b></td><td>100 %</td></tr></tbody></table></div>
      ${simple(`el <b>aporte del mes</b> de un plato es cuántos vendes × lo que deja cada uno. ${k.mas !== null ? `«${E(k.platos[k.mas].n)}» es el que más aporta (${bs(k.platos[k.mas].aporteMes)} al mes)` : ''}${k.menos !== null ? `; «${E(k.platos[k.menos].n)}», el que menos (${bs(k.platos[k.menos].aporteMes)})` : ''}. Un plato puede dejar mucho por unidad y aportar poco si se vende poco.`)}
      <p class="note">No se reparten el alquiler, los sueldos ni los servicios entre los platos: cualquier reparto sería arbitrario. El aporte es lo que deja cada plato para pagar esos gastos.${gen && Math.abs(dif) > .5 ? ` La suma es ${bs(Math.abs(dif))} ${dif < 0 ? 'menor' : 'mayor'} que el margen de contribución del punto 5: allí el crédito fiscal del IVA de los servicios (luz, alquiler y otros con factura) reduce el IVA del mes; aquí se resta de los gastos fijos, como en el punto de equilibrio.` : ''}</p>`;
  }
  /* Indicador informativo: ganancia si pagaras tu trabajo (no cambia la clasificación). */
  function sueldoHTML(ev) {
    const k = ev.sueldoDueno; if (!k) return '';
    if (!k.aplica) return '<p class="note">Tu configuración indica que no trabajas en el negocio: todo el trabajo está pagado en «Personal».</p>';
    return `<div class="np-sueldo"><h4>¿Y si pagaras tu propio trabajo?</h4>
      <div class="rsm np-inf-k"><div class="${k.ganancia < 0 ? 't-per' : 't-gan'}"><span>Ganancia del mes</span><b>${bs(k.ganancia)}</b><small>como está (tu trabajo sin sueldo)</small></div>
       <div class="t-gas"><span>Costo de tu trabajo</span><b>${bs(k.costo)}</b><small>sueldo ${bs(k.sueldo)}${k.porDefecto ? ' (salario mínimo)' : ''} + aportes + aguinaldo</small></div>
       <div class="${k.gananciaConSueldo < 0 ? 't-per' : 't-gan'}"><span>Ganancia si te pagaras</span><b>${bs(k.gananciaConSueldo)}</b><small>${isFinite(k.peConSueldo) ? `equilibrio: ${n1(k.peDiaConSueldo)} platos al día` : 'sin punto de equilibrio'}</small></div></div>
      <p>${k.gananciaConSueldo >= 0 ? `Aun pagando tu trabajo, el negocio ganaría ${bs(k.gananciaConSueldo)} al mes.` : `Si tu trabajo se pagara como el de un empleado, el negocio <b>perdería ${bs(-k.gananciaConSueldo)} al mes</b>: hoy la ganancia depende de que trabajes sin sueldo.`} Es un indicador informativo: <b>no cambia la clasificación</b> de tu negocio.</p>
      ${como('como-sueldo', `<p>Se suma al personal un sueldo de referencia de ${bs(k.sueldo)} con los mismos aportes patronales (17,21 %) y aguinaldo (1/12) que el resto del personal = ${bs(k.costo)} al mes, y se repite el cálculo del mes normal y del punto de equilibrio (${n1(k.peDia)} → ${n1(k.peDiaConSueldo)} platos al día).</p><p><b>Supuesto:</b> es lo que costaría pagar a otra persona por tu trabajo (costo de oportunidad). No es una obligación legal de pagarte un sueldo ni cambia tu caja; tus retiros personales se analizan aparte.</p>`)}</div>`;
  }
  /* Sensibilidad: una variable a la vez, ±10 %. */
  function sensHTML(ev) {
    const k = ev.sensibilidad; if (!k) return '';
    const CL = { viable: 'Viable', ajustes: 'Ajustes', riesgo: 'Riesgo' };
    const celda = x => !x ? '' : !x.ok ? `<td class="np-s-no"><small>${/salario mínimo/.test(x.motivo) ? 'No se calcula: algún sueldo quedaría por debajo del salario mínimo' : 'No se calcula: la configuración no sería válida'}</small></td>` : `<td><b class="${x.dif < 0 ? 'down' : ''}">${x.dif >= 0 ? '+' : '−'}${bs(Math.abs(x.dif))}</b><small>${x.ganancia < 0 ? 'pierde ' + bs(-x.ganancia) : 'gana ' + bs(x.ganancia)} · <span class="np-s-${x.clase}">${CL[x.clase]}</span></small></td>`;
    const top = k.filas.find(f => f.id === k.masInfluyente);
    return `<h4>¿Qué pasa si cambia una sola cosa? (±${pc(k.pct, 0)})</h4>
      <div class="np-tw"><table class="ftbl np-inf-t np-sens-t"><thead><tr><th>Si cambia…</th><th>−${pc(k.pct, 0)}</th><th>+${pc(k.pct, 0)}</th></tr></thead><tbody>${k.filas.map(f => `<tr><td>${E(f.n)}${f.id === k.masInfluyente ? ' <span class="np-tag np-mas">Más influye</span>' : ''}</td>${f.aplica ? celda(f.menos) + celda(f.mas) : '<td colspan="2"><small>No aplica en tu negocio</small></td>'}</tr>`).join('')}</tbody></table></div>
      <p class="note">Cambio en la ganancia de un mes normal (hoy ${bs(k.ganancia)}) y clasificación que tendría el negocio con ese único cambio. Tu clasificación no cambia. <b>Supuesto:</b> cada fila cambia una sola variable y deja todo lo demás igual. En la fila de precios, los clientes no cambian: <b>no se considera que un precio más alto aleje clientes</b> (elasticidad), así que no es una predicción de lo que pasaría al subir o bajar precios.</p>
      ${top ? simple(`la <b>sensibilidad</b> muestra qué variable mueve más tu resultado. En tu negocio es «${E(top.n.toLowerCase())}»: vigílala primero.`) : ''}`;
  }
  function barras(doce) {
    const v = doce.map(m => m.caja), max = Math.max(1, ...v.map(Math.abs)), H = 110, z = v.some(x => x < 0) ? H / 2 : H - 14, k = (v.some(x => x < 0) ? H / 2 - 8 : H - 24) / max, w = 360 / doce.length;
    return `<figure class="np-barras"><svg viewBox="0 0 360 ${H}" role="img" aria-label="Caja del negocio al final de cada mes: ${doce.map(m => 'mes ' + m.t + ' ' + bs(m.caja)).join(', ')}">
      <line x1="0" x2="360" y1="${z}" y2="${z}" stroke="currentColor" stroke-opacity=".35"/>${doce.map((m, i) => { const h = Math.abs(m.caja) * k, y = m.caja >= 0 ? z - h : z; return `<rect x="${i * w + 4}" y="${y.toFixed(1)}" width="${(w - 8).toFixed(1)}" height="${Math.max(1, h).toFixed(1)}" rx="2" class="${m.caja < 0 ? 'neg' : 'pos'}"/><text x="${(i * w + w / 2).toFixed(1)}" y="${H - 2}" text-anchor="middle" font-size="9">${m.t}</text>` }).join('')}</svg>
      <figcaption>Caja del negocio al final de cada mes (escenario esperado${doce[0].retiro ? ', con tus retiros' : ''}).</figcaption></figure>`;
  }

  /* ROI y recuperación del negocio y del propietario (informativo; no cambia la clasificación) */
  function roiSepHTML(ev) {
    const R = ev.roiSep; if (!R || (!R.negocio.ok && !R.dueno.ok)) return '';
    const rec = x => x.recup ? `${x.recup} meses` : `no en ${R.MESES_RECUP} meses`;
    const fila = (n, d, x) => x.ok ? `<tr><td><b>${n}</b><small>${d}</small></td><td class="${x.ganancia < 0 ? 'down' : ''}">${bs(x.ganancia)}</td><td>${bs(x.base)}</td><td class="${x.v < 0 ? 'down' : ''}"><b>${pc(x.v)}</b></td><td>${rec(x)}</td></tr>` : `<tr><td><b>${n}</b><small>${d}</small></td><td colspan="4">${E(x.falta)}</td></tr>`;
    return `<h4 class="np-sub">ROI del negocio y ROI de tu dinero</h4>
      <div class="np-tw"><table class="ftbl np-inf-t np-sens-t np-roi-t"><thead><tr><th>Punto de vista</th><th>Ganancia de 12 meses</th><th>Dividida entre</th><th>ROI</th><th>Recuperación</th></tr></thead><tbody>
      ${fila('Del negocio', R.hayDeuda ? 'sin contar el préstamo' : 'lo invertido para abrir', R.negocio)}${fila('De tu dinero', R.hayDeuda ? 'después de pagar al banco' : 'todo el capital que pones', R.dueno)}</tbody></table></div>
      ${simple(`el <b>ROI del negocio</b> dice si la idea rinde, sin importar quién puso el dinero: compara la ganancia con lo invertido en equipos, local e inventario. El <b>ROI de tu dinero</b> dice cuánto rinde lo que pones tú: compara ${R.hayDeuda ? 'la ganancia que queda después de pagar los intereses' : 'la misma ganancia'} con tu capital propio, que incluye la caja y la reserva con que empiezas.`)}
      ${R.hayDeuda ? `<p class="note">Tienes ${bs(R.deuda)} de deuda: en 12 meses pagarías ${bs(R.intereses12)} de intereses y ${bs(R.cuotas12)} de capital. ${R.negocio.ok && R.dueno.ok ? (R.dueno.v > R.negocio.v ? 'El préstamo aumenta el retorno de tu dinero porque pones menos capital propio, pero también aumenta el riesgo: las cuotas se pagan aunque vendas menos.' : 'Con esta deuda, tu dinero rinde menos que el negocio: los intereses se llevan parte de la ganancia.') : ''}</p>` : '<p class="note">No tienes deuda: la ganancia es la misma en las dos filas. Cambia solo con qué se compara.</p>'}
      ${como('como-roi2', `<p><b>Del negocio</b>: ganancia neta de los meses 1 a 12 ${R.hayDeuda ? 'calculada sin deuda (sin intereses ni cuotas) ' : ''}÷ inversión inicial (equipamiento + acondicionamiento + primera compra de ingredientes). Recuperación: mes en que el flujo de caja acumulado ${R.hayDeuda ? 'sin deuda ' : ''}iguala esa inversión.</p><p><b>De tu dinero</b>: ganancia neta de los meses 1 a 12 ${R.hayDeuda ? 'después de intereses ' : ''}÷ capital propio que registraste en el paso «Capital». Recuperación: mes en que el flujo de caja acumulado${R.hayDeuda ? ', después de intereses y cuotas,' : ''} iguala tu capital propio. No se descuentan tus retiros.</p><p>Estos indicadores son informativos: no cambian la conclusión.</p>
        ${(K => `<p><b>De dónde sale el dinero y en qué se usa</b> (cada boliviano se cuenta una sola vez):</p>
        <div class="np-tw"><table class="ftbl np-inf-t"><thead><tr><th>De dónde sale</th><th>Bs</th><th>En qué se usa</th><th>Bs</th></tr></thead><tbody>
        <tr><td>Tu capital propio</td><td>${bs(K.propio)}</td><td>Inversión inicial (equipos, local e inventario)</td><td>${bs(K.inversion)}</td></tr>
        <tr><td>Préstamo nuevo</td><td>${bs(K.prestamo)}</td><td>Caja inicial${K.reserva > 0 ? ` (incluye ${bs(K.reserva)} de reserva)` : ''}</td><td>${bs(K.caja0)}</td></tr>
        <tr><td><b>Total</b></td><td><b>${bs(K.propio + K.prestamo)}</b></td><td><b>Total</b></td><td><b>${bs(K.inversion + K.caja0)}</b></td></tr></tbody></table></div>
        <p><b>Capital propio</b>: todo el dinero tuyo que entra al negocio (el que registraste en «Capital»), sin importar si termina en equipos o en la caja. <b>Caja inicial</b>: lo que queda después de la inversión; no es inversión del negocio (por eso no está en el ROI del negocio), pero sí es dinero tuyo en riesgo (por eso está en el ROI de tu dinero). <b>Reserva</b>: es una parte de esa caja, no un monto adicional. <b>Préstamo</b>: no es capital propio; su costo (intereses) se resta de la ganancia en el ROI de tu dinero y no se resta en el ROI del negocio${K.deudaPrev > 0 ? `. La deuda anterior del negocio (${bs(K.deudaPrev)}) no trae dinero nuevo: solo cuenta en intereses y cuotas` : ''}.</p>`)(R.cuentas)}`)}`;
  }

  /* ---------- paso 9: guía para formalizar ---------- */
  function pasoGuia(cfg) {
    FORMAL.asegurar(cfg); const f = cfg.formal, fld = NPU.fld, ev = EVA.evaluar(cfg), D = FORMAL.DEPARTAMENTOS, falta = FORMAL.faltan(f);
    if (falta.length && W()) W().editFormal = true; // mientras completa sus datos, el formulario no se pliega
    const banner = !ev.ok ? '' : ev.clase === 'viable' ? `<div class="np-msg bien"><b>${ic('check')} Tu evaluación: ${veredicto(ev).t.toLowerCase()}</b><p>Estos son los pasos para ponerlo en funcionamiento legalmente.</p></div>`
      : `<div class="np-msg av"><b>${ic('warn')} Tu evaluación: ${E(veredicto(ev).t.toLowerCase())}</b><p>Antes de hacer trámites o invertir, revisa qué mejorar. Esta guía queda disponible como información.</p><div class="btns"><button class="btn ghost sm" data-np="ir" data-k="7">Ver qué mejorar</button></div></div>`;
    const munis = f.departamento ? D[f.departamento] || [] : [], nom = (L, v) => (L.find(x => x[0] === v) || [, ''])[1];
    const chips = falta.length ? '' : `<p class="np-perfil">${[FORMAL.municipioDe(f), nom(FORMAL.FORMAS, f.forma), f.trabajadores === 'si' ? 'Con trabajadores' : 'Sin trabajadores', nom(FORMAL.LOCALES, f.local), nom(FORMAL.ALIMENTOS, f.alimentos)].filter(Boolean).map(t => `<span>${E(t)}</span>`).join('')}</p>`;
    return `${banner}<details class="panel np-sec np-perfil-d" ${falta.length || (W() && W().editFormal) ? 'open' : ''}><summary><h3 class="np-h">${ic('building')} Tu negocio</h3>${falta.length ? '<span class="note">Responde estas preguntas para ver solo los trámites que te corresponden.</span>' : chips + '<span class="note">Cambiar estos datos</span>'}</summary>
      <div class="np-grid">${fld('Departamento', 'formal.departamento', { t: 'sel', opts: [['', 'Elige…']].concat(Object.keys(D).map(k => [k, k])) })}
      ${fld('Municipio', 'formal.municipio', { t: 'sel', opts: [['', f.departamento ? 'Elige…' : 'Primero elige el departamento']].concat(munis.map(m => [m, m])).concat(f.departamento ? [['otro', 'Otro municipio']] : []) })}
      ${f.municipio === 'otro' ? fld('Nombre de tu municipio', 'formal.municipioOtro', { max: 40, ph: 'Ej.: San Ignacio de Velasco' }) : ''}
      ${fld('¿Tendrás socios?', 'formal.forma', { t: 'sel', opts: [['', 'Elige…']].concat(FORMAL.FORMAS) })}
      ${fld('¿Tendrás trabajadores?', 'formal.trabajadores', { t: 'sel', opts: [['si', 'Sí'], ['no', 'No, trabajo solo']] })}
      ${fld('¿Dónde funcionará?', 'formal.local', { t: 'sel', opts: FORMAL.LOCALES })}${fld('¿Qué harás con los alimentos?', 'formal.alimentos', { t: 'sel', opts: FORMAL.ALIMENTOS })}</div>
      <p class="note">Propuesto a partir de lo que registraste (ubicación, personal y tipo de local). Confírmalo.</p></details>
      <div id="np-live">${guiaHTML(cfg, ev)}</div>`;
  }
  function guiaHTML(cfg, ev) {
    const g = FORMAL.guia(cfg, ev || EVA.evaluar(cfg));
    if (!g.listo) return `<div class="np-msg av" role="status"><b>${ic('bulb')} Para mostrarte tus trámites</b><ul>${g.faltan.map(t => `<li>${t}</li>`).join('')}</ul></div>`;
    const fu = k => FORMAL.FUENTES[k], w = W(), abre = (p, i) => { const k = 'tr-' + p.id; return w && (w.abiertos || {})[k] !== undefined ? ((w.abiertos || {})[k] ? 'open' : '') : '' };
    const sub = (pid, t, body) => `<details class="np-tr-sub" data-pid="${pid}" ${w && (w.abiertos || {})[pid] ? 'open' : ''}><summary>${t}</summary><div>${body}</div></details>`;
    const card = (p, i, na) => `<details class="np-tram ${p.estado} ${na ? 'na' : ''}" data-pid="tr-${p.id}" ${abre(p, i)}><summary><span class="np-inf-n">${na ? '–' : i + 1}</span><span class="np-tr-ic">${ic(p.icono)}</span><span class="np-tram-t"><b>${E(p.n)}</b><span class="np-tt ${p.tipo}">${p.tipo === 'obligatorio' ? 'Obligatorio' : 'Depende de tu negocio'}</span></span><span class="np-est ${p.estado}">${(FORMAL.ESTADOS.find(x => x[0] === p.estado) || [, ''])[1]}</span></summary>
        <div class="np-tram-b"><p class="np-tr-pq"><b>¿Para qué sirve?</b> ${E(p.paraQue)}</p>
        <dl class="np-tr-f"><div><dt>${ic('pin')} Dónde hacerlo</dt><dd>${E(p.donde)}</dd></div>
         <div><dt>${ic('coin')} Cuánto cuesta</dt><dd>${p.costoVerif ? E(p.costo) : '<span class="np-sinv">Sin costo verificado: consúltalo en la institución.</span>'}</dd></div>
         <div><dt>${ic('hourglass')} Cuánto puede tardar</dt><dd>${p.plazoVerif ? E(p.plazo) : '<span class="np-sinv">Sin plazo verificado.</span>'}</dd></div>
         <div><dt>${ic('check')} ¿Es obligatorio?</dt><dd>${p.tipo === 'obligatorio' ? 'Sí, para tu negocio.' : 'Depende de tu actividad, local o municipio.'}</dd></div></dl>
        ${sub('sub-q-' + p.id, `${ic('receipt')} Qué debes hacer, paso a paso`, `<ol class="np-que">${p.que.map(x => `<li>${x.tipo !== 'obligatorio' ? `<span class="np-tt ${x.tipo}">${FORMAL.TIPOS[x.tipo]}</span> ` : ''}${E(x.t)}</li>`).join('')}</ol>`)}
        ${p.docs.length ? sub('sub-d-' + p.id, `${ic('box')} ¿Qué documentos necesito?`, `<ul>${p.docs.map(d => `<li>${E(d)}</li>`).join('')}</ul>`) : ''}
        ${sub('sub-p-' + p.id, `${ic('bulb')} ¿Por qué necesito este trámite?`, `<p>${E(p.porque)}</p>${p.pend.length ? `<p><b>Pendiente de confirmar:</b></p><ul>${p.pend.map(d => `<li>${E(d)}</li>`).join('')}</ul>` : ''}${!p.costoVerif ? `<p class="note">Sobre el costo: ${E(p.costo)}</p>` : ''}${!p.plazoVerif ? `<p class="note">Sobre el plazo: ${E(p.plazo)}</p>` : ''}`)}
        <div class="np-tr-links"><b>Enlaces de las instituciones</b>${p.sinEnlace ? `<p class="note">${E(p.sinEnlace)}</p>` : ''}${p.links.length ? `<ul class="np-fuentes">${p.links.map(k => fu(k)).filter(Boolean).map(x => `<li><a href="${x.url}" target="_blank" rel="noopener noreferrer">${E(x.n)}</a>${x.oficial ? '' : x.prensa ? ' <small>(nota de prensa, no oficial)</small>' : ' <small>(compilación no oficial)</small>'}</li>`).join('')}</ul>` : ''}</div>
        ${na ? '' : `<label class="np-f np-estado"><span>Estado de este trámite</span><select data-fe="${p.id}" aria-label="Estado de: ${E(p.n)}">${FORMAL.ESTADOS.map(([k, n]) => `<option value="${k}" ${p.estado === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`}</div></details>`;
    return `<div class="panel np-guia" id="np-guia"><div class="np-inf-h"><span class="eyebrow">Guía informativa · verificada el ${g.verificado}</span><h2>Lo que necesitas para abrir</h2>
      <p class="sub">${g.total} trámites para tu negocio en ${E(g.municipio)}: ${g.obligatorios} obligatorios y ${g.total - g.obligatorios} que dependen de tu actividad.</p>
      <ol class="np-tr-res">${g.necesarios.map(p => `<li class="${p.estado}"><span>${ic(p.estado === 'completado' ? 'check' : p.icono)}</span>${E(p.n)}</li>`).join('')}</ol>
      <div class="np-medidor"><i style="width:${g.total ? g.hechos / g.total * 100 : 0}%"></i></div><p class="note">${g.hechos} de ${g.total} pasos marcados como completados. Marcar un paso solo registra tu avance: no equivale a tener la autorización.</p></div>
      ${g.necesarios.map((p, i) => card(p, i, false)).join('')}
      ${g.noAplican.length ? `<details class="np-na" data-pid="tr-na" ${w && (w.abiertos || {})['tr-na'] ? 'open' : ''}><summary>No te corresponde por ahora (${g.noAplican.length})</summary>${g.noAplican.map((p, i) => card(p, i, true)).join('')}</details>` : ''}
      <p class="note">Las normas, tarifas y requisitos cambian: confirma siempre en la institución antes de hacer un trámite. Esta guía es informativa y no reemplaza el asesoramiento de un abogado o contador.</p></div>`;
  }

  /* ---------- durante la partida: panel, informe y guía en una ventana ---------- */
  function panelPartida(st) {
    if (!st || st.biz !== 'propio' || !st.cfg) return '';
    const rv = EVA.revisar(st.cfg), H = st.hist.slice(1), h = H[H.length - 1];
    if (!rv.ok) return `<div class="panel full np-ev-p"><div class="head"><h2>${ic('compass')} Evaluación antes de abrir</h2></div><p class="note">Esta partida se creó antes de la evaluación financiera previa. Puedes consultar la guía para formalizar tu negocio.</p><div class="btns"><button class="btn ghost sm" data-np="verGuia">Cómo abrir tu negocio legalmente</button></div></div>`;
    const ev = EVA.evaluar(st.cfg); if (!ev.ok) return '';
    const K = CLASES[ev.clase], dias = NP.DIAS, real = h ? h.units / dias : null;
    return `<div class="panel full np-ev-p"><div class="head"><h2>${ic('compass')} Lo que estimaste antes de abrir</h2><span class="np-veredicto ${K.cls} np-v-mini"><b>${K.n}</b></span></div>
      <div class="rsm rsm3"><div class="t-ing"><span>Platos al día</span><b>${n1(Math.min(ev.demDia, ev.capDia))}</b><small>${real == null ? 'se compara al cerrar el mes 1' : `en el mes ${h.m}: ${n1(real)} (${dias} días de atención en la simulación)`}</small></div>
       <div class="t-gan"><span>Ganancia de un mes normal</span><b>${bs(ev.esp.normal.ganancia)}</b><small>${h ? `resultado real del mes ${h.m}: ${bs(h.profit)}` : 'estimación'}</small></div>
       <div class="t-caja"><span>Para no perder</span><b>${isFinite(ev.esp.pe) ? n0(Math.ceil(ev.esp.peDia)) + ' al día' : '—'}</b><small>según tu informe</small></div></div>
      <p class="note">La simulación incluye la regla de demanda, los eventos y tus decisiones; tu informe, solo tus estimaciones. Comparar ambos te muestra qué supuestos se cumplieron.</p>
      <div class="btns"><button class="btn ghost sm" data-np="verInforme">Ver el informe completo</button><button class="btn ghost sm" data-np="verGuia">Cómo abrir tu negocio legalmente</button></div></div>`;
  }
  function ventana(html, titulo) {
    $('modal').innerHTML = iconize(`<div class="overlay" data-act="close"><div class="modal np-modal" role="dialog" aria-modal="true" aria-label="${titulo}"><div class="np-modal-h"><b>${titulo}</b><button class="btn ghost sm" data-act="close">Cerrar</button></div>${html}</div></div>`);
  }
  const guardarPartida = () => { if (typeof persist === 'function') persist(); if (window.NPU && NPU.guardarLocal) NPU.guardarLocal() };

  /* ---------- impresión ---------- */
  function imprimir() {
    const inf = document.getElementById('np-informe'); if (!inf) return;
    const cerrados = [...inf.querySelectorAll('details:not([open])')]; cerrados.forEach(d => d.open = true);
    document.body.classList.add('imprimir-informe');
    const fin = () => { document.body.classList.remove('imprimir-informe'); cerrados.forEach(d => d.open = false); window.removeEventListener('afterprint', fin) };
    window.addEventListener('afterprint', fin);
    try { window.print() } catch (e) { } setTimeout(() => { if (document.body.classList.contains('imprimir-informe')) fin() }, 1500);
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-np]'); if (!t) return; const a = t.dataset.np;
    if (a === 'imprimirInf') { imprimir(); return }
    if (a === 'verInforme' && s && s.cfg) { const ev = EVA.evaluar(s.cfg); if (ev.ok) ventana(informe(ev, s.cfg, { modo: 'partida', fecha: (s.cfg.evaluacion || {}).fecha }), 'Así podría funcionar tu negocio'); return }
    if (a === 'verGuia' && s && s.cfg) { FORMAL.asegurar(s.cfg); ventana(guiaPartida(), 'Cómo abrir tu negocio legalmente'); return }
  });
  function guiaPartida() {
    const f = s.cfg.formal, D = FORMAL.DEPARTAMENTOS, sel = (k, opts, l) => `<label class="np-f"><span>${l}</span><select data-fp="${k}">${opts.map(([v, n]) => `<option value="${v}" ${String(f[k]) === String(v) ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
    return `<div class="np-grid">${sel('departamento', [['', 'Elige…']].concat(Object.keys(D).map(k => [k, k])), 'Departamento')}${sel('municipio', [['', 'Elige…']].concat((D[f.departamento] || []).map(m => [m, m])).concat(f.departamento ? [['otro', 'Otro municipio']] : []), 'Municipio')}
      ${f.municipio === 'otro' ? `<label class="np-f"><span>Nombre de tu municipio</span><input type="text" maxlength="40" data-fp="municipioOtro" value="${E(f.municipioOtro || '')}"></label>` : ''}
      ${sel('forma', [['', 'Elige…']].concat(FORMAL.FORMAS), 'Forma jurídica')}${sel('trabajadores', [['si', 'Sí'], ['no', 'No']], '¿Tendrás trabajadores?')}${sel('local', FORMAL.LOCALES, '¿Dónde funcionará?')}${sel('alimentos', FORMAL.ALIMENTOS, 'Alimentos')}</div>
      <div id="np-guia-p">${guiaHTML(s.cfg)}</div>`;
  }
  // estado de cada trámite y respuestas de la guía (asistente o partida)
  document.addEventListener('change', e => {
    const i = e.target;
    if (i.dataset && i.dataset.fe) {
      const cfg = W() ? W().cfg : (s && s.cfg); if (!cfg) return; FORMAL.asegurar(cfg); cfg.formal.estados[i.dataset.fe] = i.value;
      if (W()) { NPU.guardarBorradorYa && NPU.guardarBorradorYa(); const y = window.scrollY; render(); window.scrollTo(0, y) }
      else { guardarPartida(); const el = document.getElementById('np-guia-p'); if (el) el.innerHTML = iconize(guiaHTML(s.cfg)) }
      return;
    }
    if (i.dataset && i.dataset.fp && s && s.cfg) {
      const f = s.cfg.formal; f[i.dataset.fp] = i.value; if (i.dataset.fp === 'departamento') f.municipio = '';
      guardarPartida(); const m = document.querySelector('.np-modal'); if (m) { const y = m.scrollTop; ventana(guiaPartida(), 'Cómo abrir tu negocio legalmente'); const m2 = document.querySelector('.np-modal'); if (m2) m2.scrollTop = y }
    }
  });

  // «Tu negocio» se abre solo si faltan datos o si el usuario lo abrió para cambiarlos
  // la comparación de escenarios de ventas se calcula al abrirla (son tres evaluaciones completas)
  document.addEventListener('toggle', e => { const d = e.target; if (!d.dataset || d.dataset.pid !== 'evo-comp' || !d.open || !W()) return; const b = d.querySelector('.np-comp-lazy'); if (b && !b.innerHTML.trim()) b.innerHTML = iconize(compararVentasHTML(W().cfg)) }, true);
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-np=usarRegistros]'); if (!t || !W()) return; const est = EVA.asegurar(W().cfg).est, pr = NP.promedioRegistros(est); if (!pr) return; est.clientesDia = Math.round(pr.dia / (+est.platosCliente > 0 ? +est.platosCliente : 1) * 10) / 10; if (!(+est.platosCliente > 0)) est.platosCliente = 1; NPU.guardarBorradorYa(); const y = window.scrollY; render(); window.scrollTo(0, y); toast(`<b>Ventas actuales actualizadas</b>Usamos el promedio de tus registros: ${n1(pr.dia)} platos al día.`) });
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('.np-perfil-d > summary'); if (t && W()) W().editFormal = !t.parentElement.open });
  window.EVU = { variantesVentas, compararVentasHTML, evolucionHTML, pasoVentas, ventasVivo, ventasListas, accionesHTML, paso, vivo, informe, resumenHTML, criteriosHTML, veredicto, conceptos, MSG_LIQ, CRIT, pasoGuia, guiaHTML, panelPartida, CLASES, imprimir };
})();
