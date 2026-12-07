// V5.3.3 · proyección de ventas: negocio nuevo (inicio, meta, plazo o crecimiento, progresión manual) y negocio en funcionamiento
// (ventas actuales, registros reales, sin curva de arranque). Uso: node test/ventas-proyeccion.test.js
const path = require('path'), F = f => path.join(__dirname, '..', '..', 'frontend', f);
const NP = require(F('negocio-propio.js')), EVA = require(F('evaluacion.js'));
let pass = 0, fail = 0;
const ok = (n, c, x) => { c ? pass++ : fail++; console.log((c ? 'PASA  ' : 'FALLA ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x).slice(0, 400) : '')) };
const cerca = (a, b, e = 1e-9) => Math.abs(a - b) <= e, copia = o => JSON.parse(JSON.stringify(o));
const sinNaN = o => !/NaN|Infinity|undefined/.test(JSON.stringify(o, (k, v) => typeof v === 'number' && !isFinite(v) ? 'NaN' : v));
const conEst = (o = {}) => { const k = NP.ejemplo(); Object.assign(EVA.asegurar(k).est, { clientesDia: 60, platosCliente: 1.1, diasMes: 26, arranque: 60, mesesArranque: 3, retiro: 2000 }, o); return k };
const viejo = (arr, mA, t) => mA > 0 ? arr + (1 - arr) * Math.min(1, (t - 1) / mA) : 1;

/* 1 · sin cambios para las configuraciones anteriores */
ok('1 · sin «etapa», la curva es exactamente la de siempre (arranque % y subida lineal)', [[60, 3], [20, 9], [100, 0], [0, 6], [40, 12]].every(([a, m]) => Array.from({ length: 24 }, (_, i) => i + 1).every(t => cerca(NP.factorVentas({ arranque: a, mesesArranque: m }, t), viejo(a / 100, m, t)))));
const e0 = EVA.evaluar(conEst());
ok('1 · el ejemplo da las mismas cifras de siempre (Bs 2.118, 51,9 platos, ROI 90,5 % / 58,3 %, capital de trabajo Bs 8.517, recupera en 7 meses)', Math.round(e0.esp.normal.ganancia) === 2118 && +e0.esp.peDia.toFixed(1) === 51.9 && +(e0.roiSep.negocio.v * 100).toFixed(1) === 90.5 && +(e0.roiSep.dueno.v * 100).toFixed(1) === 58.3 && Math.round(e0.capitalTrabajo.min) === 8517 && e0.esp.recup === 7 && e0.clase === 'ajustes');
ok('1 · las ventas del primer mes para la partida siguen siendo 39,6 platos al día', NP.calcular(conEst()).platosEstimado === 39.6);

/* 2 · negocio nuevo */
const meta = 66;
const L = conEst({ etapa: 'nuevo', curva: 'lineal', inicioDia: 22, mesesArranque: 4 }), cvL = NP.curvaVentas(EVA.asegurar(L).est);
ok('2 · nuevo, subida lineal: empieza en las ventas al abrir (22 de 66) y llega a la meta en el mes 5', cerca(cvL.inicio, 22) && cvL.meta === meta && cvL.mesMeta === 5 && cerca(cvL.dias[2], 22 + 44 * 2 / 4, 1e-9) && cvL.factores.every(f => f <= 1));
ok('2 · las ventas al abrir en platos (inicioDia) mandan sobre el % de arranque', cerca(NP.arranqueDe({ clientesDia: 60, platosCliente: 1.1, arranque: 90, inicioDia: 33 }), .5));
const G = conEst({ etapa: 'nuevo', curva: 'crecimiento', inicioDia: 33, crec: 10, crecPeriodo: 'mes' }), cvG = NP.curvaVentas(EVA.asegurar(G).est);
ok('2 · crecimiento de 10 % al mes desde la mitad: compuesto y sin pasar la meta; llega en el mes 9', cerca(cvG.factores[1], .55) && cerca(cvG.factores[2], .605) && cvG.mesMeta === 9 && Math.max(...cvG.factores) === 1);
const W = { clientesDia: 60, platosCliente: 1.1, etapa: 'nuevo', curva: 'crecimiento', inicioDia: 33, crec: 5, crecPeriodo: 'semana' };
ok('2 · 5 % por semana equivale a (1,05)^(52/12) − 1 ≈ 23,5 % al mes', cerca(NP.curvaVentas(W).crecMes, Math.pow(1.05, 52 / 12) - 1) && cerca(NP.factorVentas(W, 2), .5 * Math.pow(1.05, 52 / 12)));
const man = [10, 15, 20, 30, 40, 50, 55, 60, 66, 66, 66, 66], Mn = conEst({ etapa: 'nuevo', curva: 'manual', manual: man }), xM = EVA.asegurar(Mn).est;
ok('2 · progresión escrita mes a mes: se usa tal cual; después del mes 12 se mantiene el último valor (no se supone crecimiento)', man.every((v, i) => cerca(NP.factorVentas(xM, i + 1) * meta, v)) && cerca(NP.factorVentas(xM, 20) * meta, 66));
const Mb = conEst({ etapa: 'nuevo', curva: 'manual', manual: [10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32] });
ok('2 · si la progresión no llega a la meta, se informa y no se supone que llegará', NP.curvaVentas(EVA.asegurar(Mb).est).mesMeta === null && cerca(NP.factorVentas(EVA.asegurar(Mb).est, 30) * meta, 32));

/* 3 · negocio en funcionamiento */
const Fn = conEst({ etapa: 'funcionando', arranque: 20, mesesArranque: 9 }), xF = EVA.asegurar(Fn).est;
ok('3 · en funcionamiento no hay curva de arranque: todos los meses venden lo actual (aunque haya un arranque guardado)', Array.from({ length: 36 }, (_, i) => NP.factorVentas(xF, i + 1)).every(f => f === 1));
ok('3 · cambio mensual opcional: +5 % compuesto o −10 %', cerca(NP.factorVentas({ etapa: 'funcionando', crecFunc: 5 }, 3), 1.1025) && cerca(NP.factorVentas({ etapa: 'funcionando', crecFunc: -10 }, 2), .9));
const pr = NP.promedioRegistros({ registros: [1300, 1500, '', 1400, null, 0], diasMes: 25 });
ok('3 · registros reales: promedio diario de los meses escritos (ignora vacíos y ceros)', pr.n === 3 && cerca(pr.dia, 1400 / 25));
ok('3 · sin registros no hay promedio (no se inventa)', NP.promedioRegistros({ registros: [] }) === null && NP.promedioRegistros({}) === null);
ok('3 · la partida empieza con las ventas actuales', NP.calcular(Fn).platosEstimado === 66);

/* 4 · capacidad, inicio y meta son distintos */
const Cap = conEst({ etapa: 'funcionando', clientesDia: 200 }), eC = EVA.evaluar(Cap);
ok('4 · la capacidad limita lo vendido: nunca se vende más de lo que se puede preparar', eC.esp.doce.every(m => m.u <= eC.B.capMes + 1e-9) && eC.esp.doce[0].perdidas > 0);
const Mx = conEst({ etapa: 'nuevo', curva: 'manual', manual: Array(12).fill(120) });
ok('4 · una progresión por encima de la meta se marca como error (revisar meta o progresión)', EVA.evaluar(Mx).ok === false && EVA.evaluar(Mx).err.some(t => /muy por encima de tu meta/.test(t)));

/* 5 · integración: ingresos, compras, inventario, caja, capital de trabajo, rentabilidad y recuperación */
const nuevo = EVA.evaluar(conEst({ etapa: 'nuevo', curva: 'lineal', inicioDia: 26.4, mesesArranque: 4 })), func = EVA.evaluar(conEst({ etapa: 'funcionando' }));
ok('5 · mismo mes normal (misma meta = ventas actuales): igual ganancia mensual, equilibrio y margen', cerca(nuevo.esp.normal.ganancia, func.esp.normal.ganancia) && cerca(nuevo.esp.pe, func.esp.pe));
ok('5 · el mes 1 del negocio nuevo vende y compra menos que el del negocio en funcionamiento', nuevo.esp.doce[0].ventas < func.esp.doce[0].ventas && nuevo.esp.doce[0].compras < func.esp.doce[0].compras && cerca(nuevo.esp.doce[0].u / func.esp.doce[0].u, .4, 1e-9));
ok('5 · el negocio nuevo tiene menos caja, menos ganancia en el año y recupera más tarde', nuevo.esp.cajaMin < func.esp.cajaMin && nuevo.esp.ganancia12 < func.esp.ganancia12 && nuevo.esp.recup >= func.esp.recup && nuevo.roi.v < func.roi.v);
ok('5 · el capital de trabajo se calcula mes a mes con las ventas proyectadas (no solo con las estables)', !cerca(nuevo.capitalTrabajo.min, func.capitalTrabajo.min) && nuevo.capitalTrabajo.min <= nuevo.esp.cajaMin + 1e-6);
ok('5 · el plan de compras del primer mes usa las ventas del mes 1 de la proyección', cerca(NP.planCompras(conEst({ etapa: 'nuevo', curva: 'lineal', inicioDia: 26.4, mesesArranque: 4 })).platosDia, 26.4) && cerca(NP.planCompras(conEst({ etapa: 'funcionando' })).platosDia, 66));
ok('5 · identidades de la proyección en ambos casos: caja = caja inicial + flujos − retiros; ventas crecen con u', [nuevo, func].every(e => { let c = e.c.caja0; return e.esp.doce.every(m => (c += m.flujo - m.retiro, Math.abs(c - m.caja) < .01)) }) && nuevo.esp.doce.every((m, i, a) => !i || m.u >= a[i - 1].u - 1e-9));
const lento = EVA.evaluar(conEst({ etapa: 'nuevo', curva: 'lineal', inicioDia: 26.4, mesesArranque: 10 }));
ok('5 · si tarda más en llegar a la meta: menos caja mínima, menos ganancia del año y recuperación más tardía', lento.esp.cajaMin <= nuevo.esp.cajaMin && lento.esp.ganancia12 < nuevo.esp.ganancia12 && lento.esp.recup >= nuevo.esp.recup);
const G10 = EVA.evaluar(G);
ok('5 · crecimiento porcentual: evaluación completa y coherente (sin NaN, cuentas cuadran)', G10.ok && sinNaN([G10.esp.doce, G10.capitalTrabajo, G10.roiSep]) && G10.roiSep.cuentas.cuadra);

/* 6 · validaciones: no se inventa demanda */
const err = o => EVA.evaluar(conEst(o)).err || [];
ok('6 · ventas al abrir mayores que la meta: error (sugiere elegir «ya está funcionando»)', err({ etapa: 'nuevo', inicioDia: 80 }).some(t => /mayores que tu meta/.test(t)));
ok('6 · crecimiento sin porcentaje o sin ventas al abrir: error', err({ etapa: 'nuevo', curva: 'crecimiento', inicioDia: 30 }).some(t => /cuánto crecen/.test(t)) && err({ etapa: 'nuevo', curva: 'crecimiento', crec: 10, inicioDia: 0 }).some(t => /empezar vendiendo algo/.test(t)));
ok('6 · progresión manual incompleta: error', err({ etapa: 'nuevo', curva: 'manual', manual: [10, '', 20] }).some(t => /cada mes/.test(t)));
ok('6 · cambio mensual fuera de −50 % a +50 % en un negocio en funcionamiento: error', err({ etapa: 'funcionando', crecFunc: 80 }).length > 0);

/* 7 · barrido */
let sem = 7; const rnd = () => (sem = (sem * 1103515245 + 12345) % 2147483648) / 2147483648, pick = a => a[Math.floor(rnd() * a.length)]; let n = 0; const malos = [];
for (let i = 0; i < 300; i++) {
  const etapa = pick(['nuevo', 'funcionando', undefined]), cli = Math.round(20 + rnd() * 100), o = { etapa, clientesDia: cli, platosCliente: pick([1, 1.2]), retiro: pick([0, 1500, 3000]) };
  if (etapa === 'nuevo') { o.curva = pick(['lineal', 'crecimiento', 'manual']); o.inicioDia = Math.round(cli * o.platosCliente * (.2 + rnd() * .7)); o.mesesArranque = pick([1, 3, 6, 12]); o.crec = pick([5, 10, 20]); o.crecPeriodo = pick(['mes', 'semana']); o.manual = Array.from({ length: 12 }, (_, t) => Math.round(o.inicioDia + (cli * o.platosCliente - o.inicioDia) * Math.min(1, t / 6))) }
  if (etapa === 'funcionando') o.crecFunc = pick([0, 0, 3, -5]);
  const k = conEst(o); k.presupuesto.capital = Math.round(15000 + rnd() * 30000); const e = EVA.evaluar(k); if (!e.ok) continue; n++;
  const f = e.esp.doce.map(m => m.f);
  const bien = sinNaN([e.esp.doce, e.capitalTrabajo]) && e.capitalTrabajo.min <= e.esp.cajaMin + 1e-6 && e.esp.doce.every(m => m.u <= e.B.capMes + 1e-6) && e.roiSep.cuentas.cuadra && (etapa !== 'funcionando' || f.every((x, j) => cerca(x, Math.pow(1 + (o.crecFunc || 0) / 100, j)))) && (etapa !== 'nuevo' || f.every(x => x <= 1 + 1e-9));
  if (!bien) malos.push(i);
}
ok(`7 · barrido de 300 negocios (${n} evaluables, nuevos y en funcionamiento): sin NaN, capacidad respetada, nuevo nunca pasa la meta, en funcionamiento sin curva de arranque`, n > 200 && !malos.length, malos.slice(0, 5));

console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`);
process.exit(fail ? 1 : 0);
