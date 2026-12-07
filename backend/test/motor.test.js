// Pruebas del motor V5 sin navegador: calendario de 12 meses, regla de demanda, inventario, contabilidad, impuestos,
// caso Fernando, indicadores por modalidad y guardado. Uso: node test/motor.test.js
const M = require('../../frontend/motor.js');
const FP = require('../../frontend/finanzas-personales.js');
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { cond ? pass++ : fail++; console.log((cond ? 'PASA  ' : 'FALLA ') + name + (!cond && extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); };
const near = (a, b, tol = .01) => Math.abs(a - b) <= tol;
let semilla = 2026; const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647; Math.random = azar;
const S = () => M.s;
// Juega una partida completa eligiendo con elegir(d) (por defecto, al azar). Devuelve el estado final.
function jugar(biz, elegir, alCerrar) {
  M.newGame(biz, {}); const s = S(); let g = 0;
  while (s.phase !== 'end' && g++ < 500) {
    if (s.phase === 'intro') M.openDecision();
    else if (s.phase === 'dec') { const d = s.queue[s.qi]; M.choose(elegir ? elegir(d, s) : Math.floor(Math.random() * d.o.length)) }
    else if (s.phase === 'res') { const antes = s.qi === s.queue.length - 1; M.avanzar(); if (antes && alCerrar) alCerrar(s) }
    else if (s.phase === 'month') M.nextMonth();
  }
  return s;
}
// Opción "no hacer nada" (sin efectos) cuando existe; si no, la de menos efectos.
const quieta = d => { let k = 0, min = 1e9; d.o.forEach((o, i) => { const n = Object.keys(o.e || {}).length + (o.alt ? 1 : 0) + (o.later ? 1 : 0); if (n < min) { min = n; k = i } }); return k };

/* ---------- 1. Calendario de 12 meses ---------- */
ok('el plan reparte 25 situaciones en 12 meses (3 en el mes 1, 2 en los demás)', M.PLAN.length === 12 && M.PLAN.reduce((a, b) => a + b, 0) === 25 && M.PLAN[0] === 3);
ok('hay 5 meses con evento (3, 5, 7, 9 y 11)', Object.keys(M.MES_EVENTO).join() === '3,5,7,9,11');
{
  let todo = true, eventos = true, repetidas = false, mal = [];
  for (const biz of ['delivery', 'ecommerce', 'comida']) for (let i = 0; i < 40; i++) {
    const s = jugar(biz); if (s.bankrupt) continue;
    const dec = s.log.filter(x => !x.yr), cierres = s.log.filter(x => x.yr);
    if (dec.length !== 25 || cierres.length !== 12 || dec.filter(x => x.ev).length !== 5) { todo = false; mal.push([biz, dec.length, cierres.length]) }
    for (const m of [3, 5, 7, 9, 11]) if (dec.filter(x => x.y === m && x.ev).length !== 1) eventos = false;
    const ids = dec.map(x => x.id); if (new Set(ids).size !== ids.length) repetidas = true;
  }
  ok('120 partidas: cada una tiene 25 situaciones (20 decisiones + 5 eventos) y 12 cierres de mes', todo, mal.slice(0, 3));
  ok('cada mes impar del 3 al 11 tiene exactamente un evento', eventos);
  ok('ninguna situación se repite dentro de una partida', !repetidas);
}
{
  const excl = M.BIZ.comida.excluir; let aparece = false;
  for (let i = 0; i < 80; i++) { const s = jugar('comida'); if (s.log.some(x => excl.includes(x.id))) aparece = true }
  ok('en Comida rápida nunca aparecen situaciones que no aplican a un carrito (' + excl.join(', ') + ')', !aparece);
}
{ // los efectos diferidos llegan 3 meses después
  M.newGame('comida', {}); const s = S(); s.later.push({ at: 4, e: { rep: 7 }, t: 'prueba', from: 'x' }); const r0 = s.rep;
  for (let m = 1; m <= 3; m++) { s.queue = []; s.qi = 0; M.closeMonth(); M.nextMonth() }
  ok('un efecto con y:1 programado para el mes 4 se aplica al empezar el mes 4 (no antes)', s.month === 4 && s.fired.includes('prueba'));
}
{ // flujos anuales convertidos a mensuales
  M.newGame('delivery', {}); const s = S(); s.debt = 120000; s.rate = .12; const p = M.proj(s);
  ok('intereses del mes = deuda × tasa anual ÷ 12 (sin recargo con deuda baja)', near(p.int, 120000 * .12 / 12, .5), p.int);
  ok('sueldos del mes = personal × sueldo anual ÷ 12', near(p.sueldos, s.emp * s.sal / 12, .01));
  s.queue = []; const d0 = s.debt; M.closeMonth();
  ok('amortización del mes = 20 % anual ÷ 12 de la deuda', near(d0 - s.debt, d0 * .2 / 12, .5));
}
{ // sin decisiones, 12 meses equivalen aproximadamente a un año del modelo anterior
  let tot = 0; for (let i = 0; i < 20; i++) { const s = jugar('ecommerce', quieta); tot += s.hist.slice(1).reduce((a, h) => a + h.sales, 0) / s.S0 }
  ok('jugando sin actuar, las ventas de 12 meses quedan cerca de las ventas anuales de referencia (±25%)', tot / 20 > .75 && tot / 20 < 1.25, +(tot / 20).toFixed(2));
}

/* ---------- 2. Precio y demanda ---------- */
// Excepción documentada en la matriz: la marca económica capta un segmento nuevo (componente de clientes que no viene del precio).
const SEGMENTO = ['segundaMarca'];
{
  M.newGame('comida', {}); const s = S(), eps = M.elasticidad(s);
  ok('al precio de referencia el factor de demanda es 1', near(M.factorDemanda(s), 1, 1e-9));
  ok('subir el precio 10% reduce los clientes en ε × 10% (regla lineal documentada)', near(M.factorDemanda(s, s.pref * 1.1), 1 - eps * .1, 1e-9), [eps]);
  ok('bajar el precio 10% aumenta los clientes en ε × 10%', near(M.factorDemanda(s, s.pref * .9), 1 + eps * .1, 1e-9));
  ok('el factor nunca es negativo ni mayor que 1,8', M.factorDemanda(s, s.pref * 5) === 0 && M.factorDemanda(s, 0) === 1.8);
  const satB = { ...s, sat: 80, rep: 80 };
  ok('con clientes más satisfechos la elasticidad es menor', M.elasticidad(satB) < eps);
  const p0 = M.proj(s); M.apply(s, { price: .08 }); const p1 = M.proj(s);
  ok('tras subir el precio 8%, los ingresos se calculan con el precio efectivo y las unidades vendidas', near(p1.sales, p1.units * s.price, 1e-6) && near(s.price, 15 * 1.08, 1e-9));
  ok('tras subir el precio 8%, se venden menos platos (la regla, no un % fijo de la decisión)', p1.units < p0.units && near(p1.units / p0.units, (1 - eps * .08), .02), [p1.units / p0.units, 1 - eps * .08]);
  const conPrecio = [...M.D, ...M.EV].flatMap(d => d.o.map(o => ({ d: d.id, o }))).filter(x => x.o.e && x.o.e.price && x.o.e.cust && x.o.e.cust * x.o.e.price < 0 && !SEGMENTO.includes(x.d));
  ok('ninguna opción combina un cambio de precio con el cambio de clientes contrario que antes era fijo (salvo el segmento nuevo documentado de segundaMarca)', conPrecio.length === 0, conPrecio.map(x => x.d));
  M.newGame('comida', { price: 18 }); const sp = S();
  ok('si el usuario empieza con otro precio, la demanda inicial se ajusta con la misma regla', near(M.proj(sp).cust / M.proj(sp).custB, M.factorDemanda(sp), 1e-9) && M.factorDemanda(sp) < 1);
  M.newGame('comida', {}); const sc = S(); M.apply(sc, { pref: -.05 });
  ok('si baja el precio de referencia del mercado (competidor), el mismo precio propio vende menos', M.factorDemanda(sc) < 1);
}

/* ---------- 3. Inventario ---------- */
{
  M.newGame('comida', {}); const s = S(), p = M.proj(s), inv = M.BIZ.comida.inventario;
  ok('comida: al empezar no hay inventario y la compra automática cubre la venta esperada + 5%', s.inv.u === 0 && near(p.compraU, p.vendible * (1 + inv.seguridad), 1));
  let identidad = true, malo = null;
  const s2 = jugar('comida', null, st => { const h = st.hist[st.hist.length - 1], prev = st.hist[st.hist.length - 2]; const inv0 = prev.inv || 0; if (!near(inv0 + h.compra - h.cmv - h.merma, h.inv, .01)) { identidad = false; malo = [inv0, h.compra, h.cmv, h.merma, h.inv] } });
  ok('en cada cierre: inventario inicial + compras − costo de lo vendido − mermas = inventario final', identidad, malo);
  M.newGame('comida', {}); const s3 = S(); s3.inv = { u: 100, c: 4 }; const pc = M.proj(s3, 0, 0);
  ok('costo promedio ponderado: sin compras, el costo de lo vendido usa el costo del inventario', near(pc.cmv, pc.units * 4, 1e-6) && pc.units === 100);
  M.newGame('comida', {}); const s4 = S(); s4.inv = { u: 100, c: 4 }; const pm = M.proj(s4, 0, 100);
  { const cc = s4.vc * inv.share, cuv = pm.cmv / pm.units; ok('comprar a otro precio mezcla costos: el costo unitario de lo vendido queda entre el viejo (4) y el nuevo (' + cc + ')', cuv > 4 && cuv < cc, cuv) }
  M.newGame('comida', {}); const s5 = S(); s5.cash = 150; const pf = M.proj(s5);
  ok('sin caja para reponer, se venden menos platos aunque haya clientes (faltan insumos)', pf.units < M.proj((M.newGame('comida', {}), S())).units && pf.faltaInsumos > 0);
  ok('lo vendido en una semana financia la compra de la siguiente (con poca caja igual se vende algo)', pf.units > 150 / (s5.vc * inv.share));
  M.newGame('comida', {}); const s6 = S(); s6.compraManual = 0; const pz = M.proj(s6);
  ok('el plan de compra manual se respeta (comprar 0 → 0 platos sin inventario previo)', pz.compraU === 0 && pz.units === 0);
  M.newGame('comida', {}); const s7 = S(); s7.compraManual = 900; const pq = M.proj(s7);
  ok('comprar de más genera mermas (ingredientes perecibles)', pq.merma > M.proj((M.newGame('comida', {}), S())).merma * 3);
  M.newGame('ecommerce', {}); const e8 = S(); e8.compraManual = 600; const pe = M.proj(e8);
  ok('en Venta de productos lo que sobra casi no se pierde (merma 1%)', pe.mermaU / Math.max(1, pe.mermaU + pe.stockFin) < .011);
  M.newGame('delivery', {});
  ok('Taxi y delivery no tiene inventario (es una plataforma de servicios)', S().inv === null && M.proj(S()).cmv === 0);
}

/* ---------- 4. Finanzas personales y caja del negocio ---------- */
{
  M.newGame('comida', {}); const s = S(), p0 = M.proj(s);
  FP.retirar(s, 1000); const p1 = M.proj(s);
  ok('un retiro baja la caja del negocio en el mismo monto', near(s.cash, 3000, 1e-9) && s.pf.saldo === 1000);
  ok('un retiro no es gasto: no aparece en los gastos del negocio', near(p1.fijos + p1.sueldos + p1.gastosDec, p0.fijos + p0.sueldos + p0.gastosDec, 1e-9));
  FP.gastar(s, 600, 'Alimentación');
  ok('un gasto personal sale del saldo personal y no de la caja', near(s.cash, 3000, 1e-9) && s.pf.saldo === 400);
  M.newGame('comida', {}); const sr = S(); FP.retirar(sr, 3900); const pr = M.proj(sr);
  ok('retirar casi toda la caja reduce la capacidad de reposición y las ventas del mes', pr.units < p0.units && pr.faltaInsumos > 0);
  const b = M.balance(sr);
  ok('el retiro baja el patrimonio y el balance sigue cuadrando', near(b.dif, 0, 1e-6) && near(b.patrimonio.retiros, -3900, 1e-9));
}

/* ---------- 5. Registro contable ---------- */
{
  const opcion = (id, k) => { const d = M.D.find(x => x.id === id); return d.o[k] };
  M.newGame('comida', {}); let s = S(); const c0 = s.cash, K = .2;
  M.apply(s, opcion('mkt1', 2).e, null, 'Referidos');
  ok('publicidad (referidos) = gasto del mes: baja la caja y entra al resultado del mes', near(c0 - s.cash, .01 * s.S * K, 1e-6) && near(s.mesGasto, .01 * s.S * K, 1e-6) && near(M.balance(s).dif, 0, 1e-6));
  s.queue = []; M.closeMonth(); const h = s.hist[s.hist.length - 1];
  ok('al cerrar el mes, ese gasto aparece en el estado de resultados', near(h.gastosDec, .01 * s.S0 * K, 1));
  M.newGame('comida', {}); s = S(); const af0 = M.afNeto(s);
  M.apply(s, opcion('inventario', 0).e, 'inversion', 'Ampliar el carrito');
  ok('ampliar el carrito = inversión: sube el activo fijo, no es gasto del mes', near(M.afNeto(s) - af0, .06 * s.S * K, 1e-6) && s.mesGasto === 0 && near(M.balance(s).dif, 0, 1e-6));
  ok('la depreciación mensual es costo ÷ vida útil (carrito 4.200 ÷ 96 + utensilios 800 ÷ 48 + inversión ÷ 96)', near(M.depMes(s), 4200 / 96 + 800 / 48 + .06 * s.S * K / 96, 1e-6));
  M.newGame('delivery', {}); s = S(); const d0 = s.debt, c1 = s.cash;
  M.apply(s, opcion('prestamo', 1).e, null, 'Préstamo');
  ok('préstamo como colchón = financiamiento: sube la caja y la deuda, no el resultado', near(s.cash - c1, s.debt - d0, 1e-6) && s.mesGasto === 0 && s.mesIng === 0);
  M.newGame('ecommerce', {}); s = S();
  M.apply(s, opcion('proveedor1', 0).e, 'anticipo', 'Anticipo');
  const ant = s.anticipo; s.queue = []; const p = M.proj(s); M.closeMonth();
  ok('pago anticipado al proveedor = activo (anticipo) que se consume con las compras siguientes', ant > 0 && near(s.anticipo, Math.max(0, ant - p.compra), 1e-6));
  M.newGame('delivery', {}); s = S(); s.own = .8; const c2 = s.cash;
  M.distribuir(s, 10000);
  ok('reparto de utilidades: la parte del dueño (80%) va a su dinero personal y la de los socios sale de la empresa', near(s.pf.recibido, 8000, .01) && near(s.distrib, 2000, .01) && near(c2 - s.cash, 10000, .01));
  ok('después del reparto, Activo = Pasivo + Patrimonio', near(M.balance(s).dif, 0, 1e-6));
  // identidad en partidas completas
  let maxDif = 0; for (const biz of ['delivery', 'ecommerce', 'comida']) for (let i = 0; i < 30; i++) {
    M.newGame(biz, {}); const st = S(); let g = 0;
    while (st.phase !== 'end' && g++ < 500) {
      if (st.phase === 'intro') { if (FP.maximoRetiro(st) > 2000) FP.retirar(st, 500); M.openDecision() } else if (st.phase === 'dec') M.choose(Math.floor(Math.random() * st.queue[st.qi].o.length)); else if (st.phase === 'res') M.avanzar(); else M.nextMonth();
      maxDif = Math.max(maxDif, Math.abs(M.balance(st).dif));
    }
  }
  ok('90 partidas al azar con retiros: después de cada paso, Activo = Pasivo + Patrimonio (diferencia < Bs 0,01)', maxDif < .01, maxDif);
}

/* ---------- 6. Impuestos ---------- */
{
  M.newGame('delivery', {}); const s = S(); s.queue = [];
  const c0 = s.cash; M.closeMonth(); const h1 = s.hist[1];
  ok('régimen general: el IUE del mes es el 25% de la utilidad antes de impuestos (provisión)', near(h1.tax, .25 * Math.max(0, h1.ebt), .01) && near(s.iueProv, h1.tax, .01));
  const pagado = h1.sales - h1.otrosVar - h1.rd - h1.sueldos - h1.cargas - h1.fijosOp - h1.trib - h1.int + h1.finIng;
  ok('la provisión del IUE (y la del aguinaldo) no salen de la caja: caja final − inicial = ventas − costos pagados', near(s.cash - c0, pagado, .01) && h1.tax > 0 && h1.aguinaldo > 0, [s.cash - c0, pagado, h1.tax]);
  M.nextMonth(); s.queue = []; s.mesGasto = h1.ebt * 3; M.closeMonth(); const h2 = s.hist[2];
  ok('si un mes tiene pérdida, la provisión acumulada baja (nunca es negativa)', h2.tax < 0 && s.iueProv >= 0);
  ok('tabla RTS (DS 3698): capital hasta Bs 12.000 no paga; 12.001–15.000 paga Bs 47; 37.001–60.000 paga Bs 350', M.cuotaRTS(12000) === 0 && M.cuotaRTS(13000) === 47 && M.cuotaRTS(50000) === 350);
  M.newGame('comida', {}); const f = S(); f.queue = []; M.closeMonth(); M.nextMonth(); f.queue = []; M.closeMonth();
  ok('el carrito (capital ≈ Bs 5.000, menos de Bs 12.000) queda fuera del RTS: no paga cuota', f.hist[1].tax === 0 && f.hist[2].tax === 0 && f.regimen === 'rts' && f.rtsPorPagar === 0);
  M.newGame('comida', {}); const g = S(); g.af.push({ n: 'equipo', costo: 9000, vida: 96, acum: 0, mes: 1 }); g.queue = []; M.closeMonth(); M.nextMonth(); g.queue = []; M.closeMonth();
  ok('capital entre Bs 12.001 y 15.000 (categoría 1): se reconoce la mitad de Bs 47 cada mes y queda como deuda tributaria', g.hist[1].tax === 23.5 && g.hist[2].tax === 23.5 && g.rtsPorPagar === 47 && g.hist[1].rts.cat === 1, [g.hist[1].tax, g.hist[2].tax, g.rtsPorPagar]);
  const c3 = g.cash; M.nextMonth(); g.queue = []; M.closeMonth(); const h3 = g.hist[3];
  ok('al cerrar el primer mes del bimestre siguiente se pagan los Bs 47: baja la caja y se cancela la deuda, sin volver a registrar el gasto', h3.pagoRTS === 47 && h3.tax === 23.5 && g.rtsPorPagar === 23.5 && near(h3.flujo.impuestos, -47, 1e-9), [h3.pagoRTS, h3.tax, g.rtsPorPagar]);
}

/* ---------- 7. Comida rápida: pequeño emprendimiento (parámetros corregidos en la V5.1) ---------- */
{
  M.newGame('comida', {}); const s = S(), p = M.proj(s), b = M.BIZ.comida, inv = b.inventario;
  ok('el negocio empieza atendido solo por su dueño: 1 persona y sin sueldos', s.emp === 1 && p.sueldos === 0 && b.duenoTrabaja);
  ok('partidas nuevas sin el nombre del personaje de referencia (nombre y dueño neutrales)', s.name === 'Mi carrito de comida' && s.director === 'Tú' && !/Fernando/.test(JSON.stringify(b)));
  ok('ventas del primer mes = platos × Bs 15 (≈ Bs 8.000)', near(p.sales, p.units * 15, 1e-6) && Math.abs(p.sales - 8000) / 8000 < .05, Math.round(p.sales));
  ok('ingredientes: Bs 5,10 por plato y se compran según lo que se espera vender (+5%)', near(s.vc * inv.share, 5.1, 1e-9) && near(p.cmv, p.units * 5.1, 1e-6) && near(p.compraU, p.vendible * 1.05, 1));
  ok('envases: Bs 0,60 por plato vendido (costo variable, no inventariado)', near(p.otrosVar, p.units * .6, 1e-6));
  ok('gastos operativos de un carrito: Bs 650 al mes (sin alquiler), de los cuales Bs 100 son la tasa municipal', near(p.fijos + p.trib, 650, 1e-9) && near(p.trib, 100, 1e-9));
  ok('sin costo de innovación al nivel inicial (solo la innovación que se agregue cuesta)', p.rd === 0 && (M.apply(s, { inno: 10 }), M.proj(s).rd > 0));
  M.newGame('comida', {}); const s2 = S(), p2 = M.proj(s2);
  ok('inversión inicial Bs 5.000 (carrito 4.200 a 8 años + utensilios 800 a 4 años): depreciación ≈ Bs 60 al mes', near(M.afNeto(s2), 5000, 1e-9) && near(p2.dep, 4200 / 96 + 800 / 48, 1e-6));
  ok('resultado del primer mes = ventas − ingredientes − mermas − envases − gastos − depreciación (≈ Bs 4.200, sin impuesto RTS)', near(p2.profit, p2.sales - p2.cmv - p2.merma - p2.otrosVar - p2.fijos - p2.trib - p2.dep, 1e-6) && p2.tax === 0 && p2.profit > 3800 && p2.profit < 4600, Math.round(p2.profit));
  ok('con la caja inicial alcanza para comprar los ingredientes de todo el mes sin faltantes', p2.faltaInsumos === 0 && p2.compra < s2.cash);
  ok('cada parámetro inicial de las tres modalidades está documentado como supuesto', ['delivery', 'ecommerce', 'comida'].every(k => M.BIZ[k].supuestos.length >= 6) && b.supuestos.some(x => /Supuesto del simulador/.test(x[2])));
  M.apply(s2, { emp: 2 }); const p3 = M.proj(s2);
  ok('si contrata ayuda (20% de jornada) paga solo ese sueldo (salario mínimo 2026), más aportes patronales 17,21 % y aguinaldo', near(p3.sueldos, .2 * 3300, 1e-6) && near(p3.cargas, .2 * 3300 * .1721, 1e-6) && near(p3.aguinaldo, .2 * 3300 / 12, 1e-6));
  // el negocio no está garantizado: sin vender bien o con malas decisiones puede perder
  M.newGame('comida', {}); const s4 = S(); const base4 = M.proj(s4).profit; M.apply(s4, { price: .5 }); const p4 = M.proj(s4);
  ok('una mala decisión tiene consecuencias: subir el precio 50% deja el resultado del mes en menos de un tercio', p4.profit < base4 / 3, [Math.round(base4), Math.round(p4.profit)]);
  M.newGame('comida', {}); const s5 = S(); M.apply(s5, { price: .7 });
  ok('con un precio 70% más alto casi nadie compra y el mes da pérdida', M.proj(s5).profit < 0, Math.round(M.proj(s5).profit));
  { // dueño que se lleva toda la caja al empezar cada mes: no puede reponer ingredientes
    M.newGame('comida', {}); const st = S(); let g = 0, falto = 0;
    while (st.phase !== 'end' && g++ < 500) { if (st.phase === 'intro') { const mx = FP.maximoRetiro(st); if (mx > 0) FP.retirar(st, mx); M.openDecision() } else if (st.phase === 'dec') M.choose(quieta(st.queue[st.qi])); else if (st.phase === 'res') { const c = st.qi === st.queue.length - 1; M.avanzar(); if (c && st.report.p.faltaInsumos > 0) falto++ } else M.nextMonth() }
    const ventas = st.hist.slice(1).reduce((a, h) => a + h.sales, 0);
    ok(`retirar toda la caja cada mes deja sin insumos (${falto} meses con faltantes) y baja las ventas del año`, falto >= 6 && ventas < st.S0 * .9, [falto, Math.round(ventas), Math.round(st.S0)]);
  }
  let quiebras = 0, n = 0, positivos = 0; for (let i = 0; i < 60; i++) { const st = jugar('comida'); n++; if (st.bankrupt) quiebras++; if (st.hist.slice(1).reduce((a, h) => a + h.profit, 0) > 0) positivos++ }
  ok(`60 partidas al azar: el emprendimiento puede ganar o perder (${positivos} con resultado anual positivo, ${quiebras} quiebras)`, positivos > 0 && positivos <= n);
}

/* ---------- 8. Indicadores por modalidad ---------- */
{
  M.newGame('comida', {}); let I = M.indicadores(S()); const k = I.map(x => x.k);
  ok('comida muestra comensales atendidos, precio por plato, ventas, costo de ingredientes, otros gastos, resultado, caja, finanzas personales y reposición',
    ['units', 'price', 'sales', 'cmv', 'op', 'res', 'cash', 'pf', 'repo'].every(x => k.includes(x)));
  const p = M.proj(S());
  ok('el precio promedio por plato = ventas ÷ platos vendidos', near(I.find(x => x.k === 'price').v, p.sales / p.units, 1e-9));
  ok('cada indicador declara su fórmula', I.every(x => x.f && x.f.length > 5));
  M.newGame('delivery', {}); I = M.indicadores(S());
  ok('taxi y delivery muestra pedidos, comisión por pedido, ingresos, costos, capacidad, resultado y caja', ['units', 'price', 'sales', 'var', 'fix', 'capu', 'res', 'cash'].every(x => I.some(y => y.k === x)));
  ok('los conductores activos se declaran como pendientes (el motor no los calcula)', M.PENDIENTES.delivery.length === 1 && !I.some(x => /conductores activos/i.test(x.l)));
  M.newGame('ecommerce', {}); I = M.indicadores(S());
  ok('venta de productos muestra unidades, precio, costo de compra, ingresos, inventario, resultado y efectivo para reposición', ['units', 'price', 'cmv', 'sales', 'stock', 'res', 'repo'].every(x => I.some(y => y.k === x)));
}

/* ---------- 9. Guardar y continuar ---------- */
{
  // Igual que la página: se guarda el estado como JSON (situaciones por id) y se reconstruye.
  const guardar = s => JSON.stringify({ ...s, queue: s.queue.map(d => ({ id: d.id, ev: !!d.ev })), last: s.last ? { ...s.last, d: { id: s.last.d.id, ev: !!s.last.d.ev } } : null, report: s.report ? { ...s.report, p: null } : null });
  const cargar = t => { const o = JSON.parse(t), f = x => x.ev ? { ...M.EV.find(e => e.id === x.id), ev: true } : M.D.find(d => d.id === x.id); o.queue = o.queue.map(f); if (o.last) o.last.d = f(o.last.d); FP.asegurar(o); return o };
  const correr = (cortar) => {
    semilla = 777; M.newGame('comida', {}); let s = S(), g = 0, cortado = false;
    while (s.phase !== 'end' && g++ < 500) {
      if (cortar && !cortado && s.month === 6 && s.phase === 'intro') { const t = guardar(s); M.s = cargar(t); s = S(); cortado = true }
      if (s.phase === 'intro') M.openDecision(); else if (s.phase === 'dec') M.choose(Math.floor(Math.random() * s.queue[s.qi].o.length)); else if (s.phase === 'res') M.avanzar(); else M.nextMonth();
    }
    return { cash: s.cash.toFixed(6), res: s.resAcum.toFixed(6), inv: (s.inv.u * s.inv.c).toFixed(6), fin: M.ending()[1] };
  };
  const a = correr(false), b = correr(true);
  ok('guardar en el mes 6 y continuar da exactamente el mismo resultado que jugar sin interrupción', JSON.stringify(a) === JSON.stringify(b), [a, b]);
}
console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`);
process.exit(fail ? 1 : 0);
