// Pruebas de las finanzas personales (sin dependencias). Usa el mismo módulo que carga el navegador.
// Uso: node test/finanzas.test.js
const FP = require('../../frontend/finanzas-personales.js');
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : fail++; console.log((cond ? 'PASA  ' : 'FALLA ') + name); };
const eq = (a, b) => Math.abs(a - b) < 0.005;
const clone = o => JSON.parse(JSON.stringify(o));
// Estado mínimo con los campos que usa el módulo: caja del negocio, año y decisión.
const nuevo = (caja = 10000) => { const s = { cash: caja, year: 1, qi: 0 }; FP.asegurar(s); return s; };

// --- Ejemplo de referencia (prueba matemática, no datos reales) ---
let s = nuevo(10000);
let r = FP.retirar(s, 1000);
ok('1. un retiro de Bs 1.000 reduce la caja de 10.000 a 9.000', r.ok && eq(s.cash, 9000));
ok('2. el mismo retiro aumenta el saldo personal a 1.000', eq(s.pf.saldo, 1000) && eq(s.pf.recibido, 1000));
r = FP.gastar(s, 700, 'Alimentación', 'almuerzos');
ok('4. un gasto personal de Bs 700 deja el saldo personal en 300', r.ok && eq(s.pf.saldo, 300) && eq(s.pf.gastado, 700));
ok('5. el gasto no vuelve a descontarse de la caja del negocio (sigue en 9.000)', eq(s.cash, 9000));
ok('9. el historial registra el retiro y el gasto con saldos antes y después',
  s.pf.mov.length === 2 && s.pf.mov[0].tipo === 'retiro' && eq(s.pf.mov[0].cajaAntes, 10000) && eq(s.pf.mov[0].cajaDespues, 9000) &&
  s.pf.mov[1].tipo === 'gasto' && eq(s.pf.mov[1].saldoAntes, 1000) && eq(s.pf.mov[1].saldoDespues, 300) && s.pf.mov[1].concepto === 'Alimentación: almuerzos');

// --- Retiros que superan la caja y validaciones ---
s = nuevo(500);
let antes = clone(s);
r = FP.retirar(s, 800);
ok('6. un retiro mayor que la caja se rechaza con un mensaje claro', !r.ok && /solo tiene Bs 500/.test(r.error));
ok('11. el retiro rechazado no deja nada registrado a medias', JSON.stringify(s) === JSON.stringify(antes));
ok('    se puede retirar exactamente toda la caja, sin quedar en negativo', FP.retirar(s, 500).ok && eq(s.cash, 0) && FP.maximoRetiro(s) === 0);
ok('    con la caja en cero no se puede retirar nada', !FP.retirar(s, 1).ok && eq(s.cash, 0));
s = nuevo(-2000);
ok('    con la caja negativa (crédito pendiente) no se puede retirar', !FP.retirar(s, 10).ok && eq(s.cash, -2000) && s.pf.mov.length === 0);
s = nuevo(1000); antes = clone(s);
const invalidos = [0, -5, NaN, Infinity, '100', 10.555, 2e9];
ok('11. importes no válidos (0, negativo, texto, NaN, infinito, 3 decimales, enorme) se rechazan sin cambiar nada',
  invalidos.every(v => !FP.retirar(s, v).ok && !FP.gastar(s, v, 'Otros').ok && !FP.ahorrar(s, v).ok) && JSON.stringify(s) === JSON.stringify(antes));
FP.retirar(s, 200); antes = clone(s);
ok('11. un gasto mayor que el saldo personal se rechaza sin cambiar nada', !FP.gastar(s, 250, 'Otros').ok && JSON.stringify(s) === JSON.stringify(antes));
ok('11. un gasto sin categoría válida se rechaza sin cambiar nada', !FP.gastar(s, 50, 'Inventada').ok && JSON.stringify(s) === JSON.stringify(antes));

// --- Ahorro: no se cuenta dos veces ---
s = nuevo(5000); FP.retirar(s, 2000); FP.ahorrar(s, 1500);
ok('    ahorrar pasa dinero del saldo al ahorro sin duplicarlo', eq(s.pf.saldo, 500) && eq(s.pf.ahorro, 1500) && eq(FP.resumen(s).total, 2000));
ok('    lo ahorrado no se puede gastar directamente', !FP.gastar(s, 600, 'Ocio').ok);
ok('    usar ahorro lo devuelve al saldo', FP.usarAhorro(s, 400).ok && eq(s.pf.saldo, 900) && eq(s.pf.ahorro, 1100) && eq(s.cash, 3000));
ok('    no se puede usar más ahorro del que hay', !FP.usarAhorro(s, 5000).ok && eq(s.pf.ahorro, 1100));

// --- Presupuesto ---
s = nuevo(50000);
ok('    el presupuesto inicial es el parámetro educativo de Bs 2.500 al mes', s.pf.presupuestoMensual === 2500 && FP.resumen(s).presupuestoAnual === 30000);
ok('    el presupuesto se puede cambiar', FP.fijarPresupuesto(s, 1800).ok && FP.resumen(s).presupuestoAnual === 21600);
ok('    un presupuesto negativo se rechaza', !FP.fijarPresupuesto(s, -1).ok && s.pf.presupuestoMensual === 1800);
FP.retirar(s, 25000); FP.gastar(s, 20000, 'Vivienda'); FP.gastar(s, 3000, 'Estudios');
let res = FP.resumen(s);
ok('    el presupuesto disponible del año descuenta los gastos y avisa si se excede', eq(res.gastadoAnio, 23000) && eq(res.presupuestoDisponible, -1400) && res.excedido);
s.year = 2;
ok('    al cambiar de año el presupuesto anual vuelve a empezar', eq(FP.resumen(s).gastadoAnio, 0) && !FP.resumen(s).excedido);

// --- 7. Secuencia larga: la caja y los saldos siempre cuadran ---
let semilla = 7; const rnd = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
let todoBien = true, operaciones = 0, rechazos = 0;
for (let partida = 0; partida < 200; partida++) {
  const caja0 = Math.round(rnd() * 100000); s = nuevo(caja0);
  let flujoNegocio = 0; // entradas y salidas propias del negocio, simuladas
  for (let i = 0; i < 60; i++) {
    const op = Math.floor(rnd() * 6), imp = Math.round(rnd() * 30000) / 100 * (rnd() < 0.1 ? 100 : 1);
    if (op === 5) { const delta = Math.round((rnd() - 0.45) * 2000000) / 100; s.cash = Math.round((s.cash + delta) * 100) / 100; flujoNegocio += delta; continue; }
    const r2 = [() => FP.retirar(s, imp), () => FP.gastar(s, imp, 'Otros'), () => FP.ahorrar(s, imp), () => FP.usarAhorro(s, imp), () => FP.fijarPresupuesto(s, imp)][op]();
    operaciones++; if (!r2.ok) rechazos++;
    if (i % 10 === 0) s.year = Math.min(5, s.year + 1);
  }
  const v = FP.verificar(s), cajaEsperada = Math.round((caja0 + flujoNegocio - s.pf.recibido) * 100) / 100;
  if (!v.ok || !eq(s.cash, cajaEsperada) || !eq(s.pf.recibido - s.pf.gastado, s.pf.saldo + s.pf.ahorro) || s.pf.saldo < 0 || s.pf.ahorro < 0) todoBien = false;
}
ok(`7. 200 secuencias aleatorias (${operaciones} operaciones, ${rechazos} rechazadas): caja = inicial + flujo del negocio − retiros, y saldos nunca negativos`, todoBien);

// --- 8. Guardar y cargar ---
s = nuevo(10000); FP.retirar(s, 1000); FP.gastar(s, 700, 'Transporte'); FP.ahorrar(s, 100);
const guardado = JSON.stringify(s), cargado = JSON.parse(guardado); FP.asegurar(cargado);
ok('8. los saldos y el historial se conservan al guardar y cargar', JSON.stringify(cargado) === guardado);
FP.asegurar(cargado); FP.asegurar(cargado);
ok('8. volver a cargar no duplica retiros ni gastos', cargado.pf.mov.length === 3 && eq(cargado.pf.saldo, 200) && eq(cargado.cash, 9000));
const viejo = { cash: 5000, year: 3, qi: 2 }; FP.asegurar(viejo);
ok('8. una partida guardada antes de V3 se carga con finanzas personales en cero', eq(viejo.pf.saldo, 0) && viejo.pf.mov.length === 0 && eq(viejo.cash, 5000));
const roto = { cash: 100, pf: { saldo: 'x', mov: null } }; FP.asegurar(roto);
ok('8. datos personales dañados se normalizan sin romper la partida', roto.pf.saldo === 0 && Array.isArray(roto.pf.mov));

// --- V5: partidas por meses (estado.month) ---
s = { cash: 8000, month: 1, qi: 0 }; FP.asegurar(s); FP.fijarPresupuesto(s, 2000);
FP.retirar(s, 2500); FP.gastar(s, 1500, 'Alimentación'); FP.gastar(s, 700, 'Transporte');
res = FP.resumen(s);
ok('V5: el resumen mensual compara el gasto del mes con el presupuesto mensual y avisa si se excede', res.mensual && eq(res.gastadoMes, 2200) && eq(res.presupuestoDisponibleMes, -200) && res.excedidoMes);
s.month = 2;
ok('V5: al pasar de mes el presupuesto del mes vuelve a empezar, pero el saldo personal se conserva', eq(FP.resumen(s).gastadoMes, 0) && !FP.resumen(s).excedidoMes && eq(s.pf.saldo, 300));
ok('V5: cada movimiento registra el mes en que ocurrió', s.pf.mov.filter(m => m.tipo !== 'presupuesto').every(m => m.mes === 1));
ok('V5: el retiro no redondea la caja del negocio (evita descuadres de centavos)', (() => { const x = { cash: 1000.123456, month: 1 }; FP.asegurar(x); FP.retirar(x, 0.1); return Math.abs(x.cash - 1000.023456) < 1e-9 })());

console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`);
process.exit(fail ? 1 : 0);
