// Insumos y platos sugeridos según el tipo de establecimiento, recetas conectadas a los insumos, costeo,
// cambio de tipo sin perder datos personalizados y compatibilidad con partidas guardadas antes de esta mejora.
// Uso: node test/propio-sugerencias.test.js
const M = require('../../frontend/motor.js');
const NP = require('../../frontend/negocio-propio.js');
const FP = require('../../frontend/finanzas-personales.js');
const fs = require('fs'), path = require('path');
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { cond ? pass++ : fail++; console.log((cond ? 'PASA  ' : 'FALLA ') + name + (!cond && extra !== undefined ? '  → ' + JSON.stringify(extra).slice(0, 400) : '')); };
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
let semilla = 2026; Math.random = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
const con = (tipo) => { const c = NP.vacio(); c.sinSugerencias = false; c.identidad.tipo = tipo; c.identidad.empresa = 'Prueba ' + tipo; const r = NP.aplicarSugerencias(c, tipo); return { c, r } };
const tiene = (cfg, ...palabras) => palabras.every(w => cfg.insumos.some(x => NP.norm(x.n).includes(NP.norm(w))));

/* 1. Insumos apropiados para cada establecimiento */
const ESPERADOS = {
  hamburgueseria: ['carne para hamburguesa', 'pan de hamburguesa', 'queso', 'lechuga', 'tomate', 'cebolla', 'papa', 'aceite', 'salsas', 'envase'],
  pizzeria: ['harina', 'levadura', 'salsa de tomate', 'mozzarella', 'jamon', 'pepperoni', 'champinones', 'aceitunas', 'caja para pizza'],
  cafeteria: ['cafe', 'leche', 'azucar', 'chocolate', 'te ', 'harina', 'huevos', 'mantequilla', 'vasos', 'servilletas'],
  saltenas: ['harina', 'carne', 'pollo', 'papa', 'cebolla', 'arvejas', 'gelatina', 'condimentos', 'huevos', 'bolsa'],
  almuerzos: ['arroz', 'carne', 'pollo', 'papa', 'fideo', 'verduras', 'aceite', 'condimentos', 'legumbres', 'envase'],
  restaurante: ['carne de res', 'pollo', 'pescado', 'arroz', 'papa', 'verduras', 'condimentos'],
  tradicional: ['carne de res', 'pollo', 'cerdo', 'papa', 'mote', 'arroz', 'locoto', 'condimentos'],
  puesto: ['salchicha', 'pan de hot dog', 'papa', 'aceite', 'salsas', 'envase'],
  rapida: ['carne para hamburguesa', 'salchicha', 'papa', 'aceite', 'refresco', 'envase']
};
for (const [tipo, lista] of Object.entries(ESPERADOS)) {
  const { c, r } = con(tipo);
  ok(`[${tipo}] sugiere sus insumos propios (${c.insumos.length}): ${lista.join(', ')}`, tiene(c, ...lista) && r.nIns === NP.SUGERENCIAS[tipo].ins.length, c.insumos.map(x => x.n));
  ok(`[${tipo}] todos los insumos sugeridos están marcados como sugerencia, con cantidad, unidad y precio editables`, c.insumos.every(x => x.origen === 'sugerido' && !x.editado && x.unidad && x.costo > 0 && x.cantidad >= 0));
}
{ const { c, r } = con('otro'); ok('[otro] «Otro negocio gastronómico» empieza sin insumos ni platos: se arma desde cero', c.insumos.length === 0 && c.menu.length === 0 && r.nIns === 0) }
{ const a = con('pizzeria').c, b = con('cafeteria').c; ok('las listas cambian según el establecimiento (pizzería ≠ cafetería)', tiene(a, 'mozzarella') && !tiene(b, 'mozzarella') && tiene(b, 'cafe') && !tiene(a, 'cafe')) }

/* 2. Platos sugeridos según el establecimiento y recetas con insumos existentes */
const PLATOS = { hamburgueseria: ['Hamburguesa clásica', 'Hamburguesa con queso', 'Hamburguesa doble', 'Hamburguesa especial', 'Salchipapa'], pizzeria: ['Pizza margarita', 'Pizza de jamón y queso', 'Pizza pepperoni', 'Pizza hawaiana', 'Pizza especial'],
  cafeteria: ['Café americano', 'Café con leche', 'Capuchino', 'Chocolate caliente', 'Sándwich de jamón y queso', 'Porción de torta'], saltenas: ['Salteña de carne', 'Salteña de pollo', 'Salteña mixta'],
  almuerzos: ['Pollo al horno con arroz', 'Milanesa con arroz', 'Silpancho', 'Plato de carne', 'Plato de pollo'] };
for (const [tipo, lista] of Object.entries(PLATOS)) {
  const { c } = con(tipo), todos = c.menu.map(p => p.n).concat(NP.ideasMenu(c, tipo).map(i => i.n));
  ok(`[${tipo}] platos sugeridos del tipo: ${lista.join(', ')}`, lista.every(n => todos.includes(n)), todos);
}
for (const tipo of Object.keys(NP.SUGERENCIAS)) {
  const { c } = con(tipo), ids = new Set(c.insumos.map(x => x.id)), k = NP.calcular(c);
  ok(`[${tipo}] cada plato del menú inicial usa solo insumos registrados y su costo sale de la receta`, c.menu.every(p => p.receta.length && p.receta.every(r => ids.has(r.ins))) && k.productos.every(p => !p.filas.some(f => f.falta) && near(p.costo, p.filas.reduce((a, f) => a + f.costo, 0) + p.otros, 1e-9)));
  ok(`[${tipo}] el menú inicial suma 100 % y no tiene errores de receta ni de menú`, Math.abs(c.menu.reduce((a, p) => a + p.mix, 0) - (c.menu.length ? 100 : 0)) < .01 && !k.errores.some(e => e.paso === 2 && c.menu.length), k.errores.filter(e => e.paso === 2));
}

/* 3. Ingredientes faltantes: se indican y se pueden agregar, nunca se asigna un insumo inexistente */
{
  const { c } = con('hamburgueseria'), ideas = NP.ideasMenu(c, 'hamburgueseria'), sp = ideas.find(i => i.n === 'Salchipapa');
  ok('la idea «Salchipapa» indica que falta «Salchicha» en los insumos', sp && sp.faltan.map(f => f.n).join() === 'Salchicha', sp);
  const c1 = JSON.parse(JSON.stringify(c)), r1 = NP.agregarIdea(c1, 'hamburgueseria', sp.i, false), ids1 = new Set(c1.insumos.map(x => x.id));
  ok('agregarla «solo con lo que tengo» crea la receta sin el insumo faltante (ningún ingrediente inexistente)', r1.nuevos.length === 0 && r1.plato.receta.length === 4 && r1.plato.receta.every(x => ids1.has(x.ins)) && !NP.calcular(c1).productos.some(p => p.filas.some(f => f.falta)));
  const c2 = JSON.parse(JSON.stringify(c)), r2 = NP.agregarIdea(c2, 'hamburgueseria', sp.i, true), sal = c2.insumos.find(x => x.n === 'Salchicha');
  ok('agregarla «con el insumo que falta» suma «Salchicha» a los insumos (cantidad 0, precio ilustrativo) y la usa en la receta', r2.nuevos.length === 1 && sal && sal.cantidad === 0 && sal.origen === 'sugerido' && r2.plato.receta.some(x => x.ins === sal.id) && r2.plato.mix === 0);
  ok('una idea agregada ya no aparece como idea', !NP.ideasMenu(c2, 'hamburgueseria').some(i => i.n === 'Salchipapa'));
  const k2 = NP.calcular(c2); ok('mientras la salchipapa tenga 0 % de participación, no cambia el inventario inicial', k2.porciones === NP.calcular(c).porciones);
  c2.menu[c2.menu.length - 1].mix = 10; c2.menu[0].mix -= 10; const k3 = NP.calcular(c2);
  ok('si se vende salchipapa pero hay 0 kg de salchicha, el sistema avisa que no alcanza para ningún plato completo y la salchicha es el insumo que limita', k3.porciones === 0 && k3.limita.n === 'Salchicha' && k3.avisos.some(a => a.t.includes('ningún plato completo')));
}

/* 4. Cambiar el precio de un insumo actualiza los costos de todos los platos que lo usan */
for (const tipo of ['hamburgueseria', 'pizzeria', 'cafeteria', 'saltenas', 'almuerzos']) {
  const { c } = con(tipo), base = NP.calcular(c).productos; let bien = true;
  for (const [i, x] of c.insumos.entries()) {
    const c2 = JSON.parse(JSON.stringify(c)); c2.insumos[i].costo += 1; const nuevos = NP.calcular(c2).productos;
    nuevos.forEach((p, j) => { const q = c.menu[j].receta.filter(r => r.ins === x.id).reduce((a, r) => a + r.q, 0); if (!near(p.costo - base[j].costo, q, 1e-9) || !near(p.margen - base[j].margen, -q, 1e-9)) bien = false });
  }
  ok(`[${tipo}] subir Bs 1 un insumo sube el costo de cada plato exactamente «cantidad en la receta × Bs 1» y baja su ganancia lo mismo`, bien);
}

/* 5. Inventario inicial: los tres montos */
for (const tipo of ['hamburgueseria', 'pizzeria', 'cafeteria']) {
  const { c } = con(tipo), k = NP.calcular(c), pedido = c.insumos.reduce((a, x) => a + x.cantidad * x.costo, 0);
  const porc = Math.floor(Math.min(...c.insumos.map((x, i) => k.need[i] > 0 ? x.cantidad / k.need[i] : Infinity)) + 1e-9);
  ok(`[${tipo}] «Valor de lo que anotaste» = Σ cantidad × precio (${k.invPedido})`, near(k.invPedido, Math.round(pedido * 100) / 100, .005));
  ok(`[${tipo}] «Platos completos» = lo que permite el insumo que primero se agota (${k.porciones}, ${k.limita && k.limita.n})`, k.porciones === porc && k.limita && Math.floor(k.limita.cantidad / k.need[k.ins.findIndex(x => x.id === k.limita.id)] + 1e-9) === porc);
  ok(`[${tipo}] «Lo que realmente se compra» = platos completos × costo de ingredientes por plato, y no supera lo anotado`, near(k.invCosto, Math.round(k.porciones * k.cc * 100) / 100, .005) && k.invCosto <= k.invPedido + .005);
}

/* 6. Cambiar de tipo no borra datos personalizados */
{
  const { c } = con('hamburgueseria');
  const carne = c.insumos.find(x => x.id === 'carne_hamb'); carne.costo = 60; carne.editado = true; // sugerencia editada
  c.insumos.push({ id: 'mio1', n: 'Ají de mi abuela', unidad: 'kg', costo: 20, cantidad: 2, perecible: true, origen: 'propio' }); // insumo propio
  c.menu.push({ id: 'pm', n: 'Hamburguesa picante de la casa', precio: 28, mix: 0, prep: 7, otros: 0, receta: [{ ins: 'pan_hamb', q: 1 }, { ins: 'carne_hamb', q: .15 }, { ins: 'mio1', q: .02 }], origen: 'propio' }); // plato propio
  const r = NP.aplicarSugerencias(c, 'pizzeria');
  ok('al cambiar a pizzería se conservan el insumo editado, el insumo propio y el plato propio', c.insumos.some(x => x.id === 'carne_hamb' && x.costo === 60) && c.insumos.some(x => x.id === 'mio1') && c.menu.some(p => p.id === 'pm'), c.insumos.map(x => x.n));
  ok('también se conservan los insumos sin cambios que usa el plato propio (pan de hamburguesa), para que su receta no quede rota', c.insumos.some(x => x.id === 'pan_hamb') && c.menu.find(p => p.id === 'pm').receta.every(x => c.insumos.some(i => i.id === x.ins)));
  ok('las sugerencias sin cambios del tipo anterior se reemplazan por las de pizzería', !c.insumos.some(x => x.id === 'lechuga') && tiene(c, 'mozzarella', 'harina') && !c.menu.some(p => p.n === 'Hamburguesa clásica') && c.menu.some(p => p.n === 'Pizza margarita'));
  ok('el resumen informa qué se cargó, qué se quitó y qué se conservó', r.nIns === 9 && r.nPl === 4 && r.conservadosIns === 3 && r.conservadosPl === 1 && r.quitadosIns === 8 && r.quitadosPl === 4, r);
  ok('al conservar platos, la participación se reparte para que el menú siga sumando 100 %', near(c.menu.reduce((a, p) => a + p.mix, 0), 100, .01) && r.repartido);
  ok('la configuración resultante es coherente: ninguna receta usa un insumo inexistente', !NP.calcular(c).errores.some(e => e.t.includes('no está en tus insumos')));
}

/* 7. Cada tipo sugerido se juega 12 meses con el motor real */
for (const tipo of Object.keys(ESPERADOS)) {
  const { c } = con(tipo); c.presupuesto = { capital: 40000, equipos: 10000, acondicionamiento: 3000, reserva: 1000, prestamo: 0 };
  c.personal = { duenoTrabaja: true, capLocal: 120, horario: '', puestos: [{ id: 'e', n: 'Ayudante', cantidad: 1, jornada: 1, sueldo: 3300 }] }; c.gastos = { alquiler: 1500, luz: 200, agua: 60, gas: 150, internet: 80, transporte: 150, publicidad: 100, mantenimiento: 80, otros: 50, patente: 400 };
  const k = NP.calcular(c); if (!k.ok) { ok(`[${tipo}] configuración válida`, false, k.errores); continue }
  const s = NP.iniciar(c); FP.asegurar(s); let g = 0, maxBal = 0, sinInv = 0, ctrl = 0;
  while (s.phase !== 'end' && g++ < 600) {
    if (s.phase === 'intro') M.openDecision(); else if (s.phase === 'dec') M.choose(Math.floor(Math.random() * s.queue[s.qi].o.length)); else if (s.phase === 'res') M.avanzar();
    else if (s.phase === 'month') { const h = s.hist[s.hist.length - 1]; maxBal = Math.max(maxBal, Math.abs(h.bal.A - h.bal.P - h.bal.PN), Math.abs(h.flujo.dif)); if (h.units > h.porc.ini + h.porc.compradas - h.porc.venc + 1e-6) sinInv++; NP.insumosMes(s, h).forEach(x => { if (Math.abs(x.inicial + x.comprado - x.consumido - x.perdido - x.final) > 1e-6 * Math.max(1, x.inicial + x.comprado)) ctrl++ }); M.nextMonth() }
  }
  ok(`[${tipo}] 12 meses: balance y caja cuadrados, sin ventas sin ingredientes, control de insumos exacto (${s.bankrupt ? 'quebró en el mes ' + s.month : 'terminó'})`, s.phase === 'end' && maxBal < .01 && sinInv === 0 && ctrl === 0, { maxBal, sinInv, ctrl });
}

/* 8. Partidas y borradores guardados antes de esta mejora siguen funcionando */
{
  const txt = fs.readFileSync(path.join(__dirname, 'fixtures', 'partida-propio-v1.json'), 'utf8'), o = JSON.parse(txt);
  ok('la partida guardada con la versión anterior no tiene marcas de sugerencia (formato anterior)', o.cfg.insumos.every(x => x.origen === undefined) && o.cfg.insumos.length === 8);
  NP.preparar(o.cfg); const evx = M.BIZ[o.biz].evExtra || [], f = x => x.ev ? { ...(M.EV.find(e => e.id === x.id) || evx.find(e => e.id === x.id)), ev: true } : M.D.find(d => d.id === x.id);
  o.queue = o.queue.map(f); if (o.last) o.last.d = f(o.last.d); FP.asegurar(o); M.migrarEstado(o); M.s = o;
  const bal0 = Math.abs(M.balance(o).dif);
  let g = 0; while (o.phase !== 'end' && g++ < 400) { if (o.phase === 'intro') M.openDecision(); else if (o.phase === 'dec') M.choose(0); else if (o.phase === 'res') M.avanzar(); else M.nextMonth() }
  ok(`se recupera en el mes 4 y se termina con el balance cuadrado (mes ${o.month})`, bal0 < .01 && o.phase === 'end' && Math.abs(M.balance(o).dif) < .01 && o.hist.length === o.month + 1);
  const k = NP.calcular(o.cfg); ok('su configuración se sigue calculando igual (menú, costos e inventario)', k.ok && k.productos.length === 4 && near(k.productos[0].costo, 1.2 + .12 * 48 + .02 * 55 + .04 * 10 + .2 * 5 + .03 * 14 + .8, 1e-9));
  const c = JSON.parse(JSON.stringify(o.cfg)); NP.aplicarSugerencias(c, 'pizzeria');
  ok('en una configuración anterior, sus insumos y platos cuentan como propios: cambiar de tipo no los borra', c.insumos.length === 8 + 9 && c.menu.length === 4 + 4);
}
/* 9. Las modalidades originales no cambian */
for (const biz of ['comida', 'delivery', 'ecommerce']) { const s = M.newGame(biz, {}); ok(`[${biz}] sigue creando partidas con su configuración original`, s.biz === biz && s.debt === 0 && !M.BIZ[biz].evExtra && Math.abs(M.balance(s).dif) < .01) }

console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`);
process.exit(fail ? 1 : 0);
