// Pruebas de «Crea tu propio negocio»: configuración, costeo, insumos, presupuesto, escenarios, eventos,
// 12 meses con el motor real y guardado/recuperación. Uso: node test/propio.test.js
const M = require('../../frontend/motor.js');
const NP = require('../../frontend/negocio-propio.js');
const FP = require('../../frontend/finanzas-personales.js');
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { cond ? pass++ : fail++; console.log((cond ? 'PASA  ' : 'FALLA ') + name + (!cond && extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); };
const near = (a, b, tol = .01) => Math.abs(a - b) <= tol;
let semilla = 7171; const rnd = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647; Math.random = rnd;
const clon = o => JSON.parse(JSON.stringify(o));
const cfg0 = () => NP.ejemplo();
const errDe = (c, txt) => c.errores.some(e => e.t.includes(txt));

/* 1. Costeo de cada plato desde su receta (ejemplo: hamburguesería con sus insumos sugeridos) */
{
  const cfg = cfg0(), c = NP.calcular(cfg), cl = c.productos[0], I = Object.fromEntries(cfg.insumos.map(x => [x.id, x.costo]));
  // Hamburguesa clásica: pan 1 × 1,2 + carne 0,12 kg × 52 + lechuga 0,05 × 3 + tomate 0,04 × 9 + cebolla 0,02 × 6 + salsas 0,02 × 22 + papa 0,2 × 5 + aceite 0,03 × 15 + envase 1 × 0,8
  const esperado = 1 * 1.2 + .12 * 52 + .05 * 3 + .04 * 9 + .02 * 6 + .02 * 22 + .2 * 5 + .03 * 15 + 1 * .8;
  ok('el costo de un plato es la suma de sus ingredientes por su precio de compra (clásica = Bs ' + esperado.toFixed(2) + ')', cl.n === 'Hamburguesa clásica' && near(cl.costo, esperado, 1e-9), { costo: cl.costo, esperado });
  ok('cada fila de la receta muestra cantidad × precio = costo utilizado', cl.filas.every(f => !f.falta && near(f.costo, f.q * I[f.ins], 1e-12)) && near(cl.filas.reduce((a, f) => a + f.costo, 0), cl.costo, 1e-9));
  ok('ganancia por unidad = precio − costo; margen sobre ventas = ganancia ÷ precio', near(cl.margen, 20 - esperado, 1e-9) && near(cl.mc, (20 - esperado) / 20, 1e-12));
  const pp = c.productos.reduce((a, p) => a + p.w * p.precio, 0), pv = c.productos.reduce((a, p) => a + p.w * p.costo, 0);
  ok('precio y costo promedio ponderados por la participación en las ventas', near(c.precio, pp, 1e-9) && near(c.vc, pv, 1e-9) && near(c.precio, .35 * 20 + .25 * 23 + .2 * 32 + .2 * 30, 1e-9), { precio: c.precio });
  ok('la configuración de ejemplo es válida', c.ok, c.errores);
}
/* 1b. El ejemplo del docente: Bs 2 + Bs 5 + Bs 1,50 + Bs 1,50 = Bs 10; precio Bs 18 → ganancia Bs 8 y margen 44,44 % */
{
  const cfg = NP.vacio(); cfg.identidad.empresa = 'Prueba'; cfg.insumos = [['pan', 'Pan', 'unidad', 2], ['carne', 'Carne (porción)', 'porción', 5], ['queso', 'Queso (porción)', 'porción', 1.5], ['veg', 'Vegetales y salsas (porción)', 'porción', 1.5]].map(([id, n, unidad, costo]) => ({ id, n, unidad, costo, cantidad: 50, perecible: true }));
  cfg.menu = [{ id: 'h', n: 'Hamburguesa clásica', precio: 18, mix: 100, prep: 5, otros: 0, receta: ['pan', 'carne', 'queso', 'veg'].map(ins => ({ ins, q: 1 })) }];
  let k = NP.calcular(cfg).productos[0];
  ok('costo de preparación = Bs 10, ganancia estimada = Bs 8, margen sobre ventas = 44,44 %', near(k.costo, 10, 1e-12) && near(k.margen, 8, 1e-12) && (k.mc * 100).toFixed(2) === '44.44', { costo: k.costo, margen: k.margen, mc: k.mc });
  cfg.insumos[1].costo = 6; k = NP.calcular(cfg).productos[0];
  ok('si sube el precio de un insumo (carne Bs 5 → Bs 6), sube el costo del plato (Bs 11) y baja su margen (38,89 %)', near(k.costo, 11, 1e-12) && near(k.margen, 7, 1e-12) && (k.mc * 100).toFixed(2) === '38.89');
  cfg.menu[0].precio = 20; k = NP.calcular(cfg).productos[0];
  ok('si cambia el precio de venta (Bs 20), se recalculan la ganancia (Bs 9) y el margen (45 %)', near(k.margen, 9, 1e-12) && near(k.mc, .45, 1e-12));
  cfg.menu.push({ id: 'h2', n: 'Doble', precio: 30, mix: 0, prep: 6, otros: 0, receta: [{ ins: 'carne', q: 2 }, { ins: 'pan', q: 1 }] });
  const c2 = NP.calcular(cfg); ok('el cambio de precio del insumo afecta a todos los platos que lo usan', near(c2.productos[1].costo, 2 * 6 + 2, 1e-12));
}
/* 2. Agregar, editar y eliminar platos */
{
  const cfg = cfg0(); cfg.menu.push({ id: 'pX', n: 'Papas especiales', cat: 'Plato principal', precio: 15, otros: .5, mix: 0, prep: 5, receta: [{ ins: 'papa', q: .3 }, { ins: 'aceite', q: .04 }, { ins: 'envase', q: 1 }] });
  let c = NP.calcular(cfg); ok('un plato nuevo con 0 % de participación es válido y avisa que no se venderá', c.ok && c.productos.length === 5 && c.avisos.some(a => a.t.includes('0 % de participación')));
  cfg.menu[4].mix = 10; cfg.menu[0].mix = 25; c = NP.calcular(cfg);
  ok('al darle participación, el plato nuevo entra en el precio promedio', c.ok && near(c.precio, .25 * 20 + .25 * 23 + .2 * 32 + .2 * 30 + .1 * 15, 1e-9), c.errores);
  ok('los «otros costos directos» del plato suman al costo pero no entran al inventario', near(c.productos[4].costo - c.productos[4].costoIng, .5, 1e-9) && c.share < 1);
  cfg.menu[0].precio = 25; c = NP.calcular(cfg); ok('editar el precio de un plato cambia su margen', near(c.productos[0].margen, 25 - c.productos[0].costo, 1e-9));
  cfg.menu.splice(4, 1); cfg.menu[0].mix = 35; cfg.menu[0].precio = 20; c = NP.calcular(cfg);
  ok('eliminar el plato devuelve el menú a su estado anterior', near(c.precio, NP.calcular(cfg0()).precio, 1e-9));
  const sinMix = cfg0(); sinMix.menu[0].mix = 50; ok('la participación debe sumar 100 %', errDe(NP.calcular(sinMix), 'sumar 100'));
  const sinRec = cfg0(); sinRec.menu[1].receta = []; ok('un plato sin receta no se puede vender (error)', errDe(NP.calcular(sinRec), 'no tiene ingredientes'));
  const perd = cfg0(); perd.menu[3].precio = 4; ok('un plato que cuesta más de lo que se cobra genera advertencia', NP.calcular(perd).avisos.some(a => a.t.includes('pérdida')));
  const cero = cfg0(); cero.menu[0].precio = 0; ok('un plato con precio cero no es válido', errDe(NP.calcular(cero), 'precio de venta'));
  const inex = cfg0(); inex.menu[0].receta.push({ ins: 'no-existe', q: 1 }); const ci = NP.calcular(inex);
  ok('una receta que usa un insumo inexistente no se acepta: indica qué plato tiene el ingrediente faltante', errDe(ci, 'Hamburguesa clásica') && errDe(ci, 'no está en tus insumos') && ci.productos[0].filas.some(f => f.falta) && near(ci.productos[0].costo, NP.calcular(cfg0()).productos[0].costo, 1e-12));
}
/* 3. Inventario: porciones balanceadas, insumo que limita y sobrantes */
{
  const c = NP.calcular(cfg0());
  const porc = c.ins.map((x, i) => c.usados[i] ? x.cantidad / c.need[i] : Infinity), min = Math.floor(Math.min(...porc));
  ok('el inventario inicial alcanza para las porciones del insumo que más limita', c.porciones === min && c.limita && porc[c.ins.indexOf(c.ins.find(x => x.n === c.limita.n))] === Math.min(...porc), { porc: c.porciones, min });
  ok('solo se compra lo que se usa en platos completos (valor = porciones × costo por porción)', near(c.invCosto, Math.round(c.porciones * c.cc * 100) / 100) && c.invCosto < c.invPedido);
  ok('lo que no se compra queda informado como sobrante', c.sobrante.length > 0 && near(c.sobrante.reduce((a, o) => a + o.costo, 0), c.invPedido - c.invCosto, .1));
  const cfg = cfg0(); cfg.insumos.push({ id: 'iZ', n: 'Mostaza', unidad: 'kg', costo: 20, cantidad: 2, perecible: false });
  const c2 = NP.calcular(cfg); ok('un insumo que no está en ninguna receta no se compra y se avisa', c2.avisos.some(a => a.t.includes('Mostaza')) && near(c2.invCosto, c.invCosto));
}
/* 4. Presupuesto: no se puede gastar más de lo disponible */
{
  const c = NP.calcular(cfg0());
  ok('caja inicial = capital + préstamo − equipos − acondicionamiento − inventario', near(c.caja0, 30000 - 12000 - 5000 - c.invCosto, .005), c.caja0);
  const a = cfg0(); a.presupuesto.equipos = 30000; ok('gastos iniciales mayores al dinero disponible: error claro', errDe(NP.calcular(a), 'superan el dinero disponible'));
  const b = cfg0(); b.presupuesto.reserva = 50000; ok('reserva mayor que la caja restante: error', errDe(NP.calcular(b), 'reserva'));
  const p = cfg0(); p.presupuesto.equipos = 30000; p.presupuesto.prestamo = 20000; ok('con un préstamo el mismo presupuesto sí alcanza', NP.calcular(p).ok, NP.calcular(p).errores);
  const g = cfg0(); g.presupuesto.prestamo = 200000; ok('un préstamo mayor al triple del capital no se acepta', errDe(NP.calcular(g), 'triple'));
  const z = cfg0(); z.presupuesto.capital = 0; ok('capital cero no es válido', errDe(NP.calcular(z), 'capital inicial'));
}
/* 5. Personal */
{
  const a = cfg0(); a.personal.puestos[0].sueldo = 2000; ok('un sueldo por debajo del salario mínimo para su jornada es error', errDe(NP.calcular(a), 'salario mínimo'));
  const b = cfg0(); b.personal.duenoTrabaja = false; b.personal.puestos = []; ok('sin dueño trabajando ni personal, nadie atiende: error', errDe(NP.calcular(b), 'Alguien tiene que atender'));
  const c = NP.calcular(cfg0()); ok('jornadas = dueño + personal contratado (1 + 1 + 0,5)', near(c.jornadas, 2.5) && near(c.planilla, 3300 + 1650));
  ok('costo del personal con aportes (17,21 %) y aguinaldo (1/12)', near(c.personalMes, 4950 * (1 + M.CARGAS_T + M.AGUINALDO), 1e-6));
}
/* 6. Escenarios iniciales y ficha del motor */
const ESCS = Object.keys(NP.ESCENARIOS);
for (const k of ESCS) {
  const cfg = cfg0(); cfg.escenario = k; if (k === 'personalizado') cfg.esc = { platosDia: 60, rep: 70, sat: 60, deuda: 4000 };
  const c = NP.calcular(cfg), s = NP.iniciar(cfg), b = M.BIZ.propio, e = NP.ESCENARIOS[k], bal = M.balance(s);
  ok(`[${k}] la partida empieza con el balance cuadrado (A = P + PN)`, Math.abs(bal.dif) < .01, bal.dif);
  ok(`[${k}] caja, deuda e inventario iniciales salen del presupuesto`, near(s.cash, c.caja0, .005) && near(s.debt, c.prestamo + c.deudaPrev, .005) && near(M.valorInv(s), c.invCosto, .01));
  ok(`[${k}] reputación y satisfacción iniciales del escenario`, k === 'personalizado' ? s.rep === 70 && s.sat === 60 : s.rep === e.rep && s.sat === e.sat && s.prod === e.prod);
  const p0 = M.proj(s); ok(`[${k}] la demanda inicial del motor corresponde a los platos por día del escenario`, near(p0.demand / NP.DIAS, c.platosDia, c.platosDia * .12 + 1), { motor: p0.demand / NP.DIAS, esperado: c.platosDia });
  if (k === 'dificultades') ok('[dificultades] la deuda que arrastra reduce el patrimonio, no aumenta la caja', s.debt > 0 && near(s.cash, c.caja0, .005) && near(s.capital, s.cash + M.afNeto(s) + M.valorInv(s) - s.debt, .01) && b.inventario.merma > NP.construirNegocio(cfg0()).inventario.merma);
}
/* 7. Doce meses con el motor real: balance, flujo, inventario y consumo de insumos */
function jugar(cfg, elegir, cada) {
  const s = NP.iniciar(cfg); FP.asegurar(s); let g = 0;
  while (s.phase !== 'end' && g++ < 600) {
    if (cada) cada(s);
    if (s.phase === 'intro') M.openDecision();
    else if (s.phase === 'dec') { const d = s.queue[s.qi]; M.choose(elegir ? elegir(d, s) : Math.floor(Math.random() * d.o.length)) }
    else if (s.phase === 'res') M.avanzar();
    else if (s.phase === 'month') M.nextMonth();
  }
  return s;
}
{
  let partidas = 0, maxBal = 0, maxFlujo = 0, nan = 0, invNeg = 0, sinInv = 0, ctrlIns = 0, ventasMenu = 0, meses = 0, quiebras = 0, eventosP = {};
  for (const k of ESCS) for (let r = 0; r < 12; r++) {
    const cfg = cfg0(); cfg.escenario = k; if (k === 'personalizado') cfg.esc = { platosDia: 30 + r * 5, rep: 50, sat: 55, deuda: r * 500 };
    if (r % 3 === 1) cfg.compra = 'quincenal'; if (r % 3 === 2) { cfg.presupuesto.prestamo = 8000; cfg.menu[0].precio = 20 + r }
    const s = jugar(cfg, null, st => {
      if (st.phase === 'month') {
        const h = st.hist[st.hist.length - 1]; if (h.m !== meses % 1000 && !h._v) { h._v = 1; meses++;
          maxBal = Math.max(maxBal, Math.abs(h.bal.A - h.bal.P - h.bal.PN)); maxFlujo = Math.max(maxFlujo, Math.abs(h.flujo.dif));
          if ([h.sales, h.profit, st.cash, h.invU].some(v => !isFinite(v))) nan++;
          if (h.invU < -1e-9) invNeg++;
          if (h.units > h.porc.ini + h.porc.compradas - h.porc.venc + 1e-6) sinInv++;
          for (const x of NP.insumosMes(st, h)) if (Math.abs(x.inicial + x.comprado - x.consumido - x.perdido - x.final) > 1e-6 * Math.max(1, x.inicial + x.comprado)) ctrlIns++;
          const mm = NP.menuMes(st, h); if (Math.abs(mm.reduce((a, p) => a + p.platos, 0) - h.units) > 1e-6) ventasMenu++;
        }
      }
    });
    partidas++; if (s.bankrupt) quiebras++; s.log.filter(x => x.ev).forEach(x => eventosP[x.id] = (eventosP[x.id] || 0) + 1);
    if (Math.abs(M.balance(s).dif) > .01) maxBal = Math.max(maxBal, Math.abs(M.balance(s).dif));
  }
  ok(`${partidas} partidas completas (6 escenarios × 12): Activo = Pasivo + Patrimonio en cada cierre (máx. ${maxBal.toExponential(2)})`, maxBal < .01);
  ok(`caja inicial + movimientos − retiros = caja final en cada mes (máx. ${maxFlujo.toExponential(2)})`, maxFlujo < .01);
  ok('sin valores no numéricos', nan === 0, nan);
  ok('el inventario nunca queda negativo', invNeg === 0, invNeg);
  ok('nunca se venden más platos que las porciones disponibles (no hay ventas sin inventario)', sinInv === 0, sinInv);
  ok('control de cada insumo: inicial + comprado − usado − perdido = final', ctrlIns === 0, ctrlIns);
  ok('los platos vendidos por plato suman las unidades del motor', ventasMenu === 0, ventasMenu);
  ok('aparecen los eventos propios del negocio gastronómico (vencimiento, ampliar menú, publicidad)', ['vencimiento', 'ampliarMenu', 'publicidadOp'].every(id => eventosP[id] > 0), eventosP);
  console.log('      eventos vistos:', JSON.stringify(eventosP), '· quiebras:', quiebras, 'de', partidas);
}
/* 8. Precios por plato */
{
  const s = NP.iniciar(cfg0()), p0 = s.price, d0 = M.proj(s).demand;
  NP.fijarPrecio(s, 0, 26); const pr = NP.precios(s), c = NP.calcular(s.cfg);
  ok('cambiar el precio de un plato recalcula el precio promedio ponderado', near(s.price, c.productos.reduce((a, p, i) => a + p.w * pr[i], 0), 1e-9) && near(pr[0], 26, 1e-9) && s.price > p0);
  ok('la regla de demanda reacciona: precio más alto, menos platos demandados', M.proj(s).demand < d0);
  M.apply(s, { price: .1 }, null, 'prueba'); const pr2 = NP.precios(s);
  ok('una decisión que sube el precio 10 % sube todos los platos 10 %', near(pr2[0], 26 * 1.1, 1e-6) && near(pr2[3], pr[3] * 1.1, 1e-6));
  const ventas = NP.menuMes(s).reduce((a, p) => a + p.ventas, 0); ok('las ventas por plato suman las ventas del motor', near(ventas, M.proj(s).sales, 1e-6));
}
/* 9. Eventos según las características del negocio */
{
  const per = cfg0(), noPer = cfg0(); noPer.insumos.forEach(x => x.perecible = false);
  NP.preparar(per); const wPer = NP.EV_P[0].w({}), mPer = M.BIZ.propio.inventario.merma; NP.preparar(noPer); const wNo = NP.EV_P[0].w({}), mNo = M.BIZ.propio.inventario.merma;
  ok('más ingredientes perecibles: más probable el vencimiento y más merma', wPer > wNo && mPer > mNo, { wPer, wNo });
  const caro = cfg0(); caro.menu.forEach(p => p.precio *= .7); const bCaro = NP.construirNegocio(caro), bBase = NP.construirNegocio(cfg0());
  ok('si los ingredientes pesan más en el precio, son más probables los problemas con proveedores', bCaro.p.ev.proveedor > bBase.p.ev.proveedor);
  const pizza = cfg0(); pizza.identidad.tipo = 'tradicional'; ok('el tipo de establecimiento cambia la probabilidad de un competidor', NP.construirNegocio(pizza).p.ev.competidor < bBase.p.ev.competidor);
  ok('los eventos propios no existen para las otras modalidades', !M.BIZ.comida.evExtra && !M.EV.some(e => e.id === 'vencimiento'));
  const s = NP.iniciar(cfg0()); const v0 = M.valorInv(s), g0 = s.mesGasto;
  s.queue = [{ ...NP.EV_P[0], ev: true }]; s.qi = 0; M.openDecision(); const perdido = v0 - M.valorInv(s);
  ok('vencimiento: sale del inventario y se registra como gasto por el mismo importe', perdido > 0 && near(s.mesGasto - g0, perdido, 1e-6));
  M.choose(1); M.closeMonth(); ok('vencimiento + compra de conservadora (inversión): el balance sigue cuadrado al cierre', Math.abs(M.balance(s).dif) < .01 && s.af.some(x => x.mes === 1));
}
/* 10. Régimen tributario según la configuración */
{
  const c = NP.calcular(cfg0()); ok('ventas estimadas mayores a Bs 184.000 al año: régimen general', c.ventasMes * 12 > 184000 && c.regimen === 'general');
  const chico = cfg0(); chico.escenario = 'personalizado'; chico.esc = { platosDia: 15, rep: 50, sat: 55, deuda: 0 }; chico.presupuesto.equipos = 5000; chico.presupuesto.acondicionamiento = 0;
  ok('negocio pequeño dentro de los límites: Régimen Tributario Simplificado', NP.calcular(chico).regimen === 'rts' && NP.construirNegocio(chico).impuesto === 'rts');
}
/* 11. Guardar y continuar */
{
  semilla = 99; const cfg = cfg0(), s = NP.iniciar(cfg); FP.asegurar(s);
  for (let i = 0; i < 4; i++) { M.openDecision(); M.choose(0); M.avanzar() }
  const ser = st => JSON.stringify({ ...st, queue: st.queue.map(d => ({ id: d.id, ev: !!d.ev })), last: st.last ? { ...st.last, d: { id: st.last.d.id, ev: !!st.last.d.ev } } : null, report: st.report ? { ...st.report, p: null } : null });
  const restaurar = str => { const o = JSON.parse(str); NP.preparar(o.cfg); const evx = M.BIZ[o.biz].evExtra || [], f = x => x.ev ? { ...(M.EV.find(e => e.id === x.id) || evx.find(e => e.id === x.id)), ev: true } : M.D.find(d => d.id === x.id); o.queue = o.queue.map(f); if (o.last) o.last.d = f(o.last.d); FP.asegurar(o); M.migrarEstado(o); return o };
  const txt = ser(s); ok('la partida guardada incluye la configuración de la empresa', JSON.parse(txt).cfg.identidad.empresa === 'Burger del Barrio' && txt.length < 380000, txt.length);
  delete M.BIZ.propio; const o = restaurar(txt);
  ok('al recuperarla se reconstruye la ficha del negocio desde la configuración', !!M.BIZ.propio && M.BIZ.propio.def === 'Burger del Barrio' && o.queue.every(d => d && d.o));
  const seguir = st => { M.s = st; semilla = 4242; let g = 0; while (st.phase !== 'end' && g++ < 400) { if (st.phase === 'intro') M.openDecision(); else if (st.phase === 'dec') M.choose(0); else if (st.phase === 'res') M.avanzar(); else M.nextMonth() } return st };
  const a = seguir(restaurar(txt)), b = seguir(restaurar(txt));
  ok('continuar una partida recuperada da resultados reproducibles y termina los 12 meses', a.phase === 'end' && near(a.cash, b.cash, 1e-9) && a.hist.length === b.hist.length && Math.abs(M.balance(a).dif) < .01);
  const cf = cfg0(), s2 = NP.iniciar(cf); cf.menu[0].precio = 99; cf.identidad.empresa = 'Otro'; ok('la partida guarda una copia de la configuración: editar el asistente después no la cambia', s2.cfg.menu[0].precio === 20 && s2.cfg.identidad.empresa === 'Burger del Barrio');
}
/* 12. Las modalidades originales siguen intactas */
{
  for (const biz of ['comida', 'delivery', 'ecommerce']) { const s = M.newGame(biz, {}); ok(`[${biz}] sigue creando partidas con su configuración original`, s.biz === biz && s.debt === 0 && s.rep === 50 && s.sat === 55 && (!s.inv || s.inv.u === 0) && Math.abs(M.balance(s).dif) < .01) }
}

console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`);
process.exit(fail ? 1 : 0);
