// Evaluación financiera antes de abrir («¿Vale la pena abrir tu negocio?») y guía de formalización.
// Uso: node test/evaluacion.test.js
const path = require('path'), fs = require('fs');
const F = p => path.join(__dirname, '..', '..', 'frontend', p);
const M = require(F('motor.js')), NP = require(F('negocio-propio.js')), EVA = require(F('evaluacion.js')), FORMAL = require(F('formalizacion.js'));
let pass = 0, fail = 0;
const ok = (n, c, extra) => { c ? pass++ : fail++; console.log((c ? 'PASA  ' : 'FALLA ') + n + (!c && extra !== undefined ? '  → ' + JSON.stringify(extra).slice(0, 300) : '')) };
const cerca = (a, b, tol = .01) => Math.abs(a - b) <= tol;
const copia = o => JSON.parse(JSON.stringify(o));
const conEst = (cfg, est, sup) => { EVA.asegurar(cfg); Object.assign(cfg.evaluacion.est, est); Object.assign(cfg.evaluacion.sup, sup || {}); return cfg };
const sinNaN = o => !JSON.stringify(o, (k, v) => (typeof v === 'number' && Number.isNaN(v)) ? '__NaN__' : v).includes('__NaN__');

/* Negocio pequeño de un solo plato (puesto de salchipapas) dentro del Régimen Tributario Simplificado. */
function puesto({ precio = 14, mix = 100, planilla = 0, alquiler = 600, capital = 15000, equipos = 6000, acond = 1000, reserva = 1000, prestamo = 0, otros = 0 } = {}) {
  const cfg = NP.vacio();
  Object.assign(cfg.identidad, { empresa: 'Salchipapas Doña Rosa', tipo: 'puesto', zona: 'Plan 3000' });
  cfg.sinSugerencias = false;
  cfg.insumos = [{ id: 'sal', n: 'Salchicha', unidad: 'kg', costo: 38, cantidad: 10, perecible: true, origen: 'propio' },
    { id: 'pap', n: 'Papa', unidad: 'kg', costo: 5, cantidad: 30, perecible: true, origen: 'propio' },
    { id: 'ace', n: 'Aceite', unidad: 'litro', costo: 15, cantidad: 5, perecible: false, origen: 'propio' }];
  cfg.menu = [{ id: 'p1', n: 'Salchipapa', cat: 'Plato principal', precio, otros, mix, prep: 5, receta: [{ ins: 'sal', q: .12 }, { ins: 'pap', q: .3 }, { ins: 'ace', q: .04 }], origen: 'propio' }];
  cfg.personal = { duenoTrabaja: true, capLocal: 80, horario: '', puestos: planilla ? [{ id: 'e1', n: 'Ayudante', cantidad: 1, jornada: 1, sueldo: planilla }] : [] };
  cfg.gastos = { alquiler, luz: 80, agua: 30, gas: 150, internet: 0, transporte: 100, publicidad: 0, mantenimiento: 50, otros: 0, patente: 240 };
  cfg.presupuesto = { capital, equipos, acondicionamiento: acond, reserva, prestamo };
  return cfg;
}

/* ===== 1. Punto de equilibrio de un producto ===== */
{
  const cfg = conEst(puesto(), { clientesDia: 30, platosCliente: 1, diasMes: 26, arranque: 100, mesesArranque: 0, retiro: 0 }, { desperdicio: 0 });
  const ev = EVA.evaluar(cfg), e = ev.esp, N = e.normal, c = NP.calcular(cfg);
  ok('1 · un negocio pequeño de un plato queda en el Régimen Tributario Simplificado', ev.ok && ev.regimen === 'rts', ev.excRTS);
  const cv = .12 * 38 + .3 * 5 + .04 * 15; // 6,66 por plato
  ok('1 · costo variable del plato = receta × precios de compra (Bs 6,66)', cerca(N.platos[0].cv, cv, 1e-9), N.platos[0].cv);
  ok('1 · lo que aporta cada plato = precio − costo variable (Bs 7,34)', cerca(e.mcP, 14 - cv, 1e-9), e.mcP);
  const Fesp = c.personalMes + c.gastosMes + c.patente / 12 + c.depMes + M.cuotaRTS(c.capitalRTS) / 2;
  ok('1 · gastos fijos = personal + operativos + patente/12 + depreciación + cuota del RTS', cerca(e.F, Fesp, 1e-9), [e.F, Fesp]);
  ok('1 · punto de equilibrio = gastos fijos ÷ aporte por plato', cerca(e.pe, Fesp / (14 - cv), 1e-9) && cerca(e.peDia, e.pe / 26, 1e-9) && cerca(e.peBs, e.pe * 14, 1e-6));
  const m = EVA.mes(c, EVA.base(cfg, c), e.pe, 0, 1);
  ok('1 · vendiendo exactamente el punto de equilibrio, el resultado del mes es cero', cerca(m.ganancia, 0, 1e-6), m.ganancia);
  ok('1 · porcentaje de la capacidad = equilibrio ÷ (platos por día × días)', cerca(e.peCap, e.pe / (c.capDia * 26), 1e-12));
}

/* ===== 2. Punto de equilibrio de varios productos (margen ponderado) ===== */
{
  const cfg = conEst(NP.ejemplo(), { clientesDia: 60, platosCliente: 1.1, diasMes: 26, arranque: 100, mesesArranque: 0 });
  const ev = EVA.evaluar(cfg), e = ev.esp, P = e.normal.platos;
  const pond = P.reduce((a, p) => a + p.w * p.mc, 0), simple = P.reduce((a, p) => a + p.mc, 0) / P.length;
  ok('2 · el aporte promedio es el ponderado por la participación de cada plato', cerca(e.mcP, pond, 1e-9), [e.mcP, pond]);
  ok('2 · y no el promedio simple (que daría otro equilibrio)', Math.abs(pond - simple) > .05, [pond, simple]);
  ok('2 · el equilibrio usa el aporte ponderado', cerca(e.pe, e.F / pond, 1e-9));
  const c = NP.calcular(cfg), B = EVA.base(cfg, c), m = EVA.mes(c, B, e.pe, 0, 1);
  ok('2 · en el régimen general (IVA, IT e IUE) el resultado en el equilibrio también es cero', ev.regimen === 'general' && cerca(m.antesIUE, 0, 1e-6) && cerca(m.ganancia, 0, 1e-6), m.antesIUE);
  ok('2 · las participaciones suman 100 %', cerca(P.reduce((a, p) => a + p.w, 0), 1, 1e-9));
}

/* ===== 3. Márgenes negativos o nulos ===== */
{
  const cfg = conEst(puesto({ precio: 6 }), { clientesDia: 40, platosCliente: 1, diasMes: 26 });
  const ev = EVA.evaluar(cfg);
  ok('3 · con el plato por debajo de su costo el informe se genera igual (para explicarlo)', ev.ok && ev.bloqueaPartida === true);
  ok('3 · no existe punto de equilibrio (infinito) y se clasifica como riesgo elevado', !isFinite(ev.esp.pe) && ev.clase === 'riesgo' && ev.criterios.find(x => x.id === 'margen').ok === false);
  ok('3 · la recomendación indica el precio desde el que el plato deja de perder', ev.rec.some(x => /Salchipapa.*deja de perder/.test(x.t)), ev.rec.map(x => x.t));
  ok('3 · no se puede crear la partida con ese margen (NP.calcular lo bloquea)', !NP.calcular(cfg).ok);
  // margen exactamente cero: precio = costo variable
  const cfg0 = conEst(puesto({ precio: 6.66 }), { clientesDia: 40, platosCliente: 1, diasMes: 26 }, { desperdicio: 0 }), e0 = EVA.evaluar(cfg0);
  ok('3 · con margen nulo tampoco hay equilibrio y no aparecen valores NaN', e0.ok && !isFinite(e0.esp.pe) && e0.clase === 'riesgo' && sinNaN(e0.esp.normal) && sinNaN(e0.criterios));
  // en el régimen general, los impuestos sobre la venta pueden dejar el aporte negativo aunque precio > ingredientes
  const g = conEst(NP.ejemplo(), { clientesDia: 60, platosCliente: 1.1, diasMes: 26 });
  g.menu.forEach(p => p.precio = +(NP.calcular(g).productos.find(x => x.id === p.id).costo * 1.05).toFixed(2));
  const eg = EVA.evaluar(g);
  ok('3 · con precios apenas 5 % sobre el costo, el IVA y el IT dejan cada plato sin aporte: riesgo elevado', eg.ok && eg.regimen === 'general' && eg.esp.mcP <= 0 && eg.clase === 'riesgo', eg.esp && eg.esp.mcP);
}

/* ===== 4. Gastos fijos y variables ===== */
{
  const cfg = conEst(puesto({ planilla: 3300 }), { clientesDia: 30, platosCliente: 1, diasMes: 26, arranque: 100, mesesArranque: 0 }, { desperdicio: 4 });
  const c = NP.calcular(cfg), B = EVA.base(cfg, c), a = EVA.mes(c, B, 500, 0, 1), b = EVA.mes(c, B, 1000, 0, 1);
  ok('4 · al duplicar los platos se duplican ventas, ingredientes, desperdicio y otros costos variables', cerca(b.ventas, 2 * a.ventas, 1e-6) && cerca(b.ing, 2 * a.ing, 1e-6) && cerca(b.desp, 2 * a.desp, 1e-6));
  ok('4 · y los gastos fijos no cambian', cerca(a.fijos, b.fijos, 1e-9) && cerca(a.personal, b.personal, 1e-9));
  ok('4 · personal = sueldos × (1 + aportes patronales 17,21 % + aguinaldo 1/12)', cerca(a.personal, 3300 * (1 + M.CARGAS_T + M.AGUINALDO), 1e-6), a.personal);
  ok('4 · el desperdicio es el porcentaje supuesto del costo de los ingredientes', cerca(a.desp, a.ing * .04, 1e-9));
  ok('4 · fijos = personal + operativos + patente/12 + depreciación', cerca(a.fijos, c.personalMes + c.gastosMes + c.patente / 12 + c.depMes, 1e-9));
}

/* ===== 5. ROI con datos suficientes e insuficientes ===== */
{
  const cfg = conEst(NP.ejemplo(), { clientesDia: 60, platosCliente: 1.1, diasMes: 26 }), ev = EVA.evaluar(cfg);
  const g12 = ev.esp.doce.reduce((a, m) => a + m.ganancia, 0), inv = ev.c.equipos + ev.c.acond + ev.c.invCosto;
  ok('5 · inversión inicial = equipos + acondicionamiento + primera compra de ingredientes', cerca(ev.inversion, inv, .01));
  ok('5 · ROI = ganancia neta de los meses 1 a 12 ÷ inversión inicial', ev.roi.ok && cerca(ev.roi.v, g12 / ev.inversion, 1e-9), ev.roi);
  ok('5 · el ROI no es el margen sobre ventas', Math.abs(ev.roi.v - ev.esp.normal.ganancia / ev.esp.normal.ventas) > .05);
  const s0 = conEst(puesto({ equipos: 0, acond: 0 }), { clientesDia: 30, platosCliente: 1, diasMes: 26 });
  s0.insumos.forEach(x => x.cantidad = 0);
  const e0 = EVA.evaluar(s0);
  ok('5 · sin inversión inicial el ROI no se puede estimar y se explica qué falta', e0.ok && e0.roi.ok === false && /inversión/.test(e0.roi.falta), e0.roi);
  const sinDatos = EVA.evaluar(conEst(NP.ejemplo(), { clientesDia: null }));
  ok('5 · sin estimación de clientes no hay informe (ni ROI): se piden los datos', sinDatos.ok === false && sinDatos.motivo === 'datos' && sinDatos.falta.some(x => x.k === 'clientesDia'));
}

/* ===== 6. Recuperación de la inversión ===== */
{
  const cfg = conEst(NP.ejemplo(), { clientesDia: 60, platosCliente: 1.1, diasMes: 26 }), ev = EVA.evaluar(cfg);
  let a = 0, mes = null; for (const m of ev.esp.proy) { a += m.flujo; if (a >= ev.inversion && mes === null) mes = m.t }
  ok('6 · la recuperación es el primer mes en que el flujo de caja acumulado alcanza la inversión', ev.esp.recup === mes && mes !== null, [ev.esp.recup, mes]);
  ok('6 · usa flujo de caja, no ganancia contable', ev.esp.proy.some(m => Math.abs(m.flujo - m.ganancia) > 1));
  ok('6 · con retiros personales la recuperación tarda más', ev.esp.recupConRetiro > ev.esp.recup);
  const lento = conEst(NP.ejemplo(), { clientesDia: 47, platosCliente: 1.1, diasMes: 26 }), el = EVA.evaluar(lento);
  ok('6 · si no se recupera en 36 meses se indica claramente (sin mes y criterio en falso)', el.esp.recup === null && el.criterios.find(x => x.id === 'recupera').ok === false, el.esp.recup);
}

/* ===== 7. Diferencia entre ganancia y caja ===== */
{
  const cfg = conEst(NP.ejemplo(), { clientesDia: 60, platosCliente: 1.1, diasMes: 26, retiro: 1500 });
  cfg.presupuesto.prestamo = 8000; cfg.presupuesto.capital = 25000;
  const ev = EVA.evaluar(cfg), N = ev.esp.normal;
  ok('7 · dinero del mes = ganancia + depreciación + aguinaldo provisionado + IUE provisionado − cuota de capital del préstamo', cerca(N.caja, N.ganancia + N.dep + N.aguinaldo + N.iue - N.amort, 1e-6), [N.caja, N.ganancia]);
  ok('7 · la cuota de capital (20 % anual del saldo) sale de la caja pero no es gasto', cerca(N.amort, 8000 * .2 / 12, 1e-9) && N.amort > 0);
  let caja = ev.c.caja0; ev.esp.doce.forEach(m => caja += m.flujo - m.retiro);
  ok('7 · caja del mes 12 = caja inicial + flujos − retiros (cuadra mes a mes)', cerca(caja, ev.esp.cajaFin12, 1e-6) && ev.esp.doce.every((m, i) => cerca(m.caja, ev.c.caja0 + ev.esp.doce.slice(0, i + 1).reduce((a, x) => a + x.flujo - x.retiro, 0), 1e-6)));
  ok('7 · el retiro del dueño no cambia la ganancia (no es gasto) pero sí la caja', (() => { const c2 = copia(cfg); c2.evaluacion.est.retiro = 0; const e2 = EVA.evaluar(c2); return cerca(e2.esp.normal.ganancia, N.ganancia, 1e-9) && e2.esp.cajaFin12 > ev.esp.cajaFin12 })());
  ok('7 · el aguinaldo se paga en el mes 12 y el IUE del año después del mes 12', (() => { const m12 = ev.esp.doce[11], m11 = ev.esp.doce[10]; return m12.flujo < m11.flujo - N.aguinaldo * 11 })());
}

/* ===== 8. Capacidad máxima de producción ===== */
{
  const cfg = conEst(puesto(), { clientesDia: 500, platosCliente: 1, diasMes: 26 }), ev = EVA.evaluar(cfg), c = NP.calcular(cfg);
  ok('8 · con demanda mayor a la capacidad solo se venden los platos que se pueden producir', cerca(ev.esp.u, c.capDia * 26, 1e-9) && ev.esp.perdidas > 0);
  ok('8 · el escenario optimista tampoco supera la capacidad', cerca(ev.opt.u, c.capDia * 26, 1e-9));
  ok('8 · aparece el riesgo de capacidad insuficiente y una recomendación para ampliarla', ev.top.some(x => x.id === 'capacidad') && ev.rec.some(x => /capacidad|personal/.test(x.t)), ev.top.map(x => x.id));
  const chico = conEst(puesto({ alquiler: 12000, capital: 40000 }), { clientesDia: 70, platosCliente: 1, diasMes: 26 }), ec = EVA.evaluar(chico);
  ok('8 · si el equilibrio supera lo que se puede producir: riesgo elevado', ec.esp.peDia > NP.calcular(chico).capDia && ec.clase === 'riesgo' && ec.criterios.find(x => x.id === 'capacidad').ok === false, ec.esp.peDia);
}

/* ===== 9. Tres escenarios ===== */
{
  const cfg = conEst(NP.ejemplo(), { clientesDia: 60, platosCliente: 1.1, diasMes: 26 }, { pesVentas: 30, pesCostos: 15, optVentas: 25 }), ev = EVA.evaluar(cfg);
  ok('9 · ventas: pesimista < esperado < optimista', ev.pes.normal.ventas < ev.esp.normal.ventas && ev.esp.normal.ventas < ev.opt.normal.ventas);
  ok('9 · los porcentajes configurados se aplican (−30 % y +25 % de platos)', cerca(ev.pes.u, ev.esp.u * .7, 1e-6) && cerca(ev.opt.u, ev.esp.u * 1.25, 1e-6));
  ok('9 · en el pesimista los ingredientes cuestan 15 % más y el equilibrio sube', cerca(ev.pes.normal.platos[0].ing, ev.esp.normal.platos[0].ing * 1.15, 1e-9) && ev.pes.pe > ev.esp.pe);
  ok('9 · cada escenario trae ventas, gastos, ganancia, flujo, equilibrio y riesgo de caja', ['pes', 'esp', 'opt'].every(k => { const x = ev[k]; return isFinite(x.normal.ventas) && isFinite(x.normal.ganancia) && isFinite(x.flujo12) && 'pe' in x && ['alto', 'medio', 'bajo'].includes(x.riesgoCaja) }));
  ok('9 · un negocio puede ganar en el esperado y perder en el pesimista (el informe muestra ambos)', ev.esp.normal.ganancia > 0 && ev.pes.normal.ganancia < 0);
}

/* ===== 10. Cambios de precios e ingredientes ===== */
{
  const base = conEst(puesto(), { clientesDia: 30, platosCliente: 1, diasMes: 26, arranque: 100, mesesArranque: 0 }, { desperdicio: 3 }), e0 = EVA.evaluar(base);
  const sube = copia(base); sube.menu[0].precio += 1; const e1 = EVA.evaluar(sube);
  ok('10 · subir el precio Bs 1 (RTS) sube el aporte por plato exactamente Bs 1 y baja el equilibrio', cerca(e1.esp.mcP - e0.esp.mcP, 1, 1e-9) && e1.esp.pe < e0.esp.pe);
  const ing = copia(base); ing.insumos.find(x => x.id === 'sal').costo += 10; const e2 = EVA.evaluar(ing);
  ok('10 · si la salchicha sube Bs 10 el kg, cada plato cuesta 0,12 × 10 × 1,03 = Bs 1,236 más', cerca(e0.esp.mcP - e2.esp.mcP, .12 * 10 * 1.03, 1e-9), e0.esp.mcP - e2.esp.mcP);
  ok('10 · y la ganancia del mes baja platos × Bs 1,236', cerca(e0.esp.normal.ganancia - e2.esp.normal.ganancia, e0.esp.u * 1.236, 1e-6));
  const g = conEst(NP.ejemplo(), { clientesDia: 60, platosCliente: 1.1, diasMes: 26 }), eg = EVA.evaluar(g), g2 = copia(g); g2.menu.forEach(p => p.precio += 1); const eg2 = EVA.evaluar(g2);
  ok('10 · en el régimen general, Bs 1 más de precio aporta Bs 0,84 (el 16 % va a IVA e IT)', cerca(eg2.esp.mcP - eg.esp.mcP, 1 - EVA.IVA - EVA.IT, 1e-9));
}

/* ===== 11. Empresas con pérdidas ===== */
{
  const cfg = conEst(NP.ejemplo(), { clientesDia: 30, platosCliente: 1, diasMes: 26 }), ev = EVA.evaluar(cfg);
  ok('11 · con pocas ventas el mes normal deja pérdida y se clasifica como riesgo elevado', ev.esp.normal.ganancia < 0 && ev.clase === 'riesgo');
  ok('11 · no paga IUE cuando pierde', ev.esp.normal.iue === 0);
  ok('11 · las recomendaciones proponen precio, gastos o ventas con cifras', ev.rec.some(x => /Sube tus precios en promedio Bs/.test(x.t)) && ev.rec.some(x => /reduce tus gastos fijos en Bs/.test(x.t)));
}

/* ===== 12. Aparentemente rentable pero sin liquidez ===== */
{
  const cfg = conEst(NP.ejemplo(), { clientesDia: 60, platosCliente: 1.1, diasMes: 26, arranque: 20, mesesArranque: 6, retiro: 1500 });
  cfg.presupuesto.capital = 20000; cfg.presupuesto.reserva = 0;
  const ev = EVA.evaluar(cfg);
  ok('12 · gana dinero en un mes normal…', ev.esp.normal.ganancia > 0, ev.esp.normal.ganancia);
  ok('12 · …pero la caja se vuelve negativa durante el arranque', ev.esp.cajaMin < 0 && ev.esp.mesNegativo >= 1, ev.esp.cajaMin);
  ok('12 · se clasifica como riesgo elevado por liquidez, no por rentabilidad', ev.clase === 'riesgo' && ev.criterios.find(x => x.id === 'ganancia').ok && !ev.criterios.find(x => x.id === 'caja').ok);
  ok('12 · recomienda cuánto efectivo falta', ev.rec.some(x => /Tu caja quedaría en rojo desde el mes \d+.*Te faltarían unos Bs/.test(x.t)) && ev.top.some(x => x.id === 'liquidez'));
}

/* ===== 13. Clasificación de viabilidad ===== */
{
  const v = conEst(NP.ejemplo(), { clientesDia: 85, platosCliente: 1.2, diasMes: 26, retiro: 1500 });
  v.menu.forEach(p => p.precio = +(p.precio * 1.15).toFixed(2));
  const ev = EVA.evaluar(v);
  ok('13 · un negocio con margen, caja y capacidad holgados es «potencialmente viable»', ev.clase === 'viable', ev.criterios.filter(x => !x.ok));
  const aj = EVA.evaluar(conEst(NP.ejemplo(), {}));
  ok('13 · el ejemplo gana en el esperado pero no resiste el pesimista: «necesita ajustes»', aj.clase === 'ajustes' && aj.criterios.filter(x => !x.ok).every(x => x.grupo === 'ambar'));
  const casos = [ev, aj, EVA.evaluar(conEst(NP.ejemplo(), { clientesDia: 30, platosCliente: 1 }))];
  ok('13 · regla transparente: riesgo si falla un criterio rojo; viable si se cumplen todos; ajustes en otro caso', casos.every(x => x.clase === (x.criterios.some(k => k.grupo === 'rojo' && !k.ok) ? 'riesgo' : x.criterios.every(k => k.ok) ? 'viable' : 'ajustes')));
  ok('13 · los criterios consideran rentabilidad, liquidez, capacidad y sensibilidad a las ventas', ['ganancia', 'caja', 'capacidad', 'seguridad', 'pesimista'].every(id => ev.criterios.some(x => x.id === id)));
}

/* ===== 14. Recomendaciones financieras ===== */
{
  const cfg = conEst(NP.ejemplo(), { clientesDia: 45, platosCliente: 1.1, diasMes: 26 }), ev = EVA.evaluar(cfg);
  const r = ev.rec.find(x => /Sube tus precios en promedio Bs ([\d.,]+)/.test(x.t));
  ok('14 · con margen de seguridad bajo se recomienda subir precios con una cifra concreta', !!r && ev.esp.ms < .2, ev.rec.map(x => x.t));
  // aplicar el aumento recomendado deja el margen de seguridad en 20 %
  const dp = (ev.esp.F / (ev.esp.u * .8) - ev.esp.mcP) / (1 - EVA.IVA - EVA.IT), c2 = copia(cfg); c2.menu.forEach(p => p.precio += dp);
  const e2 = EVA.evaluar(c2);
  ok('14 · aplicando ese aumento a todos los platos, el margen de seguridad llega al 20 %', cerca(e2.esp.ms, .2, 1e-6), e2.esp.ms);
  const c50 = conEst(NP.ejemplo(), { clientesDia: 50 }), e50 = EVA.evaluar(c50), dF = (e50.esp.F - e50.esp.u * .8 * e50.esp.mcP) / (1 - EVA.base(c50, NP.calcular(c50)).cf), c3 = copia(c50); c3.gastos.alquiler -= dF; const e3 = EVA.evaluar(c3);
  ok('14 · o bajando el alquiler en el monto recomendado (con su crédito fiscal), también', dF < c50.gastos.alquiler && cerca(e3.esp.ms, .2, 1e-6) && e50.rec.some(x => x.t.includes(new Intl.NumberFormat('es-BO', { maximumFractionDigits: 0 }).format(dF))), e3.esp.ms);
  ok('14 · como máximo seis recomendaciones, ordenadas por prioridad', ev.rec.length <= 6 && ev.rec.every((x, i, a) => !i || a[i - 1].p <= x.p));
}

/* ===== 15. Informe reproducible y guardado ===== */
{
  const cfg = conEst(NP.ejemplo(), {}), a = EVA.evaluar(cfg), b = EVA.evaluar(copia(cfg));
  const limpio = e => JSON.stringify({ ...e, c: undefined, B: undefined });
  ok('15 · con los mismos datos y supuestos el informe es idéntico (sin azar)', limpio(a) === limpio(b));
  const r0 = Math.random; Math.random = () => .999; const c = EVA.evaluar(cfg); Math.random = r0;
  ok('15 · no depende de Math.random', limpio(c) === limpio(a));
  const s = NP.iniciar(copia(cfg));
  ok('15 · la partida guarda las estimaciones: el informe se reconstruye igual desde el estado guardado', limpio(EVA.evaluar(JSON.parse(JSON.stringify(s.cfg)))) === limpio(a));
  ok('15 · el informe no tiene valores NaN', sinNaN({ esp: a.esp, pes: a.pes, opt: a.opt, roi: a.roi, riesgos: a.riesgos, criterios: a.criterios }));
  ok('15 · el informe incluye los 11 apartados de datos: resumen, dinero inicial, ventas, equilibrio, resultado, ROI, recuperación, escenarios, riesgos, recomendaciones y conclusión',
    a.demDia > 0 && a.inversion > 0 && isFinite(a.esp.peDia) && a.esp.normal && a.roi && 'recup' in a.esp && a.pes && a.opt && a.top.length === 3 && a.rec.length > 0 && a.clase);
}

/* ===== 16. Municipio y forma jurídica ===== */
{
  const cfg = NP.ejemplo(); FORMAL.asegurar(cfg);
  ok('16 · sin departamento, municipio y forma jurídica la guía los pide', FORMAL.guia(cfg).listo === false && FORMAL.guia(cfg).faltan.length === 3);
  ok('16 · trabajadores, local y alimentos se proponen desde la configuración', cfg.formal.trabajadores === 'si' && cfg.formal.local === 'alquilado' && cfg.formal.alimentos === 'elabora');
  Object.assign(cfg.formal, { departamento: 'La Paz', municipio: 'La Paz', forma: 'unipersonal' });
  const g = FORMAL.guia(cfg, EVA.evaluar(cfg)), mun = g.pasos.find(p => p.id === 'municipal');
  ok('16 · La Paz: licencia verificada (iGob 24/7, sin costo, 2 a 15 días hábiles) con su ficha oficial', /Sin costo/.test(mun.costo) && /2 a 15/.test(mun.plazo) && mun.links.includes('lpz'));
  const s2 = copia(cfg); Object.assign(s2.formal, { departamento: 'Santa Cruz', municipio: 'Santa Cruz de la Sierra', forma: 'sociedad' }); const g2 = FORMAL.guia(s2);
  ok('16 · Santa Cruz de la Sierra: lo no verificado queda como pendiente de confirmar', g2.pasos.find(p => p.id === 'municipal').pend.length > 0 && g2.pasos.find(p => p.id === 'municipal').links.includes('scz'));
  ok('16 · sociedad: inscripción de S.R.L. (Bs 455 + Bs 192 de Gaceta) con escritura pública', /455/.test(g2.pasos.find(p => p.id === 'seprec').costo) && /192/.test(g2.pasos.find(p => p.id === 'seprec').costo) && g2.pasos.find(p => p.id === 'seprec').links.includes('seprec2'));
  const s3 = copia(cfg); Object.assign(s3.formal, { departamento: 'Beni', municipio: 'otro', municipioOtro: 'San Borja', trabajadores: 'no', alimentos: 'envasados', local: 'puesto' }); const g3 = FORMAL.guia(s3);
  ok('16 · otro municipio escrito a mano: aparece en la guía y sus requisitos quedan pendientes', g3.municipio === 'San Borja' && /San Borja/.test(g3.pasos.find(p => p.id === 'municipal').n) && g3.pasos.find(p => p.id === 'municipal').pend.length > 0);
  ok('16 · sin trabajadores, las obligaciones laborales pasan a condicionadas', g3.pasos.find(p => p.id === 'laboral').tipo === 'condicionado');
  ok('16 · productos envasados con marca: se agrega el registro sanitario del SENASAG', g3.pasos.find(p => p.id === 'sanitario').que.some(x => /SENASAG/.test(x.t)));
  ok('16 · puesto en la vía pública: se pide la autorización del espacio (pendiente de confirmar)', g3.pasos.find(p => p.id === 'municipal').que.some(x => x.tipo === 'pendiente' && /vía pública/.test(x.t)));
  const rts = conEst(puesto(), { clientesDia: 30, platosCliente: 1, diasMes: 26 }); FORMAL.asegurar(rts); Object.assign(rts.formal, { departamento: 'Cochabamba', municipio: 'Sacaba', forma: 'unipersonal' });
  ok('16 · el paso del SIN se adapta al régimen que resulta de la evaluación (RTS o general)', /Simplificado/.test(FORMAL.guia(rts, EVA.evaluar(rts)).pasos.find(p => p.id === 'sin').que[1].t) && /general/.test(g.pasos.find(p => p.id === 'sin').que[1].t));
}

/* ===== 17. Requisitos legales con fuentes ===== */
{
  const cfg = NP.ejemplo(); FORMAL.asegurar(cfg); Object.assign(cfg.formal, { departamento: 'La Paz', municipio: 'El Alto', forma: 'unipersonal' });
  const g = FORMAL.guia(cfg, EVA.evaluar(cfg));
  ok('17 · ocho pasos: forma jurídica, SEPREC, SIN, licencia, sanidad, seguridad, laboral y obligaciones posteriores', g.pasos.map(p => p.id).join() === 'forma,seprec,sin,municipal,sanitario,seguridad,laboral,posteriores');
  ok('17 · cada paso dice qué hacer, para qué sirve, dónde, cuánto cuesta y cuánto tarda', g.pasos.every(p => p.que.length && p.paraQue && p.donde && p.costo && p.plazo));
  ok('17 · cada paso tiene enlaces verificados o dice expresamente que no se verificó el enlace; todos existen en las fuentes', g.pasos.every(p => (p.links.length || p.sinEnlace) && p.links.every(k => FORMAL.FUENTES[k])) && /No se verificó un enlace oficial/.test(g.pasos.find(p => p.id === 'municipal').sinEnlace));
  ok('17 · todas las fuentes usan https y las no oficiales están marcadas', Object.values(FORMAL.FUENTES).every(x => /^https:\/\//.test(x.url) && typeof x.oficial === 'boolean') && Object.values(FORMAL.FUENTES).filter(x => !x.oficial).every(x => x.prensa === true || /no oficial/.test(x.n)));
  ok('17 · cada indicación se clasifica: obligatorio, condicionado, recomendación o pendiente de confirmar', g.pasos.every(p => p.que.every(x => FORMAL.TIPOS[x.tipo])) && ['obligatorio', 'condicionado', 'recomendacion', 'pendiente'].every(t => g.pasos.some(p => p.que.some(x => x.tipo === t))));
  ok('17 · la guía indica la fecha de verificación', g.verificado === '11/11/2026');
  ok('17 · El Alto no tiene requisitos verificados: no se inventan, se marcan como pendientes', g.pasos.find(p => p.id === 'municipal').pend.some(t => /El Alto/.test(t)) && /No se verificó/.test(g.pasos.find(p => p.id === 'municipal').costo));
  cfg.formal.estados.seprec = 'completado'; cfg.formal.estados.sin = 'proceso';
  const g2 = FORMAL.guia(cfg);
  ok('17 · el estado de cada trámite (pendiente, en proceso, completado) se conserva en la configuración', g2.hechos === 1 && g2.pasos.find(p => p.id === 'sin').estado === 'proceso' && JSON.parse(JSON.stringify(cfg)).formal.estados.seprec === 'completado');
}

/* ===== 18. Compatibilidad con partidas guardadas ===== */
{
  const fx = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'partida-propio-v1.json'), 'utf8')), st = fx.state || fx;
  const cfg = st.cfg, antes = JSON.stringify(NP.calcular(copia(cfg)));
  ok('18 · una partida guardada sin evaluación sigue calculándose igual', JSON.stringify(NP.calcular(copia(cfg))) === antes && !cfg.evaluacion);
  const rv = EVA.revisar(copia(cfg));
  ok('18 · sin estimaciones guardadas no se inventa un informe: se piden los datos', rv.ok === false && rv.falta.length === 3);
  const c2 = copia(cfg); FORMAL.asegurar(c2);
  ok('18 · la guía se puede usar en esa partida (respuestas por defecto)', c2.formal.estados && FORMAL.guia(c2).listo === false);
  const s = NP.iniciar(NP.ejemplo());
  ok('18 · una partida nueva guarda la evaluación dentro de su configuración', s.cfg.evaluacion && s.cfg.evaluacion.est.clientesDia === 60);
}

/* ===== 19. Casos extremos y consistencia ===== */
{
  const casos = [
    ['31 días y 10 platos por cliente', { clientesDia: 200, platosCliente: 10, diasMes: 31 }],
    ['un solo cliente al día', { clientesDia: 1, platosCliente: 1, diasMes: 1 }],
    ['ventas que arrancan en 0 %', { clientesDia: 60, platosCliente: 1, diasMes: 26, arranque: 0, mesesArranque: 12 }],
    ['retiro enorme', { clientesDia: 60, platosCliente: 1, diasMes: 26, retiro: 1e6 }]];
  for (const [n, est] of casos) {
    const ev = EVA.evaluar(conEst(NP.ejemplo(), est));
    ok(`19 · ${n}: informe sin NaN y caja que cuadra`, ev.ok && sinNaN({ esp: ev.esp, pes: ev.pes, opt: ev.opt, roi: ev.roi, rec: ev.rec }) && cerca(ev.esp.cajaFin12, ev.c.caja0 + ev.esp.doce.reduce((a, m) => a + m.flujo - m.retiro, 0), 1e-4));
  }
  const malos = EVA.revisar(conEst(NP.ejemplo(), { platosCliente: 11, diasMes: 32, arranque: 120 }, { pesVentas: 95, desperdicio: 60 }));
  ok('19 · valores fuera de rango se rechazan con mensajes claros', !malos.ok && malos.err.length >= 5, malos.err);
  const neg = EVA.revisar(conEst(NP.ejemplo(), { clientesDia: -5 }));
  ok('19 · clientes negativos o cero cuentan como dato faltante', !neg.ok && neg.falta.some(x => x.k === 'clientesDia'));
  // 100 configuraciones al azar (semilla fija): el equilibrio siempre deja resultado cero y la caja siempre cuadra
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let bien = 0, n = 0;
  for (let i = 0; i < 100; i++) {
    const cfg = conEst(NP.ejemplo(), { clientesDia: 10 + rnd() * 150, platosCliente: .5 + rnd() * 2, diasMes: 20 + Math.floor(rnd() * 11), arranque: rnd() * 100, mesesArranque: Math.floor(rnd() * 7), retiro: rnd() * 3000 }, { desperdicio: rnd() * 10, factura: rnd() * 100 });
    cfg.menu.forEach(p => p.precio = +(p.precio * (.9 + rnd() * .8)).toFixed(2)); cfg.presupuesto.prestamo = Math.round(rnd() * 20000);
    const ev = EVA.evaluar(cfg); if (!ev.ok) continue; n++;
    const c = NP.calcular(cfg), B = EVA.base(cfg, c), e = ev.esp;
    // en el equilibrio: resultado antes del IUE (régimen general) o después de la cuota fija (RTS) igual a cero.
    // Única excepción: si el crédito fiscal supera al débito, el IVA del mes no puede ser negativo (se arrastra) y el equilibrio lineal no aplica.
    const okPE = !isFinite(e.pe) || (() => { const m = EVA.mes(c, B, e.pe, B.deuda0, 1); if (B.regimen === 'general' && m.ivaNeto === 0) return true; return cerca(m.antesIUE - m.cuotaRTS, 0, 1e-4) })();
    const okCaja = cerca(e.cajaFin12, c.caja0 + e.doce.reduce((a, m) => a + m.flujo - m.retiro, 0), 1e-4), okN = cerca(e.normal.caja, e.normal.ganancia + e.normal.dep + e.normal.aguinaldo + e.normal.iue - e.normal.amort, 1e-6);
    if (okPE && okCaja && okN && sinNaN(e.normal)) bien++;
  }
  ok(`19 · ${bien} de ${n} configuraciones al azar: equilibrio con resultado cero, caja que cuadra y ganancia ↔ caja coherentes`, n >= 90 && bien === n, [bien, n]);
}

/* ===== 20. El motor y las modalidades antiguas no cambian ===== */
{
  ok('20 · el motor no tiene IVA ni IT: la evaluación los estima aparte sin modificarlo', M.IUE === .25 && typeof M.IVA === 'undefined');
  ok('20 · las fichas de Comida rápida, Delivery y Venta en línea siguen en el motor', ['comida', 'delivery', 'ecommerce'].every(k => M.BIZ[k] && M.BIZ[k].name));
}

/* ===== 21. Auditoría: ventas de la partida frente a la estimación del emprendedor ===== */
{
  const cfg = conEst(NP.ejemplo(), {}), r0 = Math.random, marca = { s: 'partida abierta' };
  M.s = marca; const bizAntes = M.BIZ.propio;
  const ev = EVA.evaluar(cfg), k = ev.comp;
  ok('21 · la comparación con la partida existe y no altera la partida abierta, la ficha del motor ni Math.random', !!k && M.s === marca && M.BIZ.propio === bizAntes && Math.random === r0);
  M.s = null;
  // la trayectoria de referencia es la misma partida que se crearía (NP.iniciar) cerrada por el motor sin decisiones ni eventos
  const st = NP.iniciar(copia(cfg)); M.s = st; const rr = Math.random; Math.random = () => .5; M.closeMonth(); Math.random = rr; const u1 = st.hist[st.hist.length - 1].units; M.s = null;
  ok('21 · el mes 1 de la partida sin decisiones coincide con el cierre real del motor', cerca(k.tabla[0].motor, u1, 1e-6), [k.tabla[0].motor, u1]);
  ok('21 · la partida empieza con la demanda de la situación inicial (capacidad × factor), no con la estimación', cerca(k.iniDia, NP.calcular(cfg).platosDia, 1.5) && k.factorEscenario === NP.ESCENARIOS.nuevo.dem, [k.iniDia, NP.calcular(cfg).platosDia]);
  ok('21 · el ejemplo: el emprendedor espera 66 platos al día y la partida arranca en unos 46', cerca(k.objetivoDia, 66, 1e-9) && k.iniDia > 45 && k.iniDia < 47.5, k.iniDia);
  ok('21 · sin decisiones la partida no llega a la estimación en 12 meses y se informa una extrapolación', k.alcanza === null && k.extrapolado > 12 && k.crec > 0 && k.crec < .02, [k.alcanza, k.extrapolado, k.crec]);
  ok('21 · crecimiento necesario = (objetivo ÷ inicio)^(1/meses de arranque) − 1', cerca(k.crecNecesario, Math.pow(k.objetivo / k.ini, 1 / 3) - 1, 1e-12));
  ok('21 · la diferencia se informa como alerta', ev.alertas.some(a => a.id === 'partida-menor'));
  const ev2 = EVA.evaluar(cfg); ok('21 · reproducible: la comparación es idéntica en una segunda evaluación', JSON.stringify(ev2.comp) === JSON.stringify(k));
  const cons = conEst(NP.ejemplo(), {}); cons.escenario = 'consolidado';
  const kc = EVA.evaluar(cons).comp; ok('21 · si la partida arranca por encima de la estimación, la diferencia es negativa (estimación prudente)', kc.dif < 0 && kc.alcanza === 1, [kc.dif, kc.alcanza]);
}

/* ===== 22. Auditoría: impuestos que la partida no reproduce ===== */
{
  const ev = EVA.evaluar(conEst(NP.ejemplo(), {}));
  ok('22 · régimen general: se informa el IVA neto y el IT que la partida no descuenta', ev.regimen === 'general' && cerca(ev.impNoPartida.total, ev.esp.normal.impVentas, 1e-9) && cerca(ev.impNoPartida.iva + ev.impNoPartida.it, ev.impNoPartida.total, 1e-9) && ev.impNoPartida.total > 0);
  const ep = EVA.evaluar(conEst(puesto(), { clientesDia: 30, platosCliente: 1, diasMes: 26 }));
  ok('22 · RTS: no hay diferencia de impuestos (la cuota reemplaza al IVA, el IT y el IUE en ambos)', ep.regimen === 'rts' && ep.impNoPartida === null);
  ok('22 · el motor usa 17,21 % de cargas patronales (10 % salud + 1,71 % riesgo profesional + 2 % vivienda + 3,5 % solidario, Ley 1582)', cerca(M.CARGAS_T, .1721, 1e-12) && M.CARGAS.solidario === .035 && M.CARGAS.cns === .1 && M.CARGAS.riesgo === .0171 && M.CARGAS.vivienda === .02);
}

/* ===== 23. Auditoría de la clasificación: situaciones que parecen contradictorias ===== */
{
  // a) gana en un mes normal pero se queda sin efectivo → riesgo elevado y alerta
  const aCfg = conEst(NP.ejemplo(), { arranque: 20, mesesArranque: 9, retiro: 2000 }); aCfg.presupuesto.capital = 20000; aCfg.presupuesto.reserva = 0;
  const a2 = EVA.evaluar(aCfg);
  ok('23 · gana en un mes normal pero la caja queda en rojo → riesgo elevado, con la alerta «ganar no es tener efectivo»', a2.esp.normal.ganancia > 0 && a2.esp.cajaMin < 0 && a2.clase === 'riesgo' && a2.alertas.some(x => x.id === 'gana-sin-caja'), [a2.esp.normal.ganancia, a2.esp.cajaMin, a2.clase]);
  // b) gana en el esperado y pierde en el pesimista → se dice expresamente
  const b = EVA.evaluar(conEst(NP.ejemplo(), {}));
  ok('23 · gana en el esperado y pierde en el pesimista → alerta explícita y nunca «viable» si además se queda sin caja', b.esp.normal.ganancia > 0 && b.pes.normal.ganancia < 0 && b.alertas.some(x => x.id === 'pierde-pesimista') && b.clase !== 'viable');
  // c) punto de equilibrio dentro de la capacidad, pero mayor que las ventas estimadas → riesgo elevado
  const c = EVA.evaluar(conEst(NP.ejemplo(), { clientesDia: 40, platosCliente: 1 }));
  ok('23 · el equilibrio cabe en la capacidad pero supera lo que estimas vender → riesgo elevado y alerta', c.esp.peCap <= 1 && c.esp.ms < 0 && c.clase === 'riesgo' && c.alertas.some(x => x.id === 'pe-sobre-estimacion'));
  // d) ROI positivo con recuperación lenta → alerta
  let d = null; for (const cl of [52, 54, 56, 58, 60]) { const e = EVA.evaluar(conEst(NP.ejemplo(), { clientesDia: cl, retiro: 0 })); if (e.roi.ok && e.roi.v > 0 && e.esp.recup > 12) { d = e; break } }
  ok('23 · un ROI positivo con recuperación de más de 12 meses se explica como «buen ROI no es recuperar pronto»', !d || d.alertas.some(x => x.id === 'roi-lento'), d && [d.roi.v, d.esp.recup]);
  // e) barrido determinista: ninguna clasificación contradice sus propios criterios
  let semilla = 7; const azar = () => (semilla = (semilla * 1103515245 + 12345) % 2147483648) / 2147483648; let n = 0, malos = [];
  for (let i = 0; i < 400; i++) {
    const cfg = NP.ejemplo(), pf = .7 + azar() * .9; cfg.menu.forEach(p => p.precio = Math.round(p.precio * pf * 100) / 100); cfg.presupuesto.capital = Math.round(cfg.presupuesto.capital * (.5 + azar() * 1.5));
    conEst(cfg, { clientesDia: Math.round(15 + azar() * 110), platosCliente: [1, 1.1, 1.2, 1.5][Math.floor(azar() * 4)], arranque: [20, 60, 100][Math.floor(azar() * 3)], mesesArranque: [0, 3, 9][Math.floor(azar() * 3)], retiro: [0, 2000, 4000][Math.floor(azar() * 3)] });
    const e = EVA.evaluar(cfg); if (!e.ok) continue; n++;
    const x = e.esp, N = x.normal;
    if (N.ganancia >= 0 && x.cajaMin < 0 && e.clase !== 'riesgo') malos.push('gana sin caja');
    if (x.ms < 0 && e.clase !== 'riesgo') malos.push('ventas bajo el equilibrio');
    if (e.clase === 'viable' && (x.ganancia12 < 0 || x.cajaMin < x.pagosFijosMes || e.pes.cajaMin < 0 || !x.recup)) malos.push('viable incoherente');
    if (e.clase === 'riesgo' && e.criterios.filter(k => k.grupo === 'rojo').every(k => k.ok)) malos.push('riesgo sin criterio rojo');
    if (N.ganancia >= 0 && e.pes.normal.ganancia < 0 && !e.alertas.some(a => a.id === 'pierde-pesimista')) malos.push('falta alerta pesimista');
  }
  ok(`23 · barrido de ${n} negocios: ninguna clasificación contradice sus criterios y todas las situaciones dudosas tienen su alerta`, n > 300 && malos.length === 0, malos.slice(0, 5));
}

/* ===== 24. Auditoría de la guía: Santa Cruz de la Sierra, Sucre y aportes ===== */
{
  const base = { forma: 'unipersonal', trabajadores: 'si', local: 'alquilado', alimentos: 'elabora' };
  const g = m => { const cfg = NP.ejemplo(); FORMAL.asegurar(cfg); Object.assign(cfg.formal, base, m); return FORMAL.guia(cfg, EVA.evaluar(conEst(cfg, {}))) };
  const scz = g({ departamento: 'Santa Cruz', municipio: 'Santa Cruz de la Sierra' }), mu = scz.pasos.find(p => p.id === 'municipal');
  ok('24 · Santa Cruz: la guía cita la Ley 1879 (ficha ambiental) y la Ley 1889 (exención para emprendimientos) con enlaces del GAMSCS', mu.que.some(x => /1879/.test(x.t)) && mu.que.some(x => /1889/.test(x.t)) && mu.links.includes('sczGaceta') && mu.links.includes('sczDig'));
  ok('24 · Santa Cruz: lo no verificado (requisitos, costo y plazo de la licencia nueva) sigue como pendiente', mu.pend.some(x => /pendientes de confirmar/.test(x)) && /No se verificó/.test(mu.costo));
  ok('24 · Santa Cruz: el carnet sanitario del SEDES aparece como condicionado y con su fuente de prensa marcada', scz.pasos.find(p => p.id === 'sanitario').que.some(x => /SEDES/.test(x.t)) && FORMAL.FUENTES.sedesScz.prensa === true && FORMAL.FUENTES.sedesScz.oficial === false);
  const sczP = g({ departamento: 'Santa Cruz', municipio: 'Santa Cruz de la Sierra', local: 'puesto' });
  ok('24 · Santa Cruz con puesto: aparece el reglamento de los mercados municipales (DM 18/2021)', sczP.pasos.find(p => p.id === 'municipal').links.includes('sczMercados'));
  const su = g({ departamento: 'Chuquisaca', municipio: 'Sucre' }).pasos.find(p => p.id === 'municipal');
  ok('24 · Sucre: requisitos del RG.M. 144/2007 con plazo de 5 días hábiles y aviso de vigencia por confirmar', su.docs.some(x => /formulario RAE/.test(x)) && /5 días hábiles/.test(su.plazo) && su.links.includes('sucreLic') && su.pend.some(x => /vigente/.test(x)));
  const otro = g({ departamento: 'Beni', municipio: 'Trinidad' }).pasos.find(p => p.id === 'municipal');
  ok('24 · otros municipios: no se inventa nada (todo pendiente y sin enlace)', otro.pend.length > 0 && !!otro.sinEnlace && otro.links.length === 0);
  const lab = scz.pasos.find(p => p.id === 'laboral');
  ok('24 · aportes: la guía usa 3,5 % solidario (7,21 % patronal de largo plazo) + 10 % salud = 17,21 %, igual que el motor', lab.que.some(x => /3,5 %/.test(x.t) && /7,21 %/.test(x.t) && /17,21 %/.test(x.t)) && !lab.que.some(x => /6,71 %/.test(x.t)) && lab.links.includes('ley1582'));
}

/* ===== 25. Textos de los criterios: nunca contradicen el resultado ===== */
{
  const ev = EVA.evaluar(conEst(NP.ejemplo(), {})), pes = ev.criterios.find(x => x.id === 'pesimista');
  ok('25 · ejemplo: el criterio pesimista falla (caja mínima negativa) y se lee «te quedarías sin efectivo»', !pes.ok && ev.pes.cajaMin < 0 && pes.texto === 'En el escenario pesimista te quedarías sin efectivo' && !/no te quedas sin efectivo/.test(pes.texto));
  let semilla = 11; const azar = () => (semilla = (semilla * 1103515245 + 12345) % 2147483648) / 2147483648, malos = [];
  for (let i = 0; i < 200; i++) {
    const cfg = NP.ejemplo(); cfg.menu.forEach(p => p.precio = Math.round(p.precio * (.7 + azar() * .9) * 100) / 100);
    const e = EVA.evaluar(conEst(cfg, { clientesDia: Math.round(15 + azar() * 110), arranque: [20, 60, 100][Math.floor(azar() * 3)], retiro: [0, 2000, 4000][Math.floor(azar() * 3)] })); if (!e.ok) continue;
    for (const k of e.criterios) if (!k.tNo || k.texto !== (k.ok ? k.t : k.tNo)) malos.push(k.id);
  }
  ok('25 · en 200 negocios, cada criterio muestra su texto afirmativo si se cumple y el negativo si no', malos.length === 0, malos.slice(0, 5));
}

/* ===== 26. Opción de arranque de la partida (U1) ===== */
{
  const base = conEst(NP.ejemplo(), {}), c0 = NP.calcular(base);
  ok('26 · sin elegir (como las partidas anteriores), la partida usa la situación inicial habitual', base.inicio === undefined && c0.inicio === 'habitual' && c0.platosDia === Math.round(c0.capDia * NP.ESCENARIOS.nuevo.dem));
  const hab = copia(base); hab.inicio = 'habitual';
  ok('26 · «habitual» da exactamente la misma ficha del motor que no elegir nada', JSON.stringify(NP.construirNegocio(hab)) === JSON.stringify(NP.construirNegocio(base)));
  const est = copia(base); est.inicio = 'estimado'; const ce = NP.calcular(est);
  ok('26 · «estimado»: platos al día = clientes × platos por cliente × % del primer mes (60 × 1,1 × 60 % = 39,6)', ce.inicio === 'estimado' && cerca(ce.platosDia, 39.6, 1e-9) && ce.platosHabitual === c0.platosDia);
  const s1 = NP.iniciar(est), s0 = NP.iniciar(copia(base));
  ok('26 · la partida con arranque estimado empieza con esos clientes; reputación, satisfacción y deuda siguen la situación inicial', cerca(s1.cust, 39.6 * NP.DIAS * 12 / NP.FREQ, 1e-6) && s1.rep === s0.rep && s1.sat === s0.sat && s1.debt === s0.debt && s1.cash === s0.cash);
  ok('26 · la comparación del informe sigue la opción elegida (mes 1 de la partida ≈ tu estimación del mes 1)', cerca(EVA.evaluar(est).comp.iniDia, 39.6, 1) && !cerca(EVA.evaluar(base).comp.iniDia, 39.6, 3));
  const per = copia(est); per.escenario = 'personalizado'; per.esc.platosDia = 55;
  ok('26 · con la situación «Personalizado» manda lo que escribiste en el paso 5 (la opción no se aplica)', NP.calcular(per).inicio === 'habitual' && NP.calcular(per).platosDia === 55);
  const sinEst = copia(base); sinEst.inicio = 'estimado'; sinEst.evaluacion.est.clientesDia = null;
  ok('26 · sin estimaciones completas, «estimado» no inventa ventas: se usa la situación habitual', NP.calcular(sinEst).inicio === 'habitual' && NP.calcular(sinEst).platosDia === c0.platosDia);
  // partida antigua guardada: su configuración no tiene «inicio» y se reconstruye igual
  const fx = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'partida-propio-v1.json'), 'utf8')), stF = fx.state ? (typeof fx.state === 'string' ? JSON.parse(fx.state) : fx.state) : fx, cfgF = stF.cfg;
  ok('26 · la partida antigua guardada no tiene la opción y se reconstruye con la situación habitual', cfgF && cfgF.inicio === undefined && NP.calcular(cfgF).inicio === 'habitual');
  const cE = copia(est); cE.inicio = 'estimado'; const b1 = JSON.stringify(NP.construirNegocio(cE)); const b2 = JSON.stringify(NP.construirNegocio(JSON.parse(JSON.stringify(cE))));
  ok('26 · una partida creada con arranque estimado se reconstruye igual al recuperarla (la opción viaja en la configuración)', b1 === b2);
  ok('26 · el motor y las modalidades antiguas no usan la opción', ['comida', 'delivery', 'ecommerce'].every(k => !/inicio/.test(JSON.stringify(Object.keys(M.BIZ[k])))));
}

/* ===== 27. Criterio J: resistencia al escenario pesimista ===== */
{
  const J = (cfg) => { const e = EVA.evaluar(cfg); return { e, j: e.resistencia, k: e.criterios.find(x => x.id === 'resiste') } };
  // ejemplo: pierde en el pesimista y además su caja queda en rojo → falla las tres condiciones
  const a = J(conEst(NP.ejemplo(), {}));
  ok('27 · el criterio J está entre los criterios ámbar, con su texto afirmativo y negativo', a.k && a.k.grupo === 'ambar' && /no pierdes dinero, o la pérdida es pequeña/.test(a.k.t) && /perderías demasiado/.test(a.k.tNo));
  ok('27 · ejemplo: pierde Bs 2.209 al mes (22 % de los pagos fijos), caja mínima negativa → J no se cumple y se lee en negativo', a.j.pierde && !a.j.c1 && !a.j.c2 && !a.k.ok && a.k.texto === a.k.tNo && cerca(a.j.perdida, -a.e.pes.normal.ganancia, 1e-9));
  ok('27 · las tres condiciones usan las fórmulas acordadas', cerca(a.j.ratio, a.j.perdida / a.e.esp.pagosFijosMes, 1e-12) && cerca(a.j.liquidez, a.e.pes.cajaMin / a.e.esp.pagosFijosMes, 1e-12) && cerca(a.j.consumo, -(a.e.pes.normal.caja - a.e.retiro), 1e-9));
  // sin pérdida en el pesimista → se cumple sin evaluar las condiciones
  const b = J(conEst(NP.ejemplo(), { clientesDia: 110, retiro: 0 }));
  ok('27 · si en el pesimista no pierde, el criterio se cumple («sin pérdida»)', b.e.pes.normal.ganancia >= 0 && b.k.ok && /sin pérdida/.test(b.k.valor));
  // función pura: condiciones simultáneas y caja que no se reduce
  const esp = { pagosFijosMes: 10000 }, pes = (g, caja, cajaMin, cajaFin12) => ({ normal: { ganancia: g, caja }, cajaMin, cajaFin12 });
  const r1 = EVA.resistencia(esp, pes(-500, -900, 15000, 15000), 0);
  ok('27 · pierde 5 %, caja mínima 1,5 meses, autonomía 16,7 meses → se cumplen las tres', r1.ok && r1.c1 && r1.c2 && r1.c3 && cerca(r1.autonomia, 15000 / 900, 1e-12));
  ok('27 · basta que falle una condición: pérdida 11 %', !EVA.resistencia(esp, pes(-1100, -900, 15000, 15000), 0).ok);
  ok('27 · basta que falle una condición: caja mínima de 0,9 meses', !EVA.resistencia(esp, pes(-500, -900, 9000, 15000), 0).ok);
  ok('27 · basta que falle una condición: autonomía de 5 meses', !EVA.resistencia(esp, pes(-500, -3000, 15000, 15000), 0).ok);
  ok('27 · los retiros cuentan en el consumo de caja', EVA.resistencia(esp, pes(-500, -900, 15000, 15000), 2000).consumo === 2900);
  const r0 = EVA.resistencia(esp, pes(-500, 300, 15000, 15000), 0);
  ok('27 · si un mes del pesimista no consume caja, no se inventa una autonomía: «la caja no se reduce»', r0.autonomia === null && r0.c3 && /la caja no se reduce/.test(r0.valor) && !/\d+ meses de autonomía/.test(r0.valor));
  const rL = EVA.resistencia(esp, pes(-500, -10, 15000, 15000), 0);
  ok('27 · una autonomía enorme (consumo mínimo) se muestra acotada: «más de 36 meses»', rL.autonomia > 36 && /más de 36 meses de autonomía/.test(rL.valor));
  // los 78 negocios viables que pierden en el pesimista (mismo barrido determinista de la auditoría)
  let semilla = 12345; const rnd = () => (semilla = (semilla * 1103515245 + 12345) % 2147483648) / 2147483648, pick = x => x[Math.floor(rnd() * x.length)];
  let ctTemp = 0, ctEstr = 0, ctARiesgo = 0, ctOtros = 0, ctRec = 0; let pierden = 0, cambian = 0, otros = 0, incoh = 0, consumen = 0, consumenRet = 0, evaluables = 0, faltaDinero = 0, reservaMayor = 0, otraCausa = 0;
  for (let i = 0; i < 3000; i++) {
    const cfg = NP.ejemplo(), pf = .7 + rnd() * .9; cfg.menu.forEach(p => p.precio = Math.round(p.precio * pf * 100) / 100);
    const est = EVA.asegurar(cfg).est; est.clientesDia = Math.round(15 + rnd() * 110); est.platosCliente = pick([1, 1.1, 1.2, 1.5]); est.diasMes = pick([22, 26, 30]);
    est.arranque = pick([20, 40, 60, 80, 100]); est.mesesArranque = pick([0, 2, 3, 6, 9]); est.retiro = pick([0, 1000, 2000, 4000]);
    cfg.presupuesto.capital = Math.round(cfg.presupuesto.capital * (.5 + rnd() * 1.5));
    const e = EVA.evaluar(cfg);
    if (!e.ok) { const m = e.motivo === 'config' && e.errores.length === 1 ? e.errores[0].t : ''; if (/superan el dinero disponible/.test(m)) faltaDinero++; else if (/La reserva para emergencias .* es mayor que la caja/.test(m)) reservaMayor++; else otraCausa++; continue }
    evaluables++;
    { const T = e.capitalTrabajo, sinCT = e.criterios.filter(x => x.id !== 'capitalTrabajo'), k0 = sinCT.some(x => x.grupo === 'rojo' && !x.ok) ? 'riesgo' : sinCT.every(x => x.ok) ? 'viable' : 'ajustes';
      if (!T.ok) { T.tipo === 'temporal' ? ctTemp++ : ctEstr++; const r = e.rec.find(x => x.id === 'capital-trabajo'); if (r && r.sim && r.sim.cumple) ctRec++ }
      if (k0 !== e.clase) { if (k0 === 'ajustes' && e.clase === 'riesgo' && T.tipo === 'estructural') ctARiesgo++; else ctOtros++ } }
    const sinJ = e.criterios.filter(x => x.id !== 'resiste' && x.id !== 'capitalTrabajo'), claseSinJ = sinJ.some(x => x.grupo === 'rojo' && !x.ok) ? 'riesgo' : sinJ.every(x => x.ok) ? 'viable' : 'ajustes';
    if (e.capitalTrabajo.tipo === 'estructural') { /* contado arriba: capital de trabajo */ }
    else if (claseSinJ === 'viable' && e.pes.normal.ganancia < 0) { pierden++; if (e.clase === 'ajustes') cambian++; if (e.clase === 'riesgo') incoh++ }
    else if (claseSinJ === 'viable' && e.clase === 'ajustes' && e.resistencia.activa && e.resistencia.causa !== 'perdida') { consumen++; if (e.resistencia.causa === 'retiros' && est.retiro > 0) consumenRet++ } // no pierden, pero consumen caja
    else if (claseSinJ !== e.clase) otros++;
    if (e.clase === 'viable' && !e.resistencia.ok) incoh++;
  }
  ok(`27 · barrido: las 3.000 configuraciones quedan contabilizadas (${evaluables} evaluables + ${faltaDinero} con capital menor que los gastos iniciales + ${reservaMayor} con reserva mayor que la caja que queda; ninguna por otra causa)`, evaluables + faltaDinero + reservaMayor + otraCausa === 3000 && evaluables === 2509 && faltaDinero === 298 && reservaMayor === 193 && otraCausa === 0, { evaluables, faltaDinero, reservaMayor, otraCausa });
  ok(`27 · barrido: de los ${pierden} viables que pierden en el pesimista, ${cambian} pasan a «Necesita ajustes»; ningún otro negocio cambia y ninguno pasa a «Riesgo elevado»`, pierden === 78 && cambian === 48 && otros === 0 && incoh === 0, { pierden, cambian, otros, incoh });
  ok(`27 · barrido: además, ${consumen} viables que no pierden pero cuyos retiros consumen la caja en el pesimista pasan a «Necesita ajustes» (todos por retiros)`, consumen === 9 && consumenRet === 9, { consumen, consumenRet });
  ok(`27 · barrido, capital de trabajo: ${ctTemp} faltantes temporales (ámbar) y ${ctEstr} estructurales (rojo); solo ${ctARiesgo} negocios cambian de clase (de «Necesita ajustes» a «Riesgo elevado») y ningún viable cambia; las 15 recomendaciones cubren el faltante`, ctTemp === 10 && ctEstr === 5 && ctARiesgo === 4 && ctOtros === 0 && ctRec === 15, { ctTemp, ctEstr, ctARiesgo, ctOtros, ctRec });
}

/* ===== 28. Etapa 1 de la auditoría: indicadores informativos (no cambian la clasificación) ===== */
{
  // 1) inversión cero: no hay recuperación que calcular
  const z = NP.ejemplo(); z.presupuesto.equipos = 0; z.presupuesto.acondicionamiento = 0; z.insumos.forEach(x => x.cantidad = 0);
  const ez = EVA.evaluar(conEst(z, {})), kz = ez.criterios.find(x => x.id === 'recupera');
  ok('28 · inversión cero: no se calcula la recuperación (antes «1 meses») y el criterio dice «sin inversión»', ez.inversion === 0 && ez.esp.recup === null && ez.esp.recupConRetiro === null && kz.ok && kz.valor === 'sin inversión' && !ez.roi.ok);
  const e0 = EVA.evaluar(conEst(NP.ejemplo(), {}));
  ok('28 · con inversión, la recuperación no cambia (7 meses; 27 con retiros)', e0.esp.recup === 7 && e0.esp.recupConRetiro === 27);
  // 2) alertas de demanda
  ok('28 · el ejemplo (50 % de la capacidad) no tiene alerta de capacidad', !e0.alertas.some(a => a.id === 'demanda-capacidad'));
  const alta = EVA.evaluar(conEst(NP.ejemplo(), { clientesDia: 105 })), uso = 105 * 1.1 / alta.capDia;
  ok(`28 · con ${(uso * 100).toFixed(1)} % de la capacidad (> 85 %) aparece la alerta de demanda exigente`, uso > .85 && alta.alertas.some(a => a.id === 'demanda-capacidad' && /exige usar el 87,3 %/.test(a.t)));
  ok('28 · el ejemplo (60 % → 100 % en 3 meses = 18,6 % al mes) tiene alerta de crecimiento alto', e0.alertas.some(a => a.id === 'crecimiento-alto' && /18,6 %/.test(a.t)));
  const lento = EVA.evaluar(conEst(NP.ejemplo(), { arranque: 80, mesesArranque: 6 })), gL = Math.pow(1 / .8, 1 / 6) - 1;
  ok(`28 · un arranque de 80 % → 100 % en 6 meses (${(gL * 100).toFixed(1)} % al mes) no tiene alerta`, gL < .1 && !lento.alertas.some(a => a.id === 'crecimiento-alto'));
  ok('28 · las alertas de demanda no cambian la clasificación', alta.clase === EVA.evaluar(conEst(NP.ejemplo(), { clientesDia: 105 }), { interno: true }).clase);
  // 3) sueldo de referencia del dueño
  const s = e0.sueldoDueno, costo = M.SMN * (1 + M.CARGAS_T + M.AGUINALDO);
  ok('28 · sueldo del dueño: por defecto el salario mínimo con aportes y aguinaldo (Bs 4.142,93)', s.aplica && s.porDefecto && s.sueldo === M.SMN && cerca(s.costo, costo, 1e-9) && cerca(s.costo, 4142.93, .01));
  ok('28 · el ejemplo pasaría de ganar Bs 2.118 a perder Bs 1.318,51 si pagara el trabajo del dueño', cerca(s.ganancia, e0.esp.normal.ganancia, 1e-9) && cerca(s.gananciaConSueldo, -1318.51, .01) && s.peDiaConSueldo > s.peDia);
  const conS = copia(NP.ejemplo()); conEst(conS, { sueldoDueno: 2000 }); const es = EVA.evaluar(conS);
  ok('28 · el sueldo de referencia es editable y NO cambia la clasificación ni los criterios', es.sueldoDueno.sueldo === 2000 && !es.sueldoDueno.porDefecto && es.clase === e0.clase && JSON.stringify(es.criterios) === JSON.stringify(e0.criterios) && cerca(es.esp.normal.ganancia, e0.esp.normal.ganancia, 1e-9));
  const noTrab = copia(NP.ejemplo()); noTrab.personal.duenoTrabaja = false; noTrab.personal.puestos.push({ id: 'x', n: 'Cocinero', cantidad: 1, jornada: 1, sueldo: 3300 });
  ok('28 · si el dueño no trabaja en el negocio, el indicador no aplica', EVA.evaluar(conEst(noTrab, {})).sueldoDueno.aplica === false);
  const neg = copia(NP.ejemplo()); conEst(neg, { sueldoDueno: -1 });
  ok('28 · un sueldo de referencia negativo se pide corregir', !EVA.evaluar(neg).ok && EVA.revisar(neg).err.some(x => /sueldo de referencia/.test(x)));
  // 4) rentabilidad por plato
  const k = e0.porPlato, N = e0.esp.normal;
  ok('28 · por plato: aporte del mes = platos al mes × aporte de cada uno; la suma = platos del mes × aporte ponderado', k.platos.every(p => cerca(p.aporteMes, p.platosMes * p.mc, 1e-9)) && cerca(k.total, N.u * e0.esp.mcP, 1e-6) && cerca(k.platos.reduce((a, p) => a + p.parte, 0), 1, 1e-12));
  ok('28 · el más rentable es la Hamburguesa clásica (Bs 3.866) y el menos, la doble (Bs 2.476)', k.platos[k.mas].n === 'Hamburguesa clásica' && cerca(k.platos[k.mas].aporteMes, 3866, 1) && k.platos[k.menos].n === 'Hamburguesa doble' && cerca(k.platos[k.menos].aporteMes, 2476, 1));
  ok('28 · la suma de aportes difiere del margen solo en el crédito fiscal de los servicios (régimen general)', cerca(N.margen - k.total, e0.esp.credFijo, 1e-6));
  // 5) sensibilidad
  const S = e0.sensibilidad, fila = id => S.filas.find(f => f.id === id);
  ok('28 · sensibilidad: 5 variables con ±10 %', S.pct === .1 && ['precio', 'ventas', 'ingredientes', 'sueldos', 'alquiler'].every(id => fila(id)));
  const vp = conEst(NP.ejemplo(), {}); vp.menu.forEach(p => p.precio = Math.round(p.precio * .9 * 100) / 100); const rp = EVA.evaluar(vp, { interno: true });
  ok('28 · −10 % de precio = misma evaluación completa con los precios bajados (−Bs 2.919; riesgo elevado)', cerca(fila('precio').menos.ganancia, rp.esp.normal.ganancia, 1e-9) && cerca(fila('precio').menos.dif, -2919, 1) && fila('precio').menos.clase === 'riesgo');
  ok('28 · en la fila de precios los clientes no cambian (sin elasticidad)', cerca(rp.esp.u, e0.esp.u, 1e-9));
  ok('28 · ingredientes ±10 % = ∓Bs 1.727; ventas ±10 % = ±Bs 992; alquiler ±10 % = ∓Bs 175', cerca(fila('ingredientes').mas.dif, -1727, 1) && cerca(fila('ventas').mas.dif, 992, 1) && cerca(fila('alquiler').mas.dif, -175, 1));
  ok('28 · sueldos −10 % no se calcula (quedarían bajo el salario mínimo); +10 % = −Bs 466', !fila('sueldos').menos.ok && /salario mínimo/.test(fila('sueldos').menos.motivo) && cerca(fila('sueldos').mas.dif, -466, 1));
  ok('28 · la variable que más influye es el precio', S.masInfluyente === 'precio');
  const cfgS = conEst(NP.ejemplo(), {}), antes = JSON.stringify(cfgS); EVA.evaluar(cfgS);
  ok('28 · la sensibilidad no modifica la configuración original ni la clasificación', JSON.stringify(cfgS) === antes && EVA.evaluar(cfgS).clase === e0.clase);
  const sinAlq = conEst(NP.ejemplo(), {}); sinAlq.gastos.alquiler = 0;
  ok('28 · sin alquiler, esa fila dice «no aplica»', EVA.evaluar(sinAlq).sensibilidad.filas.find(f => f.id === 'alquiler').aplica === false);
  // la clasificación es la misma con y sin los indicadores informativos, en 300 negocios
  let semilla = 99; const azar = () => (semilla = (semilla * 1103515245 + 12345) % 2147483648) / 2147483648; let distintos = 0, n = 0;
  for (let i = 0; i < 300; i++) { const cfg = NP.ejemplo(); cfg.menu.forEach(p => p.precio = Math.round(p.precio * (.7 + azar() * .9) * 100) / 100); conEst(cfg, { clientesDia: Math.round(15 + azar() * 110), arranque: [20, 60, 100][Math.floor(azar() * 3)], retiro: [0, 2000, 4000][Math.floor(azar() * 3)], sueldoDueno: [null, 1000, 5000][Math.floor(azar() * 3)] }); const a = EVA.evaluar(cfg), b = EVA.evaluar(cfg, { interno: true }); if (!a.ok) continue; n++; if (a.clase !== b.clase || JSON.stringify(a.criterios) !== JSON.stringify(b.criterios)) distintos++ }
  ok(`28 · en ${n} negocios, los indicadores informativos no cambian ninguna clasificación ni criterio`, n > 200 && distintos === 0);
}

/* 29 · Recomendaciones: problema → acción → resultado esperado (calculado repitiendo la evaluación con la acción aplicada) */
{
  const cfg = conEst(NP.ejemplo(), {}), antes = JSON.stringify(cfg), ev = EVA.evaluar(cfg);
  ok('29 · todas las recomendaciones tienen problema, acción y resultado esperado', ev.rec.length > 0 && ev.rec.every(x => x.id && x.problema && x.accion && x.resultado && x.t), ev.rec.map(x => x.id));
  ok('29 · calcular los resultados no modifica la configuración ni deja funciones en el informe', JSON.stringify(cfg) === antes && ev.rec.every(x => !('aplicar' in x) && !('fijo' in x)));
  ok('29 · siguen siendo como máximo seis, ordenadas por prioridad', ev.rec.length <= 6 && ev.rec.every((x, i, a) => !i || a[i - 1].p <= x.p));
  // criterio J: el ejemplo pierde 22 % en el pesimista → la acción ataca la pérdida, no ofrece una reserva que no alcanza
  const rj = ev.rec.find(x => x.id === 'resiste');
  ok('29 · el ejemplo recibe una recomendación para el criterio J (antes no había ninguna)', !!rj && /pesimista perderías/.test(rj.problema) && /sube tus precios/.test(rj.accion), ev.rec.map(x => x.id));
  ok('29 · ya no se ofrece «una reserva de Bs 37.665 te protegería» (no cambiaba la clasificación)', !ev.rec.some(x => x.id === 'reserva' || /te protegería/.test(x.t)));
  const m = /en promedio Bs ([\d.,]+) por plato \(([\d,]+) %\)/.exec(rj.accion), k = +m[2].replace(',', '.') / 100;
  const v = copia(cfg); v.menu.forEach(p => p.precio = Math.round(p.precio * (1 + (rj.sim.despues.pesGanancia, k)) * 100) / 100);
  const falta = ev.resistencia.perdida - EVA.J_PERDIDA * ev.resistencia.F;
  ok('29 · la acción de J mejora el resultado mensual del pesimista en lo que falta para el 10 %', cerca(rj.sim.despues.pesGanancia - rj.sim.antes.pesGanancia, falta, falta * .02), [rj.sim.antes.pesGanancia, rj.sim.despues.pesGanancia, falta]);
  ok('29 · el resultado esperado dice la verdad: tras la acción la evaluación sigue en «Necesita ajustes» y nombra lo que queda', rj.sim.despues.clase === 'ajustes' && /seguiría en «Puede ser rentable, pero necesita ajustes»/.test(rj.resultado) && /Quedaría por resolver/.test(rj.resultado) && rj.sim.pendientes.some(x => x.id === 'pesimista'), rj.resultado);
  // resultado = evaluación completa de la configuración con la acción aplicada (comprobación independiente)
  const bajo = conEst(NP.ejemplo(), { clientesDia: 52, retiro: 0 }), eb = EVA.evaluar(bajo), rp = eb.rec.find(x => x.id === 'precio');
  const mp = /\(([\d,]+) %\)/.exec(rp.accion), kp = (rp.sim.despues.ganancia, null);
  const dpTxt = /en promedio Bs ([\d.,]+) por plato/.exec(rp.accion)[1], dp = +dpTxt.replace('.', '').replace(',', '.');
  const vb = copia(bajo), kk = (eb.esp.F / (eb.esp.u * .8) - eb.esp.mcP) / (1 - eb.B.tv) / eb.esp.normal.precio; vb.menu.forEach(p => p.precio = Math.round(p.precio * (1 + kk) * 100) / 100);
  const ei = EVA.evaluar(vb, { interno: true });
  ok('29 · «sube tus precios»: el resultado coincide con evaluar aparte la configuración modificada', !!rp && cerca(rp.sim.despues.ganancia, ei.esp.normal.ganancia, .005) && cerca(rp.sim.despues.ms, ei.esp.ms, 1e-9) && rp.sim.despues.clase === ei.clase, [rp.sim.despues, ei.esp.ms]);
  ok('29 · «sube tus precios» lleva el margen de seguridad a 20 % (objetivo cumplido) y lo dice', rp.sim.cumple === true && rp.sim.despues.ms >= .2 - 2e-3 && /margen de seguridad pasaría de/.test(rp.resultado) && /Con eso se cumple este punto/.test(rp.resultado), [rp.sim.despues.ms, rp.resultado]);
  ok('29 · la recomendación de precio avisa que supone los mismos clientes', /mismos clientes/.test(rp.resultado));
  const rg = eb.rec.find(x => x.id === 'gastos'), rv = eb.rec.find(x => x.id === 'ventas');
  ok('29 · «reduce gastos fijos» y «vende más» también llegan al 20 % según su propio cálculo', !!rg && !!rv && rg.sim.cumple === true && rv.sim.cumple === true && cerca(rg.sim.despues.ms, .2, 2e-3) && rv.sim.despues.ms >= .2 - 1e-6, [rg && rg.sim.despues.ms, rv && rv.sim.despues.ms]);
  // caja en rojo con ganancia: más capital resuelve el criterio de caja
  const lento = conEst(NP.ejemplo(), { arranque: 20, mesesArranque: 9, retiro: 0 }), el = EVA.evaluar(lento), rc = el.rec.find(x => x.id === 'caja');
  ok('29 · caja en rojo por arranque lento (negocio que sí gana): se recomienda capital y con él la caja deja de estar en rojo', el.esp.normal.ganancia > 0 && el.esp.cajaMin < 0 && !!rc && rc.sim.cumple === true && rc.sim.despues.cajaMin >= 0 && cerca(rc.sim.despues.cajaMin, el.esp.pagosFijosMes * .5, 1), rc && [rc.sim.despues.cajaMin, el.esp.pagosFijosMes]);
  // pérdida estructural: no se recomienda capital como solución
  const pierde = conEst(NP.ejemplo(), { clientesDia: 30, retiro: 0 }), ep = EVA.evaluar(pierde), re = ep.rec.find(x => x.id === 'caja-estructural');
  ok('29 · negocio que pierde todos los meses: no se recomienda capital como solución (solo financiaría pérdidas)', ep.esp.normal.ganancia < 0 && ep.esp.cajaMin < 0 && !!re && !ep.rec.some(x => x.id === 'caja') && /solo financia las pérdidas/.test(re.resultado) && /corrige el margen o los gastos/.test(re.accion) && re.sim === null, ep.rec.map(x => x.id));
  ok('29 · ese mismo negocio conserva la cifra de cuánto faltaría, con la advertencia', /Te faltarían unos Bs/.test(re.t) && /solo financiaría las pérdidas/.test(re.t));
  // retiros mayores que la ganancia
  const ret = conEst(NP.ejemplo(), { retiro: 4000 }), er = EVA.evaluar(ret), rr = er.rec.find(x => x.id === 'retiro');
  ok('29 · retiros mayores que la ganancia: la acción fija un tope y el resultado muestra la caja con ese tope', !!rr && rr.sim.cumple === true && rr.sim.despues.retiro === Math.floor(er.esp.normal.ganancia) && rr.sim.despues.cajaFin12 > rr.sim.antes.cajaFin12, rr && rr.sim);
  // J con pérdida pequeña y caja insuficiente → reserva suficiente para cumplir J
  let jr = null; for (const cl of [62, 64, 66, 68, 70, 72, 74, 76]) for (const cap of [.75, .8, .9, 1]) { const c = conEst(NP.ejemplo(), { clientesDia: cl, retiro: 0 }); c.presupuesto.capital = Math.round(c.presupuesto.capital * cap); const e = EVA.evaluar(c); if (e.ok && e.resistencia.pierde && e.resistencia.c1 && !e.resistencia.ok && e.esp.cajaMin >= 0) { jr = e; break } if (jr) break }
  const rjr = jr && jr.rec.find(x => x.id === 'resiste');
  ok('29 · J con pérdida pequeña pero caja corta: la reserva recomendada hace que se cumpla J', !jr || (!!rjr && /reserva/.test(rjr.accion) && rjr.sim.cumple === true), jr ? rjr && rjr.sim : 'sin caso en la búsqueda');
  ok('29 · el caso anterior existe en la búsqueda (la prueba no pasa en vacío)', !!jr);
  // las recomendaciones no cambian la clasificación ni los criterios
  const i1 = EVA.evaluar(conEst(NP.ejemplo(), {}), { interno: true });
  ok('29 · la clasificación y los criterios son los mismos con y sin el cálculo de resultados', i1.clase === ev.clase && JSON.stringify(i1.criterios) === JSON.stringify(ev.criterios));
}

/* 30 · ROI y recuperación: del negocio y del propietario (informativo) */
{
  const sin = conEst(NP.ejemplo(), {}), e0 = EVA.evaluar(sin), R0 = e0.roiSep;
  ok('30 · sin deuda, el ROI del negocio es el ROI de siempre (ganancia 12 meses ÷ inversión inicial)', !R0.hayDeuda && cerca(R0.negocio.v, e0.roi.v, 1e-12) && R0.negocio.recup === e0.esp.recup && cerca(R0.negocio.base, 19313.13, .005));
  ok('30 · sin deuda, el ROI del propietario usa la misma ganancia y divide entre todo el capital propio (Bs 30.000)', cerca(R0.dueno.ganancia, R0.negocio.ganancia, 1e-9) && R0.dueno.base === 30000 && cerca(R0.dueno.v, e0.esp.ganancia12 / 30000, 1e-12));
  ok('30 · ejemplo: ROI del negocio 90,5 % (7 meses) y de tu dinero 58,3 % (10 meses)', cerca(R0.negocio.v, .9054, 5e-4) && R0.negocio.recup === 7 && cerca(R0.dueno.v, .5828, 5e-4) && R0.dueno.recup === 10, R0);
  const con = conEst(NP.ejemplo(), {}); con.presupuesto.capital = 10000; con.presupuesto.prestamo = 20000; const e1 = EVA.evaluar(con), R1 = e1.roiSep;
  ok('30 · préstamo de Bs 20.000 con Bs 10.000 propios: el ROI del negocio no cambia (no depende de quién pone el dinero)', R1.hayDeuda && cerca(R1.negocio.v, R0.negocio.v, 1e-9) && R1.negocio.recup === R0.negocio.recup, [R1.negocio.v, R0.negocio.v]);
  ok('30 · el ROI del propietario usa la ganancia después de intereses ÷ capital propio', cerca(R1.dueno.ganancia, e1.esp.ganancia12, 1e-9) && R1.dueno.base === 10000 && cerca(R1.dueno.v, e1.esp.ganancia12 / 10000, 1e-12) && R1.dueno.ganancia < R1.negocio.ganancia);
  ok('30 · ese caso: negocio 90,5 % en 7 meses; propietario 158,4 % en 5 meses; antes se mostraba 82,0 % y 8 meses (mezcla)', cerca(R1.negocio.v, .9054, 5e-4) && cerca(R1.dueno.v, 1.5841, 5e-4) && R1.dueno.recup === 5 && cerca(e1.roi.v, .8202, 5e-4) && e1.esp.recup === 8, [R1, e1.roi.v, e1.esp.recup]);
  ok('30 · intereses y cuotas de 12 meses salen de la misma proyección', cerca(R1.intereses12, e1.esp.doce.reduce((a, m) => a + m.interes, 0), 1e-9) && cerca(R1.cuotas12, 20000 - e1.esp.doce[11].deuda, 1e-9) && R1.intereses12 > 0);
  ok('30 · la diferencia de ganancia entre los dos puntos de vista se explica por los intereses (RTS: sin efecto en impuestos)', e1.regimen !== 'rts' || cerca(R1.negocio.ganancia - R1.dueno.ganancia, R1.intereses12, 1), [R1.negocio.ganancia - R1.dueno.ganancia, R1.intereses12]);
  ok('30 · la recuperación del propietario es el mes en que el flujo acumulado (después de la deuda) iguala su capital', e1.esp.proy[R1.dueno.recup - 1].acum >= 10000 && e1.esp.proy[R1.dueno.recup - 2].acum < 10000);
  const cero = conEst(NP.ejemplo(), {}); cero.presupuesto.capital = 0; cero.presupuesto.prestamo = 30000; const ec = EVA.evaluar(cero);
  ok('30 · sin capital propio no se inventa un ROI del propietario: se explica', !ec.ok || (ec.roiSep.dueno.ok === false && /capital propio/.test(ec.roiSep.dueno.falta)), ec.ok && ec.roiSep.dueno);
  ok('30 · el ROI anterior (ev.roi), la clasificación y los criterios no cambian', cerca(e0.roi.v, e0.esp.ganancia12 / e0.inversion, 1e-12) && e0.clase === EVA.evaluar(conEst(NP.ejemplo(), {}), { interno: true }).clase);
  ok('30 · sin NaN', sinNaN(R0) && sinNaN(R1));
}

/* 31 · Criterio J por consumo de caja: sin pérdida contable, pero el efectivo se va (retiros o pagos) */
{
  const esp = { pagosFijosMes: 10000 }, pes = (g, caja, cajaMin, cajaFin12) => ({ normal: { ganancia: g, caja }, cajaMin, cajaFin12 });
  const a = EVA.resistencia(esp, pes(770, 1648, 4674, 4674), 4000);
  ok('31 · gana Bs 770 en el pesimista, retira Bs 4.000: consume Bs 2.352 al mes, todo por retiros', a.activa && !a.pierde && a.causa === 'retiros' && a.consumo === 2352 && a.consumoOp === 0 && a.consumoRet === 2352);
  ok('31 · ese caso ya no pasa: 2 meses de autonomía (se piden 6)', !a.ok && a.c1 === true && !a.c3 && cerca(a.autonomia, 4674 / 2352, 1e-12) && /sin pérdida .* pero tus retiros de Bs 4\.000 consumen Bs 2\.352/.test(a.valor), a.valor);
  ok('31 · sin pérdida solo decide la autonomía (6 meses): no la «pérdida pequeña» ni la caja mínima', EVA.resistencia(esp, pes(770, 1648, 15000, 30000), 4000).ok && EVA.resistencia(esp, pes(770, 1648, 9999, 30000), 4000).ok && !EVA.resistencia(esp, pes(770, 1648, 15000, 14000), 4000).ok && cerca(EVA.resistencia(esp, pes(770, 1648, 15000, 14112), 4000).autonomia, 6, 1e-9) && EVA.resistencia(esp, pes(770, 1648, 15000, 14112), 4000).ok);
  ok('31 · un consumo insignificante no cambia nada: Bs 2 al mes con caja para 3.000 meses se cumple aunque la caja mínima sea baja', (r => r.ok && r.activa && r.c3 && !r.c2)(EVA.resistencia(esp, pes(770, 1648, 6000, 6000), 1650)));
  ok('31 · si los retiros no superan el efectivo que genera el negocio, no hay consumo: se cumple como antes («sin pérdida»)', (r => r.ok && !r.activa && r.causa === null && /^sin pérdida/.test(r.valor))(EVA.resistencia(esp, pes(770, 1648, 100, 100), 1648)));
  // retiros y negocio se informan por separado
  const m = EVA.resistencia(esp, pes(-500, -900, 15000, 15000), 2000);
  ok('31 · con pérdida y retiros, el consumo se separa: Bs 900 del negocio y Bs 2.000 de retiros', m.causa === 'perdida' && m.consumo === 2900 && m.consumoOp === 900 && m.consumoRet === 2000);
  const d = EVA.resistencia(esp, pes(200, -600, 5000, 3000), 0);
  ok('31 · sin pérdida y sin retiros, pero con pagos que consumen caja (cuota del préstamo): causa «pagos»', d.activa && d.causa === 'pagos' && d.consumoOp === 600 && d.consumoRet === 0 && !d.ok && /los pagos del negocio/.test(d.valor));
  // no penalizar dos veces
  const c1 = EVA.resistencia(esp, pes(770, 1648, -3000, -3000), 4000, { pesimistaOk: false, retiroOk: true });
  ok('31 · si la caja del pesimista ya está en rojo (otro criterio), J no se marca otra vez', c1.ok && c1.cubierto === 'pesimista' && !c1.activa && /ya señalado en «caja del escenario pesimista»/.test(c1.valor));
  const c2 = EVA.resistencia(esp, pes(770, 1648, 4674, 4674), 4000, { pesimistaOk: true, retiroOk: false });
  ok('31 · si ya se señaló que retiras más de lo que el negocio gana, J no se marca otra vez', c2.ok && c2.cubierto === 'retiro' && /ya señalado en «retiros frente a la ganancia»/.test(c2.valor));
  const c3 = EVA.resistencia(esp, pes(200, -600, 5000, 5000), 1000, { pesimistaOk: true, retiroOk: false });
  ok('31 · pero si además consume el propio negocio (pagos), sí se evalúa: no es el mismo problema que los retiros', c3.activa && !c3.ok && c3.cubierto === null);
  const p = EVA.resistencia(esp, pes(-500, -900, 9000, 15000), 0, { pesimistaOk: false, retiroOk: false });
  ok('31 · la rama con pérdida no cambia (sigue como se autorizó)', !p.ok && p.pierde && p.cubierto === null);
  // caso real del barrido (configuración 140): viable antes, «Necesita ajustes» ahora, por una sola razón
  const cfg = conEst(NP.ejemplo(), {}); let sem = 12345; const rnd = () => (sem = (sem * 1103515245 + 12345) % 2147483648) / 2147483648, pick = x => x[Math.floor(rnd() * x.length)]; let caso = null;
  for (let i = 0; i <= 140; i++) { const k = NP.ejemplo(), pf = .7 + rnd() * .9; k.menu.forEach(q => q.precio = Math.round(q.precio * pf * 100) / 100); const est = EVA.asegurar(k).est; est.clientesDia = Math.round(15 + rnd() * 110); est.platosCliente = pick([1, 1.1, 1.2, 1.5]); est.diasMes = pick([22, 26, 30]); est.arranque = pick([20, 40, 60, 80, 100]); est.mesesArranque = pick([0, 2, 3, 6, 9]); est.retiro = pick([0, 1000, 2000, 4000]); k.presupuesto.capital = Math.round(k.presupuesto.capital * (.5 + rnd() * 1.5)); if (i === 140) caso = k }
  const ev = EVA.evaluar(caso), fallan = ev.criterios.filter(x => !x.ok);
  ok('31 · caso real: gana Bs 4.497, retira Bs 4.000; en el pesimista gana Bs 770 y consume Bs 2.352 al mes → «Necesita ajustes» por un único criterio', ev.clase === 'ajustes' && fallan.length === 1 && fallan[0].id === 'resiste' && Math.round(ev.esp.normal.ganancia) === 4497 && Math.round(ev.pes.normal.ganancia) === 770 && Math.round(ev.resistencia.consumo) === 2352, [ev.clase, fallan.map(x => x.id)]);
  ok('31 · el criterio se lee como un problema de retiros, no de pérdidas', /tus retiros consumirían la caja/.test(fallan[0].texto) && !/perderías/.test(fallan[0].texto));
  const r = ev.rec.find(x => x.id === 'resiste');
  ok('31 · la recomendación ataca los retiros (tope = efectivo que el negocio genera en el pesimista) y con ella se cumple', !!r && /retira como máximo/.test(r.accion) && r.sim.cumple === true && r.sim.despues.clase === 'viable' && r.sim.despues.retiro === Math.floor(ev.pes.normal.caja), r && [r.accion, r.sim.despues]);
  ok('31 · sin retiros, el mismo negocio es viable: el criterio no castiga al negocio por lo que hace el dueño', EVA.evaluar(conEst(copia(caso), { retiro: 0 })).clase === 'viable');
  const exc = conEst(copia(caso), { retiro: 6000 }), ee = EVA.evaluar(exc);
  ok('31 · con retiros mayores que la ganancia, el problema se señala una sola vez (criterio de retiros o caja del pesimista)', ee.resistencia.cubierto !== null && ee.criterios.find(x => x.id === 'resiste').ok && ee.criterios.some(x => (x.id === 'retiro' || x.id === 'pesimista') && !x.ok), [ee.resistencia.cubierto, ee.criterios.filter(x => !x.ok).map(x => x.id)]);
}

/* 32 · ROI: definiciones verificables (capital propio, caja, reserva, préstamo) y sin duplicar recursos */
{
  const casos = [['sin préstamo', 30000, 0], ['préstamo 20.000 + 10.000 propios', 10000, 20000], ['préstamo 10.000 + 30.000 propios', 30000, 10000], ['préstamo 15.000 + 15.000 propios', 15000, 15000]];
  let todo = true, det = [];
  for (const [n, cap, pre] of casos) {
    const c = conEst(NP.ejemplo(), {}); c.presupuesto.capital = cap; c.presupuesto.prestamo = pre; const e = EVA.evaluar(c), K = e.roiSep.cuentas, R = e.roiSep;
    const okc = e.ok && K.cuadra && cerca(K.propio + K.prestamo, K.inversion + K.caja0, .011) && K.propio === cap && K.prestamo === pre && cerca(K.inversion, 19313.13, .005)
      && K.reserva <= K.caja0 + .005 && cerca(K.cajaLibre + K.reserva, K.caja0, .011)                       // la reserva es parte de la caja
      && R.negocio.base === K.inversion && R.dueno.base === K.propio                                         // cada ROI usa UNA base, ninguna suma caja + reserva
      && cerca(R.negocio.v * R.negocio.base, R.negocio.ganancia, 1e-6) && cerca(R.dueno.v * R.dueno.base, R.dueno.ganancia, 1e-6);
    if (!okc) todo = false; det.push([n, K, R.negocio.v, R.dueno.v]);
  }
  ok('32 · en 4 combinaciones de capital y préstamo: capital propio + préstamo = inversión + caja inicial, y la reserva es parte de la caja', todo, det);
  const e0 = EVA.evaluar(conEst(NP.ejemplo(), {})), K0 = e0.roiSep.cuentas;
  ok('32 · ejemplo: Bs 30.000 propios = Bs 19.313,13 de inversión + Bs 10.686,87 de caja (Bs 3.000 de reserva dentro)', K0.propio === 30000 && cerca(K0.inversion, 19313.13, .005) && cerca(K0.caja0, 10686.87, .005) && K0.reserva === 3000 && cerca(K0.cajaLibre, 7686.87, .005));
  // el ROI del negocio no depende de cómo se financia (misma inversión): sin préstamo, con poco y con mucho
  const vs = casos.map(([, cap, pre]) => { const c = conEst(NP.ejemplo(), {}); c.presupuesto.capital = cap; c.presupuesto.prestamo = pre; return EVA.evaluar(c).roiSep });
  ok('32 · el ROI y la recuperación del negocio son iguales con cualquier financiamiento', vs.every(r => cerca(r.negocio.v, vs[0].negocio.v, 1e-9) && r.negocio.recup === vs[0].negocio.recup), vs.map(r => r.negocio.v));
  ok('32 · cambiar solo la reserva no cambia ningún ROI (es una etiqueta dentro de la caja, no más dinero)', (() => { const a = conEst(NP.ejemplo(), {}), b = conEst(NP.ejemplo(), {}); b.presupuesto.reserva = 8000; const ra = EVA.evaluar(a).roiSep, rb = EVA.evaluar(b).roiSep; return cerca(ra.negocio.v, rb.negocio.v, 1e-12) && cerca(ra.dueno.v, rb.dueno.v, 1e-12) && rb.cuentas.reserva === 8000 && cerca(rb.cuentas.caja0, ra.cuentas.caja0, .005) })());
  ok('32 · poner más capital propio (misma inversión) baja el ROI de tu dinero y no cambia el del negocio: la caja extra es dinero tuyo en riesgo', (() => { const b = conEst(NP.ejemplo(), {}); b.presupuesto.capital = 40000; const rb = EVA.evaluar(b).roiSep; return cerca(rb.negocio.v, e0.roiSep.negocio.v, 1e-9) && rb.dueno.v < e0.roiSep.dueno.v && cerca(rb.cuentas.caja0, K0.caja0 + 10000, .005) })());
  ok('32 · el préstamo no es capital propio: el interés se resta solo en el ROI de tu dinero', vs[1].dueno.ganancia < vs[1].negocio.ganancia && cerca(vs[1].negocio.ganancia, vs[0].negocio.ganancia, 1e-6) && vs[1].dueno.base === 10000);
}

/* 33 · Capital de trabajo: ¿la caja alcanza para comprar antes de vender? (temporal = ámbar, estructural = rojo) */
{
  const e0 = EVA.evaluar(conEst(NP.ejemplo(), {})), T0 = e0.capitalTrabajo, k0 = e0.criterios.find(x => x.id === 'capitalTrabajo');
  ok('33 · el ejemplo no tiene faltante: el criterio se cumple y está en ámbar', T0.ok && k0 && k0.ok && k0.grupo === 'ambar' && T0.min >= 0 && /punto más bajo/.test(k0.valor));
  ok('33 · el supuesto por defecto es comprar perecibles cada 2 días, con 5 % de stock de seguridad, y se muestra como supuesto', T0.dias === 2 && T0.seg === .05 && EVA.SUP.diasCompra === 2 && /perecibles cada 2 días \(supuesto\)/.test(k0.valor));
  // fórmula del mes 1, calculada aparte: caja inicial − (necesidad de 2 días de perecibles + una semana del resto, +5 %, menos inventario inicial) × costo
  const c = e0.c, B = e0.B, m1 = e0.esp.proy[0], cu = EVA.platos(c, B, 1).reduce((a, p) => a + p.w * p.ing, 0) * (1 + B.desp), ud = m1.u / B.dias, dc = B.dias * .25;
  const need = ud * (c.perShare * 2 + (1 - c.perShare) * dc) * 1.05, punto1 = c.caja0 - Math.max(0, need - c.porciones) * cu;
  ok('33 · el punto bajo nunca supera la caja inicial menos la primera compra (fórmula comprobada aparte)', T0.min <= punto1 + 1e-6 && punto1 <= c.caja0, [T0.min, punto1]);
  // el supuesto se puede ajustar: comprar para más días exige más caja
  const mins = [1, 2, 4, 7].map(d => EVA.evaluar(conEst(NP.ejemplo(), {}, { diasCompra: d })).capitalTrabajo);
  ok('33 · el supuesto es ajustable: con más días entre compras el punto bajo es igual o menor', mins.every((x, i) => !i || x.min <= mins[i - 1].min + 1e-9) && mins[3].dias === 7 && mins[3].min < mins[0].min, mins.map(x => Math.round(x.min)));
  ok('33 · días fuera de rango se rechazan con un mensaje', !EVA.revisar(conEst(NP.ejemplo(), {}, { diasCompra: 0 })).ok && !EVA.revisar(conEst(NP.ejemplo(), {}, { diasCompra: 40 })).ok && EVA.revisar(conEst(NP.ejemplo(), {}, { diasCompra: 3 })).ok);
  ok('33 · una evaluación guardada antes (sin el supuesto) usa 2 días', (() => { const k = conEst(NP.ejemplo(), {}); delete k.evaluacion.sup.diasCompra; return EVA.evaluar(k).capitalTrabajo.dias === 2 })());
  // casos reales del barrido (misma semilla): 95 temporal, 783 estructural
  let sem = 12345; const rnd = () => (sem = (sem * 1103515245 + 12345) % 2147483648) / 2147483648, pick = x => x[Math.floor(rnd() * x.length)], caso = {};
  for (let i = 0; i <= 783; i++) { const k = NP.ejemplo(), pf = .7 + rnd() * .9; k.menu.forEach(q => q.precio = Math.round(q.precio * pf * 100) / 100); const est = EVA.asegurar(k).est; est.clientesDia = Math.round(15 + rnd() * 110); est.platosCliente = pick([1, 1.1, 1.2, 1.5]); est.diasMes = pick([22, 26, 30]); est.arranque = pick([20, 40, 60, 80, 100]); est.mesesArranque = pick([0, 2, 3, 6, 9]); est.retiro = pick([0, 1000, 2000, 4000]); k.presupuesto.capital = Math.round(k.presupuesto.capital * (.5 + rnd() * 1.5)); if (i === 95 || i === 783) caso[i] = k }
  const t = EVA.evaluar(caso[95]), kt = t.criterios.find(x => x.id === 'capitalTrabajo'), rt = t.rec.find(x => x.id === 'capital-trabajo');
  ok('33 · faltante TEMPORAL (caso 95): faltan Bs 2.391 en el mes 2 y ese mes el negocio genera Bs 9.326 → ámbar, «Necesita ajustes»', !kt.ok && kt.grupo === 'ambar' && t.capitalTrabajo.tipo === 'temporal' && Math.round(t.capitalTrabajo.falta) === 2391 && t.capitalTrabajo.mes === 2 && Math.round(t.capitalTrabajo.flujoMes) === 9326 && t.clase === 'ajustes' && /temporal/.test(kt.texto), [t.capitalTrabajo, t.clase]);
  ok('33 · su recomendación pide abrir con Bs 2.391 más de caja o plazo de proveedores, y con eso el criterio se cumple', !!rt && /Bs 2\.391 más de caja/.test(rt.accion) && /proveedores/.test(rt.accion) && rt.sim.cumple === true && /Supuesto de simulación/.test(rt.resultado), rt && rt.accion);
  const es = EVA.evaluar(caso[783]), ke = es.criterios.find(x => x.id === 'capitalTrabajo'), re = es.rec.find(x => x.id === 'capital-trabajo');
  ok('33 · faltante ESTRUCTURAL (caso 783): faltan Bs 1.061 en el mes 6 y al negocio solo le quedan Bs 1.031 → rojo, «Riesgo elevado»', !ke.ok && ke.grupo === 'rojo' && es.capitalTrabajo.tipo === 'estructural' && Math.round(es.capitalTrabajo.falta) === 1061 && Math.round(es.capitalTrabajo.flujoMes) === 1031 && es.clase === 'riesgo' && /estructural/.test(ke.texto), [es.capitalTrabajo, es.clase]);
  ok('33 · su recomendación es de prioridad 1 y advierte que el faltante volvería', !!re && re.p === 1 && /volvería a aparecer/.test(re.accion) && /reduce tus retiros/.test(re.accion));
  ok('33 · sin retiros, el mismo negocio no tiene faltante: lo estructural venía de los retiros', EVA.evaluar(conEst(copia(caso[783]), { retiro: 0 })).capitalTrabajo.ok);
  // límite exacto entre temporal y estructural (función pura)
  const proy = (flujo, retiro, caja) => Array.from({ length: 12 }, () => ({ u: 0, caja, flujo, retiro })), cc = { caja0: -100, porciones: 0, perShare: 1, productos: e0.c.productos };
  const lim = f => EVA.capitalTrabajo({ compra: 'semanal' }, cc, e0.B, { fc: 1, proy: proy(f, 0, 50) }, true);
  ok('33 · faltan Bs 100: si el mes genera Bs 100 o más es temporal; si genera Bs 99 o nada, estructural', lim(100).tipo === 'temporal' && lim(500).tipo === 'temporal' && lim(99).tipo === 'estructural' && lim(0).tipo === 'estructural' && lim(-50).tipo === 'estructural' && lim(100).falta === 100);
  // no contar dos veces
  const roja = conEst(NP.ejemplo(), { arranque: 20, mesesArranque: 9, retiro: 0 }), er = EVA.evaluar(roja), kr = er.criterios.find(x => x.id === 'capitalTrabajo');
  ok('33 · si la caja de 12 meses ya está en rojo, el capital de trabajo no se marca otra vez', !er.criterios.find(x => x.id === 'caja').ok && kr.ok && er.capitalTrabajo.cubierto === 'caja' && /ya señalado/.test(kr.valor) && !er.rec.some(x => x.id === 'capital-trabajo'));
  ok('33 · sin NaN y sin tocar la configuración', sinNaN(e0.capitalTrabajo) && sinNaN(t.capitalTrabajo) && (() => { const k = conEst(NP.ejemplo(), {}), a = JSON.stringify(k); EVA.evaluar(k); return JSON.stringify(k) === a })());
}

console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`);
process.exit(fail ? 1 : 0);
