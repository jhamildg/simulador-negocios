/* «¿Vale la pena abrir tu negocio?» (Simulador de Negocios V5.2).
   Evaluación financiera ANTES de jugar: con la configuración del asistente (NP.calcular) y las estimaciones del emprendedor
   proyecta un mes normal y los primeros meses de operación, sin azar: con los mismos datos y supuestos da siempre el mismo informe.

   Qué reutiliza (no se duplica):
   - NP.calcular: precio, costo de ingredientes y otros costos de cada plato, participación en las ventas, capacidad diaria
     (local y personal), sueldos con aportes patronales y aguinaldo, gastos operativos, patente, depreciación, inventario
     inicial, caja inicial, deuda y capital del Régimen Tributario Simplificado.
   - Constantes del motor: IUE (25 %), tabla de cuotas del RTS (cuotaRTS) y sus límites, regla de la deuda (12 % anual con
     recargo por apalancamiento y amortización del 20 % del saldo al año).
   Qué agrega (supuestos explícitos, configurables): la demanda que estima el emprendedor (clientes por día × platos por cliente
   × días que abre), el arranque de las ventas, el desperdicio, la variación de los escenarios y, en el régimen general,
   la parte de las compras con factura (crédito fiscal del IVA). IVA (13 %) e IT (3 %) se estiman aquí porque el motor de la
   partida no los calcula; se informa esa diferencia. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./negocio-propio.js'), require('./motor.js'));
  else root.EVA = factory(root.NP, { IUE: IUE, RTS: RTS, cuotaRTS: cuotaRTS, SMN: SMN, CARGAS_T: CARGAS_T, AGUINALDO: AGUINALDO, // constantes globales de motor.js (script clásico)
    // acceso de solo lectura al motor para la trayectoria de referencia (se guarda y se restaura el estado de la partida abierta)
    BIZ: BIZ, closeMonth: closeMonth, nextMonth: nextMonth, get s() { return s }, set s(v) { s = v } });
})(typeof globalThis !== 'undefined' ? globalThis : this, function (NP, M) {
  const r2 = v => Math.round((+v || 0) * 100) / 100;
  const num = v => { const x = +v; return isFinite(x) ? x : 0 };
  const IVA = .13, IT = .03, TASA = .12, AMORT = .2;   // Ley 843 (IVA 13 %, IT 3 %); reglas de deuda del simulador (motor.js)
  const MESES_RECUP = 36;
  const MC_MIN = 1e-6;                                  // un aporte menor (redondeo de centésimos) cuenta como cero                               // horizonte para buscar la recuperación de la inversión

  /* Estimaciones del emprendedor (est) y supuestos de los escenarios (sup). Valores por defecto de los supuestos;
     las estimaciones de demanda quedan vacías (null) para que el usuario las escriba. */
  const SUP = { pesVentas: 25, pesCostos: 10, optVentas: 20, desperdicio: 3, factura: 50, diasCompra: 2 }; // diasCompra: cada cuántos días se compran los perecibles (supuesto de simulación, no dato de mercado)
  const EST = { clientesDia: null, platosCliente: null, diasMes: null, arranque: 60, mesesArranque: 3, retiro: 0, sueldoDueno: null }; // sueldoDueno: solo para el indicador informativo (vacío = salario mínimo)
  function asegurar(cfg) {
    const e = cfg.evaluacion = cfg.evaluacion || {};
    e.est = { ...EST, ...(e.est || {}) }; e.sup = { ...SUP, ...(e.sup || {}) };
    return e;
  }
  const vacioNum = v => v === null || v === undefined || v === '' || !isFinite(+v);
  /* Validación de las estimaciones: lo que falta impide generar el informe (no se inventan ventas). */
  function revisar(cfg) {
    const e = asegurar(cfg), x = e.est, s = e.sup, falta = [], err = [];
    if (vacioNum(x.clientesDia) || !(+x.clientesDia > 0)) falta.push({ k: 'clientesDia', t: '¿Cuántos clientes esperas atender por día?' });
    if (vacioNum(x.platosCliente) || !(+x.platosCliente > 0)) falta.push({ k: 'platosCliente', t: '¿Cuántos platos compra cada cliente en promedio?' });
    if (vacioNum(x.diasMes) || !(+x.diasMes > 0)) falta.push({ k: 'diasMes', t: '¿Cuántos días abrirás al mes?' });
    if (+x.platosCliente > 10) err.push('Cada cliente no suele comprar más de 10 platos: revisa los platos por cliente.');
    if (+x.diasMes > 31) err.push('Un mes no tiene más de 31 días.');
    if (num(x.arranque) < 0 || num(x.arranque) > 100) err.push('Las ventas del primer mes deben estar entre 0 % y 100 % de lo esperado.');
    if (num(x.mesesArranque) < 0 || num(x.mesesArranque) > 12) err.push('Los meses para llegar a tus ventas esperadas deben estar entre 0 y 12.');
    if (num(x.retiro) < 0) err.push('El retiro mensual no puede ser negativo.');
    if (x.etapa === 'nuevo') {
      const meta = NP.metaDiaria(x);
      if (!vacioNum(x.inicioDia) && num(x.inicioDia) < 0) err.push('Las ventas al abrir no pueden ser negativas.');
      if (!vacioNum(x.inicioDia) && meta > 0 && num(x.inicioDia) > meta + 1e-9) err.push('Las ventas al abrir no pueden ser mayores que tu meta: si ya vendes eso, elige «Mi negocio ya está funcionando».');
      if (x.curva === 'crecimiento' && !(num(x.crec) > 0 && num(x.crec) <= 100)) err.push('Indica cuánto crecen tus ventas (más de 0 % y hasta 100 % por período).');
      if (x.curva === 'crecimiento' && !(NP.arranqueDe(x) > 0)) err.push('Para crecer un porcentaje necesitas empezar vendiendo algo: indica tus ventas al abrir.');
      if (x.curva === 'manual' && !(Array.isArray(x.manual) && x.manual.length >= 1 && x.manual.slice(0, 12).every(v => !vacioNum(v) && +v >= 0))) err.push('Escribe los platos al día que esperas vender en cada mes de tu progresión.');
      if (x.curva === 'manual' && Array.isArray(x.manual) && meta > 0 && x.manual.some(v => +v > meta * 1.5)) err.push('En tu progresión hay meses muy por encima de tu meta: revisa la meta o la progresión.');
    }
    if (x.etapa === 'funcionando' && (num(x.crecFunc) < -50 || num(x.crecFunc) > 50)) err.push('El cambio mensual de tus ventas actuales debe estar entre −50 % y +50 %.');
    if (!vacioNum(x.sueldoDueno) && num(x.sueldoDueno) < 0) err.push('El sueldo de referencia de tu trabajo no puede ser negativo.');
    if (num(s.pesVentas) < 0 || num(s.pesVentas) > 90) err.push('La caída de ventas del escenario pesimista debe estar entre 0 % y 90 %.');
    if (num(s.pesCostos) < 0 || num(s.pesCostos) > 100) err.push('El aumento de ingredientes del escenario pesimista debe estar entre 0 % y 100 %.');
    if (num(s.optVentas) < 0 || num(s.optVentas) > 200) err.push('El aumento de ventas del escenario optimista debe estar entre 0 % y 200 %.');
    if (num(s.desperdicio) < 0 || num(s.desperdicio) > 50) err.push('El desperdicio debe estar entre 0 % y 50 % del costo de los ingredientes.');
    if (!(num(s.diasCompra) >= 1) || num(s.diasCompra) > 31) err.push('Los días entre compras de ingredientes perecibles deben estar entre 1 y 31.');
    if (num(s.factura) < 0 || num(s.factura) > 100) err.push('La parte de compras con factura debe estar entre 0 % y 100 %.');
    return { falta, err, ok: !falta.length && !err.length };
  }

  /* Datos base que no dependen del escenario. */
  function base(cfg, c) {
    const e = asegurar(cfg), x = e.est, s = e.sup;
    const desp = num(s.desperdicio) / 100, fac = num(s.factura) / 100, dias = num(x.diasMes);
    const deuda0 = c.prestamo + c.deudaPrev, inversion = r2(c.equipos + c.acond + (c.local || 0) + c.invCosto);
    const capMes = c.capDia * dias, demDia = num(x.clientesDia) * num(x.platosCliente);
    // Régimen tributario con TUS ventas estimadas (límites del RTS del motor: capital, ventas anuales y precio por plato).
    const ventasAnioEst = Math.min(demDia * dias, capMes) * 12 * c.precio;
    const precioMax = Math.max(0, ...c.productos.map(p => p.precio));
    const exc = [];
    if (c.capitalRTS > M.RTS.capitalMax) exc.push(`capital (equipos, local e inventario) de ${fmt(c.capitalRTS)}, mayor que ${fmt(M.RTS.capitalMax)}`);
    if (ventasAnioEst > M.RTS.ventasMax) exc.push(`ventas estimadas de ${fmt(ventasAnioEst)} al año, mayores que ${fmt(M.RTS.ventasMax)}`);
    if (precioMax > M.RTS.precioMaxVivandero) exc.push(`un plato de ${fmt(precioMax, 2)}, más caro que ${fmt(M.RTS.precioMaxVivandero)}`);
    const regimen = exc.length ? 'general' : 'rts';
    const cuotaBim = regimen === 'rts' ? M.cuotaRTS(c.capitalRTS) : 0;
    // impuestos sobre la venta en el régimen general (fracción del precio): débito fiscal del IVA (precio con IVA incluido) + IT
    const tv = regimen === 'general' ? IVA + IT : 0, cf = regimen === 'general' ? IVA * fac : 0; // cf: crédito fiscal por boliviano comprado
    const fijosSinDep = c.personalMes + c.gastosMes + c.patente / 12;
    return { e, x, s, desp, fac, dias, deuda0, inversion, capMes, demDia, regimen, exc, cuotaBim, tv, cf, ventasAnioEst, fijosSinDep };
  }

  /* Un plato: precio, costo variable y lo que aporta para cubrir los gastos fijos (margen de contribución). */
  function platos(c, B, fc) {
    return c.productos.map(p => {
      const ing = p.costoIng * fc, despCost = ing * B.desp, otros = p.otros, cvBase = ing + despCost + otros;
      const impV = p.precio * B.tv - (ing + despCost + otros) * B.cf; // IVA neto + IT por plato (solo régimen general)
      const cv = cvBase + impV, mc = p.precio - cv;
      return { n: p.n, w: p.w, precio: p.precio, ing, despCost, otros, impV, cv, mc, mcPct: p.precio > 0 ? mc / p.precio : 0 };
    });
  }

  /* Un mes de operación con `u` platos vendidos (repartidos según la participación), deuda d y factor de costos fc. */
  function mes(c, B, u, d, fc) {
    const P = platos(c, B, fc), w = k => P.reduce((a, p) => a + p.w * p[k], 0);
    const ventas = u * w('precio'), ing = u * w('ing'), desp = u * w('despCost'), otros = u * w('otros');
    const credito = B.cf * (ing + desp + otros + c.gastosMes); // compras y servicios con factura
    const ivaNeto = B.regimen === 'general' ? Math.max(0, IVA * ventas - credito) : 0, it = B.regimen === 'general' ? IT * ventas : 0;
    const impVentas = ivaNeto + it;
    const margen = ventas - ing - desp - otros - impVentas;
    const personal = c.personalMes, operativos = c.gastosMes, patente = c.patente / 12, dep = c.depMes, fijos = personal + operativos + patente + dep;
    const operativo = margen - fijos;
    const lev = d / Math.max(ventas * 12, 1), tasa = TASA + Math.min(.15, Math.max(0, lev - .3) * .3), interes = d * tasa / 12; // misma regla que motor.proj
    const antesIUE = operativo - interes;
    const cuotaRTS = B.regimen === 'rts' ? B.cuotaBim / 2 : 0;
    const iue = B.regimen === 'general' ? M.IUE * Math.max(0, antesIUE) : 0;
    const ganancia = antesIUE - cuotaRTS - iue;
    const amort = d > 0 ? Math.min(d, d * AMORT / 12) : 0;
    const aguinaldo = c.planilla * (c.personalMes > 0 ? 1 / 12 : 0); // provisión incluida en personalMes; se paga en el mes 12
    // dinero del mes normal (régimen estable): lo que entra menos lo que se paga
    const caja = ventas - ing - desp - otros - impVentas - (personal - aguinaldo) - operativos - patente - interes - cuotaRTS - amort;
    return { u, ventas, ing, desp, otros, ivaNeto, it, impVentas, margen, personal, operativos, patente, dep, fijos, operativo, tasa, interes, antesIUE, cuotaRTS, iue, ganancia, amort, aguinaldo, caja,
      precio: u > 0 ? ventas / u : w('precio'), mc: w('mc'), cv: w('cv'), platos: P };
  }

  /* Proyección mes a mes (sin azar). Las ventas arrancan en «arranque» % de lo esperado y llegan al 100 % en «mesesArranque».
     El inventario inicial se vende primero (ya se pagó al abrir). IVA e IT se pagan al mes siguiente, la cuota del RTS al
     terminar cada bimestre, el aguinaldo en el mes 12 y el IUE de cada año 4 meses después de cerrarlo (120 días). */
  function proyectar(c, B, fv, fc, nMeses) {
    const x = B.x, retiro = Math.max(0, num(x.retiro));
    const P = platos(c, B, fc), ingU = P.reduce((a, p) => a + p.w * p.ing, 0), ing0U = c.costoIng; // costo de ingredientes por plato (actual y del inventario inicial)
    let d = B.deuda0, porc = c.porciones, caja = c.caja0, cajaR = c.caja0, impPend = 0, rtsPend = 0, aguiPend = 0, iueProv = 0, ebtAnio = 0, acum = 0;
    const iuePorPagar = {}, out = [];
    for (let t = 1; t <= nMeses; t++) {
      const f = NP.factorVentas(x, t); // V5.3.3: curva de ventas (negocio nuevo o en funcionamiento); sin etapa, la regla de siempre
      const dem = B.demDia * fv * f * B.dias, u = Math.min(dem, B.capMes), perdidas = Math.max(0, dem - B.capMes);
      const m = mes(c, B, u, d, fc);
      // el costo de lo vendido usa el inventario inicial (a su costo) y luego lo comprado (a precio del escenario)
      const deInv = Math.min(porc, u); porc -= deInv;
      const cmv = deInv * ing0U * (1 + B.desp) + (u - deInv) * ingU * (1 + B.desp);
      const compras = (u - deInv) * ingU * (1 + B.desp);
      const ebt = m.ventas - cmv - m.otros - m.impVentas - m.fijos - m.interes;
      let iue = 0; if (B.regimen === 'general') { ebtAnio += ebt; const prov = M.IUE * Math.max(0, ebtAnio); iue = prov - iueProv; iueProv = prov }
      const ganancia = ebt - m.cuotaRTS - iue;
      // pagos de impuestos con su vencimiento
      let pagoImp = impPend; impPend = m.impVentas;
      let pagoRTS = 0; if (B.regimen === 'rts') { rtsPend += m.cuotaRTS; if (t % 2 === 1 && t > 1) { pagoRTS = rtsPend - m.cuotaRTS; rtsPend = m.cuotaRTS } }
      aguiPend += m.aguinaldo; let pagoAgui = 0; if (t % 12 === 0) { pagoAgui = aguiPend; aguiPend = 0 }
      if (t % 12 === 0) { iuePorPagar[t + 4] = iueProv; iueProv = 0; ebtAnio = 0 }
      const pagoIUE = iuePorPagar[t] || 0;
      const amort = d > 0 ? Math.min(d, d * AMORT / 12) : 0; d -= amort;
      const flujo = m.ventas - compras - m.otros - pagoImp - (m.personal - m.aguinaldo) - pagoAgui - m.operativos - m.patente - m.interes - pagoRTS - pagoIUE - amort;
      caja += flujo; cajaR += flujo - retiro; acum += flujo;
      out.push({ t, f, u, perdidas, ventas: m.ventas, cmv, compras, ganancia, ebt, iue, cuotaRTS: m.cuotaRTS, flujo, retiro, caja: cajaR, cajaSinRetiro: caja, acum, deuda: d, interes: m.interes });
    }
    return out;
  }

  const fmt = (x, d = 0) => { const s = new Intl.NumberFormat('es-BO', { minimumFractionDigits: d, maximumFractionDigits: d }).format(Math.abs(x)); return (x < 0 && /[1-9]/.test(s) ? '−' : '') + 'Bs ' + s };

  /* Un escenario completo: mes normal, punto de equilibrio y proyección. */
  function escenario(c, B, fv, fc) {
    const demMes = B.demDia * fv * B.dias, u = Math.min(demMes, B.capMes), normal = mes(c, B, u, B.deuda0, fc);
    // gastos fijos que cada mes hay que cubrir: personal, operativos, patente, depreciación, intereses y la cuota fija del RTS
    // (en el régimen general IVA e IT ya están dentro del costo variable de cada plato; el IUE es cero en el equilibrio).
    const credFijo = B.cf * c.gastosMes, F = normal.fijos + normal.interes + normal.cuotaRTS - credFijo;
    const mcP = normal.mc, pe = mcP > MC_MIN ? F / mcP : Infinity;
    const peCajaF = F - normal.dep - normal.aguinaldo + normal.amort, peCaja = mcP > MC_MIN ? peCajaF / mcP : Infinity; // equilibrio de caja
    const proy = proyectar(c, B, fv, fc, MESES_RECUP), doce = proy.slice(0, 12);
    const min = doce.reduce((a, m) => m.caja < a.caja ? m : a, doce[0]);
    // sin inversión inicial no hay nada que recuperar: no se calcula (antes daba «1 mes»)
    const recup = B.inversion > 0 ? proy.find(m => m.acum >= B.inversion - 1e-6) : null, recupR = B.inversion > 0 ? (() => { let a = 0; for (const m of proy) { a += m.flujo - m.retiro; if (a >= B.inversion - 1e-6) return m.t } return null })() : null;
    const ganancia12 = doce.reduce((a, m) => a + m.ganancia, 0), flujo12 = doce.reduce((a, m) => a + m.flujo, 0);
    const pagosFijosMes = normal.personal - normal.aguinaldo + normal.operativos + normal.patente + normal.interes + normal.cuotaRTS + normal.amort;
    const riesgoCaja = min.caja < 0 ? 'alto' : (min.caja < Math.min(c.reserva, pagosFijosMes) || min.caja < pagosFijosMes * .5) ? 'medio' : 'bajo';
    return { fv, fc, demMes, u, perdidas: Math.max(0, demMes - B.capMes), normal, F, credFijo, mcP, pe, peDia: pe / B.dias, peBs: isFinite(pe) ? pe * normal.precio : Infinity, peCap: B.capMes > 0 ? pe / B.capMes : Infinity,
      peCaja, ms: u > 0 && isFinite(pe) ? (u - pe) / u : -Infinity, proy, doce, cajaMin: min.caja, mesCajaMin: min.t, mesNegativo: (doce.find(m => m.caja < 0) || {}).t || null,
      recup: recup ? recup.t : null, recupConRetiro: recupR, ganancia12, flujo12, cajaFin12: doce[11].caja, pagosFijosMes, riesgoCaja };
  }

  /* ===== ventas de la partida (motor) frente a las estimaciones del emprendedor =====
     Trayectoria de referencia: la misma partida de 12 meses que se crearía con esta configuración, cerrada mes a mes por el
     motor (closeMonth) SIN decisiones, SIN eventos y con la variación aleatoria en su punto neutro (Math.random = 0,5).
     No es una predicción: muestra desde dónde parte la demanda del juego y cuánto crece sola. No modifica la partida abierta:
     guarda y restaura el estado global del motor, la ficha BIZ.propio y Math.random. */
  const _ref = new Map();
  function referenciaMotor(cfg) {
    if (!M.closeMonth || !M.nextMonth || !NP.iniciar || !M.BIZ) return null;
    const limpio = JSON.parse(JSON.stringify(cfg)); delete limpio.formal;
    if (limpio.inicio === 'estimado') limpio.evaluacion = { est: (cfg.evaluacion || {}).est }; else delete limpio.evaluacion; // la partida solo usa las estimaciones si se eligió empezar con ellas
    const clave = JSON.stringify(limpio); if (_ref.has(clave)) return _ref.get(clave);
    const s0 = M.s, biz0 = M.BIZ.propio, tenia = Object.prototype.hasOwnProperty.call(M.BIZ, 'propio'), rnd0 = Math.random, meses = [];
    try {
      Math.random = () => .5;
      const st = NP.iniciar(limpio); M.s = st;
      for (let t = 1; t <= 12; t++) {
        M.closeMonth(); const h = st.hist[st.hist.length - 1];
        meses.push({ t, vendidos: h.units, demanda: h.demand, capacidad: h.capE });
        if (st.bankrupt || t === 12) break; M.nextMonth();
      }
    } catch (err) { return null }
    finally { Math.random = rnd0; M.s = s0; if (tenia) M.BIZ.propio = biz0; else delete M.BIZ.propio }
    const r = { meses, dias: NP.DIAS };
    if (_ref.size > 30) _ref.clear(); _ref.set(clave, r); return r;
  }
  function comparacion(cfg, c, B, esp) {
    const ref = referenciaMotor(cfg); if (!ref || !ref.meses.length) return null;
    const objetivo = Math.min(B.demDia * B.dias, B.capMes);                       // platos al mes que espera el emprendedor (máximo: su capacidad)
    const rm = ref.meses, ini = rm[0].vendidos, fin = rm[rm.length - 1].vendidos, n = rm.length;
    const crec = n > 1 && ini > 0 ? Math.pow(fin / ini, 1 / (n - 1)) - 1 : 0;      // crecimiento mensual medio del motor sin decisiones
    const alcanza = rm.find(m => m.vendidos >= objetivo * .98);
    let extrapolado = null;
    if (!alcanza && crec > 1e-6 && fin > 0) extrapolado = n + Math.ceil(Math.log(objetivo / fin) / Math.log(1 + crec));
    const cv = NP.curvaVentas(B.x), mA = Math.max(1, cv.etapa === 'funcionando' ? 1 : cv.mesMeta ? cv.mesMeta - 1 || 1 : Math.round(num(B.x.mesesArranque)) || 1);
    const crecNecesario = ini > 0 && objetivo > ini ? Math.pow(objetivo / ini, 1 / mA) - 1 : 0; // lo que tendría que crecer al mes para llegar en el plazo que estimas
    const tabla = [1, 3, 6, 12].filter(t => t <= n).map(t => ({ t, evaluacion: esp.proy[t - 1].u, motor: rm[t - 1].vendidos }));
    return { objetivo, objetivoDia: objetivo / B.dias, ini, iniDia: ini / ref.dias, fin, finDia: fin / ref.dias, diasMotor: ref.dias, crec, alcanza: alcanza ? alcanza.t : null, extrapolado, crecNecesario, mesesArranque: mA,
      dif: objetivo - ini, difPct: objetivo > 0 ? (objetivo - ini) / objetivo : 0, tabla, escenario: cfg.escenario, capDia: c.capDia, factorEscenario: (NP.ESCENARIOS[cfg.escenario] || {}).dem };
  }

  /* Situaciones que pueden parecer contradictorias y que el informe debe decir expresamente. */
  function alertas(ev) {
    const e = ev.esp, N = e.normal, p = ev.pes.normal, out = [];
    if (N.ganancia >= 0 && e.cajaMin < 0) out.push({ id: 'gana-sin-caja', t: `Tu negocio muestra ganancia en un mes normal (${fmt(N.ganancia)}), pero la caja queda en rojo en el mes ${e.mesNegativo}: el dinero se acaba antes de que lleguen las ventas esperadas. Ganar no es lo mismo que tener efectivo.` });
    if (N.ganancia >= 0 && p.ganancia < 0) out.push({ id: 'pierde-pesimista', t: `En el escenario esperado ganas ${fmt(N.ganancia)} al mes, pero en el pesimista perderías ${fmt(-p.ganancia)} al mes${ev.pes.cajaMin >= 0 ? ' (tu caja lo resistiría 12 meses, pero el capital se iría reduciendo)' : ' y te quedarías sin efectivo'}.` });
    if (ev.roi.ok && ev.roi.v > 0 && e.recup && e.recup > 12) out.push({ id: 'roi-lento', t: `El ROI del primer año es positivo (${pctTxt(ev.roi.v)}), pero recuperar todo lo invertido tomaría ${e.recup} meses: un buen ROI no significa recuperar el dinero pronto.` });
    if (ev.roi.ok && ev.roi.v < 0 && N.ganancia > 0) out.push({ id: 'roi-arranque', t: `Un mes normal deja ganancia, pero el primer año en conjunto pierde (${fmt(ev.roi.ganancia)}) por el arranque lento de las ventas.` });
    if (isFinite(e.pe) && e.peCap <= 1 && e.ms < 0) out.push({ id: 'pe-sobre-estimacion', t: `Tu local puede producir los ${nf1(e.peDia)} platos al día que necesitas para no perder, pero tú estimas vender ${nf1(Math.min(ev.demDia, ev.capDia))}: la capacidad alcanza, las ventas no.` });
    if (e.recup && ev.retiro > 0 && !e.recupConRetiro) out.push({ id: 'retiro-recup', t: `Sin retiros recuperarías la inversión en ${e.recup} meses; con tus retiros de ${fmt(ev.retiro)} al mes no la recuperas en ${MESES_RECUP} meses.` });
    // demanda exigente (umbrales del simulador, no datos de mercado): uso de la capacidad y crecimiento mensual del arranque
    const B = ev.B, objetivo = Math.min(B.demDia * B.dias, B.capMes), uso = B.capMes > 0 ? B.demDia * B.dias / B.capMes : 0;
    if (uso > ALERTA_USO) out.push({ id: 'demanda-capacidad', t: uso > 1 ? `Esperas más clientes de los que puedes atender: tu estimación pide ${pctTxt(uso)} de tu capacidad. Vender cerca del 100 % todos los días que abres es muy exigente: cualquier día flojo, una hora punta o una ausencia del personal te deja sin cumplirla.` : `Tu estimación exige usar el ${pctTxt(uso)} de tu capacidad todos los días que abres (más del ${pctTxt(ALERTA_USO)}). Es muy exigente: deja poco margen para días flojos, horas punta o ausencias del personal.` });
    const cvA = NP.curvaVentas(B.x), arr = cvA.factores[0], mA = cvA.etapa === 'funcionando' ? 0 : B.x.etapa === 'nuevo' && B.x.curva !== 'lineal' && B.x.curva ? (cvA.mesMeta ? cvA.mesMeta - 1 : 12) : Math.max(0, Math.round(num(B.x.mesesArranque)));
    const crecArr = cvA.etapa === 'funcionando' ? 0 : B.x.etapa === 'nuevo' && B.x.curva === 'crecimiento' ? cvA.crecMes : arr > 0 && arr < 1 && mA > 0 ? Math.pow(1 / arr, 1 / mA) - 1 : 0;
    if (crecArr > ALERTA_CRECIMIENTO) out.push({ id: 'crecimiento-alto', t: `Pasar del ${pctTxt(arr)} de tus ventas el primer mes al 100 % en ${mA} ${mA === 1 ? 'mes' : 'meses'} exige que tus ventas crezcan cerca de ${pctTxt(crecArr)} cada mes. Es un ritmo alto: si tarda más, la caja de los primeros meses será menor que la del informe.` });
    else if (arr === 0 && mA > 0 && objetivo > 0) out.push({ id: 'crecimiento-alto', t: 'Supones que el primer mes no vendes nada: llegar a tus ventas esperadas dependerá de un crecimiento muy rápido después.' });
    if (ev.comp && ev.comp.dif > 0 && ev.comp.difPct > .1) out.push({ id: 'partida-menor', t: `En la partida de 12 meses tu negocio empieza con unos ${nf1(ev.comp.iniDia)} platos al día, ${pctTxt(ev.comp.difPct)} menos de lo que estimas. Llegar a tus ventas dependerá de tus decisiones en el juego.` });
    return out;
  }

  /* ===== evaluación completa ===== */
  function evaluar(cfg, op = {}) {
    const c = NP.calcular(cfg), rv = revisar(cfg);
    // Un margen promedio negativo (único error posible del paso de revisión) no impide el informe: justamente lo explica.
    if (!c.ok && !c.errores.every(x => x.paso === 6)) return { ok: false, motivo: 'config', errores: c.errores, falta: rv.falta, err: rv.err };
    if (!rv.ok) return { ok: false, motivo: 'datos', falta: rv.falta, err: rv.err };
    const B = base(cfg, c), s = B.s;
    const esp = escenario(c, B, 1, 1), pes = escenario(c, B, 1 - num(s.pesVentas) / 100, 1 + num(s.pesCostos) / 100), opt = escenario(c, B, 1 + num(s.optVentas) / 100, 1);
    const N = esp.normal, retiro = Math.max(0, num(B.x.retiro));

    // ROI: ganancia neta de los primeros 12 meses ÷ inversión inicial (equipos + acondicionamiento + inventario inicial)
    const roi = B.inversion > 0 ? { ok: true, v: esp.ganancia12 / B.inversion, ganancia: esp.ganancia12, inversion: B.inversion, meses: 12 }
      : { ok: false, falta: 'No registraste dinero invertido en equipos, local ni inventario: no hay una inversión con la cual comparar la ganancia.' };

    // Criterios de viabilidad (transparentes)
    // t: el criterio (lo que se exige); tNo: cómo se lee cuando NO se cumple, para que el texto nunca contradiga el resultado
    const NO = { margen: 'En promedio, cada plato no deja dinero para cubrir los gastos fijos', ganancia: 'En un mes normal, el escenario esperado pierde dinero', caja: 'En el escenario esperado te quedarías sin efectivo en los primeros 12 meses (con tus retiros)', capacidad: 'No puedes producir los platos que necesitas para no perder', seguridad: 'Tus ventas esperadas no superan el punto de equilibrio en 20 % o más', colchon: 'En algún mes la caja baja de un mes de pagos fijos', pesimista: 'En el escenario pesimista te quedarías sin efectivo', uso: 'Para no perder necesitas más del 70 % de tu capacidad', retiro: 'El negocio gana menos de lo que piensas retirar cada mes', recupera: `No recuperas la inversión en ${MESES_RECUP} meses`, resiste: 'En el escenario pesimista perderías demasiado o tu caja no resistiría esa pérdida el tiempo suficiente' };
    const C = [], add = (id, grupo, t, ok, valor) => C.push({ id, grupo, t, tNo: NO[id], texto: ok ? t : NO[id], ok, valor });
    add('margen', 'rojo', 'Cada plato, en promedio, deja dinero para cubrir los gastos fijos', esp.mcP > MC_MIN, fmt(esp.mcP, 2) + ' por plato');
    add('ganancia', 'rojo', 'En un mes normal, el escenario esperado gana dinero', N.ganancia >= 0, fmt(N.ganancia) + ' al mes');
    add('caja', 'rojo', 'En el escenario esperado no te quedas sin efectivo en 12 meses (con tus retiros)', esp.cajaMin >= 0, `caja mínima ${fmt(esp.cajaMin)} (mes ${esp.mesCajaMin})`);
    add('capacidad', 'rojo', 'Puedes producir los platos que necesitas para no perder', isFinite(esp.pe) && esp.peDia <= c.capDia + 1e-9, isFinite(esp.pe) ? `${nf1(esp.peDia)} de ${nf1(c.capDia)} platos al día` : 'sin punto de equilibrio');
    add('seguridad', 'ambar', 'Tus ventas esperadas superan el punto de equilibrio por lo menos en 20 %', esp.ms >= .2, isFinite(esp.ms) ? pctTxt(esp.ms) + ' de margen de seguridad' : '—');
    add('colchon', 'ambar', 'La caja nunca baja de un mes de pagos fijos', esp.cajaMin >= esp.pagosFijosMes, `${fmt(esp.cajaMin)} frente a ${fmt(esp.pagosFijosMes)}`);
    add('pesimista', 'ambar', 'Aun en el escenario pesimista no te quedas sin efectivo', pes.cajaMin >= 0, `caja mínima ${fmt(pes.cajaMin)}`);
    add('uso', 'ambar', 'Para no perder usas como máximo el 70 % de tu capacidad', isFinite(esp.peCap) && esp.peCap <= .7, isFinite(esp.peCap) ? pctTxt(esp.peCap) + ' de la capacidad' : '—');
    add('retiro', 'ambar', 'El negocio gana por lo menos lo que piensas retirar cada mes', N.ganancia >= retiro, `${fmt(N.ganancia)} frente a ${fmt(retiro)}`);
    add('recupera', 'ambar', `Recuperas la inversión en ${MESES_RECUP} meses o menos`, !!esp.recup || B.inversion <= 0, esp.recup ? `en ${esp.recup} meses` : B.inversion > 0 ? `no en ${MESES_RECUP} meses` : 'sin inversión');
    // Criterio J (resistencia al escenario pesimista). Si en el pesimista el negocio pierde dinero, se exigen las tres condiciones a la vez:
    //   1) pérdida mensual ≤ 10 % de los pagos fijos del mes; 2) caja mínima del pesimista (12 meses) ≥ 1 mes de pagos fijos;
    //   3) autonomía ≥ 6 meses: la caja al final del mes 12 cubre al menos 6 meses del dinero que consume un mes normal del pesimista
    //      (con tus retiros). Si ese mes no consume caja (la depreciación o el aguinaldo provisionado compensan la pérdida contable),
    //      la caja no se reduce: la condición se cumple sin calcular un número de meses artificial.
    const J = resistencia(esp, pes, retiro, { retiroOk: C.find(x => x.id === 'retiro').ok, pesimistaOk: C.find(x => x.id === 'pesimista').ok });
    add('resiste', 'ambar', 'En el escenario pesimista no pierdes dinero, o la pérdida es pequeña y tu caja la resiste', J.ok, J.valor);
    if (!J.ok && J.causa !== 'perdida') { const k = C[C.length - 1]; k.tNo = k.texto = J.causa === 'retiros' ? 'En el escenario pesimista no pierdes, pero tus retiros consumirían la caja más rápido de lo que resiste' : 'En el escenario pesimista no pierdes, pero tus pagos consumirían la caja más rápido de lo que resiste' }
    // Capital de trabajo: ¿la caja alcanza para comprar los ingredientes antes de venderlos? Faltante temporal → ámbar; estructural → rojo.
    const CT = capitalTrabajo(cfg, c, B, esp, C.find(x => x.id === 'caja').ok);
    C.push({ id: 'capitalTrabajo', grupo: CT.tipo === 'estructural' ? 'rojo' : 'ambar', t: CT_T.ok, tNo: CT_T[CT.tipo || 'temporal'], texto: CT.ok ? CT_T.ok : CT_T[CT.tipo], ok: CT.ok, valor: CT.valor });
    const clase = C.some(x => x.grupo === 'rojo' && !x.ok) ? 'riesgo' : C.every(x => x.ok) ? 'viable' : 'ajustes';

    // Riesgos: puntaje 0-100 según los datos del negocio; se muestran los tres mayores
    const R = riesgos(c, B, esp, pes);
    const rec = recomendaciones(c, B, esp, pes, clase, retiro, J, CT);
    const comp = c.ok && !op.interno ? comparacion(cfg, c, B, esp) : null;
    // diferencia de impuestos con la partida: la partida solo descuenta el IUE (o la cuota del RTS); el IVA y el IT no se cobran en el juego
    const impNoPartida = B.regimen === 'general' ? { iva: N.ivaNeto, it: N.it, total: N.impVentas } : null;
    const out = { resistencia: J, capitalTrabajo: CT, ok: true, bloqueaPartida: !c.ok, clase, criterios: C, c, B, regimen: B.regimen, regimenJuego: c.regimen, excRTS: B.exc, esp, pes, opt, roi, riesgos: R, top: R.slice(0, 3), rec,
      inversion: B.inversion, retiro, demDia: B.demDia, capDia: c.capDia, dias: B.dias, simPlatosDia: c.platosDia, MESES_RECUP, comp, impNoPartida };
    out.alertas = alertas(out);
    if (!op.interno) { // indicadores informativos: no intervienen en la clasificación
      out.sueldoDueno = sueldoDueno(cfg, c, B, esp);
      out.porPlato = porPlato(esp);
      out.sensibilidad = sensibilidad(cfg, out);
      out.roiSep = roiSeparado(cfg, c, B, esp);
      resultadoEsperado(cfg, out);
    }
    return out;
  }

  /* ===== Indicadores informativos (etapa 1 de la auditoría). Ninguno cambia la clasificación ni las fórmulas. ===== */
  // 1) Ganancia si pagaras tu trabajo: suma al personal un sueldo de referencia con aportes patronales y aguinaldo, como el resto
  //    del personal (NP.calcular), y repite el mismo cálculo del mes normal y del punto de equilibrio (escenario). Supuesto: es lo
  //    que costaría pagar a otra persona por tu trabajo (costo de oportunidad), no una obligación legal de pagarte un sueldo.
  function sueldoDueno(cfg, c, B, esp) {
    const trabaja = !!(cfg.personal || {}).duenoTrabaja, x = B.x, sueldo = vacioNum(x.sueldoDueno) ? M.SMN : Math.max(0, num(x.sueldoDueno));
    if (!trabaja) return { aplica: false, sueldo };
    const costo = sueldo * (1 + M.CARGAS_T + M.AGUINALDO);
    const c2 = Object.assign({}, c, { planilla: c.planilla + sueldo, personalMes: c.personalMes + costo });
    const e2 = escenario(c2, B, 1, 1);
    return { aplica: true, sueldo, porDefecto: vacioNum(x.sueldoDueno), costo, ganancia: esp.normal.ganancia, gananciaConSueldo: e2.normal.ganancia, pe: esp.pe, peDia: esp.peDia, peConSueldo: e2.pe, peDiaConSueldo: e2.peDia, ms: esp.ms, msConSueldo: e2.ms };
  }
  // 2) Rentabilidad por plato en un mes normal del escenario esperado: platos vendidos según su participación × lo que aporta
  //    cada uno. No se reparten los gastos fijos entre los platos (cualquier reparto sería arbitrario).
  function porPlato(esp) {
    const N = esp.normal, total = N.platos.reduce((a, p) => a + p.w * N.u * p.mc, 0);
    const L = N.platos.map((p, i) => ({ i, n: p.n, w: p.w, platosMes: p.w * N.u, precio: p.precio, cv: p.cv, mc: p.mc, mcPct: p.mcPct, aporteMes: p.w * N.u * p.mc, parte: total > 0 ? p.w * N.u * p.mc / total : 0 }));
    const orden = L.slice().sort((a, b) => b.aporteMes - a.aporteMes);
    return { platos: L, total, mas: orden[0] ? orden[0].i : null, menos: orden.length > 1 ? orden[orden.length - 1].i : null };
  }
  // 3) Sensibilidad: cambia UNA variable ±10 % en una copia de la configuración y repite la evaluación completa (sin tocar la original).
  //    El precio cambia sin que cambien los clientes: no hay elasticidad de la demanda en esta tabla.
  const VAR_SENS = [
    ['precio', 'Precio de venta de todos los platos', c => c.menu, (cfg, k) => cfg.menu.forEach(p => { p.precio = Math.round(num(p.precio) * (1 + k) * 100) / 100 })],
    ['ventas', 'Clientes por día (ventas)', () => true, (cfg, k) => { cfg.evaluacion.est.clientesDia = num(cfg.evaluacion.est.clientesDia) * (1 + k) }],
    ['ingredientes', 'Precio de compra de los ingredientes', c => c.insumos && c.insumos.length, (cfg, k) => cfg.insumos.forEach(x => { x.costo = num(x.costo) * (1 + k) })],
    ['sueldos', 'Sueldos del personal', c => ((c.personal || {}).puestos || []).some(x => num(x.cantidad) > 0 && num(x.sueldo) > 0), (cfg, k) => (cfg.personal.puestos || []).forEach(x => { x.sueldo = num(x.sueldo) * (1 + k) })],
    ['alquiler', 'Alquiler', c => num((c.gastos || {}).alquiler) > 0, (cfg, k) => { cfg.gastos.alquiler = num(cfg.gastos.alquiler) * (1 + k) }]];
  const VAR_PCT = .10;
  function sensibilidad(cfg, ev) {
    const g0 = ev.esp.normal.ganancia, filas = [];
    for (const [id, n, aplica, cambiar] of VAR_SENS) {
      if (!aplica(cfg)) { filas.push({ id, n, aplica: false }); continue }
      const lado = k => {
        const v = JSON.parse(JSON.stringify(cfg)); cambiar(v, k); const r = evaluar(v, { interno: true });
        if (!r.ok) return { ok: false, motivo: (r.errores && r.errores[0] && r.errores[0].t) || 'La configuración no sería válida.' };
        return { ok: true, ganancia: r.esp.normal.ganancia, dif: r.esp.normal.ganancia - g0, cajaMin: r.esp.cajaMin, peDia: r.esp.peDia, clase: r.clase };
      };
      filas.push({ id, n, aplica: true, menos: lado(-VAR_PCT), mas: lado(VAR_PCT) });
    }
    const imp = f => Math.max(f.menos && f.menos.ok ? Math.abs(f.menos.dif) : 0, f.mas && f.mas.ok ? Math.abs(f.mas.dif) : 0);
    const conDatos = filas.filter(f => f.aplica), top = conDatos.length ? conDatos.reduce((a, f) => imp(f) > imp(a) ? f : a) : null;
    return { pct: VAR_PCT, ganancia: g0, filas, masInfluyente: top ? top.id : null };
  }
  const J_PERDIDA = .10, J_LIQUIDEZ = 1, J_AUTONOMIA = 6;
  // umbrales de las alertas de demanda (supuestos del simulador; no son datos de mercado ni afectan la clasificación)
  const ALERTA_USO = .85, ALERTA_CRECIMIENTO = .10;
  /* Criterio J: resistencia al escenario pesimista. Se evalúa si en el pesimista el negocio PIERDE dinero o si CONSUME caja
     (sale más efectivo del que entra en un mes normal, contando tus retiros).
     - Si pierde (causa «perdida»): tres condiciones a la vez → pérdida ≤ 10 % de los pagos fijos, caja mínima ≥ 1 mes de pagos
       fijos y autonomía ≥ 6 meses.
     - Si no pierde pero consume caja (causa «retiros» cuando el negocio por sí solo genera efectivo y son tus retiros los que lo
       consumen; «pagos» cuando lo consumen pagos que no son gasto, como la cuota del préstamo): no hay pérdida que medir y la
       pregunta es cuánto dura la caja a ese ritmo, así que solo se exige la autonomía (≥ 6 meses). La caja mínima se informa,
       pero no decide: una caja baja en el arranque no la causa ese consumo (hay casos que consumen Bs 2 al mes).
     No se penaliza dos veces el mismo problema: en el caso «consume caja sin perder», si otro criterio ya lo señala (la caja del
     pesimista queda en rojo, o retiras más de lo que el negocio gana), este criterio no se vuelve a marcar (cubierto).
     El consumo se informa separado: lo que consume el negocio (consumoOp) y lo que consumen tus retiros (consumoRet). */
  function resistencia(esp, pes, retiro, ctx) {
    const F = esp.pagosFijosMes, perdida = -pes.normal.ganancia, ret = Math.max(0, num(retiro));
    const consumo = -(pes.normal.caja - ret);                         // dinero que sale de la caja en un mes normal del pesimista
    const consumoOp = Math.max(0, -pes.normal.caja), consumoRet = Math.max(0, consumo - consumoOp); // del negocio · de tus retiros
    const autonomia = consumo > 0 ? Math.max(0, pes.cajaFin12) / consumo : null; // null: la caja no se reduce
    const autTxt = autonomia === null ? 'la caja no se reduce' : autonomia > MESES_RECUP ? `más de ${MESES_RECUP} meses de autonomía` : `${nf1(autonomia)} meses de autonomía`;
    const liqTxt = `caja mínima ${fmt(pes.cajaMin)} (${(pes.cajaMin < 0 ? '−' : '') + nf1(Math.abs(F > 0 ? pes.cajaMin / F : 0))} meses de pagos fijos)`;
    const comun = { F, perdida, consumo, consumoOp, consumoRet, autonomia, cajaMin: pes.cajaMin, liquidez: F > 0 ? pes.cajaMin / F : Infinity, ratio: F > 0 ? perdida / F : Infinity };
    if (perdida > 0) {
      const c1 = F > 0 ? perdida <= J_PERDIDA * F : false, c2 = pes.cajaMin >= J_LIQUIDEZ * F, c3 = autonomia === null || autonomia >= J_AUTONOMIA;
      return { ...comun, ok: c1 && c2 && c3, pierde: true, activa: true, causa: 'perdida', cubierto: null, c1, c2, c3,
        valor: `pierde ${fmt(perdida)} al mes (${pctTxt(F > 0 ? perdida / F : 1)} de los pagos fijos) · ${liqTxt} · ${autTxt}` };
    }
    if (!(consumo > 0)) return { ...comun, ok: true, pierde: false, activa: false, causa: null, cubierto: null, valor: `sin pérdida: ${fmt(pes.normal.ganancia)} al mes` };
    const causa = consumoOp > 0 ? 'pagos' : 'retiros';
    const c2 = pes.cajaMin >= J_LIQUIDEZ * F, c3 = autonomia === null || autonomia >= J_AUTONOMIA;
    const quien = causa === 'retiros' ? `tus retiros de ${fmt(ret)}` : ret > 0 ? `tus pagos y retiros (${fmt(consumoOp)} del negocio y ${fmt(consumoRet)} de retiros)` : 'los pagos del negocio (como la cuota del préstamo)';
    const base = `sin pérdida (${fmt(pes.normal.ganancia)} al mes), pero ${quien} consumen ${fmt(consumo)} al mes de la caja`;
    // mismo problema ya señalado por otro criterio: no se marca de nuevo
    const cubierto = ctx && ctx.pesimistaOk === false ? 'pesimista' : ctx && ctx.retiroOk === false && causa === 'retiros' ? 'retiro' : null;
    if (cubierto) return { ...comun, ok: true, pierde: false, activa: false, causa, cubierto, c1: true, c2, c3,
      valor: `${base} · ya señalado en «${cubierto === 'pesimista' ? 'caja del escenario pesimista' : 'retiros frente a la ganancia'}»` };
    return { ...comun, ok: c3, pierde: false, activa: true, causa, cubierto: null, c1: true, c2, c3, valor: `${base} · ${autTxt} · ${liqTxt}` };
  }
  const nf1 = v => new Intl.NumberFormat('es-BO', { maximumFractionDigits: 1 }).format(v);
  const pctTxt = v => new Intl.NumberFormat('es-BO', { maximumFractionDigits: 1 }).format(v * 100) + ' %';
  const clamp = v => Math.max(0, Math.min(100, v));

  function riesgos(c, B, esp, pes) {
    const N = esp.normal, ventas = Math.max(N.ventas, 1), out = [];
    const dV = .1 * N.u * N.mc, dI = .1 * N.u * N.platos.reduce((a, p) => a + p.w * (p.ing + p.despCost), 0) * (1 - B.cf);
    const r = (id, n, score, t) => out.push({ id, n, score: Math.round(clamp(score)), t });
    r('ventas', 'Pocas ventas', isFinite(esp.ms) ? (.4 - esp.ms) / .4 * 100 : 100,
      isFinite(esp.pe) ? `Necesitas vender ${Math.ceil(esp.peDia)} platos al día para no perder y estimas ${nf1(Math.min(B.demDia, c.capDia))}. Si vendes 10 % menos, tu ganancia del mes baja ${fmt(dV)}.` : 'Con estos precios y costos ninguna cantidad de ventas cubre los gastos.');
    const shareIng = N.ventas > 0 ? (N.ing + N.desp) / N.ventas : 1;
    r('ingredientes', 'Aumento del precio de los ingredientes', (shareIng - .25) / .3 * 100, `Los ingredientes son ${pctTxt(shareIng)} de lo que cobras. Si suben 10 %, ganas ${fmt(dI)} menos al mes.`);
    r('desperdicio', 'Desperdicios', c.perShare * 60 + num(B.s.desperdicio) * 6, `${pctTxt(c.perShare)} del costo de tus ingredientes es perecible. Supusiste un desperdicio de ${num(B.s.desperdicio)} %: cada punto más cuesta unos ${fmt(N.ing * .01)} al mes.`);
    const fijRatio = (N.fijos + N.interes) / ventas;
    r('gastos', 'Gastos fijos elevados', (fijRatio - .3) / .4 * 100, `Tus gastos fijos (${fmt(N.fijos + N.interes)} al mes) equivalen a ${pctTxt(fijRatio)} de tus ventas esperadas.`);
    const deuda = B.deuda0, dRatio = deuda / Math.max(N.ventas * 12, 1);
    r('deuda', 'Endeudamiento', deuda > 0 ? dRatio / .6 * 100 + (N.operativo > 0 && N.interes > N.operativo * .25 ? 30 : 0) : 0, deuda > 0 ? `Debes ${fmt(deuda)}: pagas unos ${fmt(N.interes)} de intereses y ${fmt(N.amort)} de capital al mes.` : 'No tienes deudas.');
    r('capacidad', 'Capacidad insuficiente', esp.perdidas > 0 ? 60 + Math.min(40, esp.perdidas / Math.max(1, esp.demMes) * 100) : isFinite(esp.peCap) ? (esp.peCap - .5) / .4 * 100 : 100,
      esp.perdidas > 0 ? `Esperas más clientes de los que puedes atender: pierdes unos ${nf1(esp.perdidas / B.dias)} platos al día. Tu límite: ${c.capPersonal < c.capLocal ? 'el personal' : 'el local'} (${nf1(c.capDia)} platos al día).` : `Para no perder usas ${isFinite(esp.peCap) ? pctTxt(esp.peCap) : 'más del 100 %'} de tu capacidad de ${nf1(c.capDia)} platos al día.`);
    const bajos = N.platos.filter(p => p.mcPct < .25);
    r('precios', 'Precios de venta bajos', bajos.length ? 50 + bajos.length * 15 + (bajos.some(p => p.mc <= 0) ? 30 : 0) : (.4 - N.mc / Math.max(N.precio, 1e-9)) / .4 * 60,
      bajos.length ? `${bajos.map(p => `«${p.n}» deja ${fmt(p.mc, 2)} (${pctTxt(p.mcPct)} del precio)`).join('; ')}.` : `En promedio, cada plato deja ${fmt(N.mc, 2)} (${pctTxt(N.mc / Math.max(N.precio, 1e-9))} del precio) para cubrir gastos.`);
    const cob = esp.pagosFijosMes > 0 ? esp.cajaMin / esp.pagosFijosMes : 9;
    r('liquidez', 'Falta de capital de trabajo', esp.cajaMin < 0 ? 100 : (1.5 - cob) / 1.5 * 100, esp.cajaMin < 0 ? `Tu caja se vuelve negativa en el mes ${esp.mesNegativo}: el dinero se acaba antes de que el negocio se estabilice.` : `En el peor mes te quedan ${fmt(esp.cajaMin)} en caja, ${nf1(cob)} meses de pagos fijos.`);
    return out.sort((a, b) => b.score - a.score);
  }

  /* Capital de trabajo (alternativa 3 del informe R7). Busca el punto más bajo de la caja DENTRO de cada mes del escenario esperado:
     la caja con que empieza el mes, menos los ingredientes que hay que pagar antes de venderlos.
     SUPUESTO DE SIMULACIÓN (no es un dato de mercado, se puede cambiar en sup.diasCompra): los ingredientes perecibles se compran
     cada 2 días y los no perecibles una vez por ciclo de compra (semanal, quincenal o mensual); se mantiene además un stock de
     seguridad del 5 %, igual que en la partida. El inventario inicial se usa primero.
     - Si no hay faltante → se cumple.
     - Faltante TEMPORAL (ámbar): ese mes el negocio genera, después de tus retiros, al menos el dinero que falta: lo repone solo.
     - Faltante ESTRUCTURAL (rojo): ese mes el negocio no genera efectivo, o genera menos de lo que falta.
     Si la caja de fin de mes ya está en rojo (criterio «caja»), no se evalúa: sería contar dos veces el mismo problema. */
  const CT_SEG = .05, CT_CICLO = { semanal: .25, quincenal: .5, mensual: 1 };
  const CT_T = { ok: 'Tu caja alcanza para comprar los ingredientes antes de venderlos', temporal: 'En algún mes la caja no alcanza para comprar los ingredientes antes de venderlos (faltante temporal: el negocio lo repone ese mismo mes)', estructural: 'En algún mes la caja no alcanza para comprar los ingredientes antes de venderlos y el negocio no lo repone ese mes (faltante estructural)' };
  function capitalTrabajo(cfg, c, B, sc, cajaOk) {
    // V5.3: cada insumo con SU frecuencia de compra (NP.ciclo). Sin frecuencia propia rige la regla anterior: perecibles cada
    // «diasCompra» días y el resto según la compra general. El inventario inicial y el stock de seguridad se cuentan por insumo:
    // el arroz que sobra no paga la carne que falta.
    const dias = Math.max(1, num(B.s.diasCompra) || SUP.diasCompra), ciclo = CT_CICLO[cfg.compra] || .25, per = Math.min(1, Math.max(0, num(c.perShare)));
    const cu = platos(c, B, sc.fc).reduce((a, p) => a + p.w * p.ing, 0) * (1 + B.desp);   // costo de ingredientes por plato
    const k = c.cc > 0 ? cu / c.cc : 0, D = B.dias || NP.DIAS;
    const dc = D * ciclo, I = c.ins && c.need ? c.ins.map((x, i) => ({ n: c.need[i], p: x.costo * k, d: Math.min(D, NP.ciclo(x, cfg, D, dias)) })).filter(z => z.n > 0)
      : [{ n: 1, p: cu, d: per * Math.min(dias, dc) + (1 - per) * dc }]; // sin detalle por insumo: porción promedio (modelo anterior)
    const cicloProm = cu > 0 ? I.reduce((a, z) => a + z.n * z.p * z.d, 0) / cu / D : ciclo;
    let min = Infinity, mes = 0, flujoMes = 0, compra = 0;
    for (let t = 1; t <= 12; t++) {
      const m = sc.proy[t - 1], ini = t === 1 ? c.caja0 : sc.proy[t - 2].caja, uPrev = t === 1 ? 0 : sc.proy[t - 2].u, ud = m.u / B.dias, udPrev = uPrev / B.dias;
      let ssAnt = 0, ssAct = 0, compra1 = 0;
      I.forEach(z => {
        const stock0 = t === 1 ? c.porciones * z.n : CT_SEG * udPrev * z.d * z.n, need = ud * z.n * z.d * (1 + CT_SEG);
        compra1 += Math.max(0, need - stock0) * z.p;
        if (t > 1) ssAnt += CT_SEG * udPrev * z.d * z.n * z.p;
        ssAct += CT_SEG * ud * z.d * z.n * z.p;
      });
      const a = ini - ssAnt - compra1, b = m.caja - ssAct, bajo = Math.min(a, b);
      if (bajo < min) { min = bajo; mes = t; flujoMes = m.flujo - m.retiro; compra = compra1 }
    }
    const base = { dias, seg: CT_SEG, ciclo, cicloProm, porInsumo: !!(c.ins && c.ins.some(x => x.frec)), perecibles: per, min, mes, flujoMes, compra };
    if (!cajaOk) return { ...base, ok: true, tipo: null, falta: 0, cubierto: 'caja', valor: 'ya señalado en «caja de los primeros 12 meses»' };
    if (min >= 0) return { ...base, ok: true, tipo: null, falta: 0, cubierto: null, valor: `punto más bajo ${fmt(min)} (mes ${mes}) · ${base.porInsumo ? 'compras según la frecuencia de cada insumo' : 'perecibles cada ' + nf1(dias) + ' días (supuesto)'}` };
    const falta = -min, tipo = flujoMes > 0 && falta <= flujoMes ? 'temporal' : 'estructural';
    return { ...base, ok: false, tipo, falta, cubierto: null, valor: `faltan ${fmt(falta)} en el mes ${mes}; ese mes el negocio ${flujoMes > 0 ? 'genera ' + fmt(flujoMes) : 'no genera efectivo'} · ${base.porInsumo ? 'compras según la frecuencia de cada insumo' : 'perecibles cada ' + nf1(dias) + ' días (supuesto)'}` };
  }

  /* Recomendaciones. Cada una tiene: el texto de siempre (t) y su forma estructurada problema → acción → resultado esperado.
     «aplicar» (si existe) hace la acción en una copia de la configuración; evaluar() la usa para CALCULAR el resultado esperado
     repitiendo la evaluación completa (resultadoEsperado): no se promete nada que el propio cálculo no muestre. */
  const CLASE_N = { viable: 'Sí, es rentable', ajustes: 'Puede ser rentable, pero necesita ajustes', riesgo: 'No es viable en las condiciones actuales' }; // V5.3.1: solo cambian los nombres; la clasificación es la misma
  const GASTOS_K = ['alquiler', 'luz', 'agua', 'gas', 'internet', 'transporte', 'publicidad', 'mantenimiento', 'otros'];
  const subirPrecios = k => cfg => cfg.menu.forEach(p => { p.precio = Math.ceil(num(p.precio) * (1 + k) * 100 - 1e-7) / 100 }); // al centavo de arriba: que el redondeo no deje la subida corta
  const masCapital = x => cfg => { cfg.presupuesto.capital = r2(num(cfg.presupuesto.capital) + x) };
  function recomendaciones(c, B, esp, pes, clase, retiro, J0, CT) {
    const N = esp.normal, out = [], u = esp.u, F = esp.F, uSeg = u * .8;
    const tvNet = B.tv; // parte del precio que va a impuestos sobre la venta (régimen general)
    const vendes = nf1(Math.min(B.demDia, c.capDia));
    if (u > 0 && (!isFinite(esp.pe) || esp.ms < .2)) {
      const probSeg = isFinite(esp.pe) ? `Necesitas vender ${nf1(esp.peDia)} platos al día para no perder y estimas ${vendes}: tu margen de seguridad es ${pctTxt(esp.ms)} (lo prudente es 20 % o más).` : 'Con estos precios y costos, ninguna cantidad de ventas cubre tus gastos fijos.';
      const mcObj = F / uSeg, dp = (mcObj - esp.mcP) / (1 - tvNet);
      if (dp > 0) out.push({ p: 1, id: 'precio', objetivo: 'seguridad', problema: probSeg, accion: `Sube tus precios en promedio ${fmt(dp, 2)} por plato (${pctTxt(dp / Math.max(N.precio, 1e-9))}).`, aplicar: subirPrecios(dp / Math.max(N.precio, 1e-9)), supuesto: 'Supone que conservas los mismos clientes: en la práctica, un precio más alto puede alejar a algunos.',
        t: `Sube tus precios en promedio ${fmt(dp, 2)} por plato (${pctTxt(dp / Math.max(N.precio, 1e-9))}): así tus ventas esperadas superarían en 20 % el punto de equilibrio. Ten en cuenta que, en la simulación, precios más altos alejan a algunos clientes.` });
      const dF = (F - uSeg * Math.max(0, esp.mcP)) / (1 - B.cf); // en el régimen general, un gasto con factura menos también reduce el crédito fiscal
      if (isFinite(esp.pe) && dF > 0) out.push({ p: 2, id: 'gastos', objetivo: 'seguridad', problema: probSeg, accion: `Reduce tus gastos fijos en ${fmt(dF)} al mes (alquiler, servicios o personal).`,
        aplicar: cfg => { const g = cfg.gastos || {}, tot = GASTOS_K.reduce((a, k) => a + num(g[k]), 0); const d = dF + .01; if (tot < d) return false; if (num(g.alquiler) >= d) g.alquiler = num(g.alquiler) - d; else GASTOS_K.forEach(k => { g[k] = num(g[k]) * (1 - d / tot) }) },
        noAplica: 'El recorte es mayor que todos tus gastos operativos: tendría que incluir también al personal, y eso reduce tu capacidad. No se calcula un resultado.', supuesto: 'El cálculo baja primero el alquiler; si no alcanza, todos los gastos operativos en la misma proporción.',
        t: `O reduce tus gastos fijos en ${fmt(dF)} al mes (alquiler, servicios o personal) para lograr el mismo margen de seguridad.` });
      if (isFinite(esp.pe)) { const need = F / esp.mcP / .8 / B.dias, cabe = need <= c.capDia;
        out.push({ p: 3, id: 'ventas', objetivo: 'seguridad', problema: probSeg, accion: cabe ? `Consigue vender unos ${Math.ceil(need)} platos al día (estimas ${vendes}).` : 'Vender más no alcanza: cambia precios, costos o capacidad.',
          aplicar: cabe ? cfg => { cfg.evaluacion.est.clientesDia = Math.min(Math.ceil(need), c.capDia) / Math.max(num(cfg.evaluacion.est.platosCliente), 1e-9) } : null,
          fijo: cabe ? null : `Aunque vendieras todo lo que puedes producir (${nf1(c.capDia)} platos al día) no llegarías a un margen de seguridad de 20 %.`, supuesto: cabe ? 'Supone que esos clientes existen: el simulador no tiene datos de tu mercado.' : null,
          t: cabe ? `O consigue vender unos ${Math.ceil(need)} platos al día (estimas ${vendes}).` : `Aunque vendieras todo lo que puedes producir (${nf1(c.capDia)} al día) no alcanzarías un margen cómodo: cambia precios, costos o capacidad.` }) }
    }
    N.platos.filter(p => p.mc <= MC_MIN).forEach(p => { const pMin = (p.ing + p.despCost + p.otros) * (1 - B.cf) / (1 - tvNet) + .005;
      out.push({ p: 1, id: 'plato-pierde', problema: `«${p.n}» se vende a ${fmt(p.precio, 2)} y su costo variable es ${fmt(p.cv, 2)}: cada venta pierde dinero.`, accion: `Sube su precio a más de ${fmt(pMin, 2)} (precio en el que deja de perder) o cambia su receta.`,
        aplicar: cfg => { const m = (cfg.menu || []).find(x => x.n === p.n); if (!m) return false; m.precio = Math.ceil(pMin * 100) / 100 }, supuesto: 'El cálculo solo sube el precio de ese plato hasta que deja de perder, con los mismos clientes.',
        t: `«${p.n}» se vende a ${fmt(p.precio, 2)} y su costo variable es ${fmt(p.cv, 2)}: cada venta pierde dinero. Sube su precio a más de ${fmt(pMin, 2)} (precio en el que deja de perder) o cambia su receta.` }) });
    const J = J0 || resistencia(esp, pes, retiro);
    if (esp.cajaMin < 0) {
      const falta = -esp.cajaMin + esp.pagosFijosMes * .5, estructural = N.ganancia < 0, probCaja = `Tu caja quedaría en rojo desde el mes ${esp.mesNegativo} y en el peor mes (el ${esp.mesCajaMin}) llegaría a ${fmt(esp.cajaMin)}.`;
      // Si el negocio pierde todos los meses, más capital solo financia las pérdidas: primero hay que corregir el margen o los gastos.
      if (estructural) out.push({ p: 1, id: 'caja-estructural', objetivo: 'caja', problema: `${probCaja} Además, en un mes normal el negocio pierde ${fmt(-N.ganancia)}: el dinero no se acaba por el arranque, sino porque cada mes sale más de lo que entra.`,
        accion: 'Antes de poner más dinero, corrige el margen o los gastos (precios, costos, gastos fijos o ventas).', fijo: `Más capital no resuelve este problema: solo financia las pérdidas. Para cubrir los primeros 12 meses te faltarían unos ${fmt(falta)}, y después el dinero seguiría saliendo.`,
        t: `${probCaja} Te faltarían unos ${fmt(falta)} (incluye medio mes de pagos fijos como colchón), pero más capital solo financiaría las pérdidas: en un mes normal el negocio pierde ${fmt(-N.ganancia)}. Primero corrige precios, costos, gastos fijos o ventas.` });
      else out.push({ p: 1, id: 'caja', objetivo: 'caja', problema: probCaja, accion: `Consigue unos ${fmt(falta)} más de capital (incluye medio mes de pagos fijos como colchón), invierte menos en equipos o local al empezar${retiro > 0 ? ', o retira menos dinero los primeros meses' : ''}.`, aplicar: masCapital(falta), supuesto: 'El cálculo agrega ese dinero como capital propio.',
        t: `${probCaja} Te faltarían unos ${fmt(falta)} (incluye medio mes de pagos fijos como colchón): aumenta tu capital, invierte menos en equipos o local al empezar${retiro > 0 ? ', o retira menos dinero los primeros meses' : ''}.` });
    }
    else if (pes.cajaMin < 0 && J.ok && J.causa === 'retiros' && retiro > 0) { const tope = Math.max(0, Math.floor(pes.normal.caja));
      // en el pesimista el negocio no pierde: lo que vacía la caja son los retiros → la acción es retirar menos, no juntar una reserva enorme
      out.push({ p: 2, id: 'reserva', objetivo: 'pesimista', problema: `Si vendes menos de lo esperado (escenario pesimista), tu negocio no pierde (deja ${fmt(pes.normal.caja)} de efectivo al mes), pero con tus retiros de ${fmt(retiro)} te quedarías sin efectivo en el mes ${pes.mesNegativo}: la caja llegaría a ${fmt(pes.cajaMin)}.`,
        accion: `Mientras no confirmes tus ventas, retira como máximo ${fmt(tope)} al mes (lo que el negocio genera en ese escenario). Cubrirlo solo con reserva exigiría ${fmt(-pes.cajaMin)} más.`, aplicar: cfg => { cfg.evaluacion.est.retiro = tope }, supuesto: 'El resultado se calcula con el retiro reducido. Es un problema de retiros, no de gastos del negocio.',
        t: `Si vendes menos de lo esperado (escenario pesimista), tus retiros de ${fmt(retiro)} te dejarían sin efectivo en el mes ${pes.mesNegativo}. Mientras no confirmes tus ventas, retira como máximo ${fmt(tope)} al mes; cubrirlo solo con reserva exigiría ${fmt(-pes.cajaMin)} más.` }) }
    else if (pes.cajaMin < 0 && J.ok) out.push({ p: 2, id: 'reserva', objetivo: 'pesimista', problema: `Si vendes menos de lo esperado (escenario pesimista), te quedarías sin efectivo en el mes ${pes.mesNegativo}: la caja llegaría a ${fmt(pes.cajaMin)}.`, accion: `Empieza con una reserva de ${fmt(-pes.cajaMin)} más.`, aplicar: masCapital(Math.ceil(-pes.cajaMin)), supuesto: 'El cálculo agrega ese dinero como capital propio.',
      t: `Si vendes menos de lo esperado (escenario pesimista), te quedarías sin efectivo en el mes ${pes.mesNegativo}. Una reserva de ${fmt(-pes.cajaMin)} más te protegería.` });
    // Resistencia al escenario pesimista (criterio J): la acción apunta a la condición que falla.
    if (!J.ok && !(esp.cajaMin < 0) && J.causa !== 'perdida') {
      // no pierde, pero consume caja: la acción ataca lo que la consume (tus retiros o los pagos), no los precios
      const autT = `la caja del mes 12 (${fmt(Math.max(0, pes.cajaFin12))}) alcanzaría para ${nf1(J.autonomia)} meses más; se piden ${J_AUTONOMIA}`;
      const extra = Math.ceil(J_AUTONOMIA * J.consumo - Math.max(0, pes.cajaFin12));
      if (J.causa === 'retiros') { const tope = Math.max(0, Math.floor(pes.normal.caja));
        out.push({ p: 2, id: 'resiste', objetivo: 'resiste', problema: `En el escenario pesimista tu negocio no pierde (deja ${fmt(pes.normal.caja)} de efectivo al mes), pero tus retiros de ${fmt(retiro)} consumirían ${fmt(J.consumo)} al mes de la caja: ${autT}.`,
          accion: `Mientras no confirmes tus ventas, retira como máximo ${fmt(tope)} al mes (lo que el negocio genera en el escenario pesimista), o empieza con unos ${fmt(extra)} más de reserva.`, aplicar: cfg => { cfg.evaluacion.est.retiro = tope }, supuesto: 'El resultado se calcula con el retiro reducido. Es un problema de retiros, no de gastos del negocio.',
          t: `En el escenario pesimista tu negocio no pierde, pero tus retiros de ${fmt(retiro)} consumirían ${fmt(J.consumo)} al mes de la caja y esta no lo resistiría el tiempo suficiente. Mientras no confirmes tus ventas, retira como máximo ${fmt(tope)} al mes o empieza con unos ${fmt(extra)} más de reserva.` }) }
      else out.push({ p: 2, id: 'resiste', objetivo: 'resiste', problema: `En el escenario pesimista tu negocio no pierde, pero sus pagos (como la cuota del préstamo)${retiro > 0 ? ' y tus retiros' : ''} consumirían ${fmt(J.consumo)} al mes de la caja: ${autT}.`,
        accion: `Empieza con unos ${fmt(extra)} más de reserva${retiro > 0 ? ', retira menos dinero' : ''} o pide un préstamo más pequeño.`, aplicar: masCapital(extra), supuesto: 'El cálculo agrega ese dinero como capital propio.',
        t: `En el escenario pesimista tu negocio no pierde, pero sus pagos${retiro > 0 ? ' y tus retiros' : ''} consumirían ${fmt(J.consumo)} al mes de la caja. Una reserva de unos ${fmt(extra)} más lo cubriría.` });
    }
    else if (!J.ok && !(esp.cajaMin < 0)) {
      const probJ = `En el escenario pesimista perderías ${fmt(J.perdida)} al mes (${pctTxt(J.ratio)} de tus pagos fijos; el límite es ${pctTxt(J_PERDIDA)}), tu caja mínima sería ${fmt(J.cajaMin)} y tendrías ${J.autonomia === null ? 'una caja que no se reduce' : nf1(J.autonomia) + ' meses de autonomía'}.`;
      if (!J.c1) { const falta = J.perdida - J_PERDIDA * J.F, uP = Math.max(pes.u, 1e-9), dpJ = falta / (uP * (1 - tvNet)), k = dpJ / Math.max(N.precio, 1e-9), dFJ = falta / (1 - B.cf);
        out.push({ p: 2, id: 'resiste', objetivo: 'resiste', problema: probJ, accion: `Mejora el resultado del mes en unos ${fmt(falta)}: sube tus precios en promedio ${fmt(dpJ, 2)} por plato (${pctTxt(k)}) o reduce tus gastos fijos en ${fmt(dFJ)} al mes.`, aplicar: subirPrecios(k), supuesto: 'El resultado se calcula con la subida de precios y los mismos clientes. Más reserva no corrige una pérdida mensual: solo da más tiempo.',
          t: `En el escenario pesimista perderías ${fmt(J.perdida)} al mes (${pctTxt(J.ratio)} de tus pagos fijos). Para que la pérdida sea pequeña, mejora el resultado del mes en unos ${fmt(falta)}: sube tus precios en promedio ${fmt(dpJ, 2)} por plato (${pctTxt(k)}) o reduce tus gastos fijos en ${fmt(dFJ)} al mes. Una reserva mayor no corrige la pérdida: solo da más tiempo.` }) }
      else { const extra = Math.ceil(Math.max(J.c2 ? 0 : J_LIQUIDEZ * J.F - J.cajaMin, J.c3 ? 0 : J_AUTONOMIA * J.consumo - Math.max(0, pes.cajaFin12))); // al boliviano siguiente: que el redondeo no deje la reserva un centavo corta
        out.push({ p: 2, id: 'resiste', objetivo: 'resiste', problema: probJ, accion: `La pérdida es pequeña, pero tu caja no la resiste el tiempo suficiente: empieza con unos ${fmt(extra)} más de reserva${retiro > 0 ? ' o retira menos dinero' : ''}.`, aplicar: masCapital(extra), supuesto: 'El cálculo agrega ese dinero como capital propio.',
          t: `En el escenario pesimista perderías ${fmt(J.perdida)} al mes y tu caja no lo resistiría el tiempo suficiente (se pide un mes de pagos fijos como mínimo y 6 meses de autonomía). Una reserva de unos ${fmt(extra)} más lo cubriría${retiro > 0 ? ', o retirar menos dinero' : ''}.` }) }
    }
    if (CT && !CT.ok) { const x = Math.ceil(CT.falta), est = CT.tipo === 'estructural';
      out.push({ p: est ? 1 : 2, id: 'capital-trabajo', objetivo: 'capitalTrabajo',
        problema: `En el mes ${CT.mes}, antes de vender, tendrías que pagar ingredientes y te faltarían ${fmt(CT.falta)} de caja${est ? `. Ese mes al negocio solo le quedan ${fmt(CT.flujoMes)} después de tus retiros: no alcanza para reponerlo (faltante estructural)` : `. Ese mes el negocio genera ${fmt(CT.flujoMes)}, así que lo repone con sus ventas: es un faltante temporal`}.`,
        accion: est ? `Empieza con unos ${fmt(x)} más de caja y, además, ${retiro > 0 ? 'reduce tus retiros o ' : ''}mejora lo que el negocio deja cada mes: el faltante volvería a aparecer.` : `Empieza con unos ${fmt(x)} más de caja, o acuerda con tus proveedores pagar unos días después de recibir la mercadería.`,
        aplicar: masCapital(x), supuesto: `Supuesto de simulación: compras los perecibles cada ${nf1(CT.dias)} días y el resto según tu ciclo de compra, con ${pctTxt(CT_SEG)} de stock de seguridad. Si compras a diario o a crédito, necesitas menos; si compras para más días, más.`,
        t: `En el mes ${CT.mes} te faltarían ${fmt(CT.falta)} para comprar ingredientes antes de venderlos (${est ? 'faltante estructural: el negocio no lo repone ese mes' : 'faltante temporal: el negocio lo repone con las ventas del mes'}). Empieza con unos ${fmt(x)} más de caja${est ? ' y mejora lo que el negocio deja cada mes' : ' o acuerda un plazo de pago con tus proveedores'}.` }) }
    if (esp.perdidas > 0) out.push({ p: 2, id: 'capacidad', problema: `Esperas más clientes de los que puedes atender: hoy pierdes unos ${nf1(esp.perdidas / B.dias)} platos al día. Tu límite es ${c.capPersonal < c.capLocal ? 'el personal' : 'el local'} (${nf1(c.capDia)} platos al día).`, accion: `${c.capPersonal < c.capLocal ? 'Contrata más personal (aunque sea por horas)' : 'Amplía la capacidad de tu cocina'} o empieza con menos clientes.`,
      fijo: `Cada plato que hoy no puedes atender dejaría ${fmt(N.mc, 2)} para cubrir gastos: hasta ${fmt(esp.perdidas * N.mc)} al mes, antes de restar el costo del personal o del equipo que agregues.`,
      t: `Esperas más clientes de los que puedes atender. ${c.capPersonal < c.capLocal ? 'Contrata más personal (aunque sea por horas)' : 'Amplía la capacidad de tu cocina'} o empieza con menos clientes: hoy pierdes unos ${nf1(esp.perdidas / B.dias)} platos al día.` });
    else if (isFinite(esp.peCap) && esp.peCap > .7) out.push({ p: 2, id: 'uso', problema: `Para no perder necesitas usar ${pctTxt(esp.peCap)} de tu capacidad: cualquier día flojo te deja en pérdida.`, accion: 'Baja gastos fijos o mejora el margen de cada plato.', fijo: 'El objetivo es que el punto de equilibrio quede en 70 % de tu capacidad o menos. Las recomendaciones de precio y de gastos de esta lista muestran su efecto calculado.',
      t: `Para no perder necesitas usar ${pctTxt(esp.peCap)} de tu capacidad: cualquier día flojo te deja en pérdida. Baja gastos fijos o mejora el margen de cada plato.` });
    if (retiro > 0 && N.ganancia < retiro) { const tope = Math.max(0, Math.floor(N.ganancia));
      out.push({ p: 2, id: 'retiro', objetivo: 'retiro', problema: `Piensas retirar ${fmt(retiro)} al mes, pero en un mes normal el negocio ${N.ganancia >= 0 ? 'ganaría ' + fmt(N.ganancia) : 'perdería ' + fmt(-N.ganancia)}: la diferencia sale del capital del negocio.`, accion: tope > 0 ? `Retira como máximo ${fmt(tope)} al mes hasta que el negocio gane más.` : 'No retires dinero mientras el negocio no gane.', aplicar: cfg => { cfg.evaluacion.est.retiro = tope },
        t: `Piensas retirar ${fmt(retiro)} al mes, pero en un mes normal el negocio ${N.ganancia >= 0 ? 'ganaría ' + fmt(N.ganancia) : 'perdería ' + fmt(-N.ganancia)}. Si retiras más de lo que ganas, el dinero sale del capital del negocio.` }) }
    if (B.deuda0 > 0 && N.operativo > 0 && N.interes > N.operativo * .25) out.push({ p: 3, id: 'intereses', problema: `Los intereses se llevan ${pctTxt(N.interes / N.operativo)} de tu resultado operativo (${fmt(N.interes)} de ${fmt(N.operativo)} al mes).`, accion: 'Pide un préstamo más pequeño o pon más capital propio.', fijo: `Cada ${fmt(1000)} menos de deuda ahorra unos ${fmt(1000 * N.tasa / 12, 2)} de intereses al mes. Mira «ROI del negocio y de tu dinero» para ver cuánto del resultado se va en la deuda.`,
      t: `Los intereses se llevan ${pctTxt(N.interes / N.operativo)} de tu resultado operativo: un préstamo más pequeño o más capital propio aliviaría el negocio.` });
    if (c.perShare > .5 && num(B.s.desperdicio) >= 3) out.push({ p: 3, id: 'perecibles', problema: `${pctTxt(c.perShare)} del costo de tus ingredientes es perecible y supones un desperdicio de ${num(B.s.desperdicio)} %.`, accion: 'Compra en cantidades pequeñas y con frecuencia, y registra lo que se pierde cada día.', fijo: `Cada punto menos de desperdicio ahorra unos ${fmt(N.ing * .01)} al mes.`,
      t: 'La mayoría de tus ingredientes son perecibles: compra en cantidades pequeñas y con frecuencia, y registra lo que se pierde cada día.' });
    if (B.regimen !== c.regimen) out.push({ p: 3, id: 'regimen', problema: B.regimen === 'general' ? `Con tus ventas estimadas corresponde el régimen general (IVA, IT e IUE): ${B.exc.join('; ')}.` : 'Con tus ventas estimadas podrías estar en el Régimen Tributario Simplificado.', accion: 'Confírmalo con Impuestos Nacionales antes de abrir.', fijo: B.regimen === 'general' ? 'Este informe ya descuenta esos impuestos: no hay sorpresa en las cifras, pero la partida del juego no cobra IVA ni IT.' : 'Si te corresponde, pagarías una cuota fija por bimestre en lugar de IVA, IT e IUE.',
      t: B.regimen === 'general' ? `Con tus ventas estimadas corresponde el régimen general (IVA, IT e IUE): ${B.exc.join('; ')}. Este informe ya descuenta esos impuestos.` : 'Con tus ventas estimadas podrías estar en el Régimen Tributario Simplificado: confírmalo con Impuestos Nacionales.' });
    if (clase === 'viable') out.push({ p: 4, id: 'registro', problema: 'Estas cifras son estimaciones tuyas, no ventas comprobadas.', accion: 'Lleva un registro diario de ventas y gastos desde el primer día y compáralo con estas estimaciones.', fijo: `Sabrás a tiempo si las ventas reales quedan por debajo del punto de equilibrio (${isFinite(esp.pe) ? nf1(esp.peDia) + ' platos al día' : 'no existe con estas cifras'}) y podrás ajustar.`,
      t: 'Lleva un registro diario de ventas y gastos desde el primer día y compáralo con estas estimaciones: si las ventas reales quedan por debajo del punto de equilibrio, ajusta a tiempo.' });
    out.push({ p: 5, id: 'proveedores', problema: 'Los precios de compra sugeridos por el simulador son valores ilustrativos.', accion: 'Confirma tus precios de compra con dos o tres proveedores.', fijo: `Los ingredientes son ${pctTxt(N.ventas > 0 ? (N.ing + N.desp) / N.ventas : 0)} de lo que cobras: la tabla «¿Qué pasa si cambia una sola cosa?» muestra cuánto cambia tu ganancia si cuestan 10 % más o menos.`,
      t: 'Confirma tus precios de compra con dos o tres proveedores: las sugerencias del simulador son valores ilustrativos.' });
    return out.sort((a, b) => a.p - b.p).slice(0, 6);
  }
  /* Resultado esperado de cada recomendación: aplica la acción en una copia y repite la evaluación completa. */
  function resultadoEsperado(cfg, ev) {
    const foto = r => ({ clase: r.clase, ganancia: r.esp.normal.ganancia, ms: r.esp.ms, peDia: r.esp.peDia, cajaMin: r.esp.cajaMin, cajaFin12: r.esp.cajaFin12, pesGanancia: r.pes.normal.ganancia, pesCajaMin: r.pes.cajaMin, retiro: r.retiro, ctMin: r.capitalTrabajo ? r.capitalTrabajo.min : null });
    const antes = foto(ev), msT = v => isFinite(v) ? pctTxt(v) : 'sin punto de equilibrio';
    for (const x of ev.rec) {
      const aplicar = x.aplicar; delete x.aplicar;
      if (x.fijo) { x.resultado = x.fijo; x.sim = null; delete x.fijo; delete x.noAplica; continue }
      delete x.fijo;
      const v = JSON.parse(JSON.stringify(cfg)); let r = null;
      if (aplicar && aplicar(v) !== false) r = evaluar(v, { interno: true });
      if (!r || !r.ok) { x.resultado = x.noAplica || 'No se pudo calcular el resultado de esta acción con tu configuración.'; x.sim = null; delete x.noAplica; continue }
      delete x.noAplica;
      const d = foto(r), crit = id => r.criterios.find(k => k.id === id), meta = x.objetivo && crit(x.objetivo);
      const M1 = { seguridad: `tu margen de seguridad pasaría de ${msT(antes.ms)} a ${msT(d.ms)} y la ganancia de un mes normal, de ${fmt(antes.ganancia)} a ${fmt(d.ganancia)}`,
        ganancia: `la ganancia de un mes normal pasaría de ${fmt(antes.ganancia)} a ${fmt(d.ganancia)}`,
        caja: `tu caja mínima de los primeros 12 meses pasaría de ${fmt(antes.cajaMin)} a ${fmt(d.cajaMin)}`,
        pesimista: `en el escenario pesimista, tu caja mínima pasaría de ${fmt(antes.pesCajaMin)} a ${fmt(d.pesCajaMin)}`,
        resiste: `en el escenario pesimista, el resultado del mes pasaría de ${fmt(antes.pesGanancia)} a ${fmt(d.pesGanancia)} y la caja mínima, de ${fmt(antes.pesCajaMin)} a ${fmt(d.pesCajaMin)}`,
        capitalTrabajo: `el punto más bajo de tu caja dentro del mes pasaría de ${fmt(antes.ctMin)} a ${fmt(d.ctMin)}`,
        retiro: `retirarías ${fmt(d.retiro)} en lugar de ${fmt(antes.retiro)} y tu caja al final del mes 12 pasaría de ${fmt(antes.cajaFin12)} a ${fmt(d.cajaFin12)}` }[x.objetivo] || `la ganancia de un mes normal pasaría de ${fmt(antes.ganancia)} a ${fmt(d.ganancia)}`;
      const pend = r.criterios.filter(k => !k.ok).map(k => ({ id: k.id, texto: k.texto }));
      const claseT = d.clase === antes.clase ? `la evaluación seguiría en «${CLASE_N[d.clase]}»` : `la evaluación pasaría de «${CLASE_N[antes.clase]}» a «${CLASE_N[d.clase]}»`;
      x.sim = { antes, despues: d, cumple: meta ? meta.ok : null, pendientes: pend };
      x.resultado = `Con este cambio, ${M1}. ${meta ? (meta.ok ? 'Con eso se cumple este punto' : 'Aun así, este punto no se cumpliría del todo') + ' y ' : 'Además, '}${claseT}.${pend.length ? ` Quedaría por resolver: ${pend.slice(0, 2).map(k => k.texto.charAt(0).toLowerCase() + k.texto.slice(1)).join('; ')}${pend.length > 2 ? `; y ${pend.length - 2} más` : ''}.` : ''}${x.supuesto ? ' ' + x.supuesto : ''}`;
    }
    return ev.rec;
  }

  /* ROI y recuperación desde dos puntos de vista (informativo: no interviene en la clasificación).
     - Del NEGOCIO: lo que rinde el negocio sin importar quién puso el dinero. Ganancia de 12 meses SIN deuda (la misma proyección
       con deuda 0: sin intereses ni cuotas) ÷ inversión inicial total. Recuperación: flujo acumulado sin deuda hasta igualar la inversión.
     - De TU DINERO (propietario): lo que te queda a ti después de pagar al banco. Ganancia de 12 meses con intereses ÷ capital
       propio que pones. Recuperación: flujo acumulado después de intereses y cuotas hasta igualar tu capital propio. */
  function roiSeparado(cfg, c, B, esp) {
    const hayDeuda = B.deuda0 > 0, sin = hayDeuda ? escenario(c, Object.assign({}, B, { deuda0: 0 }), 1, 1) : esp;
    const propio = Math.max(0, num((cfg.presupuesto || {}).capital)), intereses12 = esp.doce.reduce((a, m) => a + m.interes, 0), cuotas12 = B.deuda0 - esp.doce[11].deuda;
    const negocio = B.inversion > 0 ? { ok: true, ganancia: sin.ganancia12, base: B.inversion, v: sin.ganancia12 / B.inversion, recup: sin.recup } : { ok: false, falta: 'No registraste inversión inicial.' };
    const rd = propio > 0 ? (esp.proy.find(m => m.acum >= propio - 1e-6) || {}).t || null : null;
    const dueno = propio > 0 ? { ok: true, ganancia: esp.ganancia12, base: propio, v: esp.ganancia12 / propio, recup: rd } : { ok: false, falta: 'No pones capital propio: no hay un dinero tuyo con el cual comparar la ganancia.' };
    // De dónde sale el dinero y en qué se usa (cada boliviano aparece una sola vez):
    //   capital propio + préstamo nuevo = inversión inicial + caja inicial;  la reserva es una PARTE de la caja inicial, no un monto aparte.
    //   Una deuda anterior del negocio no trae dinero nuevo: solo cuenta en los intereses y las cuotas.
    const prestamo = Math.max(0, num(c.prestamo)), deudaPrev = Math.max(0, num(c.deudaPrev)), reserva = Math.min(Math.max(0, num(c.reserva)), Math.max(0, c.caja0));
    const cuentas = { propio, prestamo, deudaPrev, inversion: B.inversion, caja0: c.caja0, reserva, cajaLibre: r2(c.caja0 - reserva), propioEnInversion: r2(Math.max(0, B.inversion - prestamo)), cuadra: Math.abs(propio + prestamo - B.inversion - c.caja0) < .011 };
    return { hayDeuda, deuda: B.deuda0, intereses12, cuotas12, negocio, dueno, cuentas, MESES_RECUP };
  }

  return { SMN: M.SMN, CT_SEG, capitalTrabajo, CLASE_N, roiSeparado, resultadoEsperado, ALERTA_USO, ALERTA_CRECIMIENTO, VAR_PCT, sueldoDueno, porPlato, sensibilidad, J_PERDIDA, J_LIQUIDEZ, J_AUTONOMIA, resistencia, evaluar, revisar, asegurar, escenario, mes, platos, proyectar, base, referenciaMotor, comparacion, alertas, SUP, EST, IVA, IT, MESES_RECUP };
});
