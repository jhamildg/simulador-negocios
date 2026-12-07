// V5.3: unidades y conversiones, modalidades A/B, frecuencia de compra por insumo, plan de compras, alquileres por zona
// e integración con la evaluación financiera. Uso: node test/compras-unidades.test.js
const path = require('path'), F = f => path.join(__dirname, '..', '..', 'frontend', f);
const UN = require(F('unidades.js')), NP = require(F('negocio-propio.js')), EVA = require(F('evaluacion.js')), ALQ = require(F('alquileres-scz.js'));
let pass = 0, fail = 0;
const ok = (n, c, x) => { c ? pass++ : fail++; console.log((c ? 'PASA  ' : 'FALLA ') + n + (!c && x !== undefined ? '  → ' + JSON.stringify(x).slice(0, 500) : '')) };
const cerca = (a, b, e = 1e-6) => Math.abs(a - b) <= e, copia = o => JSON.parse(JSON.stringify(o));
const sinNaN = o => !/NaN|Infinity|undefined/.test(JSON.stringify(o, (k, v) => typeof v === 'number' && !isFinite(v) ? 'NaN' : v));
const est = (k, o) => { Object.assign(EVA.asegurar(k).est, o); return k };

/* ---------- 1 · unidades ---------- */
ok('1 · 1 kg = 1.000 g', cerca(UN.convertir(1, 'kg', 'g'), 1000));
ok('1 · 1 libra internacional = 453,59237 g', cerca(UN.convertir(1, 'lb', 'g'), 453.59237));
ok('1 · 1 libra comercial = 500 g (referencia inicial)', cerca(UN.convertir(1, 'libra comercial', 'g'), 500));
ok('1 · 1 arroba de 25 libras comerciales = 12,5 kg', cerca(UN.convertir(1, 'arroba', 'kg'), 12.5));
ok('1 · 1 quintal de 100 libras comerciales = 50 kg = 4 arrobas', cerca(UN.convertir(1, 'qq', 'kg'), 50) && cerca(UN.convertir(1, 'quintal', '@'), 4));
ok('1 · ida y vuelta entre todas las unidades de masa definidas', ['g', 'kg', 'lb', 'lbc', 'arroba', 'quintal'].every(a => ['g', 'kg', 'lb', 'lbc', 'arroba', 'quintal'].every(b => cerca(UN.convertir(UN.convertir(7.3, a, b), b, a), 7.3, 1e-9))));
ok('1 · la libra internacional y la comercial son distintas (10 lb ≠ 10 lb com.)', !cerca(UN.convertir(10, 'lb', 'g'), UN.convertir(10, 'lbc', 'g')));
ok('1 · la cuartilla NO tiene valor por defecto: sin definirla, la conversión se bloquea', !UN.factor('cuartilla', 'kg').ok && /cuartilla/.test(UN.factor('cuartilla', 'kg').err) && Number.isNaN(UN.convertir(1, 'cuartilla', 'kg')));
const Fq = UN.factores(null); Fq.cuartilla = { n: .25, ref: 'arroba' };
ok('1 · cuartilla definida como ¼ de arroba = 3,125 kg', cerca(UN.convertir(1, 'cuartilla', 'kg', Fq), 3.125));
const Fa = UN.factores(null); Fa.arroba = { n: 11.5, ref: 'kg' };
ok('1 · factor general configurable: arroba de 11,5 kg; el quintal sigue en 50 kg', cerca(UN.convertir(2, 'arroba', 'kg', Fa), 23) && cerca(UN.convertir(1, 'qq', 'kg', Fa), 50));
ok('1 · factor por insumo (producto/proveedor) manda sobre el general', cerca(UN.convertir(1, 'arroba', 'kg', Fa, { arroba: { n: 10, ref: 'kg' } }), 10));
const Fz = UN.factores(null); Fz.quintal = { n: 4, ref: 'arroba' }; Fz.arroba = { n: 25, ref: 'lb' };
ok('1 · equivalencias encadenadas: quintal = 4 arrobas de 25 lb internacionales = 45,359 kg', cerca(UN.convertir(1, 'qq', 'kg', Fz), 45.359237, 1e-9));
ok('1 · masa ↔ volumen bloqueado', !UN.factor('kg', 'litro').ok && /distinta clase/.test(UN.factor('kg', 'litro').err));
ok('1 · masa ↔ conteo bloqueado y unidad propia solo se convierte a sí misma', !UN.factor('unidad', 'g').ok && UN.factor('paquete', 'paquete').ok && !UN.factor('paquete', 'kg').ok);
ok('1 · litro ↔ ml y docena ↔ unidad', cerca(UN.convertir(1.5, 'litro', 'ml'), 1500) && cerca(UN.convertir(2, 'docena', 'unidad'), 24));
ok('1 · reconoce alias (Kilos, LIBRAS, @, qq, lts)', UN.codigo('Kilos') === 'kg' && UN.codigo('LIBRAS') === 'lb' && UN.codigo('@') === 'arroba' && UN.codigo('qq') === 'quintal' && UN.codigo('lts') === 'litro');
const pm = UN.precioMasa(90, 'arroba');
ok('1 · precio por kg y por g: papa a Bs 90 la arroba = Bs 7,20 el kg = Bs 0,0072 el g', cerca(pm.kg, 7.2) && cerca(pm.g, .0072));
ok('1 · la tabla de factores informa el origen de cada equivalencia', (() => { const t = UN.tabla(Fa); return t.find(r => r.u === 'arroba').origen === 'general' && t.find(r => r.u === 'cuartilla').origen === 'sin definir' && t.find(r => r.u === 'kg').origen === 'definición' })());

/* ---------- 2 · receta con unidad distinta de la de compra ---------- */
const base = () => ({ v: 1, identidad: { empresa: 'Prueba', tipo: 'puesto', zona: '' }, escenario: 'nuevo', esc: {}, presupuesto: { capital: 20000, equipos: 3000, acondicionamiento: 0, reserva: 0, prestamo: 0 }, compra: 'semanal',
  insumos: [{ id: 'a', n: 'Arroz', unidad: 'quintal', costo: 400, cantidad: 1, perecible: false }, { id: 'c', n: 'Carne', unidad: 'kg', costo: 60, cantidad: 10, perecible: true }, { id: 'p', n: 'Papa', unidad: 'arroba', costo: 90, cantidad: 2, perecible: true }, { id: 'o', n: 'Aceite', unidad: 'litro', costo: 16, cantidad: 5, perecible: false }],
  menu: [{ id: 'm1', n: 'Majadito', precio: 20, mix: 60, prep: 4, otros: 0, receta: [{ ins: 'a', q: 150, u: 'g' }, { ins: 'c', q: .25, u: 'lb' }, { ins: 'o', q: 15, u: 'ml' }] },
    { id: 'm2', n: 'Pique', precio: 30, mix: 40, prep: 5, otros: 1, receta: [{ ins: 'c', q: 200, u: 'g' }, { ins: 'p', q: .3, u: 'kg' }, { ins: 'o', q: 20, u: 'ml' }] }],
  personal: { duenoTrabaja: true, capLocal: 120, puestos: [] }, gastos: { alquiler: 1500, luz: 200, agua: 50, gas: 150, internet: 0, transporte: 100, publicidad: 0, mantenimiento: 0, otros: 0, patente: 0 } });
const c2 = NP.calcular(base());
const m1 = 150 / 50000 * 400 + .25 * 453.59237 / 1000 * 60 + 15 / 1000 * 16, m2 = .2 * 60 + .3 / 12.5 * 90 + .02 * 16;
ok('2 · costo del plato = Σ cantidad convertida × precio de compra (g→qq, lb→kg, ml→litro, kg→arroba)', c2.ok && cerca(c2.productos[0].costoIng, m1) && cerca(c2.productos[1].costoIng, m2), [c2.productos.map(p => p.costoIng), m1, m2, c2.errores]);
ok('2 · ingrediente compartido (carne y aceite en dos platos): consumo por plato promedio ponderado', cerca(c2.need[1], .6 * .25 * .45359237 + .4 * .2) && cerca(c2.need[3], .6 * .015 + .4 * .02));
ok('2 · el costo del plato promedio coincide con Σ consumo × precio (sin duplicar ingredientes compartidos)', cerca(c2.cc, .6 * m1 + .4 * m2) && cerca(c2.costoIng, c2.cc));
const kx = base(); kx.menu[0].receta[2].u = 'g';
ok('2 · receta en gramos de un insumo comprado por litro: bloqueada con mensaje claro', (() => { const c = NP.calcular(kx); return !c.ok && c.errores.some(e => e.paso === 2 && /distinta clase/.test(e.t)) })());
const kq = base(); kq.insumos[2].unidad = 'cuartilla';
ok('2 · insumo comprado por cuartilla sin equivalencia: no deja continuar', (() => { const c = NP.calcular(kq); return !c.ok && c.errores.some(e => e.paso === 1 && /cuartilla/.test(e.t)) })());
kq.insumos[2].eq = { cuartilla: { n: 6, ref: 'lbc' } }; kq.insumos[2].costo = 22;
ok('2 · con la equivalencia propia del insumo (cuartilla = 6 lb comerciales = 3 kg) se calcula', (() => { const c = NP.calcular(kq); return c.ok && cerca(c.productos[1].filas[1].costo, .3 / 3 * 22) })());
const kp = base(); kp.insumos[2].costo = 120;
ok('2 · si sube el precio de compra de la papa, solo sube el plato que la usa', (() => { const c = NP.calcular(kp); return cerca(c.productos[0].costoIng, m1) && cerca(c.productos[1].costoIng - m2, .3 / 12.5 * 30) })());
ok('2 · configuraciones anteriores (sin unidad de receta) dan el mismo costo que antes', (() => { const c = NP.calcular(NP.ejemplo()); return c.ok && c.productos.every(p => p.filas.every(f => f.f === 1 && cerca(f.costo, f.q * f.precio))) })());

/* ---------- 3 · frecuencia por insumo y plan de compras ---------- */
const kf = est(base(), { clientesDia: 50, platosCliente: 1, diasMes: 26, arranque: 100, mesesArranque: 0, retiro: 0 });
kf.insumos[0].frec = 'mensual'; kf.insumos[1].frec = 'diaria'; kf.insumos[2].frec = 'semanal'; kf.insumos[3].frec = 'quincenal';
const P = NP.planCompras(kf), fa = P.filas.find(f => f.n === 'Arroz'), fc = P.filas.find(f => f.n === 'Carne'), fp = P.filas.find(f => f.n === 'Papa'), fo = P.filas.find(f => f.n === 'Aceite');
ok('3 · cada insumo usa su propia frecuencia: arroz 1 compra, carne diaria, papa 4, aceite 2', fa.compras.length <= 1 && fc.compras.length >= 24 && fp.compras.length === 4 && fo.compras.length === 2, P.filas.map(f => [f.n, f.ciclo, f.compras.length]));
ok('3 · consumo previsto = platos al día × consumo por plato × días', P.filas.every(f => cerca(f.consumoQ, 50 * f.porPlato * 26, 1e-6)));
ok('3 · el inventario existente se descuenta antes de reponer (primera compra = necesidad del ciclo − existencias)', P.filas.every(f => !f.compras.length || f.compras[0].dia > 1 || cerca(f.compras[0].q, Math.max(0, f.consumoDia * (f.compras[1] ? f.compras[1].dia - 1 : f.proxima.dia - 1) - f.stock0), 1e-6)));
ok('3 · identidad por insumo: inicial + compras − consumo = final (unidades)', P.filas.every(f => cerca(f.stock0 + f.comprasQ - f.consumidoQ, f.stockFin, 1e-6)));
ok('3 · identidad en Bs y sin duplicar inventario', P.tot.cuadra && cerca(P.tot.inv0Bs + P.tot.comprasBs - P.tot.consumoBs, P.tot.invFinBs, .01));
ok('3 · sin faltantes cuando se compra lo calculado', P.filas.every(f => !f.riesgoAgota && f.diasAgotado === 0));
ok('3 · las cuatro cifras son distintas: consumo, desembolso, inventario y próxima compra', P.tot.consumoBs > 0 && P.tot.comprasBs > 0 && P.tot.proximaBs > 0 && !cerca(P.tot.consumoBs, P.tot.comprasBs, 1) && sinNaN(P.tot));
ok('3 · fechas de compra: nunca en domingo y en orden', P.filas.every(f => f.compras.every((x, i) => x.fecha.getDay() !== 0 && (!i || x.fecha > f.compras[i - 1].fecha)) && f.proxima.fecha.getDay() !== 0));
const cmp = NP.comparaFrecuencias(kf), [d, s, m] = cmp;
ok('3 · la frecuencia NO cambia el consumo ni su costo', cerca(d.consumoBs, s.consumoBs, 1e-6) && cerca(s.consumoBs, m.consumoBs, 1e-6));
ok('3 · comprar a diario pide menos dinero el primer día e inmoviliza menos inventario que semanal y mensual', d.dia1Bs < s.dia1Bs && s.dia1Bs < m.dia1Bs && d.maxInvBs < s.maxInvBs && s.maxInvBs < m.maxInvBs, cmp);
ok('3 · el costo unitario de cada plato es el mismo con cualquier frecuencia', (() => { const a = NP.calcular(kf), k2 = copia(kf); k2.insumos.forEach(x => x.frec = 'diaria'); const b = NP.calcular(k2); return a.productos.every((p, i) => cerca(p.costo, b.productos[i].costo)) && cerca(a.vc, b.vc) })());
const kpers = copia(kf); kpers.insumos[0].frec = 'pers'; kpers.insumos[0].frecDias = 10;
ok('3 · frecuencia personalizada (cada 10 días): 3 compras en el mes; sin días, error', NP.planCompras(kpers).filas[0].compras.length <= 3 && NP.ciclo(kpers.insumos[0], kpers) === 10 && (() => { const k = copia(kpers); k.insumos[0].frecDias = 0; return NP.calcular(k).errores.some(e => /cada cuántos días/.test(e.t)) })());
const kpres = copia(kf); kpres.insumos[0].present = 1;
ok('3 · presentación del proveedor (arroz de a 1 qq): la compra se redondea hacia arriba y queda inventario', (() => { const f = NP.planCompras(kpres).filas[0]; return f.compras.every(x => cerca(x.q % 1, 0)) && f.stockFin > 0 && cerca(f.stock0 + f.comprasQ - f.consumidoQ, f.stockFin) })());
const kv = copia(kf); kv.insumos[2].vida = 4;
ok('3 · perecible que dura 4 días y se compra cada semana: alerta de vencimiento', NP.planCompras(kv).filas.find(f => f.n === 'Papa').riesgoVence && !NP.planCompras(kf).filas.find(f => f.n === 'Papa').riesgoVence);
ok('3 · sin frecuencia propia rige la regla anterior (perecibles cada 2 días, resto según la compra general)', NP.ciclo({ perecible: true }, { compra: 'semanal' }) === 2 && NP.ciclo({ perecible: false }, { compra: 'mensual' }) === 26 && NP.ciclo({ perecible: false }, { compra: 'semanal' }) === 6.5);
const kpoco = copia(kf); kpoco.presupuesto.capital = 8000; kpoco.insumos.forEach(x => x.frec = 'mensual');
ok('3 · negocio con poco capital comprando todo al mes: la caja no alcanza el primer día; a diario sí', (() => { const a = NP.planCompras(kpoco), k = copia(kpoco); k.insumos.forEach(x => x.frec = 'diaria'); const b = NP.planCompras(k); return !a.cajaAlcanzaDia1 && a.faltanCaja > 0 && b.cajaAlcanzaDia1 })());

/* ---------- 4 · modalidad B (compra general) ---------- */
const kb = est(base(), { clientesDia: 50, platosCliente: 1, diasMes: 26, arranque: 100, mesesArranque: 0, retiro: 0 });
kb.modoInsumos = 'compra'; kb.compraGeneral = { platosDia: 50 }; kb.menu.forEach(p => p.receta = []);
[['a', 'mensual', 4], ['c', 'diaria', 10], ['p', 'semanal', 5], ['o', 'quincenal', 12]].forEach(([id, f, qc]) => { const x = kb.insumos.find(i => i.id === id); x.frec = f; x.qCompra = qc });
const cb = NP.calcular(kb), gastoDia = 4 * 400 / 26 + 10 * 60 + 5 * 90 / 6.5 + 12 * 16 / 13;
ok('4 · funciona sin recetas', cb.ok && cb.modo === 'compra', cb.errores);
ok('4 · costo de ingredientes por plato promedio = gasto diario en compras ÷ platos al día', cerca(cb.cc, gastoDia / 50) && cerca(cb.costoIng, gastoDia / 50));
ok('4 · el costo se reparte entre los platos en proporción a su precio y el promedio ponderado se conserva', cerca(cb.productos[0].costoIng / cb.productos[0].precio, cb.productos[1].costoIng / cb.productos[1].precio) && cerca(cb.productos.reduce((a, p) => a + p.w * p.costoIng, 0), cb.cc));
const Pb = NP.planCompras(kb);
ok('4 · plan de compras con las cantidades del emprendedor: identidad de inventario y sin duplicaciones', Pb.tot.cuadra && Pb.filas.every(f => cerca(f.stock0 + f.comprasQ - f.consumidoQ, f.stockFin, 1e-6)) && Pb.filas.find(f => f.n === 'Carne').compras.every(x => x.q === 10));
ok('4 · sin platos al día o sin cantidades: no hay resultado definitivo (error)', (() => { const k = copia(kb); k.compraGeneral.platosDia = 0; const k2 = copia(kb); k2.insumos.forEach(x => x.qCompra = 0); return !NP.calcular(k).ok && !NP.calcular(k2).ok })());
const kbf = copia(kb); kbf.compraGeneral.platosDia = 80; // compra para 50 platos pero vende 80 → se agota
ok('4 · si vendes más de lo que abastecen tus compras, el plan muestra faltantes y días sin insumo', (() => { const p = NP.planCompras(kbf, { platosDia: 80 }), k = copia(kb), pp = NP.planCompras(k, { platosDia: 80 }); return pp.filas.some(f => f.riesgoAgota && f.diasAgotado > 0 && f.faltanteQ > 0) && pp.tot.faltanteBs > 0 })());
const kab = copia(base()); est(kab, { clientesDia: 50, platosCliente: 1 }); const cA = NP.calcular(kab);
kab.modoInsumos = 'compra'; kab.compraGeneral = { platosDia: 50 }; kab.insumos.forEach((x, i) => { x.qCompra = cA.need[i] * 50 * NP.ciclo(x, kab) });
ok('4 · cambiar de A a B conserva recetas e insumos, y con compras derivadas de las recetas el costo promedio es el mismo', (() => { const cB = NP.calcular(kab); return kab.menu[0].receta.length === 3 && cerca(cB.cc, cA.cc, 1e-9) && cerca(cB.vc, cA.vc, 1e-9) })());
kab.modoInsumos = 'receta';
ok('4 · volver de B a A recupera el costeo por receta sin perder las cantidades de compra', (() => { const c = NP.calcular(kab); return c.productos.every((p, i) => cerca(p.costoIng, cA.productos[i].costoIng)) && kab.insumos.every(x => x.qCompra > 0) })());

/* ---------- 5 · integración financiera ---------- */
const kE = est(base(), { clientesDia: 50, platosCliente: 1, diasMes: 26, arranque: 100, mesesArranque: 0, retiro: 0 }), eA = EVA.evaluar(kE);
ok('5 · la evaluación usa el costo convertido: equilibrio × aporte = gastos fijos y ganancia ≈ 0 en el equilibrio', eA.ok && cerca(eA.esp.pe * eA.esp.mcP, eA.esp.F, 1e-6) && Math.abs(EVA.mes(eA.c, eA.B, eA.esp.pe, eA.B.deuda0, 1).ganancia) < 1, eA.motivos || eA.clase);
const kE2 = copia(kE); kE2.insumos[1].costo = 80; const eA2 = EVA.evaluar(kE2);
ok('5 · sube la carne de Bs 60 a Bs 80: baja el aporte, sube el equilibrio, baja la ganancia y el ROI', eA2.esp.mcP < eA.esp.mcP && eA2.esp.pe > eA.esp.pe && eA2.esp.normal.ganancia < eA.esp.normal.ganancia && eA2.roi.v < eA.roi.v);
const freq = f => { const k = copia(kE); k.insumos.forEach(x => x.frec = f); return EVA.evaluar(k) }, eD = freq('diaria'), eS = freq('semanal'), eM = freq('mensual');
ok('5 · la frecuencia no altera rentabilidad, equilibrio ni ROI', [eD, eS, eM].every(e => cerca(e.esp.normal.ganancia, eA.esp.normal.ganancia, 1e-6) && cerca(e.esp.pe, eA.esp.pe, 1e-9) && cerca(e.roi.v, eA.roi.v, 1e-9)));
ok('5 · la frecuencia sí cambia la liquidez dentro del mes: punto bajo diario > semanal > mensual', eD.capitalTrabajo.min > eS.capitalTrabajo.min && eS.capitalTrabajo.min > eM.capitalTrabajo.min, [eD.capitalTrabajo.min, eS.capitalTrabajo.min, eM.capitalTrabajo.min]);
ok('5 · el punto bajo del capital de trabajo nunca supera la caja mínima de fin de mes', [eA, eD, eS, eM].every(e => e.capitalTrabajo.min <= e.esp.cajaMin + 1e-6));
const kPoco = copia(kE); kPoco.presupuesto.capital = 5200; const pM = (() => { const k = copia(kPoco); k.insumos.forEach(x => x.frec = 'mensual'); return EVA.evaluar(k) })(), pD = (() => { const k = copia(kPoco); k.insumos.forEach(x => x.frec = 'diaria'); return EVA.evaluar(k) })();
ok('5 · poco capital: comprando al mes falta capital de trabajo; comprando a diario no (mismo negocio, misma ganancia)', pM.ok && pD.ok && !pM.capitalTrabajo.ok && pD.capitalTrabajo.ok && cerca(pM.esp.normal.ganancia, pD.esp.normal.ganancia, 1e-6), [pM.capitalTrabajo, pD.capitalTrabajo]);
ok('5 · con frecuencias propias, el criterio lo indica en su texto', /frecuencia de cada insumo/.test(eD.criterios.find(x => x.id === 'capitalTrabajo').valor) && /perecibles cada/.test(eA.criterios.find(x => x.id === 'capitalTrabajo').valor));
const eB = EVA.evaluar(kb);
ok('5 · modalidad B: evaluación completa (escenarios, ROI, liquidez, J, recomendaciones) sin NaN', eB.ok && eB.pes.normal.ganancia <= eB.esp.normal.ganancia && eB.esp.normal.ganancia <= eB.opt.normal.ganancia && eB.roiSep.cuentas.cuadra && eB.rec.every(r => r.problema && r.accion && r.resultado) && sinNaN(eB.capitalTrabajo) && sinNaN(eB.resistencia));
const kL = copia(kE); kL.presupuesto.local = 3000; const eL = EVA.evaluar(kL);
ok('5 · garantía y comisión del local entran en la inversión: baja la caja inicial y el ROI, y las cuentas cuadran', cerca(eL.inversion - eA.inversion, 3000) && cerca(eA.c.caja0 - eL.c.caja0, 3000) && eL.roi.v < eA.roi.v && eL.roiSep.cuentas.cuadra);
const kAl = copia(kE); kAl.gastos.alquiler = 4500; const eAl = EVA.evaluar(kAl);
ok('5 · alquiler más alto (otra zona): suben los fijos y el equilibrio; el precio de venta y el aporte por plato no cambian', eAl.esp.F - eA.esp.F > 2500 && eAl.esp.F - eA.esp.F <= 3000 && eAl.esp.pe > eA.esp.pe && cerca(eAl.esp.mcP, eA.esp.mcP) && cerca(eAl.c.precio, eA.c.precio));
ok('5 · la partida (motor) se construye con insumos convertidos y con modalidad B', (() => { const a = NP.construirNegocio(copia(kE)), b = NP.construirNegocio(copia(kb)); return cerca(a.vc, eA.c.vc) && b.vc > 0 && a.inventario.ciclo > 0 && sinNaN([a.vc, b.vc, a.inventario, b.inventario]) })());
ok('5 · sin frecuencias propias el ciclo de la partida es el de antes (sin regresión)', NP.construirNegocio(NP.ejemplo()).inventario.ciclo === .25 && NP.calcular(NP.ejemplo()).cicloProm === null);
// barrido: 300 variantes con unidades, frecuencias y modalidades al azar
let sem = 99; const rnd = () => (sem = (sem * 1103515245 + 12345) % 2147483648) / 2147483648, pick = a => a[Math.floor(rnd() * a.length)]; let nEv = 0, malas = [];
for (let i = 0; i < 300; i++) {
  const k = est(base(), { clientesDia: Math.round(20 + rnd() * 90), platosCliente: pick([1, 1.2]), diasMes: pick([22, 26, 30]), arranque: pick([40, 70, 100]), mesesArranque: pick([0, 3]), retiro: pick([0, 1500]) });
  k.presupuesto.capital = Math.round(6000 + rnd() * 30000); k.insumos.forEach(x => { x.frec = pick(['', 'diaria', '2d', '3d', 'semanal', 'quincenal', 'mensual']); x.costo = Math.round(x.costo * (.6 + rnd()) * 100) / 100 });
  if (rnd() < .3) { const c0 = NP.calcular(k); k.modoInsumos = 'compra'; k.compraGeneral = { platosDia: 40 }; k.insumos.forEach((x, j) => x.qCompra = c0.need[j] * 40 * NP.ciclo(x, k)) }
  const e = EVA.evaluar(k); if (!e.ok) continue; nEv++; const p = NP.planCompras(k);
  if (!(p.tot.cuadra && sinNaN(p.tot) && e.capitalTrabajo.min <= e.esp.cajaMin + 1e-6 && e.roiSep.cuentas.cuadra && (!isFinite(e.esp.pe) || cerca(e.esp.pe * e.esp.mcP, e.esp.F, 1e-5)) && e.pes.normal.ganancia <= e.opt.normal.ganancia + 1e-6 && e.rec.every(r => !/NaN|undefined/.test(r.problema + r.accion + r.resultado)))) malas.push(i);
}
ok(`5 · barrido de 300 variantes (${nEv} evaluables): inventario cuadra, sin NaN, equilibrio, escenarios y cuentas coherentes`, nEv > 200 && !malas.length, malas.slice(0, 5));

/* ---------- 6 · alquileres por zona ---------- */
const val = ALQ.ANUNCIOS.filter(a => !a.excl);
ok('6 · todos los anuncios tienen fuente, enlace, zona conocida, tipo, superficie y precio', ALQ.ANUNCIOS.every(a => a.fuente && /^https:\/\//.test(a.url) && ALQ.ZONAS[a.zona] && ALQ.TIPOS[a.tipo] && a.m2 > 0 && (a.bs != null || a.usd != null)));
ok('6 · sin códigos repetidos y los excluidos explican el motivo', new Set(ALQ.ANUNCIOS.map(a => a.id)).size === ALQ.ANUNCIOS.length && ALQ.ANUNCIOS.filter(a => a.excl).every(a => a.excl.length > 8));
ok('6 · la base tiene fecha de consulta y las fichas revisadas tienen fecha de publicación', /^\d{4}-\d{2}-\d{2}$/.test(ALQ.CONSULTA) && ALQ.ANUNCIOS.filter(a => a.verif).every(a => /^\d{4}-\d{2}-\d{2}$/.test(a.fecha)));
ok('6 · los rangos de locales no mezclan oficinas, locales grandes ni kioscos', ALQ.filtrar({ grupo: 'local' }).every(a => ['local', 'gastro'].includes(a.tipo)) && ALQ.filtrar({ grupo: 'gastro' }).every(a => a.tipo === 'gastro') && ALQ.filtrar({ grupo: 'oficina' }).every(a => a.tipo === 'oficina'));
const rg = ALQ.rango(ALQ.filtrar({ zona: 'centro', grupo: 'local' }), 6.96);
ok('6 · rango mínimo ≤ mediano ≤ máximo, con el número de anuncios que lo respalda', rg.n > 5 && rg.m2.min <= rg.m2.med && rg.m2.med <= rg.m2.max && rg.nBs <= rg.n && rg.nVerif <= rg.n);
ok('6 · mediana correcta (par e impar)', ALQ.med([3, 1, 2]) === 2 && ALQ.med([4, 1, 3, 2]) === 2.5 && ALQ.med([]) === null);
ok('6 · un anuncio publicado en Bs no cambia con el tipo de cambio; uno en dólares sí', (() => { const a = val.find(x => x.bs != null), b = val.find(x => x.bs == null); return ALQ.montoBs(a, 6.96).bs === ALQ.montoBs(a, 11.67).bs && ALQ.montoBs(b, 11.67).bs > ALQ.montoBs(b, 6.96).bs })());
const cz = ALQ.comparar({ m2: 60, presupuesto: 3000 });
ok('6 · zonas sin anuncios comparables se informan «sin datos» y sin estimación (no se inventa)', ['plan3000', 'villa1mayo', 'pampa', 'loslotes'].every(z => { const f = cz.find(x => x.zona === z); return f.respaldo === 'sin datos' && f.est === null && f.alcanza === null }));
ok('6 · con menos de 5 anuncios el respaldo es «insuficiente» y con 5–9 «limitado»', ALQ.respaldo(4) === 'insuficiente' && ALQ.respaldo(5) === 'limitado' && ALQ.respaldo(10) === 'suficiente' && ALQ.respaldo(0) === 'sin datos');
ok('6 · la estimación escala con la superficie (Bs por m² × m²)', (() => { const a = ALQ.comparar({ m2: 60 }).find(f => f.zona === 'equipetrol'), b = a.base === 'similares' ? a.cerca : a.todos; return cerca(a.est.med, b.m2.med * 60) })());
ok('6 · distintos presupuestos: con Bs 1.000 no alcanza en Equipetrol; con Bs 20.000 sí', ALQ.comparar({ m2: 60, presupuesto: 1000 }).find(f => f.zona === 'equipetrol').alcanza === 'no' && ALQ.comparar({ m2: 60, presupuesto: 20000 }).find(f => f.zona === 'equipetrol').alcanza === 'si');
const rc = ALQ.recomendar({ m2: 60, presupuesto: 3000, ventasMes: 30000 });
ok('6 · la recomendación explica ventajas, desventajas y riesgos, y separa alquiler de precio de venta', rc.length > 3 && rc.every(r => r.riesgos.some(t => /no indica cuánto pueden pagar/.test(t))) && rc[0].puntaje >= rc[rc.length - 1].puntaje && rc.every(r => r.est));
ok('6 · la recomendación no incluye zonas sin datos', !rc.some(r => ['plan3000', 'villa1mayo', 'pampa', 'loslotes'].includes(r.zona)));
ok('6 · costo de ingreso: garantía + comisión; el mes adelantado no se suma dos veces', (() => { const g = ALQ.ingreso(3000, { garantia: 2, comision: 1 }); return g.total === 9000 && g.adelanto === 3000 && g.totalConAdelanto === 12000 })());
ok('6 · precios de comida y de insumos observados: todos con fecha y enlace', [...ALQ.PRECIOS_COMIDA, ...ALQ.INSUMOS_OBS].every(p => /^\d{4}-/.test(p.fecha) && /^https:/.test(p.url)));

console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`);
process.exit(fail ? 1 : 0);
