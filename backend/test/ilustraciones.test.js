// Pruebas de las etapas visuales y de las ilustraciones reactivas (sin dependencias). Uso: node test/ilustraciones.test.js
// V5: umbrales para 12 meses y escenas que dependen de variables del motor (no del tiempo ni de la etapa sola).
const I = require('../../frontend/ilustraciones.js');
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : fail++; console.log((cond ? 'PASA  ' : 'FALLA ') + name); };
const base = { ventasRatio: 1, capRatio: 1, reputacion: 50, riesgo: 40, mesesCaja: .8, utilidad: 3000, utilidadAcum: 0, mesesCerrados: 0, caja: 4000, quiebra: false };
const e = cambios => I.etapa({ ...base, ...cambios });

// --- 1. Etapa general (acumulada) ---
ok('un negocio recién empezado se ve en etapa Inicial', e({}).nivel === 0 && !e({}).dificultades);
ok('el paso del tiempo por sí solo no cambia la etapa (12 meses cerrados sin mejorar indicadores ni resultados)', e({ mesesCerrados: 12, utilidadAcum: 0 }).nivel === 0);
ok('crecer en ventas y capacidad con buena reputación lleva a En desarrollo', e({ ventasRatio: 1.2, capRatio: 1.2, reputacion: 62 }).nivel === 1);
ok('ventas, capacidad, reputación, riesgo bajo y caja sana llevan a Estable', e({ ventasRatio: 1.45, capRatio: 1.2, reputacion: 62, riesgo: 20, mesesCaja: 2 }).nivel === 2);
const cons = { ventasRatio: 1.5, capRatio: 1.5, reputacion: 65, riesgo: 20, mesesCaja: 2, utilidadAcum: 30000, mesesCerrados: 6, utilidad: 4000 };
ok('con los 8 criterios cumplidos se ve Consolidado', e(cons).nivel === 3 && e(cons).puntos === 8);
ok('sin ventas y capacidad suficientes no se ve Consolidado aunque sume 7 puntos', e({ ...cons, capRatio: 1.2 }).nivel === 2 && e({ ...cons, capRatio: 1.2 }).puntos === 7);
ok('una sola variable no decide: solo ventas muy altas no pasan de Inicial', e({ ventasRatio: 3 }).nivel === 0);
for (const [txt, c] of [['quiebra', { quiebra: true }], ['caja negativa', { caja: -1 }], ['riesgo muy alto', { riesgo: 60 }], ['pérdidas con muy poca caja', { utilidad: -1, mesesCaja: .3 }]]) {
  const r = e({ ...cons, ...c });
  ok(`con ${txt} el negocio se muestra En dificultades y nunca como Consolidado`, r.dificultades && r.nivel <= 2 && r.nombreNivel === 'En dificultades');
}
ok('una pérdida con caja para más de medio mes no se muestra como dificultad (una mala decisión no destruye el negocio por sí sola)', !e({ utilidad: -1, mesesCaja: 1 }).dificultades);
ok('datos faltantes o no numéricos no rompen el cálculo', e({ ventasRatio: NaN, capRatio: undefined }).nivel === 0);
ok('cada etapa explica qué criterios cumple', e(cons).criterios.length === 8 && e(cons).criterios.every(c => c.cumple));
ok('mismos datos, misma etapa (sin azar)', JSON.stringify(e(cons)) === JSON.stringify(e(cons)));

// --- 2. Escenas válidas en todas las combinaciones ---
let validas = 0;
for (const biz of ['delivery', 'ecommerce', 'comida']) for (let n = 0; n < 4; n++) for (const dif of [false, true]) for (const act of [0, 1, 2]) {
  const v = I.describir(biz, { nivel: n, dificultades: dif, actividad: act, capRatio: 1 + n * .25, cobertura: act, personal: n, inversiones: n, tecnologia: n > 1, promo: n % 2 === 1, reputacion: 40 + n * 10, internacional: n === 3, sucursal: n === 3 });
  const svg = I.svg(biz, v);
  const okSvg = svg.startsWith('<svg') && svg.endsWith('</svg>') && svg.includes(`data-biz="${biz}"`) && svg.includes(`data-nivel="${n}"`) && svg.includes(`data-dificultades="${dif}"`) &&
    !/undefined|NaN|Infinity/.test(svg) && svg.includes('aria-label="' + I.NOMBRES[biz][n]) && (svg.match(/<g /g) || []).length === (svg.match(/<\/g>/g) || []).length;
  if (okSvg) validas++; else ok(`ilustración ${biz} nivel ${n}${dif ? ' en dificultades' : ''} actividad ${act}`, false);
}
ok(`${validas} de 72 escenas (3 modalidades × 4 etapas × dificultades × 3 niveles de actividad) se generan completas`, validas === 72);
ok('compatibilidad: svg(negocio, {nivel}) sigue funcionando (portada)', /data-nivel="0"/.test(I.svg('comida', { nivel: 0 })));

// --- 3. Reacción a las variables del motor ---
const d = (biz, x) => I.describir(biz, { nivel: 0, actividad: 1, capRatio: 1, cobertura: 1, personal: biz === 'comida' ? 0 : 2, ...x });
ok('comida: los clientes visibles dependen de las unidades vendidas (actividad 1 → 4, 1,5 → 6, 0,5 → 2)', d('comida', {}).clientes === 4 && d('comida', { actividad: 1.5 }).clientes === 6 && d('comida', { actividad: .5 }).clientes === 2);
ok('comida: si la demanda no aumenta, no aparecen clientes nuevos aunque mejoren otros indicadores', d('comida', { reputacion: 80, tecnologia: true }).clientes === d('comida', {}).clientes);
ok('comida: el equipamiento aparece con la capacidad y las inversiones registradas (plancha extra, conservadora, mesas)',
  !d('comida', {}).equipos.length && d('comida', { inversiones: 1 }).equipos.includes('plancha extra') && d('comida', { capRatio: 1.25 }).equipos.includes('conservadora') && d('comida', { capRatio: 1.4 }).equipos.includes('mesas'));
ok('comida: el carrito pasa a puesto solo con capacidad 60% mayor o etapa consolidada', !d('comida', { capRatio: 1.5 }).puesto && d('comida', { capRatio: 1.6 }).puesto);
ok('comida: el ayudante aparece solo si hay personal además de Fernando', !d('comida', {}).ayudante && d('comida', { personal: .2 }).ayudante);
ok('comida: las cajas de ingredientes reflejan lo que se puede reponer (sin caja: 0)', d('comida', { cobertura: 0 }).cajas === 0 && d('comida', { cobertura: 1 }).cajas >= 1);
ok('comida: la escena es un carrito frente a la universidad', /UNIVERSIDAD/.test(I.svg('comida', d('comida', {}))) && I.NOMBRES.comida[0] === 'Carrito sencillo');
ok('delivery: pedidos en el mapa según la actividad y repartidores según la capacidad de la red', d('delivery', { actividad: 2 }).pedidos === 8 && d('delivery', { capRatio: 2 }).motos === 6 && d('delivery', {}).motos === 3);
ok('delivery: la plataforma se dibuja como app + red de repartidores (no un taxista)', /CENTRAL/.test(I.svg('delivery', d('delivery', { capRatio: 1.6 }))) && (I.svg('delivery', d('delivery', { capRatio: 2 })).match(/scale\(0\.85\)/g) || []).length >= 6);
ok('venta de productos: cajas según el inventario y paquetes según las ventas', d('ecommerce', { cobertura: 2 }).cajas === 8 && d('ecommerce', { cobertura: 0 }).cajas === 0 && d('ecommerce', { actividad: 2 }).paquetes === 6);
ok('venta de productos: depósito y furgoneta aparecen con la capacidad', !d('ecommerce', {}).deposito && d('ecommerce', { capRatio: 1.5 }).deposito && d('ecommerce', { capRatio: 1.3 }).furgon);
ok('una mala decisión con efecto pequeño no vacía la escena (actividad 0,9 → 4 clientes)', d('comida', { actividad: .9 }).clientes === 4);
const a = d('comida', {}), b = d('comida', { actividad: 1.25, inversiones: 1, dificultades: true });
const lista = I.cambios(a, b);
ok('cambios() describe lo que cambió en la escena', lista.includes('Clientes en la escena: 4 → 5') && lista.includes('Aparece: plancha extra') && lista.includes('Aparecen señales de dificultad'));
ok('cambios() no inventa nada si la escena es igual', I.cambios(a, d('comida', {})).length === 0);
// --- 4. Estados del desempeño (V5.1): dependen de datos reales, nunca del azar ---
const es = x => I.estadoDe({ mesesCerrados: 2, utilidad: 100, actividad: 1, tendencia: 1, riesgo: 20, ...x });
ok('sin meses cerrados y sin cambios el estado es inicial', I.estadoDe({ utilidad: 100 }) === 'inicial');
ok('resultado positivo y ventas creciendo con riesgo bajo → favorable', es({ tendencia: 1.05 }) === 'favorable' && es({ actividad: 1.2 }) === 'favorable');
ok('con resultado negativo nunca se ve favorable, aunque las ventas crezcan', es({ utilidad: -1, tendencia: 1.3, actividad: 1.4 }) === 'desfavorable');
ok('si las ventas caen más de 5% frente al mes anterior → desfavorable', es({ tendencia: .9 }) === 'desfavorable');
ok('creciendo con resultado positivo nunca se ve desfavorable (con riesgo alto se ve estable, no en fracaso)', es({ tendencia: 1.1, riesgo: 50 }) === 'estable');
ok('dificultades reales (caja negativa, riesgo ≥ 60, quiebra) → crítico', es({ dificultades: true, tendencia: 1.2 }) === 'critico');
ok('mismos datos, mismo estado (determinista)', es({ tendencia: 1.04 }) === es({ tendencia: 1.04 }));
const vf = I.describir('comida', { mesesCerrados: 2, utilidad: 10, tendencia: 1.1, riesgo: 10 }), vc = I.describir('comida', { dificultades: true, utilidad: -10 });
ok('cada estado cambia algo más que el color: velocidad, gesto del vendedor y elementos del entorno', vf.vel > 1 && vc.vel < .5 && vf.cara === 'feliz' && vc.cara === 'triste' && /an-sol/.test(I.svg('comida', vf)) && /an-lluvia/.test(I.svg('comida', vc)) && !/an-vapor/.test(I.svg('comida', vc)));
ok('en estado crítico los vehículos de delivery se detienen y en los demás se mueven', !/an-ruta/.test(I.svg('delivery', I.describir('delivery', { dificultades: true }))) && /an-ruta/.test(I.svg('delivery', I.describir('delivery', {}))));
ok('la escena declara su estado y su velocidad (data-estado y --v) y lo dice en el texto alternativo', /data-estado="favorable" style="--v:1.35"/.test(I.svg('comida', vf)) && /desempeño favorable/.test(I.svg('comida', vf)));
ok('cambios() informa el cambio de desempeño', I.cambios(I.describir('comida', {}), vf).some(x => /Desempeño: En marcha → Favorable/.test(x)));

console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`);
process.exit(fail ? 1 : 0);
