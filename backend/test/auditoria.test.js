// Pruebas de la auditoría V5.2: textos de las situaciones, lógica del personal, registro contable, impuestos
// y la pantalla «Detalle contable» (su función de datos detalleContable). Uso: node test/auditoria.test.js
const M = require('../../frontend/motor.js');
const FP = require('../../frontend/finanzas-personales.js');
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { cond ? pass++ : fail++; console.log((cond ? 'PASA  ' : 'FALLA ') + name + (!cond && extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); };
const near = (a, b, tol = .01) => Math.abs(a - b) <= tol;
let semilla = 5252; Math.random = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
const S = () => M.s;
const BIZS = ['delivery', 'ecommerce', 'comida'];
const quieta = d => { let k = 0, min = 1e9; d.o.forEach((o, i) => { const n = Object.keys(o.e || {}).length + (o.alt ? 1 : 0) + (o.later ? 1 : 0); if (n < min) { min = n; k = i } }); return k };
function jugar(biz, elegir, cada) {
  M.newGame(biz, {}); const s = S(); let g = 0;
  while (s.phase !== 'end' && g++ < 500) {
    if (cada) cada(s);
    if (s.phase === 'intro') M.openDecision();
    else if (s.phase === 'dec') { const d = s.queue[s.qi]; M.choose(elegir ? elegir(d, s) : Math.floor(Math.random() * d.o.length)) }
    else if (s.phase === 'res') M.avanzar();
    else if (s.phase === 'month') M.nextMonth();
  }
  return s;
}
const usarDecision = (s, id, k) => { const d = M.D.find(x => x.id === id) || { ...M.EV.find(x => x.id === id), ev: true }; s.queue = [d]; s.qi = 0; M.openDecision(); M.choose(k); return s.last };

/* ---------- 1. Contenido: las 25 situaciones, sus opciones y los mensajes ---------- */
{
  const PROHIBIDO = /directorio|junta directiva|la junta\b|gerencia|gerente|accionista|consejo de administraci|\bpado\b|horas? punta/i;
  const SIN_EQUIPO = /\btu equipo\b|\bel equipo espera|\btus empleados\b|\btu personal\b|\btu ayudante\b|una sola persona/i;
  const SOCIOS = /\b(tus|los|a los|entre tú y tus) socios\b/i;
  const malos = [], sinEquipo = [], socios = []; let revisados = 0;
  for (const biz of BIZS) for (const emp of [1, 1.3]) for (const socio of [0, 1]) {
    M.newGame(biz, {}); const s = S(); if (M.BIZ[biz].duenoTrabaja) s.emp = emp; if (socio) s.flags.socio = 1;
    const textos = [];
    for (const d of [...M.D, ...M.EV]) {
      if ((M.BIZ[biz].excluir || []).includes(d.id)) continue;
      textos.push([d.id, M.T(M.txD(d))], [d.id + '.a', d.a]);
      if (d.pre) { try { textos.push([d.id + '.pre', M.T(d.pre(JSON.parse(JSON.stringify(s))).t)]) } catch (e) { } }
      d.o.forEach((o, k) => {
        const op = M.opcion(d, k); textos.push([d.id + '.' + k, M.T(M.txO(d, k))], [d.id + '.' + k + '.w', M.T(op.w)]);
        (op.later || []).forEach(l => textos.push([d.id + '.' + k + '.later', M.T(l.t)]));
        if (op.alt) { if (op.alt.ok.t) textos.push([d.id + '.' + k + '.ok', M.T(op.alt.ok.t)]); if (op.alt.no.t) textos.push([d.id + '.' + k + '.no', M.T(op.alt.no.t)]) }
        if (op.f) for (const uso0 of [.5, .95]) { const c = JSON.parse(JSON.stringify(s)); c.flags.despidos = 1; const r = op.f(c, { uso0 }); if (r && r.t) textos.push([d.id + '.' + k + '.f', M.T(r.t)]) }
      });
    }
    for (const [id, x] of textos) {
      revisados++;
      if (PROHIBIDO.test(x)) malos.push(biz + ' ' + id + ': ' + x);
      if (M.BIZ[biz].duenoTrabaja && emp === 1 && SIN_EQUIPO.test(x) && !/^huelga/.test(id)) sinEquipo.push(biz + ' ' + id + ': ' + x);
      if (!socio && SOCIOS.test(x)) socios.push(biz + ' ' + id + ': ' + x);
    }
  }
  ok(`ninguna situación, opción, explicación o consecuencia menciona directorio, junta, gerencias ni "horas punta/pado" (${revisados} textos revisados)`, malos.length === 0, malos.slice(0, 4));
  ok('con el dueño trabajando solo, ningún texto supone empleados que no existen', sinEquipo.length === 0, sinEquipo.slice(0, 4));
  ok('sin socios, ninguna opción habla de "tus socios" o "los socios"', socios.length === 0, socios.slice(0, 4));
  ok('las horas de más demanda se llaman "horas pico"', /horas pico/.test(M.BIZ.comida.tx.contratar.o[0]) && /horas pico/.test(M.BIZ.comida.tx.contratar.s({ emp: 1 })));
  // mensajes de cierre en partidas reales
  const malCierre = []; let mensajes = 0;
  for (const biz of BIZS) for (let i = 0; i < 25; i++) jugar(biz, null, s => { if (s.phase === 'month') for (const w of s.report.why) { mensajes++; if (PROHIBIDO.test(w) || /Fernando/.test(w) || (M.BIZ[biz].duenoTrabaja && s.emp - 1 < .05 && SIN_EQUIPO.test(w))) malCierre.push(biz + ': ' + w) } });
  ok(`los mensajes de cierre de 75 partidas no suponen personal inexistente ni estructuras ajenas (${mensajes} mensajes)`, malCierre.length === 0, malCierre.slice(0, 3));
}

/* ---------- 2. Personal ---------- */
{
  const ini = {}; for (const biz of BIZS) { M.newGame(biz, {}); const s = S(), p = M.proj(s); ini[biz] = { emp: s.emp, sueldos: p.sueldos, cargas: p.cargas, agui: p.aguinaldo, sal: s.sal / 12 } }
  ok('estado inicial: Comida 1 persona (el dueño) sin sueldos; Venta de productos 1,5 jornadas; Taxi y delivery 4 personas', ini.comida.emp === 1 && ini.comida.sueldos === 0 && ini.comida.cargas === 0 && ini.ecommerce.emp === 1.5 && ini.delivery.emp === 4, ini);
  ok('ningún sueldo está por debajo del salario mínimo nacional 2026 (Bs 3.300, DS 5516)', BIZS.every(b => ini[b].sal >= 3300), BIZS.map(b => ini[b].sal));
  ok('costo laboral = sueldo + aportes patronales 17,21 % + aguinaldo 1/12', near(ini.delivery.cargas, ini.delivery.sueldos * .1721, 1e-6) && near(ini.delivery.agui, ini.delivery.sueldos / 12, 1e-6) && near(M.CARGAS_T, .1721, 1e-12));
  // contratar sin necesidad de capacidad no genera ventas por sí solo
  M.newGame('comida', {}); let s = S(); const g0 = s.g, L = usarDecision(s, 'contratar', 0);
  ok('comida: contratar ayuda cuando la capacidad alcanza mejora la atención pero no da impulso de ventas', s.g === g0 && L.notes.some(n => /no trae más ventas/.test(n)) && near(s.emp, 1.2, 1e-9), [s.g, L.notes]);
  ok('la ayuda contratada (20 % de jornada) se paga con sus cargas y el dueño sigue sin sueldo', near(M.proj(s).sueldos, .2 * s.sal / 12, 1e-6) && near(M.proj(s).cargas, .2 * s.sal / 12 * .1721, 1e-6));
  M.closeMonth(); M.nextMonth();
  ok('la persona contratada no se incorpora dos veces al pasar de mes', near(s.emp, 1.2, 1e-9));
  M.newGame('comida', {}); s = S(); s.cust *= 1.6; const d0 = M.proj(s); usarDecision(s, 'contratar', 0);
  ok('comida: con la demanda en el límite de la capacidad, contratar sí recupera clientes (impulso comercial)', d0.demand / d0.capE >= .9 && s.g > 0, [d0.demand / d0.capE, s.g]);
  M.newGame('comida', {}); s = S(); usarDecision(s, 'sucursal', 1);
  ok('comida: el segundo carrito suma un vendedor a medio tiempo (0,5 jornada), no un 30 % de ayuda', near(s.emp, 1.5, 1e-9) && near(M.proj(s).sueldos, .5 * s.sal / 12, 1e-6));
  M.newGame('comida', {}); s = S(); usarDecision(s, 'faltaPersonal', 1);
  ok('comida: alargar tu propia jornada no cobra horas extra a un empleado inexistente', M.proj(s).sueldos === 0 && (s.persO || 0) === 0 && s.fixedO === M.BIZ.comida.fixedO);
  ok('comida sin ayudante: el evento «Conflicto laboral» no puede salir (peso 0); con ayudante sí', (() => { M.newGame('comida', {}); const a = M.EV.find(e => e.id === 'huelga').w(S()); S().emp = 1.2; return a === 0 && M.EV.find(e => e.id === 'huelga').w(S()) > 0 })());
  let huelgas = 0; for (let i = 0; i < 40; i++) { const st = jugar('comida', d => d.id === 'contratar' || d.id === 'faltaPersonal' || d.id === 'quejas' ? quieta(d) === 0 ? 1 : quieta(d) : quieta(d)); if (st.emp - 1 < .05 && st.log.some(x => x.id === 'huelga')) huelgas++ }
  ok('40 partidas de comida sin contratar: nunca aparece un conflicto con un ayudante inexistente', huelgas === 0, huelgas);
  // despidos
  M.newGame('delivery', {}); s = S(); usarDecision(s, 'capacitar', 1); const per0 = s.persO, sue0 = M.proj(s).sueldos; usarDecision(s, 'estructura', 0);
  ok('delivery: despedir al 20 % baja el personal, los sueldos y los bonos en la misma proporción', near(s.emp, 3.2, 1e-9) && near(s.persO, per0 * .8, 1e-6) && near(M.proj(s).sueldos, sue0 * .8, 1e-6));
  // bonos y aumentos = gasto de personal, no gasto operativo
  M.newGame('delivery', {}); s = S(); const f0 = s.fixedO, p0 = M.proj(s); usarDecision(s, 'capacitar', 1); const p1 = M.proj(s);
  ok('los bonos se registran como gasto de personal (con aportes y aguinaldo), no como gasto operativo', s.fixedO === f0 && p1.sueldos > p0.sueldos && near(p1.personal - p0.personal, (p1.sueldos - p0.sueldos) * (1 + .1721 + 1 / 12), 1e-6));
}

/* ---------- 3. Registro contable ---------- */
{
  M.newGame('delivery', {}); let s = S(); const c0 = s.cash; usarDecision(s, 'cajaRoja', 1);
  ok('vender activos sin tener equipos registrados no genera dinero ni ganancia', near(s.cash, c0, 1e-9) && (s.mesIng || 0) === 0 && s.last.notes.some(n => /No tenías equipos/.test(n)));
  M.newGame('comida', {}); s = S(); const c1 = s.cash; usarDecision(s, 'cajaRoja', 1);
  ok('comida: vender equipos cobra como máximo 10 % sobre su valor en libros', s.cash - c1 <= (5000 * .15) * 1.1 + .01, [s.cash - c1]);
  M.newGame('delivery', {}); s = S(); usarDecision(s, 'impuestos', 2); const p = M.proj(s);
  ok('el evento de tributos municipales sube «patentes y tasas», no los gastos operativos', p.trib > 0 && s.fixedO === M.BIZ.delivery.fixedO);
  M.newGame('ecommerce', {}); s = S(); s.queue = []; M.apply(s, { cash: -.02 }, 'multa', 'Multa de prueba'); const p2 = M.proj(s);
  ok('una multa es gasto del mes pero no es deducible: el IUE se calcula sobre la utilidad más la multa', p2.noDed > 0 && near(p2.tax, .25 * (p2.ebt + p2.noDed), 1e-6));
  // comisión del crédito de emergencia: gasto financiero
  M.newGame('comida', {}); s = S(); s.queue = []; s.capital -= s.cash + 500; s.cash = -500; s.flujo = M.nuevoFlujo(s); M.closeMonth(); const h = s.hist[1]; // el mes empieza con la caja en rojo
  ok('la comisión del crédito de emergencia se registra como gasto financiero, no como gasto por decisiones', h.comision > 0 && h.gastosDec === 0 && near(h.flujo.dif, 0, 1e-6), [h.comision, h.gastosDec]);
  // aguinaldo: se provisiona y se paga en el mes 12
  s = jugar('delivery', quieta); const H = s.hist.slice(1), prov = H.reduce((a, x) => a + x.aguinaldo, 0);
  ok('aguinaldo: se provisiona cada mes y se paga al cerrar el mes 12 (deuda final cero)', near(H[11].pagoAgui, prov, .01) && s.aguiPorPagar === 0 && H[10].aguiPorPagar > 0, [H[11].pagoAgui, prov]);
  // flujo de caja e ítems en partidas completas
  let maxF = 0, maxI = 0, maxB = 0, meses = 0;
  for (const biz of BIZS) for (let i = 0; i < 40; i++) { const st = jugar(biz, null, x => { if (x.phase === 'intro' && FP.maximoRetiro(x) > 4000) FP.retirar(x, 1000) }); for (const hh of st.hist.slice(1)) { meses++; maxF = Math.max(maxF, Math.abs(hh.flujo.dif)); maxI = Math.max(maxI, Math.abs(hh.items.reduce((a, x) => a + x.v, 0) - (hh.otrosIng - hh.gastosDec))); maxB = Math.max(maxB, Math.abs(hh.bal.A - hh.bal.P - hh.bal.PN)) } }
  ok(`${meses} meses cerrados: caja inicial + movimientos − retiros = caja final (dif. máx. ${maxF.toExponential(1)})`, maxF < .01);
  ok(`las partidas de decisiones suman exactamente los gastos e ingresos por decisiones (dif. máx. ${maxI.toExponential(1)})`, maxI < .01);
  ok(`el balance guardado al cierre de cada mes cuadra (dif. máx. ${maxB.toExponential(1)})`, maxB < .01);
  // estado de resultados: identidad completa en cada mes
  let maxE = 0; for (const biz of BIZS) { const st = jugar(biz); for (const x of st.hist.slice(1)) { const e = x.sales - x.cmv - x.merma - x.otrosVar - x.rd - x.personal - x.fijosOp - x.trib - x.dep - x.int - x.comision + x.finIng + x.otrosIng - x.gastosDec; maxE = Math.max(maxE, Math.abs(e - x.ebt), Math.abs(x.ebt - x.tax - x.profit)) } }
  ok('estado de resultados: ventas − costos − gastos ± financieros ± decisiones = resultado antes de impuestos; menos impuesto = resultado', maxE < .01, maxE);
  ok('el resultado acumulado del balance es la suma de los resultados mensuales', (() => { const st = jugar('ecommerce'); return near(st.resAcum, st.hist.slice(1).reduce((a, x) => a + x.profit, 0), .01) })());
}

/* ---------- 4. Impuestos ---------- */
{
  ok('tabla del RTS verificada (DS 3698): 6 categorías de Bs 12.001 a 60.000, cuotas 47/90/147/158/200/350', JSON.stringify(M.RTS.tabla.map(x => x[2])) === '[47,90,147,158,200,350]' && M.RTS.tabla[0][0] === 12001 && M.RTS.tabla[5][1] === 60000 && M.RTS.ventasMax === 184000);
  ok('categoría según capital: 12.000 → excluido; 12.001 → 1; 37.001 → 6; 60.001 → fuera de la tabla', M.categoriaRTS(12000) === 0 && M.categoriaRTS(12001) === 1 && M.categoriaRTS(37001) === 6 && M.categoriaRTS(60001) === 0);
  M.newGame('comida', {}); let s = S();
  ok('capital para el RTS = inventario + equipos netos (sin el efectivo)', near(M.capitalRTS(s), M.valorInv(s) + M.afNeto(s), 1e-9) && M.capitalRTS(s) < s.cash + M.afNeto(s));
  s.ventasAnio = 183000; s.queue = []; M.closeMonth();
  ok('si las ventas del año superan Bs 184.000, se avisa que el cambio de régimen rige desde la gestión siguiente y sigue en el RTS', !!s.rtsExcede && s.regimen === 'rts' && s.report.why.some(w => /gestión siguiente/.test(w)));
  M.newGame('delivery', {}); s = S(); s.queue = []; M.closeMonth(); const h1 = s.hist[1];
  ok('IUE: provisión = 25 % de la utilidad acumulada; queda como pasivo y no se paga dentro de la partida', near(h1.tax, .25 * h1.ebt, .01) && near(s.iueProv, h1.tax, .01) && h1.flujo.impuestos === 0);
  const fin = jugar('delivery');
  ok('al terminar los 12 meses, el IUE de la gestión queda pendiente (se paga hasta 120 días después del cierre)', near(fin.iueProv, Math.max(0, .25 * (fin.ebtAnio + fin.noDedAnio)), .01));
}

/* ---------- 5. Detalle contable: escenarios ---------- */
{
  const verif = (D, nombre) => D.cuadra && Math.abs(D.situacion.dif) < .01 && (!D.flujo || !D.cerrado || Math.abs(D.flujo.dif) < .01);
  // a. negocio sin ventas
  M.newGame('comida', {}); let s = S(); s.price *= 3; s.queue = []; M.closeMonth(); let D = M.detalleContable(s, 1);
  ok('escenario sin ventas: ventas 0, el resultado es la suma de los gastos y todo cuadra', s.hist[1].sales === 0 && D.ingresos[2].v === 0 && D.resumen.resultado < 0 && verif(D));
  // b. ventas normales
  M.newGame('comida', {}); s = S(); s.queue = []; M.closeMonth(); D = M.detalleContable(s, 1); const h = s.hist[1];
  ok('escenario con ventas normales: platos, precio efectivo y total coinciden con el registro del mes', D.ingresos[0].v === h.units && near(D.ingresos[1].v * h.units, h.sales, 1e-6) && D.ingresos[2].v === h.sales && verif(D));
  ok('cada línea de costos del detalle es la del registro del motor (ingredientes, mermas, envases, gastos, depreciación)', D.costos.find(x => /Ingredientes/.test(x.l)).v === h.cmv && D.costos.find(x => /Mermas/.test(x.l)).v === h.merma && D.costos.find(x => /Envases/.test(x.l)).v === h.otrosVar && D.costos.find(x => /Depreciación/.test(x.l)).v === h.dep);
  ok('el resultado neto del detalle es el resultado del estado de resultados', near(D.cascada[D.cascada.length - 1].v, h.profit, 1e-6));
  // c. pérdidas
  M.newGame('ecommerce', {}); s = S(); s.queue = []; M.apply(s, { price: .7 }); M.closeMonth(); D = M.detalleContable(s, 1); // precio 70 % más alto: casi nadie compra
  ok('escenario con pérdidas: resultado negativo, sin provisión de IUE y todo cuadra', D.resumen.resultado < 0 && s.hist[1].tax === 0 && verif(D));
  // d. personal contratado
  M.newGame('comida', {}); s = S(); usarDecision(s, 'contratar', 0); M.closeMonth(); D = M.detalleContable(s, 1);
  ok('escenario con personal contratado: sueldos, aportes y aguinaldo aparecen por separado y suman el gasto de personal', D.costos.find(x => /^Sueldos/.test(x.l)).v > 0 && near(D.costos.filter(x => /Sueldos|Aportes|Aguinaldo/.test(x.l)).reduce((a, x) => a + x.v, 0), s.hist[1].personal, 1e-6) && verif(D));
  // e. con inventario
  M.newGame('ecommerce', {}); s = S(); s.queue = []; M.closeMonth(); D = M.detalleContable(s, 1);
  ok('escenario con inventario: el inventario del detalle es el del balance', D.situacion.activo[1].v > 0 && near(D.situacion.activo[1].v, M.valorInv(s), 1e-6) && verif(D));
  // f. sin inventario
  M.newGame('delivery', {}); s = S(); s.queue = []; M.closeMonth(); D = M.detalleContable(s, 1);
  ok('escenario sin inventario (delivery): no hay costo de ventas ni inventario', !D.cascada.some(x => /Costo de ventas/.test(x.l)) && D.situacion.activo[1].v === 0 && verif(D));
  // g. con deuda
  M.newGame('delivery', {}); s = S(); usarDecision(s, 'prestamo', 1); M.closeMonth(); D = M.detalleContable(s, 1);
  ok('escenario con deuda: deuda en el pasivo, intereses y pago de capital en el flujo', D.situacion.pasivo[0].v > 0 && D.costos.find(x => /Intereses de la deuda/.test(x.l)).v > 0 && D.flujo.filas.some(x => /capital de la deuda/.test(x.l)) && verif(D));
  // h. con retiros
  M.newGame('comida', {}); s = S(); FP.retirar(s, 1000); s.queue = []; M.closeMonth(); D = M.detalleContable(s, 1);
  ok('escenario con retiros: el retiro baja la caja y el patrimonio, pero no es gasto', D.flujo.retiros === -1000 && D.situacion.patrimonio[2].v === -1000 && !D.costos.some(x => /[Rr]etiro/.test(x.l)) && verif(D));
  // i. impuestos pendientes / j. obligación pagada
  M.newGame('delivery', {}); s = S(); s.queue = []; M.closeMonth(); D = M.detalleContable(s, 1);
  ok('escenario con impuestos pendientes: el IUE provisionado aparece como saldo pendiente y en el pasivo', D.impuestos[0].pend > 0 && near(D.impuestos[0].pend, D.situacion.pasivo[2].v, 1e-9) && near(D.resumen.impPend, s.iueProv, 1e-9));
  M.newGame('comida', {}); s = S(); s.af.push({ n: 'equipo', costo: 9000, vida: 96, acum: 0, mes: 1 }); s.capital += 9000; for (let i = 0; i < 3; i++) { s.queue = []; M.closeMonth(); if (i < 2) M.nextMonth() } D = M.detalleContable(s, 3);
  ok('escenario con obligación pagada: el mes 3 paga Bs 47 del bimestre anterior y queda pendiente la mitad del nuevo', D.impuestos[0].pag === 47 && D.impuestos[0].pend === 23.5 && D.flujo.filas.some(x => /Impuestos pagados/.test(x.l) && x.v === -47) && verif(D));
  ok('régimen general: el detalle dice explícitamente que el IVA y el IT no se calculan', (() => { M.newGame('ecommerce', {}); const x = M.detalleContable(S()).impuestos; return x.some(i => /IVA/.test(i.n) && i.est === 'No modelado') && x.some(i => /IT/.test(i.n) && i.est === 'No modelado') })());
  // mes en curso: se actualiza después de una decisión, una compra o un retiro
  M.newGame('comida', {}); s = S(); const a = M.detalleContable(s); usarDecision(s, 'mkt1', 0); const b = M.detalleContable(s);
  ok('mes en curso: después de una decisión, el detalle muestra el gasto y la nueva proyección (igual a proj)', b.resumen.ventas === M.proj(s).sales && b.items.length === 1 && near(b.resumen.resultado, M.proj(s).profit, 1e-9) && a.items.length === 0, [b.resumen.ventas, M.proj(s).sales, b.items.length, a.items.length, b.resumen.resultado, M.proj(s).profit]);
  FP.retirar(s, 500); const c = M.detalleContable(s);
  ok('mes en curso: un retiro actualiza la caja y el patrimonio del detalle', near(c.situacion.activo[0].v, s.cash, 1e-9) && c.flujo.retiros === -500 && Math.abs(c.situacion.dif) < .01);
  // evolución
  s = jugar('ecommerce'); D = M.detalleContable(s, 12);
  ok('evolución mensual: 12 filas y cada una cumple ventas − costos − gastos = resultado antes de impuestos', D.evol.length === 12 && D.evol.every(x => near(x.ventas - x.costos - x.gastos - x.impuesto, x.resultado, .01)));
}

/* ---------- 6. Guardar y continuar ---------- */
{
  const restaurar = str => { const o = JSON.parse(str); o.queue = o.queue.map(x => x.ev ? { ...M.EV.find(e => e.id === x.id), ev: true } : M.D.find(d => d.id === x.id)); if (o.last) o.last.d = M.D.find(d => d.id === o.last.d.id) || M.EV.find(e => e.id === o.last.d.id); return M.migrarEstado(o) };
  const ser = s => JSON.stringify({ ...s, queue: s.queue.map(d => ({ id: d.id, ev: !!d.ev })), last: s.last ? { ...s.last, d: { id: s.last.d.id, ev: !!s.last.d.ev } } : null, report: s.report ? { ...s.report, p: null } : null });
  const avanzar = (s, n) => { let g = 0; while (s.phase !== 'end' && g++ < n) { if (s.phase === 'intro') M.openDecision(); else if (s.phase === 'dec') M.choose(1 % s.queue[s.qi].o.length); else if (s.phase === 'res') M.avanzar(); else if (s.phase === 'month') M.nextMonth() } };
  let iguales = true;
  for (const biz of BIZS) {
    semilla = 77; M.newGame(biz, {}); avanzar(S(), 30); const guardado = ser(S()), sem = semilla; avanzar(S(), 999); const a = S().hist.map(h => [h.sales, h.profit, h.cash, h.tax]);
    semilla = sem; M.s = restaurar(guardado); avanzar(S(), 999); const b = S().hist.map(h => [h.sales, h.profit, h.cash, h.tax]);
    if (JSON.stringify(a) !== JSON.stringify(b)) iguales = false;
  }
  ok('guardar a mitad de partida y continuar da exactamente los mismos resultados que jugar sin interrupción (3 modalidades)', iguales);
  // partida guardada con la V5.1 (sin los campos nuevos): se migra sin perder el balance
  M.newGame('comida', {}); const s = S(); avanzar(s, 12); const o = JSON.parse(ser(s)); o.resAcum += (o.aguiPorPagar || 0) + (o.rtsPorPagar || 0); // en la V5.1 no existían estas provisiones
  for (const k of ['rev', 'persO', 'tribO', 'aguiPorPagar', 'rtsPorPagar', 'rtsCuotaBim', 'noDedAnio', 'mesNoDed', 'mesFin', 'mesItems', 'ventasAnio', 'flujo']) delete o[k]; o.fixedO += 1200;
  const m = restaurar(JSON.stringify(o)); M.s = m;
  ok('una partida de la V5.1 se migra: el permiso municipal pasa a tasas con el mismo total y el balance cuadra', near(m.fixedO + m.tribO, s.fixedO + s.tribO, 1e-9) && Math.abs(M.balance(m).dif) < .01 && m.migrada === '5.1');
  avanzar(m, 999); ok('la partida migrada se puede terminar con el balance cuadrado', m.phase === 'end' && Math.abs(M.balance(m).dif) < .01);
}

console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`);
process.exit(fail ? 1 : 0);
