/* «Crea tu propio negocio» (Simulador de Negocios V5.2).
   Convierte la configuración que arma el usuario (identidad, escenario, presupuesto, insumos, menú, personal y gastos)
   en una ficha más del motor (BIZ.propio). La partida usa exactamente el mismo motor que las otras modalidades:
   proj(), closeMonth(), impuestos, cargas sociales, balance, flujo de caja, finanzas personales y detalle contable.

   Modelo (aprobado): el motor trabaja con un «plato promedio» ponderado por la mezcla de ventas del menú.
   - Precio por plato = Σ (participación × precio de cada plato).
   - Costo por plato = Σ (participación × (ingredientes de la receta × costo de cada insumo + otros costos directos)).
   - El inventario se lleva en porciones balanceadas: una porción contiene exactamente los insumos de un plato promedio,
     así no se puede vender un plato si falta cualquiera de sus ingredientes.
   - Cada mes, las unidades vendidas se reparten entre los platos según la mezcla y el consumo de cada insumo se calcula
     con las recetas (cantidad por plato × platos vendidos).
   No hay cálculos financieros propios: todo lo monetario sale del motor. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./motor.js'), require('./unidades.js'));
  else root.NP = factory(root.__motorNP(), root.UN);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (M, UN) {
  const DIAS = 26;           // días de atención al mes
  const FREQ = 24;           // visitas al año de un cliente habitual (dos por mes)
  const MIN_JORNADA = 480 * .75; // minutos productivos de una jornada de 8 horas (75 %)
  const VIDA_ACOND = 60;     // meses en que se amortiza el acondicionamiento del local (supuesto del simulador)
  const r2 = v => Math.round((+v || 0) * 100) / 100;
  const num = v => { const x = +v; return isFinite(x) ? x : 0 };

  const TIPOS = {
    restaurante: { n: 'Restaurante', lugar: 'restaurante', comp: 1.2 },
    puesto: { n: 'Puesto de comida', lugar: 'puesto', comp: 1 },
    hamburgueseria: { n: 'Hamburguesería', lugar: 'local', comp: 1.6 },
    pizzeria: { n: 'Pizzería', lugar: 'local', comp: 1.5 },
    cafeteria: { n: 'Cafetería', lugar: 'local', comp: 1.3 },
    saltenas: { n: 'Venta de salteñas', lugar: 'local', comp: 1.1 },
    rapida: { n: 'Comida rápida', lugar: 'local', comp: 1.6 },
    tradicional: { n: 'Comida tradicional', lugar: 'local', comp: 1 },
    almuerzos: { n: 'Negocio de almuerzos', lugar: 'local', comp: 1.1 },
    otro: { n: 'Otro negocio gastronómico', lugar: 'local', comp: 1.2 }
  };

  /* Escenarios iniciales. dem: platos por día al empezar como fracción de la capacidad diaria; rep, sat y prod: reputación,
     satisfacción y productividad (0-100); Mk: tamaño del mercado en clientes posibles por cada cliente actual; g0: impulso de
     crecimiento orgánico anual; deudaK: deuda que arrastra el negocio como fracción del capital propio; mermaK: multiplica la merma. */
  const ESCENARIOS = {
    nuevo: { n: 'Emprendimiento nuevo', d: 'Empiezas desde cero: todavía casi nadie te conoce.', dem: .35, rep: 40, sat: 55, prod: 45, Mk: 6, g0: .08 },
    pequeno: { n: 'Negocio pequeño', d: 'Ya tienes algunos clientes y ventas moderadas.', dem: .5, rep: 50, sat: 55, prod: 50, Mk: 3.5, g0: .03 },
    crecimiento: { n: 'Negocio en crecimiento', d: 'La demanda crece, pero la administración no da abasto.', dem: .8, rep: 58, sat: 50, prod: 40, Mk: 3, g0: .06 },
    dificultades: { n: 'Negocio con dificultades', d: 'Arrastras una deuda, gastos altos y desperdicio de ingredientes.', dem: .5, rep: 42, sat: 45, prod: 38, Mk: 3, g0: -.02, deudaK: .3, mermaK: 1.4 },
    consolidado: { n: 'Negocio consolidado', d: 'Clientes habituales y una operación estable.', dem: .7, rep: 68, sat: 66, prod: 60, Mk: 2, g0: 0 },
    personalizado: { n: 'Personalizado', d: 'Tú defines con cuántos platos al día empiezas, tu reputación y tu deuda anterior.', Mk: 3, g0: .03 }
  };

  const GASTOS = [['alquiler', 'Alquiler'], ['luz', 'Electricidad'], ['agua', 'Agua'], ['gas', 'Gas'], ['internet', 'Internet y teléfono'],
    ['transporte', 'Transporte de insumos'], ['publicidad', 'Publicidad'], ['mantenimiento', 'Mantenimiento y limpieza'], ['otros', 'Otros gastos']];

  let _id = 0; const nid = p => p + Date.now().toString(36) + (++_id);

  /* ===== Sugerencias por tipo de establecimiento =====
     Insumos y platos de ejemplo para empezar. Son VALORES ILUSTRATIVOS (precios en Bs de referencia para el ejercicio,
     no precios de mercado verificados): el usuario los cambia, los borra o agrega los suyos.
     INS: clave → [nombre, unidad, costo por unidad, perecible]. Una misma clave se usa en todos los tipos, así una receta
     sugerida reconoce el insumo aunque el usuario lo haya cargado desde otro tipo. */
  const INS = {
    carne_hamb: ['Carne para hamburguesa', 'kg', 52, 1], pan_hamb: ['Pan de hamburguesa', 'unidad', 1.2, 1], queso: ['Queso en láminas', 'kg', 58, 1],
    lechuga: ['Lechuga', 'unidad', 3, 1], tomate: ['Tomate', 'kg', 9, 1], cebolla: ['Cebolla', 'kg', 6, 1], papa: ['Papa', 'kg', 5, 1], aceite: ['Aceite', 'litro', 15, 0],
    salsas: ['Salsas (kétchup, mayonesa, mostaza)', 'kg', 22, 0], envase: ['Envase descartable', 'unidad', .8, 0], salchicha: ['Salchicha', 'kg', 38, 1],
    pan_hotdog: ['Pan de hot dog', 'unidad', 1, 1], servilleta: ['Servilletas', 'unidad', .05, 0], refresco: ['Refresco de 500 ml', 'unidad', 4.5, 0], huevo: ['Huevos', 'unidad', 1, 1],
    harina: ['Harina', 'kg', 8, 0], levadura: ['Levadura', 'kg', 40, 1], salsa_tomate: ['Salsa de tomate', 'kg', 18, 1], mozzarella: ['Queso mozzarella', 'kg', 60, 1],
    jamon: ['Jamón', 'kg', 55, 1], pepperoni: ['Pepperoni', 'kg', 90, 1], champinon: ['Champiñones', 'kg', 35, 1], aceituna: ['Aceitunas', 'kg', 45, 0],
    caja_pizza: ['Caja para pizza', 'unidad', 3.5, 0], pina: ['Piña en almíbar', 'kg', 25, 0],
    cafe: ['Café molido', 'kg', 120, 0], leche: ['Leche', 'litro', 8, 1], azucar: ['Azúcar', 'kg', 7, 0], chocolate: ['Chocolate en polvo', 'kg', 45, 0], te: ['Té (sobres)', 'unidad', .5, 0],
    mantequilla: ['Mantequilla', 'kg', 40, 1], vaso: ['Vasos descartables', 'unidad', .6, 0], pan_molde: ['Pan de molde', 'unidad', .8, 1],
    carne_res: ['Carne de res', 'kg', 50, 1], pollo: ['Pollo', 'kg', 28, 1], arveja: ['Arvejas', 'kg', 14, 1], gelatina: ['Gelatina sin sabor (para el jigote)', 'kg', 60, 0],
    condimentos: ['Condimentos (ají, comino, pimienta)', 'kg', 30, 0], manteca: ['Manteca', 'kg', 25, 0], bolsa_papel: ['Bolsa de papel', 'unidad', .3, 0],
    arroz: ['Arroz', 'kg', 8, 0], fideo: ['Fideo', 'kg', 10, 0], verduras: ['Verduras surtidas', 'kg', 8, 1], legumbres: ['Legumbres (lenteja, frejol)', 'kg', 12, 0],
    pan_rallado: ['Pan rallado', 'kg', 15, 0], envase_almuerzo: ['Envase para almuerzo', 'unidad', 1.2, 0], cerdo: ['Carne de cerdo', 'kg', 40, 1],
    mote: ['Mote (maíz pelado)', 'kg', 10, 0], locoto: ['Locoto', 'kg', 12, 1], pescado: ['Filete de pescado', 'kg', 55, 1], crema: ['Crema de leche', 'litro', 30, 1], platano: ['Plátano', 'unidad', .8, 1]
  };
  /* Por tipo: ins = [clave, cantidad inicial]; platos = [nombre, categoría, precio ilustrativo, minutos, participación en el menú inicial (0 = solo idea), receta [[clave, cantidad por plato]]]. */
  const P = (n, cat, precio, prep, mix, rec) => ({ n, cat, precio, prep, mix, rec });
  const SUGERENCIAS = {
    hamburgueseria: { ins: [['carne_hamb', 25], ['pan_hamb', 250], ['queso', 4], ['lechuga', 20], ['tomate', 8], ['cebolla', 6], ['papa', 50], ['aceite', 12], ['salsas', 5], ['envase', 300]], platos: [
      P('Hamburguesa clásica', 'Plato principal', 20, 6, 35, [['pan_hamb', 1], ['carne_hamb', .12], ['lechuga', .05], ['tomate', .04], ['cebolla', .02], ['salsas', .02], ['papa', .2], ['aceite', .03], ['envase', 1]]),
      P('Hamburguesa con queso', 'Plato principal', 23, 6, 25, [['pan_hamb', 1], ['carne_hamb', .12], ['queso', .025], ['lechuga', .05], ['tomate', .04], ['cebolla', .02], ['salsas', .02], ['papa', .2], ['aceite', .03], ['envase', 1]]),
      P('Hamburguesa doble', 'Plato principal', 32, 8, 20, [['pan_hamb', 1], ['carne_hamb', .24], ['queso', .05], ['lechuga', .05], ['tomate', .05], ['cebolla', .03], ['salsas', .03], ['papa', .2], ['aceite', .04], ['envase', 1]]),
      P('Hamburguesa especial', 'Plato principal', 30, 8, 20, [['pan_hamb', 1], ['carne_hamb', .15], ['queso', .03], ['cebolla', .06], ['tomate', .05], ['lechuga', .05], ['salsas', .03], ['papa', .25], ['aceite', .05], ['envase', 1]]),
      P('Salchipapa', 'Plato principal', 15, 5, 0, [['salchicha', .15], ['papa', .35], ['aceite', .05], ['salsas', .03], ['envase', 1]])] },
    pizzeria: { ins: [['harina', 25], ['levadura', 1], ['salsa_tomate', 8], ['mozzarella', 12], ['jamon', 5], ['pepperoni', 3], ['champinon', 3], ['aceituna', 2], ['caja_pizza', 120]], platos: [
      P('Pizza margarita', 'Pizza mediana', 45, 12, 30, [['harina', .25], ['levadura', .005], ['salsa_tomate', .1], ['mozzarella', .18], ['caja_pizza', 1]]),
      P('Pizza de jamón y queso', 'Pizza mediana', 55, 12, 30, [['harina', .25], ['levadura', .005], ['salsa_tomate', .1], ['mozzarella', .18], ['jamon', .1], ['caja_pizza', 1]]),
      P('Pizza pepperoni', 'Pizza mediana', 60, 12, 25, [['harina', .25], ['levadura', .005], ['salsa_tomate', .1], ['mozzarella', .18], ['pepperoni', .08], ['caja_pizza', 1]]),
      P('Pizza especial', 'Pizza mediana', 70, 14, 15, [['harina', .25], ['levadura', .005], ['salsa_tomate', .1], ['mozzarella', .2], ['jamon', .08], ['pepperoni', .05], ['champinon', .06], ['aceituna', .03], ['caja_pizza', 1]]),
      P('Pizza hawaiana', 'Pizza mediana', 58, 12, 0, [['harina', .25], ['levadura', .005], ['salsa_tomate', .1], ['mozzarella', .18], ['jamon', .1], ['pina', .12], ['caja_pizza', 1]])] },
    cafeteria: { ins: [['cafe', 3], ['leche', 40], ['azucar', 10], ['chocolate', 3], ['te', 100], ['harina', 10], ['huevo', 60], ['mantequilla', 3], ['vaso', 400], ['servilleta', 600]], platos: [
      P('Café americano', 'Bebida caliente', 10, 2, 25, [['cafe', .015], ['azucar', .01], ['vaso', 1], ['servilleta', 1]]),
      P('Café con leche', 'Bebida caliente', 12, 3, 25, [['cafe', .012], ['leche', .15], ['azucar', .01], ['vaso', 1], ['servilleta', 1]]),
      P('Capuchino', 'Bebida caliente', 15, 4, 15, [['cafe', .015], ['leche', .18], ['chocolate', .003], ['azucar', .01], ['vaso', 1], ['servilleta', 1]]),
      P('Chocolate caliente', 'Bebida caliente', 13, 4, 10, [['chocolate', .03], ['leche', .25], ['azucar', .015], ['vaso', 1], ['servilleta', 1]]),
      P('Porción de torta', 'Repostería', 14, 6, 15, [['harina', .06], ['huevo', 1], ['mantequilla', .03], ['azucar', .05], ['leche', .03], ['servilleta', 1]]),
      P('Té', 'Bebida caliente', 7, 2, 10, [['te', 1], ['azucar', .01], ['vaso', 1], ['servilleta', 1]]),
      P('Sándwich de jamón y queso', 'Comida', 15, 4, 0, [['pan_molde', 2], ['jamon', .04], ['queso', .03], ['mantequilla', .01], ['servilleta', 1]])] },
    saltenas: { ins: [['harina', 30], ['manteca', 6], ['carne_res', 10], ['pollo', 10], ['papa', 10], ['cebolla', 6], ['arveja', 4], ['gelatina', 1], ['condimentos', 2], ['huevo', 150], ['bolsa_papel', 600]], platos: [
      P('Salteña de carne', 'Salteña', 8, 3, 45, [['harina', .06], ['manteca', .015], ['carne_res', .05], ['papa', .03], ['cebolla', .02], ['arveja', .01], ['gelatina', .003], ['condimentos', .004], ['huevo', .25], ['bolsa_papel', 1]]),
      P('Salteña de pollo', 'Salteña', 7, 3, 35, [['harina', .06], ['manteca', .015], ['pollo', .05], ['papa', .03], ['cebolla', .02], ['arveja', .01], ['gelatina', .003], ['condimentos', .004], ['huevo', .25], ['bolsa_papel', 1]]),
      P('Salteña mixta', 'Salteña', 8, 3, 20, [['harina', .06], ['manteca', .015], ['carne_res', .025], ['pollo', .025], ['papa', .03], ['cebolla', .02], ['arveja', .01], ['gelatina', .003], ['condimentos', .004], ['huevo', .25], ['bolsa_papel', 1]])] },
    almuerzos: { ins: [['arroz', 25], ['carne_res', 15], ['pollo', 20], ['papa', 25], ['fideo', 8], ['verduras', 10], ['aceite', 10], ['condimentos', 2], ['legumbres', 6], ['envase_almuerzo', 250]], platos: [
      P('Pollo al horno con arroz', 'Segundo', 20, 10, 30, [['pollo', .25], ['arroz', .12], ['papa', .15], ['verduras', .08], ['aceite', .02], ['condimentos', .005], ['envase_almuerzo', 1]]),
      P('Plato de carne', 'Segundo', 22, 10, 25, [['carne_res', .18], ['arroz', .12], ['papa', .15], ['verduras', .08], ['aceite', .02], ['condimentos', .005], ['envase_almuerzo', 1]]),
      P('Plato de pollo', 'Segundo', 18, 10, 25, [['pollo', .25], ['arroz', .12], ['fideo', .04], ['verduras', .08], ['aceite', .02], ['condimentos', .005], ['envase_almuerzo', 1]]),
      P('Sopa del día', 'Sopa', 6, 5, 20, [['fideo', .03], ['legumbres', .03], ['verduras', .05], ['papa', .05], ['condimentos', .003], ['envase_almuerzo', 1]]),
      P('Milanesa con arroz', 'Segundo', 22, 12, 0, [['carne_res', .15], ['huevo', .5], ['pan_rallado', .04], ['arroz', .12], ['papa', .1], ['aceite', .05], ['envase_almuerzo', 1]]),
      P('Silpancho', 'Segundo', 25, 12, 0, [['carne_res', .15], ['pan_rallado', .03], ['huevo', 1], ['arroz', .12], ['papa', .2], ['verduras', .08], ['aceite', .05], ['envase_almuerzo', 1]])] },
    restaurante: { ins: [['carne_res', 15], ['pollo', 15], ['pescado', 8], ['arroz', 20], ['papa', 25], ['verduras', 12], ['cebolla', 6], ['tomate', 8], ['crema', 4], ['condimentos', 2], ['aceite', 10], ['servilleta', 500]], platos: [
      P('Bife de res con guarnición', 'Plato principal', 55, 15, 30, [['carne_res', .25], ['papa', .2], ['verduras', .1], ['aceite', .03], ['condimentos', .005], ['servilleta', 2]]),
      P('Pollo a la plancha', 'Plato principal', 40, 12, 30, [['pollo', .3], ['arroz', .12], ['verduras', .1], ['aceite', .02], ['condimentos', .005], ['servilleta', 2]]),
      P('Filete de pescado', 'Plato principal', 50, 15, 20, [['pescado', .22], ['arroz', .12], ['verduras', .08], ['aceite', .03], ['condimentos', .005], ['servilleta', 2]]),
      P('Pollo a la crema', 'Plato principal', 45, 15, 20, [['pollo', .3], ['crema', .08], ['cebolla', .04], ['arroz', .12], ['condimentos', .005], ['servilleta', 2]]),
      P('Pasta a la bolognesa', 'Pasta', 38, 12, 0, [['fideo', .15], ['carne_res', .1], ['tomate', .1], ['cebolla', .03], ['aceite', .02], ['servilleta', 2]])] },
    tradicional: { ins: [['carne_res', 15], ['pollo', 15], ['cerdo', 10], ['papa', 30], ['mote', 8], ['arroz', 15], ['cebolla', 8], ['tomate', 8], ['locoto', 2], ['condimentos', 2], ['aceite', 10], ['envase_almuerzo', 200]], platos: [
      P('Picante de pollo', 'Plato típico', 30, 15, 35, [['pollo', .3], ['papa', .2], ['cebolla', .05], ['tomate', .04], ['locoto', .01], ['condimentos', .01], ['arroz', .1], ['envase_almuerzo', 1]]),
      P('Fricasé', 'Plato típico', 35, 15, 30, [['cerdo', .3], ['mote', .15], ['papa', .15], ['cebolla', .05], ['condimentos', .01], ['envase_almuerzo', 1]]),
      P('Pique macho', 'Plato típico', 45, 15, 35, [['carne_res', .2], ['papa', .25], ['cebolla', .06], ['tomate', .06], ['locoto', .01], ['aceite', .05], ['envase_almuerzo', 1]]),
      P('Majadito', 'Plato típico', 28, 12, 0, [['arroz', .15], ['carne_res', .12], ['cebolla', .03], ['tomate', .03], ['huevo', 1], ['platano', 1], ['aceite', .03], ['envase_almuerzo', 1]])] },
    puesto: { ins: [['salchicha', 8], ['pan_hotdog', 150], ['papa', 40], ['aceite', 10], ['salsas', 4], ['carne_hamb', 8], ['pan_hamb', 100], ['huevo', 60], ['envase', 300], ['servilleta', 600]], platos: [
      P('Salchipapa', 'Plato principal', 13, 5, 40, [['salchicha', .12], ['papa', .3], ['aceite', .05], ['salsas', .03], ['envase', 1], ['servilleta', 2]]),
      P('Hot dog', 'Plato principal', 10, 3, 25, [['pan_hotdog', 1], ['salchicha', .08], ['salsas', .02], ['servilleta', 1]]),
      P('Hamburguesa sencilla', 'Plato principal', 12, 5, 20, [['pan_hamb', 1], ['carne_hamb', .1], ['salsas', .02], ['servilleta', 1]]),
      P('Salchipapa con huevo', 'Plato principal', 16, 6, 15, [['salchicha', .12], ['papa', .3], ['huevo', 1], ['aceite', .06], ['salsas', .03], ['envase', 1], ['servilleta', 2]]),
      P('Pollo broaster', 'Plato principal', 18, 8, 0, [['pollo', .25], ['harina', .03], ['papa', .25], ['aceite', .08], ['envase', 1]])] },
    rapida: { ins: [['carne_hamb', 15], ['pan_hamb', 200], ['salchicha', 10], ['pan_hotdog', 150], ['papa', 50], ['aceite', 15], ['queso', 3], ['salsas', 6], ['refresco', 200], ['envase', 400]], platos: [
      P('Hamburguesa', 'Plato principal', 18, 5, 30, [['pan_hamb', 1], ['carne_hamb', .12], ['queso', .02], ['salsas', .02], ['papa', .2], ['aceite', .03], ['envase', 1]]),
      P('Salchipapa', 'Plato principal', 14, 5, 25, [['salchicha', .12], ['papa', .3], ['aceite', .05], ['salsas', .03], ['envase', 1]]),
      P('Hot dog', 'Plato principal', 10, 3, 20, [['pan_hotdog', 1], ['salchicha', .08], ['salsas', .02]]),
      P('Refresco de 500 ml', 'Bebida', 8, 1, 25, [['refresco', 1]]),
      P('Alitas de pollo', 'Plato principal', 22, 10, 0, [['pollo', .3], ['aceite', .06], ['salsas', .03], ['envase', 1]])] },
    otro: { ins: [], platos: [] }
  };
  const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
  const insumoSugerido = (clave, cantidad) => { const [n, unidad, costo, per] = INS[clave]; return { id: clave, clave, n, unidad, costo, cantidad, perecible: !!per, proveedor: '', origen: 'sugerido' } };
  // Insumo de la configuración que corresponde a una clave del catálogo (por clave o por nombre).
  const buscarInsumo = (cfg, clave) => (cfg.insumos || []).find(x => x.clave === clave || (INS[clave] && norm(x.n) === norm(INS[clave][0])));
  const faltantes = (cfg, p) => p.rec.filter(([k]) => !buscarInsumo(cfg, k)).map(([k]) => ({ clave: k, n: INS[k][0] }));
  function platoSugerido(cfg, p, mix) {
    const receta = p.rec.map(([k, q]) => { const x = buscarInsumo(cfg, k); return x ? { ins: x.id, q } : null }).filter(Boolean);
    return { id: nid('p'), clave: norm(p.n), n: p.n, cat: p.cat, desc: '', precio: p.precio, otros: 0, mix: mix ?? p.mix, prep: p.prep, receta, origen: 'sugerido' };
  }
  const sugerenciasDe = tipo => SUGERENCIAS[tipo] || SUGERENCIAS.otro;
  const personalizado = x => x.origen !== 'sugerido' || !!x.editado;
  /* Ideas de platos del tipo que todavía no están en el menú, con los ingredientes que faltan para prepararlos. */
  function ideasMenu(cfg, tipo) {
    const ya = new Set((cfg.menu || []).map(p => norm(p.n)));
    return sugerenciasDe(tipo).platos.map((p, i) => ({ i, n: p.n, cat: p.cat, precio: p.precio, ingredientes: p.rec.map(([k]) => INS[k][0]), faltan: faltantes(cfg, p) })).filter(x => !ya.has(norm(x.n)));
  }
  /* Agrega al menú un plato sugerido. Con conFaltantes agrega antes los insumos que faltan (valores ilustrativos);
     sin ellos, la receta usa solo los ingredientes que el usuario ya tiene (nunca un insumo inexistente). */
  function agregarIdea(cfg, tipo, i, conFaltantes) {
    const p = sugerenciasDe(tipo).platos[i]; if (!p) return null;
    const nuevos = conFaltantes ? faltantes(cfg, p).map(f => { const x = insumoSugerido(f.clave, 0); cfg.insumos.push(x); return x }) : [];
    const plato = platoSugerido(cfg, p, 0); cfg.menu.push(plato); return { plato, nuevos };
  }
  /* Carga las sugerencias de un tipo. Reemplaza solo lo que todavía es una sugerencia sin cambios; lo que el usuario
     creó o modificó se conserva, y también los insumos que usan sus recetas. Devuelve un resumen para avisarle. */
  function aplicarSugerencias(cfg, tipo) {
    const S = sugerenciasDe(tipo), platosK = (cfg.menu || []).filter(personalizado), usados = new Set(platosK.flatMap(p => (p.receta || []).map(r => r.ins)));
    const insK = (cfg.insumos || []).filter(x => personalizado(x) || usados.has(x.id)), quitadosIns = (cfg.insumos || []).length - insK.length, quitadosPl = (cfg.menu || []).length - platosK.length;
    const nInsK = insK.length, nPlK = platosK.length;
    cfg.insumos = insK.slice(); cfg.menu = platosK.slice();
    let nIns = 0; for (const [k, q] of S.ins) if (!buscarInsumo(cfg, k)) { cfg.insumos.push(insumoSugerido(k, q)); nIns++ }
    let nPl = 0; for (const p of S.platos) if (p.mix > 0 && !faltantes(cfg, p).length && !cfg.menu.some(m => norm(m.n) === norm(p.n))) { cfg.menu.push(platoSugerido(cfg, p)); nPl++ }
    if (platosK.length && cfg.menu.length) { const n = cfg.menu.length, base = Math.floor(100 / n * 10) / 10; cfg.menu.forEach((p, i) => p.mix = i === n - 1 ? +(100 - base * (n - 1)).toFixed(1) : base) }
    cfg.sinSugerencias = false;
    return { tipo, nIns, nPl, conservadosIns: nInsK, conservadosPl: nPlK, quitadosIns, quitadosPl, repartido: !!platosK.length };
  }

  /* Ejemplo listo para jugar: una hamburguesería con las sugerencias de su tipo. */
  function ejemplo() {
    const cfg = {
      v: 1,
      identidad: { empresa: 'Burger del Barrio', dueno: '', tipo: 'hamburgueseria', descripcion: 'Hamburguesas caseras y papas fritas para llevar.', zona: 'Una avenida con oficinas y colegios', emblema: 'burger', color: 'coral' },
      escenario: 'nuevo', esc: { platosDia: 40, rep: 50, sat: 55, deuda: 0 },
      presupuesto: { capital: 30000, equipos: 12000, acondicionamiento: 5000, reserva: 3000, prestamo: 0 },
      compra: 'semanal', insumos: [], menu: [],
      personal: { duenoTrabaja: true, capLocal: 140, horario: 'De 11:00 a 22:00, de lunes a sábado',
        puestos: [{ id: 'e0', n: 'Ayudante de cocina', cantidad: 1, jornada: 1, sueldo: 3300 }, { id: 'e1', n: 'Cajero (medio tiempo)', cantidad: 1, jornada: .5, sueldo: 1650 }] },
      gastos: { alquiler: 2500, luz: 350, agua: 80, gas: 250, internet: 120, transporte: 300, publicidad: 300, mantenimiento: 150, otros: 150, patente: 600 },
      // estimaciones del emprendedor para la evaluación previa (evaluacion.js); los supuestos de escenarios quedan por defecto
      evaluacion: { est: { clientesDia: 60, platosCliente: 1.1, diasMes: 26, arranque: 60, mesesArranque: 3, retiro: 2000 } }
    };
    aplicarSugerencias(cfg, 'hamburgueseria'); return cfg;
  }
  function vacio() {
    return { v: 1, sinSugerencias: true, identidad: { empresa: '', dueno: '', tipo: 'puesto', descripcion: '', zona: '', emblema: 'plato', color: 'turquesa' }, escenario: 'nuevo', esc: { platosDia: 30, rep: 50, sat: 55, deuda: 0 },
      presupuesto: { capital: 0, equipos: 0, acondicionamiento: 0, reserva: 0, prestamo: 0 }, compra: 'semanal', insumos: [], menu: [],
      personal: { duenoTrabaja: true, capLocal: 60, horario: '', puestos: [] }, gastos: { alquiler: 0, luz: 0, agua: 0, gas: 0, internet: 0, transporte: 0, publicidad: 0, mantenimiento: 0, otros: 0, patente: 0 } };
  }

  /* ===== frecuencia de compra por insumo =====
     Cada insumo tiene su propia frecuencia. Los días son días de atención (el mes tiene DIAS días de atención): una semana es
     la cuarta parte del mes y una quincena la mitad. Si el insumo no tiene frecuencia propia, se usa la regla anterior:
     perecibles cada «diasPer» días (supuesto de la evaluación, 2 por defecto) y el resto según la compra general del negocio. */
  const FRECS = [['diaria', 'Todos los días', 1], ['2d', 'Cada 2 días', 2], ['3d', 'Cada 3 días', 3], ['semanal', 'Cada semana', null], ['quincenal', 'Cada 15 días', null], ['mensual', 'Una vez al mes', null], ['pers', 'Personalizada', null]];
  const FREC_MES = { semanal: .25, quincenal: .5, mensual: 1 };
  function ciclo(x, cfg, diasMes = DIAS, diasPer = 2) {
    const f = x && x.frec, fx = FRECS.find(r => r[0] === f);
    if (fx && fx[2]) return Math.min(fx[2], diasMes);
    if (f && FREC_MES[f]) return diasMes * FREC_MES[f];
    if (f === 'pers') return Math.max(1, num(x.frecDias) || 1);
    const g = diasMes * (FREC_MES[(cfg || {}).compra] || .25);
    return x && x.perecible ? Math.min(Math.max(1, num(diasPer) || 2), g) : g;
  }
  function frecTexto(x, cfg) { const fx = FRECS.find(r => r[0] === (x || {}).frec); if (!fx) return (x && x.perecible ? 'Perecible: cada 2 días (regla general)' : 'Según la compra general') ; return fx[0] === 'pers' ? `Cada ${nfx(num(x.frecDias))} días` : fx[1] }
  const nfx = v => (Math.round(v * 10) / 10).toLocaleString('es-BO');

  /* ===== cálculos de la configuración (antes de jugar) =====
     Pasos del asistente: 0 identidad, 1 insumos, 2 menú, 3 personal y gastos, 4 capital y presupuesto, 5 situación inicial, 6 revisión. */
  function calcular(cfg) {
    const err = [], av = [], P = cfg.presupuesto || {}, G = cfg.gastos || {}, per = cfg.personal || {}, esc = ESCENARIOS[cfg.escenario] || ESCENARIOS.nuevo;
    const F = cfg.factores || null, modo = cfg.modoInsumos === 'compra' ? 'compra' : 'receta';
    const ins = (cfg.insumos || []).map(x => ({ ...x, costo: num(x.costo), cantidad: Math.max(0, num(x.cantidad)), qCompra: Math.max(0, num(x.qCompra)) })), idx = {};
    ins.forEach((x, i) => idx[x.id] = i);
    const menu = cfg.menu || [], mixT = menu.reduce((a, p) => a + Math.max(0, num(p.mix)), 0);
    // Línea de receta: la cantidad se escribe en la unidad de la receta (r.u) y se convierte a la unidad de compra del insumo
    // con los factores vigentes (generales o del propio insumo). Si la conversión no es posible, la línea se bloquea.
    const linea = r => {
      const x = idx[r.ins] !== undefined ? ins[idx[r.ins]] : null, q = Math.max(0, num(r.q)), u = x ? (r.u || x.unidad) : (r.u || '');
      const fr = x ? UN.factor(u, x.unidad, F, x.eq) : { ok: false, f: 0 }, qC = fr.ok ? q * fr.f : 0;
      return { ins: r.ins, n: x ? x.n : '', unidad: x ? x.unidad : '', u, q, qC, f: fr.f, precio: x && fr.ok ? x.costo * fr.f : 0, costo: x ? qC * x.costo : 0, falta: !x, errU: x && !fr.ok ? fr.err : '' };
    };
    // costo de cada plato según su receta (modalidad A)
    let productos = menu.map(p => {
      const filas = (p.receta || []).map(linea), rec = filas.filter(f => !f.falta && !f.errU && f.qC > 0);
      const costoIng = modo === 'receta' ? rec.reduce((a, f) => a + f.costo, 0) : 0, otros = Math.max(0, num(p.otros)), precio = num(p.precio);
      return { id: p.id, n: p.n || 'Plato sin nombre', cat: p.cat || '', precio, costoIng, otros, costo: costoIng + otros, w: mixT > 0 ? Math.max(0, num(p.mix)) / mixT : 0,
        prep: Math.max(.5, num(p.prep) || 5), rec: modo === 'receta' ? rec : [], filas, origen: p.origen || 'propio', mix: Math.max(0, num(p.mix)) };
    });
    const precio = productos.reduce((a, p) => a + p.w * p.precio, 0);
    // consumo de cada insumo por plato promedio, en su unidad de compra
    const need = ins.map(() => 0);
    const platosB = Math.max(0, num((cfg.compraGeneral || {}).platosDia));
    const diasCiclo = ins.map(x => ciclo(x, cfg));
    if (modo === 'receta') productos.forEach(p => p.rec.forEach(f => need[idx[f.ins]] += p.w * f.qC));
    else {
      // Modalidad B (compra general): lo que compras en cada ciclo alcanza para los platos que vendes en ese ciclo.
      // consumo por plato = (cantidad por compra ÷ días del ciclo) ÷ platos al día que esa compra abastece.
      ins.forEach((x, i) => { if (platosB > 0 && x.qCompra > 0 && diasCiclo[i] > 0) need[i] = x.qCompra / diasCiclo[i] / platosB });
      // El costo de ingredientes de cada plato se reparte en proporción a su precio (supuesto declarado: sin recetas no se sabe
      // qué plato consume más); el costo del plato promedio es exacto.
      const ccB = need.reduce((a, q, i) => a + q * ins[i].costo, 0);
      productos = productos.map(p => { const ci = precio > 0 ? p.precio * ccB / precio : 0; return { ...p, costoIng: ci, costo: ci + p.otros } });
    }
    productos = productos.map(p => ({ ...p, margen: p.precio - p.costo, mc: p.precio > 0 ? (p.precio - p.costo) / p.precio : 0 }));
    const costoIng = productos.reduce((a, p) => a + p.w * p.costoIng, 0), otrosVar = productos.reduce((a, p) => a + p.w * p.otros, 0);
    const vc = costoIng + otrosVar, prep = productos.reduce((a, p) => a + p.w * p.prep, 0) || 5;
    // porciones balanceadas del inventario inicial
    const usados = ins.map((x, i) => need[i] > 1e-12);
    const porcIns = ins.map((x, i) => usados[i] ? x.cantidad / need[i] : Infinity), porciones = usados.some(Boolean) ? Math.floor(Math.min(...porcIns.filter((v, i) => usados[i])) + 1e-9) : 0;
    const limita = usados.some(Boolean) ? ins[porcIns.indexOf(Math.min(...porcIns))] : null;
    const cc = need.reduce((a, q, i) => a + q * ins[i].costo, 0); // costo de una porción (= costo de ingredientes del plato promedio)
    const invCosto = r2(porciones * cc), invPedido = r2(ins.reduce((a, x) => a + x.cantidad * x.costo, 0));
    const sobrante = ins.map((x, i) => ({ n: x.n, unidad: x.unidad, q: usados[i] ? x.cantidad - porciones * need[i] : x.cantidad, usado: usados[i], costo: r2((usados[i] ? x.cantidad - porciones * need[i] : x.cantidad) * x.costo) })).filter(o => o.q > 1e-6);
    const valorPer = need.reduce((a, q, i) => a + (ins[i].perecible ? q * ins[i].costo : 0), 0), perShare = cc > 0 ? valorPer / cc : 0;
    // ciclo de compra promedio ponderado por costo (solo si el usuario fijó frecuencias propias): lo usa la partida
    const conFrec = ins.some((x, i) => usados[i] && x.frec), cicloProm = conFrec && cc > 0 ? need.reduce((a, q, i) => a + q * ins[i].costo * diasCiclo[i], 0) / cc / DIAS : null;
    // personal: jornadas contratadas, planilla y capacidad
    const puestos = (per.puestos || []).map(x => ({ ...x, cantidad: Math.max(0, num(x.cantidad)), jornada: Math.min(1, Math.max(0, num(x.jornada))), sueldo: Math.max(0, num(x.sueldo)) }));
    const J = puestos.reduce((a, x) => a + x.cantidad * x.jornada, 0), planilla = puestos.reduce((a, x) => a + x.cantidad * x.sueldo, 0);
    const jornadas = J + (per.duenoTrabaja ? 1 : 0), porJornada = MIN_JORNADA / prep;
    const capPersonal = jornadas * porJornada, capLocal = Math.max(0, num(per.capLocal)), capDia = Math.min(capLocal, capPersonal);
    const deudaPrev = cfg.escenario === 'personalizado' ? Math.max(0, num((cfg.esc || {}).deuda)) : r2((esc.deudaK || 0) * num(P.capital));
    // Arranque de la partida (opción voluntaria del paso 8). «habitual» (o sin elegir, como en las partidas anteriores): capacidad ×
    // factor de la situación inicial. «estimado»: las ventas que el emprendedor estimó para su primer mes (clientes por día ×
    // platos por cliente × % del primer mes). Solo cambia la demanda inicial; reputación, satisfacción y deuda siguen la situación.
    const platosHabitual = cfg.escenario === 'personalizado' ? Math.max(0, num((cfg.esc || {}).platosDia)) : Math.round(capDia * esc.dem);
    const est = (cfg.evaluacion || {}).est || {}, okEst = ['clientesDia', 'platosCliente', 'arranque'].every(k => est[k] !== null && est[k] !== '' && isFinite(+est[k]));
    const platosEstimado = okEst ? Math.round(metaDiaria(est) * factorVentas(est, 1) * 10) / 10 : 0; // ventas del primer mes según la proyección
    const inicio = cfg.inicio === 'estimado' && cfg.escenario !== 'personalizado' && platosEstimado > 0 ? 'estimado' : 'habitual';
    const platosDia = inicio === 'estimado' ? platosEstimado : platosHabitual;
    // presupuesto
    const capital = num(P.capital), prestamo = Math.max(0, num(P.prestamo)), equipos = Math.max(0, num(P.equipos)), acond = Math.max(0, num(P.acondicionamiento)), reserva = Math.max(0, num(P.reserva)), local = Math.max(0, num(P.local));
    const usos = equipos + acond + local + invCosto, fuentes = capital + prestamo, caja0 = r2(fuentes - usos);
    const gastosMes = GASTOS.reduce((a, [k]) => a + Math.max(0, num(G[k])), 0), patente = Math.max(0, num(G.patente));
    const personalMes = planilla * (1 + M.CARGAS_T + M.AGUINALDO), depMes = equipos / M.VIDA.equipos + acond / VIDA_ACOND;
    const ventasMes = platosDia * DIAS * precio, margenMes = platosDia * DIAS * (precio - vc), fijosMes = gastosMes + patente / 12 + personalMes + depMes;
    const equilibrioDia = precio - vc > 0 ? fijosMes / (precio - vc) / DIAS : Infinity;
    const capitalRTS = equipos + acond + invCosto, rts = capitalRTS <= M.RTS.capitalMax && ventasMes * 12 <= M.RTS.ventasMax && Math.max(0, ...productos.map(p => p.precio)) <= M.RTS.precioMaxVivandero;

    // validaciones (err bloquea, av advierte)
    const id = cfg.identidad || {};
    const E = (paso, t) => err.push({ paso, t }), A = (paso, t) => av.push({ paso, t });
    if (!String(id.empresa || '').trim()) E(0, 'Escribe el nombre de tu empresa.');
    if (!TIPOS[id.tipo]) E(0, 'Elige el tipo de establecimiento.');
    if (cfg.escenario === 'personalizado') { if (!(platosDia > 0)) E(5, 'Indica cuántos platos vendes al día al empezar (más de 0).'); if (platosDia > capDia && capDia > 0) A(5, `Empiezas con más demanda (${Math.round(platosDia)} platos al día) de la que puedes atender (${Math.floor(capDia)}): perderás ventas hasta ampliar tu capacidad.`) }
    if (!(capital > 0)) E(4, 'El capital inicial debe ser mayor que cero.');
    if (prestamo > capital * 3 && capital > 0) E(4, 'Ningún banco presta más del triple de lo que aporta el dueño: reduce el préstamo.');
    if (usos > fuentes + .005) E(4, `Tus gastos iniciales (${M.money(usos)}) superan el dinero disponible (${M.money(fuentes)}): faltan ${M.money(usos - fuentes)}.`);
    else if (reserva > caja0 + .005) E(4, `La reserva para emergencias (${M.money(reserva)}) es mayor que la caja que te queda después de los gastos iniciales (${M.money(caja0)}).`);
    if (equipos <= 0) A(4, 'No asignaste dinero a equipamiento: ¿con qué vas a cocinar?');
    if (caja0 >= 0 && caja0 < fijosMes * .5) A(4, `Te quedan ${M.money(caja0)} en caja: no alcanza ni para medio mes de gastos (${M.money(fijosMes)} al mes). Corres riesgo de quedarte sin efectivo.`);
    if (!ins.length) E(1, 'Agrega al menos un insumo.');
    ins.forEach(x => {
      const cu = UN.codigo(x.unidad);
      if (cu && UN.U[cu].conf && UN.base(cu, F, x.eq) == null) E(1, cu === 'cuartilla' ? `«${x.n || 'Un insumo'}» se compra por cuartilla: indica a cuánto equivale (cantidad y unidad de referencia), en el insumo o en las equivalencias generales.` : `Falta la equivalencia de ${UN.U[cu].n} para «${x.n || 'un insumo'}».`);
      if (x.frec === 'pers' && !(num(x.frecDias) >= 1 && num(x.frecDias) <= 90)) E(1, `Indica cada cuántos días compras «${x.n || 'un insumo'}» (entre 1 y 90).`);
      if (num(x.present) < 0) E(1, `La presentación de compra de «${x.n || 'un insumo'}» no puede ser negativa.`);
    });
    if (modo === 'compra') {
      if (!(platosB > 0)) E(1, 'Compra general: indica cuántos platos al día abastecen las compras que registraste.');
      if (ins.length && !ins.some(x => x.qCompra > 0)) E(1, 'Compra general: anota cuánto compras de cada insumo cada vez.');
      ins.forEach(x => { if (x.n && !(x.qCompra > 0)) A(1, `«${x.n}» no tiene cantidad de compra: no se cuenta en el costo de tus platos.`) });
    }
    ins.forEach(x => { if (!String(x.n || '').trim()) E(1, 'Hay un insumo sin nombre.'); if (!(x.costo > 0)) E(1, `El insumo «${x.n || 'sin nombre'}» necesita un costo de compra mayor que cero.`); if (!String(x.unidad || '').trim()) E(1, `Indica la unidad de medida de «${x.n || 'sin nombre'}».`) });
    if (!menu.length) E(2, 'Agrega al menos un plato a tu menú.');
    productos.forEach(p => {
      if (!(p.precio > 0)) E(2, `«${p.n}» necesita un precio de venta mayor que cero.`);
      if (modo === 'receta') p.filas.filter(f => f.errU).forEach(f => E(2, `En «${p.n}», ${f.n}: ${f.errU}`));
      if (modo === 'receta' && p.filas.some(f => f.falta)) E(2, `En «${p.n}» hay un ingrediente que no está en tus insumos: elige uno de la lista o agrégalo en el paso Insumos.`);
      if (modo === 'receta' && p.filas.some(f => !f.falta && !(f.q > 0))) A(2, `En «${p.n}» hay un ingrediente con cantidad 0: no se descuenta del inventario.`);
      if (modo === 'receta' && !p.rec.length && !p.filas.some(f => f.errU)) E(2, `«${p.n}» no tiene ingredientes: agrega su receta para que el sistema sepa qué insumos consume.`);
      if (menu.length > 1 && !(p.mix > 0)) A(2, `«${p.n}» tiene 0 % de participación en las ventas: no se venderá hasta que le asignes una.`);
      else if (p.precio > 0 && p.costo >= p.precio) A(2, `«${p.n}» cuesta ${M.money(p.costo, 2)} y lo vendes a ${M.money(p.precio, 2)}: cada venta deja pérdida.`);
    });
    if (menu.length && Math.abs(mixT - 100) > .5) E(2, `La participación en las ventas debe sumar 100 % (ahora suma ${M.nf(mixT, 1)} %).`);
    if (modo === 'receta') ins.forEach((x, i) => { if (!usados[i] && x.n) A(1, `«${x.n}» no se usa en ninguna receta: no se comprará.`) });
    if (porciones === 0 && usados.some(Boolean)) A(1, 'Con tu inventario inicial no se puede preparar ningún plato completo: la primera compra se hará con la caja.');
    if (!per.duenoTrabaja && J <= 0) E(3, 'Alguien tiene que atender: marca que trabajas en el negocio o agrega personal.');
    puestos.forEach(x => { if (x.cantidad > 0 && x.jornada > 0 && x.sueldo < M.SMN * x.jornada - .005) E(3, `El sueldo de «${x.n || 'un puesto'}» (${M.money(x.sueldo)}) está por debajo del salario mínimo nacional para su jornada (${M.money(M.SMN * x.jornada)}).`) });
    if (!(capLocal > 0)) E(3, 'Indica cuántos platos al día puede producir tu local como máximo.');
    if (capPersonal < capLocal * .6 && capLocal > 0) A(3, `Con tu personal puedes preparar unos ${Math.floor(capPersonal)} platos al día; tu local da para ${capLocal}. El personal es tu límite.`);
    if (precio > 0 && isFinite(equilibrioDia) && equilibrioDia > capDia) A(6, `Para no perder necesitas vender ${Math.ceil(equilibrioDia)} platos al día, más de lo que puedes producir (${Math.floor(capDia)}). Revisa precios, costos o gastos.`);
    if (precio > 0 && precio - vc <= 0) E(6, 'En promedio tus platos cuestan más de lo que cobras: el negocio no puede ganar dinero.');

    return { modo, F, diasCiclo, cicloProm, platosB, productos, precio, costoIng, otrosVar, vc, share: vc > 0 ? costoIng / vc : 1, prep, need, ins, usados, porciones, limita, cc, invCosto, invPedido, sobrante, perShare, local,
      J, jornadas, planilla, capPersonal, capLocal, capDia, platosDia, platosHabitual, platosEstimado, inicio, deudaPrev, capital, prestamo, equipos, acond, reserva, caja0, usos, fuentes,
      gastosMes, patente, personalMes, depMes, ventasMes, margenMes, fijosMes, resultadoMes: margenMes - fijosMes, equilibrioDia, regimen: rts ? 'rts' : 'general', capitalRTS,
      errores: err, avisos: av, ok: !err.length };
  }

  /* ===== eventos propios de un negocio gastronómico creado por el usuario ===== */
  const EV_P = [
    { id: 'vencimiento', a: 'Productos vencidos', w: s => .3 + 2 * ((M.BIZ.propio || {}).perShare || 0), s: 'Al revisar tu almacén encuentras ingredientes vencidos o echados a perder.', c: 'inventario',
      pre: s => {
        const frac = Math.min(.4, .12 * (((M.BIZ.propio || {}).mermaK) || 1)), u = s.inv ? s.inv.u * frac : 0, v = s.inv ? u * s.inv.c : 0;
        if (v < .01) return { e: {}, t: 'Por suerte tenías poco inventario: casi no perdiste nada.' };
        s.inv.u -= u; s.mesGasto += v; s.mesVenc = (s.mesVenc || 0) + u; M.partida(s, 'Ingredientes vencidos', -v, 'gasto');
        return { e: { sat: -1 }, t: `Perdiste ${M.nf(u)} porciones de ingredientes (${M.money(v)}). Se registran como gasto y salen del inventario.` };
      }, o: [
        { l: 'Comprar menos cantidad y con más frecuencia', e: { prod: 3, fixed: .004 }, w: 'Comprar seguido cuesta más en transporte, pero reduce lo que se echa a perder.' },
        { l: 'Comprar una conservadora o congeladora: {$0.03}', e: { cash: -.03, vc: -.02, prod: 2 }, w: 'Conservar mejor los ingredientes baja el desperdicio y el costo por plato. Es una inversión que se deprecia.' },
        { l: 'Vender al final del día lo que está por vencer con descuento', e: { price: -.02, cust: .02, rep: 1 }, w: 'Recuperas parte del costo y ganas clientes, pero bajas un poco tu precio promedio.' },
        { l: 'No cambiar nada', e: {}, w: 'Si no cambias la forma de comprar, volverá a pasar.' }] },
    { id: 'ampliarMenu', good: 1, a: 'Oportunidad de ampliar el menú', w: s => ((((s.cfg || {}).menu) || []).length <= 3 ? 1.6 : .7), s: 'Tus clientes piden más opciones y te sugieren {nuevo}.', c: 'crecimiento', o: [
      { l: 'Agregar dos platos nuevos (pruebas y recetas): {$0.03}', e: { cash: -.03, cust: .06, g: .04, inno: 4, vc: .01 }, w: 'Más variedad atrae clientes nuevos, pero el menú más amplio encarece un poco cada plato.' },
      { l: 'Agregar una bebida o un postre que acompañe: {$0.01}', e: { cash: -.01, price: .03, cust: .02 }, w: 'Un complemento sube el consumo promedio por cliente con poco riesgo.' },
      { l: 'Mantener un menú corto y especializarte', e: { prod: 3, vc: -.01 }, w: 'Un menú corto se prepara más rápido y desperdicia menos.' }] },
    { id: 'publicidadOp', good: 1, a: 'Oportunidad de publicidad', w: s => (num(((s.cfg || {}).gastos || {}).publicidad) < 200 ? 1.5 : .7), s: 'Un creador de contenido de comida de la ciudad ofrece reseñar tu {inv}.', c: 'marketing', o: [
      { l: 'Pagar la reseña y una promoción de lanzamiento: {$0.03}', mk: 1, e: { cash: -.03, g: .07, cust: .04 }, w: 'La publicidad trae clientes nuevos; cuántos se quedan depende de tu reputación.' },
      { l: 'Invitarle a probar tus platos sin pagar publicidad: {$0.005}', mk: 1, e: { cash: -.005, g: .03, rep: 1 }, w: 'Cuesta poco, pero el alcance es menor y no controlas lo que dirá.' },
      { l: 'No aceptar', e: {}, w: 'No gastas, pero tampoco ganas visibilidad.' }] }
  ];
  const TX_EV = { vencimiento: { ot: [null, 'inversion', null, null] }, ampliarMenu: { ot: ['gasto', 'gasto', null] }, publicidadOp: { ot: ['gasto', 'gasto', null] } };

  /* Textos de las situaciones: se parte de los de Comida rápida y se adaptan al establecimiento creado. */
  function adaptarTextos(lugar, tipo) {
    const base = M.BIZ.comida.tx || {}, R = t => typeof t !== 'string' ? t : t
      .replace(/un segundo carrito/g, 'un segundo ' + lugar).replace(/segundo carrito/g, 'segundo ' + lugar)
      .replace(/del carrito/g, 'del ' + lugar).replace(/al carrito/g, 'al ' + lugar).replace(/el carrito/g, 'el ' + lugar).replace(/El carrito/g, 'El ' + lugar)
      .replace(/tu carrito/g, 'tu ' + lugar).replace(/Tu carrito/g, 'Tu ' + lugar).replace(/carrito/g, lugar)
      .replace(/cerca de la universidad/g, 'cerca de tu ' + lugar).replace(/frente a la universidad/g, 'en tu zona').replace(/de la universidad/g, 'de tu zona')
      .replace(/estudiantes/g, 'clientes').replace(/en la vía pública/g, 'de funcionamiento').replace(/otra facultad/g, 'otra zona de la ciudad');
    const F = f => typeof f === 'function' ? (d => R(f(d))) : R(f), tx = {};
    for (const k in base) { const t = base[k], n = { ...t }; if (t.s) n.s = F(t.s); if (t.o) n.o = t.o.map(x => x == null ? x : F(x)); tx[k] = n }
    const o = (k, v) => tx[k] = { ...(tx[k] || {}), ...v };
    o('competidor', { s: `Una cadena de ${tipo === 'pizzeria' ? 'pizzerías' : tipo === 'cafeteria' ? 'cafeterías' : 'comida'} abre cerca de tu ${lugar}, con mucha publicidad.` });
    o('marca', { s: 'Te proponen auspiciar una feria gastronómica de tu ciudad.' });
    o('impuestos', { s: 'La alcaldía sube la patente de funcionamiento de los locales de comida.' });
    o('falla', { s: 'Se daña un equipo de cocina importante y no puedes cocinar con normalidad.' });
    o('riesgos', { s: `A otro negocio de comida de la zona le robaron y perdió casi todo. Te preguntas qué pasaría si le ocurriera a tu ${lugar}.` });
    o('clienteClave', { s: 'Un grupo de clientes que comía contigo todos los días se cambia a otro lugar.' });
    o('inventario', { s: 'En las horas de más gente se te acaban los platos preparados y pierdes ventas.' });
    Object.assign(tx, TX_EV);
    return tx;
  }

  /* ===== proyección de ventas (V5.3.3) =====
     Factor de las ventas del mes t respecto de la venta «normal» (clientes × platos por cliente). Sin «etapa» (configuraciones
     anteriores) se usa exactamente la regla de siempre: arranque % el mes 1 y subida lineal hasta el 100 % en «mesesArranque».
     - etapa 'nuevo': la venta normal es la META. El inicio se escribe en platos al día (inicioDia) o como % (arranque).
       curva 'lineal' (por defecto): sube en línea recta hasta la meta en «mesesArranque» meses.
       curva 'crecimiento': crece un % fijo por semana o por mes (compuesto) hasta llegar a la meta; nunca la supera.
       curva 'manual': el emprendedor escribe los platos al día de cada uno de los 12 meses; después se mantiene el último.
     - etapa 'funcionando': la venta normal son las ventas ACTUALES. No hay curva de arranque: f = 1, salvo que el
       emprendedor indique un cambio mensual (crecFunc %), que se aplica compuesto.
     La capacidad de producción se aplica después (en la evaluación): nunca se vende más de lo que se puede preparar. */
  const metaDiaria = est => Math.max(0, num((est || {}).clientesDia)) * Math.max(0, num((est || {}).platosCliente));
  function arranqueDe(est) {
    const meta = metaDiaria(est);
    if (est && est.inicioDia !== undefined && est.inicioDia !== null && est.inicioDia !== '' && meta > 0) return Math.min(1, Math.max(0, num(est.inicioDia) / meta));
    return Math.min(100, Math.max(0, num((est || {}).arranque))) / 100;
  }
  function crecMensual(est) { const g = Math.max(0, num(est.crec)) / 100; return est.crecPeriodo === 'semana' ? Math.pow(1 + g, 52 / 12) - 1 : g }
  function factorVentas(est, t) {
    est = est || {}; if (!est.etapa && (est.curva === 'crecimiento' || est.curva === 'manual')) est = { ...est, etapa: 'nuevo' };
    if (est.etapa === 'funcionando') return Math.max(0, Math.pow(1 + num(est.crecFunc) / 100, t - 1));
    const arr = arranqueDe(est), meta = metaDiaria(est);
    if (est.etapa === 'nuevo' && est.curva === 'manual' && Array.isArray(est.manual) && meta > 0) {
      const v = est.manual.slice(0, 12).map(num), k = Math.min(t, v.length) - 1;
      return k >= 0 ? Math.max(0, v[k]) / meta : arr;
    }
    if (est.etapa === 'nuevo' && est.curva === 'crecimiento') { const g = crecMensual(est); return arr <= 0 ? 0 : Math.min(1, arr * Math.pow(1 + g, t - 1)) }
    const mA = Math.max(0, Math.round(num(est.mesesArranque)));
    return mA > 0 ? arr + (1 - arr) * Math.min(1, (t - 1) / mA) : 1;
  }
  /* Resumen descriptivo de la curva: inicio, meta, mes en que se llega a la meta y crecimiento mensual equivalente. */
  function curvaVentas(est, n = 12) {
    est = est || {}; const meta = metaDiaria(est), f = Array.from({ length: n }, (_, i) => factorVentas(est, i + 1));
    const llega = f.findIndex(x => x >= .999), arr = f[0];
    const crec = est.etapa === 'funcionando' ? num(est.crecFunc) / 100 : est.curva === 'crecimiento' ? crecMensual(est) : (() => { const m = llega > 0 ? llega : null; return m && arr > 0 && arr < 1 ? Math.pow(1 / arr, 1 / m) - 1 : 0 })();
    return { etapa: est.etapa || 'nuevo', curva: est.etapa === 'funcionando' ? 'actual' : est.curva || 'lineal', meta, inicio: meta * arr, factores: f, dias: f.map(x => x * meta), mesMeta: llega >= 0 ? llega + 1 : null, crecMes: crec };
  }
  /* Promedio diario de los registros reales de un negocio en funcionamiento (platos vendidos por mes). */
  function promedioRegistros(est) { const r = (est.registros || []).map(num).filter(x => x > 0), d = Math.max(1, num(est.diasMes) || DIAS); return r.length ? { n: r.length, dia: r.reduce((a, x) => a + x, 0) / r.length / d } : null }

  /* ===== plan de compras por insumo (primer mes a ventas previstas) =====
     Día a día, para cada insumo: consumo = platos del día × consumo por plato (receta o compra general, en la unidad de compra).
     El día de compra se repone lo que falta para cubrir el consumo hasta la compra siguiente, DESCONTANDO lo que hay en
     existencia (no se confunde consumo con compra). Si el insumo se vende por presentaciones (present), se redondea hacia arriba.
     En la modalidad de compra general se compra siempre la cantidad que el emprendedor registró (qCompra).
     Inventario de apertura: lo que el presupuesto compra (porciones completas), igual que la caja inicial.
     Cuatro cifras distintas: costo de lo consumido, dinero desembolsado en compras, valor del inventario y próxima compra.
     Identidad que se verifica: inventario final = inicial + compras − consumo (en unidades y en Bs, al mismo precio). */
  function fechaDia(inicio, n) { // n-ésimo día de atención (de lunes a sábado) desde «inicio»
    const d = new Date(inicio.getTime()); let k = 0;
    while (true) { if (d.getDay() !== 0) { k++; if (k === n) return d } d.setDate(d.getDate() + 1) }
  }
  function planCompras(cfg, o = {}) {
    const c = calcular(cfg), dias = Math.max(1, Math.round(num(o.dias) || DIAS)), est = (cfg.evaluacion || {}).est || {};
    // V5.3.3: el plan del primer mes usa las ventas del PRIMER mes de la proyección (no la meta estable), sin superar la capacidad
    const estDia = num(est.clientesDia) * (num(est.platosCliente) || 1) * factorVentas(est, 1), estDiaCap = c.capDia > 0 ? Math.min(estDia, c.capDia) : estDia;
    const platosDia = num(o.platosDia) > 0 ? num(o.platosDia) : c.modo === 'compra' && c.platosB > 0 ? c.platosB : estDiaCap > 0 ? estDiaCap : c.platosDia;
    const inicio = o.inicio instanceof Date ? o.inicio : cfg.apertura ? new Date(cfg.apertura + 'T12:00:00') : new Date();
    const filas = [], porDia = Array(dias + 1).fill(0);
    c.ins.forEach((x, i) => {
      if (!c.usados[i]) return;
      const cd = platosDia * c.need[i], d = Math.max(1, ciclo(x, cfg, DIAS, o.diasPer)), present = num(x.present) > 0 ? num(x.present) : 0;
      const diasCompra = []; for (let k = 0; ; k++) { const t = 1 + Math.round(k * d); if (t > dias) break; if (!diasCompra.includes(t)) diasCompra.push(t) }
      const prox = 1 + Math.round(diasCompra.length * d);
      const stock0 = c.porciones * c.need[i];
      let stock = stock0, comprasQ = 0, comprasBs = 0, consumido = 0, faltante = 0, diasAgotado = 0, maxStock = stock0; const compras = [];
      for (let t = 1; t <= dias; t++) {
        const j = diasCompra.indexOf(t);
        if (j >= 0) {
          const hasta = j + 1 < diasCompra.length ? diasCompra[j + 1] : prox, cubre = hasta - t;
          let q = c.modo === 'compra' ? x.qCompra : Math.max(0, cd * cubre - stock);
          if (present > 0 && q > 0) q = Math.ceil(q / present - 1e-9) * present;
          if (q > 1e-12) { stock += q; comprasQ += q; comprasBs += q * x.costo; porDia[t] += q * x.costo; compras.push({ dia: t, fecha: fechaDia(inicio, t), q, bs: q * x.costo }) }
        }
        maxStock = Math.max(maxStock, stock);
        const usa = Math.min(stock, cd); consumido += usa; stock -= usa;
        if (cd - usa > 1e-9) { faltante += cd - usa; diasAgotado++ }
      }
      // próxima compra (fuera del período): lo que habría que comprar ese día con lo que queda
      const cubreP = d, qP0 = c.modo === 'compra' ? x.qCompra : Math.max(0, cd * cubreP - stock), qP = present > 0 && qP0 > 0 ? Math.ceil(qP0 / present - 1e-9) * present : qP0;
      const vida = num(x.vida);
      filas.push({ id: x.id, n: x.n, unidad: x.unidad, proveedor: x.proveedor || '', perecible: !!x.perecible, frec: x.frec || '', frecTexto: frecTexto(x, cfg), ciclo: d, precio: x.costo,
        porPlato: c.need[i], consumoDia: cd, consumoQ: consumido + faltante, consumoBs: (consumido + faltante) * x.costo, consumidoQ: consumido, stock0, valor0: stock0 * x.costo,
        compras, comprasQ, comprasBs, stockFin: stock, valorFin: stock * x.costo, maxStock, maxValor: maxStock * x.costo, faltanteQ: faltante, faltanteBs: faltante * x.costo, diasAgotado,
        proxima: { dia: prox, fecha: fechaDia(inicio, prox), q: qP, bs: qP * x.costo }, present,
        riesgoVence: !!(x.perecible && vida > 0 && d > vida), vida, riesgoAgota: faltante > 1e-9,
        sobraCompra: c.modo === 'compra' && stock > cd * d * 1.5 });
    });
    const sum = k => filas.reduce((a, f) => a + f[k], 0);
    const tot = { consumoBs: sum('consumoBs'), comprasBs: sum('comprasBs'), inv0Bs: sum('valor0'), invFinBs: sum('valorFin'), faltanteBs: sum('faltanteBs'), proximaBs: filas.reduce((a, f) => a + f.proxima.bs, 0),
      dia1Bs: porDia[1], maxDiaBs: Math.max(0, ...porDia), maxInvBs: sum('maxValor') };
    // identidad contable del inventario (al mismo precio de compra): inicial + compras − consumido = final
    tot.cuadra = Math.abs(tot.inv0Bs + tot.comprasBs - filas.reduce((a, f) => a + f.consumidoQ * f.precio, 0) - tot.invFinBs) < .01;
    const dinero = []; let acum = 0; for (let t = 1; t <= dias; t++) { acum += porDia[t]; dinero.push({ dia: t, bs: porDia[t], acum }) }
    return { ok: c.ok || filas.length > 0, modo: c.modo, platosDia, dias, inicio, filas, tot, porDia: dinero, cajaInicial: c.caja0,
      cajaAlcanzaDia1: c.caja0 >= tot.dia1Bs - .005, faltanCaja: Math.max(0, tot.dia1Bs - c.caja0) };
  }
  /* Comparación para emprendedores con poco capital: el mismo negocio comprando todo a diario, cada semana o cada mes.
     El consumo y su costo NO cambian con la frecuencia; cambian el dinero que sale el primer día y el inventario que se inmoviliza. */
  function comparaFrecuencias(cfg, o = {}) {
    return ['diaria', 'semanal', 'mensual'].map(f => {
      const k = JSON.parse(JSON.stringify(cfg)); (k.insumos || []).forEach(x => { x.frec = f; if (k.modoInsumos === 'compra') { const d0 = ciclo(x, cfg), d1 = ciclo({ ...x, frec: f }, cfg); x.qCompra = num(x.qCompra) * d1 / d0 } });
      const p = planCompras(k, o); return { frec: f, n: FRECS.find(r => r[0] === f)[1], dia1Bs: p.tot.dia1Bs, comprasBs: p.tot.comprasBs, consumoBs: p.tot.consumoBs, maxInvBs: p.tot.maxInvBs, invFinBs: p.tot.invFinBs };
    });
  }

  /* ===== ficha del motor a partir de la configuración ===== */
  function construirNegocio(cfg) {
    const c = calcular(cfg), id = cfg.identidad || {}, T = TIPOS[id.tipo] || TIPOS.otro, esc = ESCENARIOS[cfg.escenario] || ESCENARIOS.nuevo, lugar = T.lugar, P = cfg.personal || {};
    const ciclo = c.cicloProm ? Math.min(1, Math.max(1 / DIAS, c.cicloProm)) : cfg.compra === 'quincenal' ? .5 : cfg.compra === 'mensual' ? 1 : .25;
    const mermaK = esc.mermaK || 1, merma = Math.min(.7, Math.max(.02, (c.perShare * .5 + (1 - c.perShare) * .05) * mermaK));
    const cust = Math.max(1, c.platosDia * DIAS * 12 / FREQ), cap = Math.max(1, c.capLocal * DIAS * 12), emp = Math.max(c.jornadas, .01);
    const upeAnual = MIN_JORNADA / c.prep * DIAS * 12, sal = c.J > 0 ? c.planilla * 12 / c.J : M.SMN * 12;
    const plantilla = (P.puestos || []).filter(x => num(x.cantidad) > 0).map(x => `${num(x.cantidad)} × ${x.n || 'puesto'} (${M.nf(num(x.jornada) * 100)} % de jornada, ${M.money(num(x.sueldo))} al mes)`).join('; ');
    const iniEsc = cfg.escenario === 'personalizado' ? { rep: Math.min(90, Math.max(10, num((cfg.esc || {}).rep) || 50)), sat: Math.min(90, Math.max(10, num((cfg.esc || {}).sat) || 55)), prod: 50 } : { rep: esc.rep, sat: esc.sat, prod: esc.prod };
    const b = {
      name: 'Tu propio negocio', desc: String(id.descripcion || '').trim() || `${T.n}${id.zona ? ' en ' + id.zona : ''}`, def: String(id.empresa || 'Mi negocio').slice(0, 28), propio: true,
      intro: `Diriges ${String(id.empresa || 'tu negocio')}, ${T.n.toLowerCase()}${id.zona ? ' ubicado en ' + id.zona : ''}. Tú creaste el menú, elegiste los insumos, el personal y el presupuesto: ahora tienes que hacerlo rentable durante 12 meses.`,
      objetivo: 'Comprobar si tu idea de negocio gana dinero: precios que cubran los costos de cada plato, compras de ingredientes sin desperdicio y una caja que alcance para operar.',
      retos: ['Que cada plato deje margen después de pagar sus ingredientes', 'Vender lo suficiente para cubrir alquiler, sueldos y servicios', 'No quedarte sin ingredientes ni sin efectivo'],
      c: 'clientes', u: 'platos', uS: 'plato', prov: 'tus proveedores', nuevo: 'nuevos platos para tu menú', suc: 'abrir un segundo ' + lugar, inv: lugar, ext: 'una feria gastronómica en otra ciudad', prod: 'el menú',
      cust, freq: FREQ, price: c.precio, vc: c.vc, fixedO: c.gastosMes * 12, tribO: c.patente, emp, sal, cap, cash: c.caja0, M: cust * esc.Mk, inno: 15,
      duenoTrabaja: !!P.duenoTrabaja, inventario: { share: Math.min(1, Math.max(0, c.share)), merma, seguridad: .05, ciclo, unidad: 'porciones de ingredientes', unidadS: 'porción' },
      af0: [{ n: 'Equipamiento de cocina', costo: c.equipos, vida: M.VIDA.equipos }, { n: 'Acondicionamiento del local', costo: c.acond, vida: VIDA_ACOND }].filter(x => x.costo > 0),
      impuesto: c.regimen, elast: 1.6,
      etiquetas: { price: 'Precio promedio por plato', vc: 'Costo promedio por plato (ingredientes + otros costos directos)', cap: 'Platos que puede producir el local' },
      pro: 'Tú decides el menú, los precios y el tamaño del negocio', con: 'Si el menú o los gastos están mal calculados, el negocio pierde desde el primer mes',
      excluir: ['estructura', 'talento', 'fondo', 'adquisicion'].concat(c.J < 2 ? ['capacitar', 'rotacion'] : []),
      tx: adaptarTextos(lugar, id.tipo),
      p: { g0: esc.g0, mkK: .85, capK: .7, vcK: 1.3, sat: 2.1, upe: upeAnual * emp / cap, noise: .04, rdBase: true,
        ev: { proveedor: 1 + 2 * (c.precio > 0 ? c.costoIng / c.precio : 0) + Math.max(0, c.ins.length - 5) * .1, falla: .8 + Math.min(1.5, c.equipos / Math.max(1, c.capital) * 2),
          competidor: T.comp, huelga: .5 + Math.min(1.5, c.J / 4), boom: cfg.escenario === 'consolidado' ? .7 : cfg.escenario === 'nuevo' ? 1.3 : 1, reputacion: (cfg.menu || []).length > 6 ? 1.3 : 1 } },
      ini: iniEsc, evExtra: EV_P, perShare: c.perShare, mermaK,
      supuestos: [
        ['Tipo de establecimiento', T.n, id.zona ? 'Zona: ' + id.zona : ''],
        ['Escenario inicial', esc.n, esc.d],
        ['Precio promedio por plato', M.money(c.precio, 2), 'Promedio de tu menú ponderado por la participación de cada plato en las ventas.'],
        ['Costo promedio por plato', M.money(c.vc, 2), `Ingredientes ${M.money(c.costoIng, 2)} (entran al inventario) + otros costos directos ${M.money(c.otrosVar, 2)} (se pagan al vender).`],
        ['Platos al día al empezar', M.nf(c.platosDia), `Clientes habituales que vienen dos veces al mes: ${M.nf(cust)}. Se atiende ${DIAS} días al mes.`],
        ['Capacidad', `${M.nf(Math.floor(c.capDia))} platos al día`, `Local: ${M.nf(c.capLocal)}; personal: ${M.nf(Math.floor(c.capPersonal))} (${M.nf(c.jornadas, 2)} jornadas × ${M.nf(MIN_JORNADA / c.prep)} platos por jornada, con ${M.nf(c.prep, 1)} minutos de trabajo por plato).`],
        ['Gastos operativos', `${M.money(c.gastosMes)} al mes`, GASTOS.filter(([k]) => num((cfg.gastos || {})[k]) > 0).map(([k, l]) => `${l} ${M.money(num(cfg.gastos[k]))}`).join(', ') || 'Sin gastos operativos.'],
        ['Patentes y tasas municipales', `${M.money(c.patente)} al año`, 'Se reconocen por mes.'],
        ['Personal', plantilla || 'Sin personal contratado', `${P.duenoTrabaja ? 'El dueño trabaja en el negocio y no cobra sueldo: vive de sus retiros, que no son gastos. ' : ''}Más aportes patronales (17,21 %) y aguinaldo (un sueldo al año).${P.horario ? ' Horario: ' + P.horario + '.' : ''}`],
        ['Inversión inicial', M.money(c.equipos + c.acond), `Equipamiento ${M.money(c.equipos)} (8 años, DS 24051) y acondicionamiento del local ${M.money(c.acond)} (5 años, supuesto del simulador).`],
        ['Inventario inicial', `${M.nf(c.porciones)} porciones (${M.money(c.invCosto)})`, 'Solo se compran los insumos que se pueden usar completos en platos; el resto no se compra.'],
        ['Financiamiento', c.prestamo + c.deudaPrev > 0 ? M.money(c.prestamo + c.deudaPrev) : 'Sin deuda', 'Préstamo al 12 % anual, con amortización del 20 % del saldo al año (regla del simulador).'],
        ['Caja inicial', M.money(c.caja0), `Incluye la reserva para emergencias de ${M.money(c.reserva)}.`],
        ['Impuestos', c.regimen === 'rts' ? 'Régimen Tributario Simplificado' : 'Régimen general (IUE)', c.regimen === 'rts' ? 'Capital, ventas estimadas y precio por plato dentro de los límites del régimen (DS 24484).' : 'Supera algún límite del Régimen Tributario Simplificado: IUE del 25 %. El simulador no calcula IVA ni IT.']]
    };
    return b;
  }

  /* Registra la ficha en el motor (BIZ.propio). Se llama al crear la partida y al recuperar una partida guardada. */
  function preparar(cfg) { M.BIZ.propio = construirNegocio(cfg); return M.BIZ.propio }

  /* Crea la partida con el motor (newGame) y deja el estado listo: deuda inicial, inventario balanceado y precios del menú. */
  function iniciar(cfg) {
    const c = calcular(cfg); if (!c.ok) throw new Error(c.errores[0].t);
    const cfgG = JSON.parse(JSON.stringify(cfg)), b = preparar(cfgG), deuda = c.prestamo + c.deudaPrev;
    const s = M.newGame('propio', { name: b.def, dir: String((cfg.identidad || {}).dueno || '').trim() || 'Tú', cash: c.caja0, debt: deuda, invU: c.porciones });
    s.cfg = cfgG; s.precios = c.productos.map(p => p.precio); s.porc0 = c.porciones; s.mesVenc = 0;
    return s;
  }

  /* ===== presentación de una partida en curso (solo reparte cifras del motor; no calcula resultados nuevos) ===== */
  function precios(st) { const c = calcular(st.cfg), base = st.precios || c.productos.map(p => p.precio), pw = c.productos.reduce((a, p, i) => a + p.w * base[i], 0) || 1, f = st.price / pw; return base.map(v => v * f) }
  function fijarPrecio(st, i, v) {
    const c = calcular(st.cfg), act = precios(st); act[i] = Math.max(.01, num(v));
    st.precios = act; st.price = c.productos.reduce((a, p, k) => a + p.w * act[k], 0); return st.price;
  }
  // Reparto de los platos vendidos y del consumo de insumos (cantidades) de un mes cerrado (h) o del mes en curso (proyección).
  function menuMes(st, h) {
    const c = calcular(st.cfg), pr = precios(st), units = h ? h.units : M.proj(st).units, fc = st.vc / (c.vc || 1);
    return c.productos.map((p, i) => ({ n: p.n, cat: p.cat, platos: units * p.w, precio: h ? null : pr[i], costo: p.costo * fc, margen: h ? null : pr[i] - p.costo * fc, ventas: h ? null : units * p.w * pr[i] }));
  }
  function insumosMes(st, h) {
    const c = calcular(st.cfg), q = h && h.porc ? h.porc : null, invU = st.inv ? st.inv.u : 0;
    return c.ins.map((x, i) => !c.usados[i] ? null : {
      n: x.n, unidad: x.unidad, proveedor: x.proveedor || '', porPlato: c.need[i],
      inicial: q ? q.ini * c.need[i] : null, comprado: q ? q.compradas * c.need[i] : null, consumido: q ? q.vendidas * c.need[i] : null, perdido: q ? (q.mermas + (q.venc || 0)) * c.need[i] : null,
      final: (q ? h.invU : invU) * c.need[i], alcanzaPara: c.need[i] > 0 ? (q ? h.invU : invU) : 0
    }).filter(Boolean);
  }

  return { DIAS, FREQ, TIPOS, ESCENARIOS, GASTOS, EV_P, INS, SUGERENCIAS, ejemplo, vacio, aplicarSugerencias, ideasMenu, agregarIdea, faltantes, buscarInsumo, insumoSugerido, norm, calcular, construirNegocio, preparar, iniciar, precios, fijarPrecio, menuMes, insumosMes, nid, factorVentas, curvaVentas, arranqueDe, metaDiaria, promedioRegistros, FRECS, ciclo, frecTexto, planCompras, comparaFrecuencias };
});
