// Auditoría de coherencia del negocio propio con configuraciones al azar: recetas, inventario, compras, pérdidas
// y resultados financieros se recalculan de forma independiente y se comparan con lo que registra el motor.
// Uso: node test/propio-coherencia.test.js [número de negocios, por defecto 150]
const M = require('../../frontend/motor.js');
const NP = require('../../frontend/negocio-propio.js');
const FP = require('../../frontend/finanzas-personales.js');
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { cond ? pass++ : fail++; console.log((cond ? 'PASA  ' : 'FALLA ') + name + (!cond && extra !== undefined ? '  → ' + JSON.stringify(extra).slice(0, 500) : '')); };
let semilla = 31337; const rnd = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647; Math.random = rnd;
const R = (a, b) => a + rnd() * (b - a), I = (a, b) => Math.floor(R(a, b + 1)), pick = a => a[I(0, a.length - 1)];
const N = +process.argv[2] || 150;

// Configuración válida al azar: 2-9 insumos, 1-7 platos con recetas al azar, personal y gastos al azar.
function azar() {
  const nI = I(2, 9), ins = Array.from({ length: nI }, (_, i) => ({ id: 'i' + i, n: 'Insumo ' + i, unidad: pick(['kg', 'unidad', 'litro']), costo: +R(.2, 60).toFixed(2), cantidad: +R(0, 80).toFixed(2), perecible: rnd() < .6, proveedor: '' }));
  const nP = I(1, 7); let resto = 100;
  const menu = Array.from({ length: nP }, (_, i) => {
    const rec = []; const usados = new Set(); for (let k = 0; k < I(1, Math.min(4, nI)); k++) { const j = I(0, nI - 1); if (usados.has(j)) continue; usados.add(j); rec.push({ ins: 'i' + j, q: +R(.01, 1.5).toFixed(3) }) }
    const costo = rec.reduce((a, r) => a + r.q * ins[+r.ins.slice(1)].costo, 0), mix = i === nP - 1 ? resto : Math.max(1, Math.round(resto / (nP - i) * R(.5, 1.4)));
    resto -= mix; return { id: 'p' + i, n: 'Plato ' + i, cat: '', desc: '', precio: +(costo * R(1.3, 3.5) + R(0, 5)).toFixed(1) || 1, otros: rnd() < .3 ? +R(0, 2).toFixed(2) : 0, mix, prep: +R(1, 15).toFixed(1), receta: rec };
  });
  if (menu.some(p => p.mix <= 0)) return azar();
  const puestos = Array.from({ length: I(0, 3) }, (_, i) => { const j = pick([1, .75, .5, .25]); return { id: 'e' + i, n: 'Puesto ' + i, cantidad: I(1, 2), jornada: j, sueldo: Math.ceil(M.SMN * j * R(1, 1.6)) } });
  const capital = Math.round(R(8000, 120000)), equipos = Math.round(capital * R(.1, .45)), acond = Math.round(capital * R(0, .2));
  const gastos = {}; NP.GASTOS.forEach(([k]) => gastos[k] = Math.round(R(0, k === 'alquiler' ? 4000 : 400))); gastos.patente = Math.round(R(0, 1500));
  const escenario = pick(Object.keys(NP.ESCENARIOS));
  return { v: 1, identidad: { empresa: 'Azar', dueno: '', tipo: pick(Object.keys(NP.TIPOS)), descripcion: '', zona: '', emblema: 'plato', color: 'coral' }, escenario, esc: { platosDia: I(10, 150), rep: I(20, 80), sat: I(20, 80), deuda: Math.round(R(0, capital * .5)) },
    presupuesto: { capital, equipos, acondicionamiento: acond, reserva: 0, prestamo: rnd() < .4 ? Math.round(capital * R(.1, 1)) : 0 }, compra: pick(['semanal', 'quincenal', 'mensual']), insumos: ins, menu,
    personal: { duenoTrabaja: puestos.length === 0 || rnd() < .7, capLocal: I(30, 400), horario: '', puestos }, gastos };
}

const err = { costo: 0, precio: 0, porciones: 0, caja0: 0, receta: 0, ventas: 0, cmv: 0, cmvIns: 0, compra: 0, merma: 0, invValor: 0, invQ: 0, sinInv: 0, resultado: 0, balance: 0, flujo: 0, detalle: 0, nan: 0, negativos: 0, cent: 0 };
const peor = {}; const nota = (k, v, x) => { if (!(v <= (peor[k] || 0))) peor[k] = v; if (x) err[k]++ };
let negocios = 0, meses = 0, invalidas = 0, quiebras = 0;
while (negocios < N) {
  const cfg = azar(), c = NP.calcular(cfg); if (!c.ok) { invalidas++; continue }
  negocios++;
  // 1. costeo independiente
  const idx = Object.fromEntries(cfg.insumos.map((x, i) => [x.id, i])), mixT = cfg.menu.reduce((a, p) => a + p.mix, 0);
  cfg.menu.forEach((p, i) => { const costo = p.receta.reduce((a, r) => a + r.q * cfg.insumos[idx[r.ins]].costo, 0) + p.otros, d = Math.abs(costo - c.productos[i].costo); nota('costo', d, d > 1e-9) });
  const precio = cfg.menu.reduce((a, p) => a + p.mix / mixT * p.precio, 0); nota('precio', Math.abs(precio - c.precio), Math.abs(precio - c.precio) > 1e-9);
  const need = cfg.insumos.map(x => cfg.menu.reduce((a, p) => a + p.mix / mixT * p.receta.filter(r => r.ins === x.id).reduce((b, r) => b + r.q, 0), 0));
  const porc = Math.floor(Math.min(...cfg.insumos.map((x, i) => need[i] > 0 ? x.cantidad / need[i] : Infinity)) + 1e-9);
  nota('porciones', Math.abs(porc - c.porciones), porc !== c.porciones);
  const inv0 = Math.round(porc * need.reduce((a, q, i) => a + q * cfg.insumos[i].costo, 0) * 100) / 100, caja0 = Math.round((cfg.presupuesto.capital + cfg.presupuesto.prestamo - cfg.presupuesto.equipos - cfg.presupuesto.acondicionamiento - inv0) * 100) / 100;
  nota('caja0', Math.abs(caja0 - c.caja0), Math.abs(caja0 - c.caja0) > .005);
  if (Math.abs(c.caja0 * 100 - Math.round(c.caja0 * 100)) > 1e-6 || Math.abs(c.invCosto * 100 - Math.round(c.invCosto * 100)) > 1e-6) err.cent++;
  // 2. partida de 12 meses: la mitad con decisiones «quietas» (sin cambiar costos) para poder comparar con los costos de compra
  const quieta = negocios % 2 === 0, s = NP.iniciar(cfg); FP.asegurar(s); let g = 0, invAnt = M.valorInv(s);
  const quietaK = d => { let k = 0, min = 1e9; d.o.forEach((o, i) => { const n = Object.keys(o.e || {}).length + (o.alt ? 1 : 0) + (o.later ? 1 : 0) + (o.f ? 1 : 0); if (n < min) { min = n; k = i } }); return k };
  while (s.phase !== 'end' && g++ < 600) {
    if (s.phase === 'intro') { invAnt = M.valorInv(s); M.openDecision() }
    else if (s.phase === 'dec') { const d = s.queue[s.qi]; M.choose(quieta ? quietaK(d) : I(0, d.o.length - 1)) }
    else if (s.phase === 'res') M.avanzar();
    else if (s.phase === 'month') {
      const h = s.hist[s.hist.length - 1], prev = s.hist[s.hist.length - 2]; meses++;
      if ([h.sales, h.profit, h.cmv, h.compra, h.merma, s.cash, h.invU].some(v => !isFinite(v))) err.nan++;
      if (h.invU < -1e-9 || h.units < -1e-9 || h.compra < -1e-9) err.negativos++;
      // ventas = platos × precio
      nota('ventas', Math.abs(h.sales - h.units * h.price), Math.abs(h.sales - h.units * h.price) > 1e-6 * Math.max(1, h.sales));
      // receta: consumo de cada insumo = Σ platos de cada plato × cantidad en su receta
      const platos = NP.menuMes(s, h).map(x => x.platos);
      NP.insumosMes(s, h).forEach(x => { const i = cfg.insumos.findIndex(z => z.n === x.n), dir = cfg.menu.reduce((a, p, k) => a + platos[k] * p.receta.filter(r => r.ins === cfg.insumos[i].id).reduce((b, r) => b + r.q, 0), 0), d = Math.abs(dir - x.consumido); nota('receta', d, d > 1e-6 * Math.max(1, dir));
        const dq = Math.abs(x.inicial + x.comprado - x.consumido - x.perdido - x.final); nota('invQ', dq, dq > 1e-6 * Math.max(1, x.inicial + x.comprado)) });
      // inventario en dinero: inicial + compras − costo de lo vendido − mermas − vencidos = final
      const venc = (h.items || []).filter(it => it.l === 'Ingredientes vencidos').reduce((a, it) => a - it.v, 0);
      const dv = Math.abs(invAnt + h.compra - h.cmv - h.merma - venc - h.inv); nota('invValor', dv, dv > .01);
      // no se vende sin inventario
      if (h.units > h.porc.ini + h.porc.compradas - h.porc.venc + 1e-6) err.sinInv++;
      // costo de lo vendido frente a los costos de compra de la receta (solo si no cambiaron los costos: decisiones quietas y sin eventos de costo)
      if (quieta && Math.abs(s.vc / c.vc - 1) < 1e-12) { const dir = cfg.insumos.reduce((a, x, i) => a + h.units * need[i] * x.costo, 0), d = Math.abs(dir - h.cmv); nota('cmvIns', d, d > .01 + 1e-9 * dir) }
      // resultado: estado de resultados reconstruido con las partidas registradas
      const ebt = h.sales - h.cmv - h.merma - h.otrosVar - h.fijos - h.dep - h.int - h.comision + h.finIng + h.otrosIng - h.gastosDec, dr = Math.abs(ebt - h.ebt); nota('resultado', dr, dr > .01);
      const dp = Math.abs(h.ebt - h.tax - h.profit); if (dp > .01) err.resultado++;
      nota('balance', Math.abs(h.bal.A - h.bal.P - h.bal.PN), Math.abs(h.bal.A - h.bal.P - h.bal.PN) > .01);
      nota('flujo', Math.abs(h.flujo.dif), Math.abs(h.flujo.dif) > .01);
      const D = M.detalleContable(s, h.m); if (!D.cuadra) err.detalle++;
      invAnt = h.inv; M.nextMonth();
    }
  }
  if (s.bankrupt) quiebras++;
}
console.log(`Negocios al azar válidos: ${negocios} (descartadas ${invalidas} configuraciones inválidas por el asistente) · meses cerrados: ${meses} · quiebras: ${quiebras}`);
console.log('Peores diferencias:', JSON.stringify(Object.fromEntries(Object.entries(peor).map(([k, v]) => [k, +v.toExponential(2)]))));
ok('costo de cada plato = Σ cantidad × costo de compra + otros costos', err.costo === 0, err.costo);
ok('precio promedio = Σ participación × precio', err.precio === 0, err.precio);
ok('porciones iniciales = mínimo de (cantidad ÷ consumo por plato promedio)', err.porciones === 0, err.porciones);
ok('caja inicial = capital + préstamo − equipos − acondicionamiento − inventario comprado', err.caja0 === 0, err.caja0);
ok('caja e inventario iniciales redondeados al centavo', err.cent === 0, err.cent);
ok('ventas del mes = platos vendidos × precio', err.ventas === 0, err.ventas);
ok('consumo de cada insumo = Σ platos de cada plato × su receta', err.receta === 0, err.receta);
ok('cantidades: inicial + comprado − usado − perdido = final (cada insumo, cada mes)', err.invQ === 0, err.invQ);
ok('dinero: inventario inicial + compras − costo de lo vendido − mermas − vencidos = inventario final', err.invValor === 0, err.invValor);
ok('nunca se venden más platos que las porciones disponibles', err.sinInv === 0, err.sinInv);
ok('sin cambios de costo, el costo de lo vendido = platos × receta × costo de compra', err.cmvIns === 0, err.cmvIns);
ok('resultado antes de impuestos = ventas − todos los costos y gastos registrados; resultado = antes de impuestos − impuesto', err.resultado === 0, err.resultado);
ok('Activo = Pasivo + Patrimonio en todos los cierres', err.balance === 0, err.balance);
ok('caja inicial + movimientos − retiros = caja final en todos los meses', err.flujo === 0, err.flujo);
ok('el detalle contable coincide con el registro del motor en todos los meses', err.detalle === 0, err.detalle);
ok('sin valores no numéricos ni cantidades negativas', err.nan === 0 && err.negativos === 0, { nan: err.nan, neg: err.negativos });
console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`);
process.exit(fail ? 1 : 0);
