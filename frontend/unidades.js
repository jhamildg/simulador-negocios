/* Unidades de medida y factores de conversión (V5.3).
   - Masa: g, kg y libra internacional son definiciones fijas. Libra comercial, arroba, quintal y cuartilla son
     CONVENCIONES DE MERCADO: su equivalencia se puede cambiar en general (cfg.factores) y por insumo (insumo.eq),
     según el producto, el proveedor o la presentación comercial.
   - La cuartilla NO tiene valor por defecto: el usuario debe indicar a cuánto equivale y en qué unidad de referencia.
   - Volumen (ml, litro) y conteo (unidad, docena) no se convierten a masa: el sistema bloquea esas conversiones,
     porque harían falta datos que el emprendedor no dio (densidad, peso por unidad).
   - Una unidad escrita a mano que el sistema no reconoce («paquete», «bolsa») solo se convierte a sí misma. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.UN = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  // u: código; n: nombre; d: dimensión; b: cantidad en la unidad base de su dimensión (g, ml o unidad); conf: configurable
  const U = {
    g: { n: 'gramo', s: 'g', d: 'masa', b: 1 },
    kg: { n: 'kilogramo', s: 'kg', d: 'masa', b: 1000 },
    lb: { n: 'libra internacional', s: 'lb', d: 'masa', b: 453.59237 },
    lbc: { n: 'libra comercial', s: 'lb com.', d: 'masa', conf: true },
    arroba: { n: 'arroba', s: '@', d: 'masa', conf: true },
    mediaArroba: { n: 'media arroba', s: '½ @', d: 'masa', conf: true },
    cuartilla: { n: 'cuartilla', s: 'cuartilla', d: 'masa', conf: true },
    quintal: { n: 'quintal', s: 'qq', d: 'masa', conf: true },
    ml: { n: 'mililitro', s: 'ml', d: 'volumen', b: 1 },
    litro: { n: 'litro', s: 'litro', d: 'volumen', b: 1000 },
    unidad: { n: 'unidad', s: 'unidad', d: 'conteo', b: 1 },
    docena: { n: 'docena', s: 'docena', d: 'conteo', b: 12 },
    mediaDocena: { n: 'media docena', s: '½ docena', d: 'conteo', b: 6 }
  };
  /* Lista ordenada para los selectores (V5.3.1): valor guardado en el insumo (texto legible que codigo() reconoce) y etiqueta. */
  const GRUPOS = [
    ['Peso', [['g', 'Gramos (g)'], ['kg', 'Kilogramos (kg)'], ['libra', 'Libra internacional (453,6 g)'], ['libra comercial', 'Libra comercial'], ['arroba', 'Arroba'], ['media arroba', 'Media arroba'], ['cuartilla', 'Cuartilla'], ['quintal', 'Quintal']]],
    ['Volumen', [['ml', 'Mililitros (ml)'], ['litro', 'Litros']]],
    ['Unidades', [['unidad', 'Unidad'], ['docena', 'Docena'], ['media docena', 'Media docena']]]
  ];
  /* Referencias iniciales (editables). Cada convención se expresa como n × unidad de referencia. */
  const DEF = { lbc: { n: 500, ref: 'g' }, arroba: { n: 25, ref: 'lbc' }, mediaArroba: { n: .5, ref: 'arroba' }, quintal: { n: 100, ref: 'lbc' }, cuartilla: { n: null, ref: '' } };
  const REFS = { lbc: ['g', 'kg'], arroba: ['lbc', 'lb', 'kg', 'g'], mediaArroba: ['arroba', 'lbc', 'lb', 'kg'], quintal: ['lbc', 'lb', 'kg', 'arroba'], cuartilla: ['arroba', 'lbc', 'lb', 'kg', 'g'] };
  const ALIAS = {
    g: 'g', gr: 'g', grs: 'g', gramo: 'g', gramos: 'g',
    kg: 'kg', kgs: 'kg', kilo: 'kg', kilos: 'kg', kilogramo: 'kg', kilogramos: 'kg',
    lb: 'lb', lbs: 'lb', libra: 'lb', libras: 'lb', 'libra internacional': 'lb',
    lbc: 'lbc', 'lb com': 'lbc', 'libra comercial': 'lbc', 'libras comerciales': 'lbc',
    '@': 'arroba', arroba: 'arroba', arrobas: 'arroba', 'media arroba': 'mediaArroba', 'medias arrobas': 'mediaArroba', '1/2 arroba': 'mediaArroba', '½ @': 'mediaArroba', '1/2 @': 'mediaArroba', mediaarroba: 'mediaArroba',
    qq: 'quintal', quintal: 'quintal', quintales: 'quintal',
    cuartilla: 'cuartilla', cuartillas: 'cuartilla',
    ml: 'ml', mililitro: 'ml', mililitros: 'ml', cc: 'ml',
    l: 'litro', lt: 'litro', lts: 'litro', litro: 'litro', litros: 'litro',
    u: 'unidad', und: 'unidad', unid: 'unidad', unidad: 'unidad', unidades: 'unidad', pieza: 'unidad', piezas: 'unidad',
    docena: 'docena', docenas: 'docena', 'media docena': 'mediaDocena', 'medias docenas': 'mediaDocena', '1/2 docena': 'mediaDocena', '½ docena': 'mediaDocena', mediadocena: 'mediaDocena'
  };
  const limpia = t => String(t == null ? '' : t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\./g, '').replace(/\s+/g, ' ').trim();
  /* Código de una unidad escrita (o null si es propia del usuario). */
  function codigo(t) { if (U[t]) return t; const k = limpia(t); return U[k] ? k : (ALIAS[k] || null) }
  function dimension(t) { const c = codigo(t); return c ? U[c].d : 'otra:' + limpia(t) }
  function nombre(t) { const c = codigo(t); return c ? U[c].n : String(t || '') }
  function simbolo(t) { const c = codigo(t); return c ? U[c].s : String(t || '') }
  const num = v => { const x = +v; return isFinite(x) ? x : 0 };

  /* Equivalencia vigente de una convención: la del insumo (si la definió) o la general. */
  function regla(c, F, eq) {
    const e = eq && eq[c] && num(eq[c].n) > 0 && eq[c].ref ? eq[c] : null, f = F && F[c] && num(F[c].n) > 0 && F[c].ref ? F[c] : null;
    if (e) return { ...e, origen: 'insumo' };
    if (f) return { ...f, origen: 'general' };
    if (DEF[c].n) return { ...DEF[c], origen: 'referencia' };
    return null;
  }
  /* Gramos (o ml, o unidades) que tiene una unidad. null si la equivalencia no está definida. */
  function base(t, F, eq, prof = 0) {
    const c = codigo(t); if (!c) return null;
    if (!U[c].conf) return U[c].b;
    if (prof > 4) return null;
    const r = regla(c, F, eq); if (!r || r.ref === c) return null;
    const b = base(r.ref, F, eq, prof + 1);
    return b == null ? null : num(r.n) * b;
  }
  /* Factor para pasar una cantidad expresada en «de» a la unidad «a»: cantidad_a = cantidad_de × f. */
  function factor(de, a, F, eq) {
    if (limpia(de) === limpia(a)) return { ok: true, f: 1 };
    const cd = codigo(de), ca = codigo(a);
    if (!cd || !ca) return { ok: false, f: 0, err: `«${de || '?'}» y «${a || '?'}» son unidades distintas que el sistema no sabe convertir: usa la misma unidad del insumo.` };
    if (U[cd].d !== U[ca].d) return { ok: false, f: 0, err: `No se puede convertir ${U[cd].n} (${U[cd].d}) a ${U[ca].n} (${U[ca].d}): son medidas de distinta clase.` };
    const bd = base(cd, F, eq), ba = base(ca, F, eq), falta = bd == null ? cd : ba == null ? ca : null;
    if (falta) return { ok: false, f: 0, err: falta === 'cuartilla' ? 'Define a cuánto equivale la cuartilla (cantidad y unidad de referencia) antes de usarla.' : `Falta definir la equivalencia de ${U[falta].n}.` };
    return { ok: true, f: bd / ba };
  }
  function convertir(q, de, a, F, eq) { const r = factor(de, a, F, eq); return r.ok ? num(q) * r.f : NaN }
  /* Unidades a las que se puede expresar una receta para un insumo comprado en «t». */
  function compatibles(t) { const c = codigo(t); if (!c) return [String(t || '')]; return Object.keys(U).filter(k => U[k].d === U[c].d) }
  /* Precio por kg y por g (solo masa). */
  function precioMasa(costo, t, F, eq) { const b = base(t, F, eq); if (b == null || dimension(t) !== 'masa' || !(b > 0)) return null; return { kg: num(costo) / b * 1000, g: num(costo) / b } }
  /* Tabla de factores vigentes (para consultar y auditar). */
  function tabla(F, eq) {
    return Object.keys(U).filter(k => U[k].d === 'masa').map(k => {
      const r = U[k].conf ? regla(k, F, eq) : null, b = base(k, F, eq);
      return { u: k, n: U[k].n, s: U[k].s, conf: !!U[k].conf, n_: r ? r.n : null, ref: r ? r.ref : null, origen: U[k].conf ? (r ? r.origen : 'sin definir') : 'definición', g: b, kg: b == null ? null : b / 1000 };
    });
  }
  function factores(F) { const o = {}; Object.keys(DEF).forEach(k => o[k] = F && F[k] ? { n: F[k].n, ref: F[k].ref } : { ...DEF[k] }); return o }
  const LISTA = Object.keys(U);
  /* Valor del selector que corresponde a una unidad guardada ('' si es una unidad propia del usuario). */
  function valorSelector(t) { const c = codigo(t); if (!c) return ''; for (const [, l] of GRUPOS) for (const [v] of l) if (codigo(v) === c) return v; return '' }
  return { U, DEF, REFS, LISTA, GRUPOS, valorSelector, codigo, dimension, nombre, simbolo, base, factor, convertir, compatibles, precioMasa, tabla, factores, limpia };
});
