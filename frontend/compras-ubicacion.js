/* V5.3 · Ubicación y alquileres, modalidades de registro de insumos, frecuencia de compra por insumo, unidades y plan de compras.
   Interfaz del asistente «Crea tu propio negocio» (script clásico). No hace cálculos financieros propios:
   - alquileres: ALQ (alquileres-scz.js, base de anuncios observados con fuente y fecha);
   - conversiones: UN (unidades.js);
   - costos, consumo y compras: NP.calcular y NP.planCompras (negocio-propio.js).
   Todo lo que se muestra sale de los datos del emprendedor o de anuncios con fuente; lo que es supuesto se dice. */
(function () {
  const C = () => ui.crear.cfg;
  const ab = k => ui.crear && (ui.crear.abiertos || {})[k] ? 'open' : '';
  const fx = (x, d) => new Intl.NumberFormat('es-BO', { minimumFractionDigits: d, maximumFractionDigits: d }).format(x);
  const bs = (x, d = 0) => 'Bs ' + fx(+x || 0, d);
  const q = (x, d = 2) => new Intl.NumberFormat('es-BO', { maximumFractionDigits: d }).format(+x || 0);
  const icono = n => (typeof ico === 'function' ? ico(n) : '');
  const fld = (...a) => NPU.fld(...a);
  const fecha = d => d instanceof Date ? d.toLocaleDateString('es-BO', { weekday: 'short', day: '2-digit', month: '2-digit' }) : '';
  const fechaTxt = s => s ? s.split('-').reverse().join('/') : 'sin fecha visible';
  const DEPTOS = ['Santa Cruz', 'La Paz', 'Cochabamba', 'Chuquisaca', 'Oruro', 'Potosí', 'Tarija', 'Beni', 'Pando'];
  const LOCALES = [['puesto', 'Puesto de mercado'], ['local', 'Local comercial'], ['restaurante', 'Restaurante (local con cocina)'], ['compartido', 'Espacio compartido'], ['otro', 'Otro']];
  const esSCZ = u => (u.depto || 'Santa Cruz') === 'Santa Cruz' && /santa cruz/i.test(u.ciudad || 'Santa Cruz de la Sierra');
  function ubic() { const cfg = C(); cfg.ubicacion = cfg.ubicacion || { depto: 'Santa Cruz', ciudad: 'Santa Cruz de la Sierra', distrito: '', zona: '', barrio: '', precisa: '', tipoLocal: 'local', m2: 60, presupuesto: 0, tc: ALQ.TC.portal, garantia: 1, comision: 1 }; return cfg.ubicacion }
  /* Ventas mensuales que el propio emprendedor estimó (para medir el peso del alquiler). null si aún no las escribió. */
  function ventasEst(cfg, c) { const e = (cfg.evaluacion || {}).est || {}, v = (+e.clientesDia || 0) * (+e.platosCliente || 0) * (+e.diasMes || NP.DIAS) * c.precio; return v > 0 ? v : null }

  /* ================= PASO 0 · UBICACIÓN ================= */
  function ubicacionHTML(c) {
    const u = ubic(), cfg = C(), z = ALQ.ZONAS[u.zona]; syncZona();
    return `<div class="panel np-sec np-ubic"><h3 class="np-h">${icono('pin')} ¿Dónde estará tu negocio?</h3>
     <p class="note">Con la ubicación comparamos alquileres reales publicados en Santa Cruz de la Sierra. Solo el departamento, la ciudad y el tipo de local son necesarios; el resto lo puedes completar después.</p>
     <div class="np-grid">${fld('Departamento', 'ubicacion.depto', { t: 'sel', opts: DEPTOS.map(d => [d, d]) })}${fld('Ciudad o municipio', 'ubicacion.ciudad', { max: 40, ph: 'Ej.: Santa Cruz de la Sierra' })}
     ${fld('Zona', 'ubicacion.zona', { t: 'sel', opts: [['', 'Elige una zona…'], ...Object.entries(ALQ.ZONAS).map(([k, x]) => [k, x.n]), ['otra', 'Otra zona']] })}${fld('Distrito municipal (opcional)', 'ubicacion.distrito', { max: 20, ph: 'Ej.: Distrito 11' })}
     ${fld('Barrio (opcional)', 'ubicacion.barrio', { max: 40, ph: 'Ej.: Barrio Hamacas' })}${fld('Ubicación más precisa (opcional)', 'ubicacion.precisa', { max: 80, ph: 'Calle, avenida, anillo o referencia' })}
     ${fld('Tipo de local', 'ubicacion.tipoLocal', { t: 'sel', opts: LOCALES })}${fld('Superficie que necesitas', 'ubicacion.m2', { t: 'n', suf: 'm²', step: '1' })}
     ${fld('Lo que puedes pagar de alquiler al mes', 'ubicacion.presupuesto', { t: 'n', pre: 'Bs', step: '50', help: 'Opcional. Sirve para ver en qué zonas te alcanza.' })}</div>
     ${u.zona && !z && u.zona !== 'otra' ? '' : ''}${alquileresHTML(c)}</div>`
  }
  function alquileresHTML(c) {
    const u = ubic(), cfg = C();
    if (!esSCZ(u)) return `<div class="np-msg av"><b>Sin base de alquileres para ${esc(u.ciudad || u.depto)}</b><p>Por ahora solo hay anuncios recopilados de Santa Cruz de la Sierra. Anota tu alquiler real en el paso «Personal y gastos».</p></div>`;
    if (u.tipoLocal === 'puesto' || u.tipoLocal === 'compartido') return `<div class="np-msg av"><b>${u.tipoLocal === 'puesto' ? 'Puestos de mercado' : 'Espacios compartidos'}: sin anuncios publicados</b><p>En los portales consultados no hay anuncios de ${u.tipoLocal === 'puesto' ? 'puestos de mercado (los asigna la administración del mercado o la asociación)' : 'espacios compartidos'}. No estimamos un monto: anota lo que te cobran en el paso «Personal y gastos». Puedes ver igual la tabla de locales como referencia.</p></div>${tablaZonas(c, u)}`;
    return tablaZonas(c, u);
  }
  function tablaZonas(c, u) {
    const cfg = C(), m2 = +u.m2 > 0 ? +u.m2 : 60, tc = +u.tc > 0 ? +u.tc : ALQ.TC.portal, grupo = u.tipoLocal === 'restaurante' ? 'gastro' : 'local';
    const filas = ALQ.comparar({ m2, tc, grupo: 'local', presupuesto: u.presupuesto }), ventas = ventasEst(cfg, c);
    const rec = ALQ.recomendar({ m2, tc, grupo: 'local', presupuesto: u.presupuesto, ventasMes: ventas }), sel = u.zona && ALQ.ZONAS[u.zona] ? filas.find(f => f.zona === u.zona) : null;
    const cond = ALQ.condiciones(), tcOpt = [[ALQ.TC.portal, `${fx(ALQ.TC.portal, 2)} (conversión del portal)`], [ALQ.TC.bcb, `${fx(ALQ.TC.bcb, 2)} (oficial BCB al ${fechaTxt(ALQ.TC.bcbFecha)})`]];
    const r3 = r => r ? `${bs(r.min)} – <b>${bs(r.med)}</b> – ${bs(r.max)}` : '—';
    return `<details class="np-alq" ${u.zona ? 'open' : ''}><summary><b>${icono('receipt')} Alquileres de locales comerciales en Santa Cruz de la Sierra</b><span class="note"> ${ALQ.ANUNCIOS.filter(a => !a.excl).length} anuncios · consultados el ${fechaTxt(ALQ.CONSULTA)}</span></summary>
     <p class="note">Rangos <b>mínimo – mediano – máximo</b> del alquiler mensual para <b>${q(m2, 0)} m²</b>, calculados con anuncios de locales comerciales de entre ${q(m2 / 2, 0)} y ${q(m2 * 2, 0)} m² (si hay menos de 3, con todos los locales de hasta 300 m² de la zona). No se mezclan oficinas, locales grandes ni alquileres de vivienda. Con menos de 5 anuncios el rango es solo una referencia.</p>
     <div class="np-grid">${fld('Tipo de cambio para anuncios publicados solo en dólares', 'ubicacion.tc', { t: 'sel', opts: tcOpt, help: 'El portal muestra en dólares, a 6,96–7 Bs por dólar, anuncios que el dueño publicó en bolivianos. Si el dueño cobra en dólares al tipo de cambio actual, usa el oficial: el alquiler sube.' })}</div>
     <div class="np-tw"><table class="ftbl np-tabla np-zonas"><thead><tr><th>Zona</th><th>Anuncios</th><th>Bs por m² al mes</th><th>Para ${q(m2, 0)} m² al mes</th><th>Respaldo</th>${u.presupuesto > 0 ? '<th>¿Te alcanza?</th>' : ''}</tr></thead><tbody>
     ${filas.map(f => { const b = f.base === 'similares' ? f.cerca : f.todos; return `<tr class="${f.zona === u.zona ? 'on' : ''}"><td data-l="Zona">${esc(f.n)}</td><td data-l="Anuncios">${b.n}${b.n ? ` <small>(${b.nBs} en Bs · ${b.nVerif} con ficha revisada)</small>` : ''}</td>
       <td data-l="Bs por m²">${b.m2 ? `${fx(b.m2.min, 0)} – <b>${fx(b.m2.med, 0)}</b> – ${fx(b.m2.max, 0)}` : '—'}</td><td data-l="Para tu local">${f.est ? r3(f.est) : 'Sin datos suficientes'}</td>
       <td data-l="Respaldo"><span class="np-resp r-${f.respaldo.replace(' ', '-')}">${f.respaldo}</span></td>${u.presupuesto > 0 ? `<td data-l="¿Te alcanza?">${f.alcanza === 'si' ? '✓ Sí' : f.alcanza === 'justo' ? 'Justo' : f.alcanza === 'no' ? '✗ No' : '—'}</td>` : ''}</tr>` }).join('')}</tbody></table></div>
     ${sel ? zonaDetalle(sel, u, m2, tc, cond) : '<p class="note">Elige tu zona arriba para ver los anuncios que respaldan el rango y usar el monto en tu negocio.</p>'}
     ${recomendacionHTML(rec, ventas)}
     ${preciosComidaHTML()}
     <p class="note np-fuentes">Fuentes: <a href="https://www.infocasas.com.bo/alquiler/locales-comerciales/santa-cruz" target="_blank" rel="noopener">InfoCasas Bolivia</a> y <a href="https://mobiliario.app/alquiler/locales-comerciales/santa-cruz" target="_blank" rel="noopener">Mobiliario.app</a>, consultados el ${fechaTxt(ALQ.CONSULTA)}; tipo de cambio oficial: <a href="${ALQ.TC.bcbFuente}" target="_blank" rel="noopener">Banco Central de Bolivia</a>. Plan Tres Mil, Villa Primero de Mayo, Pampa de la Isla y Los Lotes: no se encontraron anuncios comparables de locales comerciales en esas fuentes.</p></details>`;
  }
  function zonaDetalle(f, u, m2, tc, cond) {
    const cfg = C(), lista = ALQ.filtrar({ zona: f.zona, grupo: 'local', ...(f.base === 'similares' ? { m2Min: m2 / 2, m2Max: m2 * 2 } : { m2Max: 300 }) }), excl = ALQ.ANUNCIOS.filter(a => a.zona === f.zona && a.excl);
    const otros = ALQ.ANUNCIOS.filter(a => a.zona === f.zona && !a.excl && !['local', 'gastro'].includes(a.tipo));
    if (!f.est) return `<div class="np-msg av"><b>${esc(f.n)}: sin datos suficientes</b><p>No se encontraron anuncios comparables de locales comerciales en las fuentes consultadas. No estimamos un monto para esta zona: anota tu alquiler real en el paso «Personal y gastos».${otros.length ? ` Hay ${otros.length} anuncio(s) de otro tipo (galpón, oficina) que no son comparables.` : ''}</p></div>`;
    const alq = +((cfg.gastos || {}).alquiler) || 0, ing = ALQ.ingreso(f.est.med, { garantia: u.garantia, comision: u.comision, adelanto: 1 }), ingTuyo = ALQ.ingreso(alq, { garantia: u.garantia, comision: u.comision, adelanto: 1 });
    return `<div class="np-zona"><h4>${esc(f.n)} · ${q(m2, 0)} m²</h4>
     <div class="rsm rsm3"><div class="t-gan"><span>Anuncio más barato (escalado)</span><b>${bs(f.est.min)}</b><small>al mes</small></div><div class="t-ing"><span>Mediana</span><b>${bs(f.est.med)}</b><small>al mes · ${f.base === 'similares' ? f.cerca.n : f.todos.n} anuncios</small></div><div class="t-gas"><span>Anuncio más caro (escalado)</span><b>${bs(f.est.max)}</b><small>al mes</small></div></div>
     <p class="note">Estimación = Bs por m² de cada anuncio × ${q(m2, 0)} m². Es un <b>dato observado</b> en anuncios (precio pedido, no precio cerrado) y una <b>estimación</b> para tu superficie.</p>
     <h5>Costos para entrar al local</h5><p class="note">En las ${cond.n} fichas revisadas: ${cond.garantia} piden garantía (${cond.dosGarantia} de ellas, 2 meses), ${cond.adelanto} un mes adelantado y ${cond.comision} comisión inmobiliaria. Ajusta los meses según lo que te pida el dueño.</p>
     <div class="np-grid">${fld('Meses de garantía', 'ubicacion.garantia', { t: 'n', suf: 'meses', step: '1' })}${fld('Meses de comisión', 'ubicacion.comision', { t: 'n', suf: 'meses', step: '0.5' })}</div>
     <p class="note">Con el alquiler mediano: garantía ${bs(ing.garantia)} (se recupera al final del contrato) + comisión ${bs(ing.comision)} = <b>${bs(ing.total)}</b> antes de abrir. El mes adelantado (${bs(ing.adelanto)}) es tu primer mes de alquiler: no se suma dos veces.</p>
     <div class="btns"><button class="btn sm" data-nx="usarAlq" data-v="${Math.round(f.est.med)}">Usar ${bs(f.est.med)} como mi alquiler</button>${+u.presupuesto > 0 ? `<button class="btn ghost sm" data-nx="usarAlq" data-v="${Math.round(+u.presupuesto)}">Usar mi presupuesto (${bs(u.presupuesto)})</button>` : ''}
      ${alq > 0 ? `<button class="btn ghost sm" data-nx="usarIngreso" data-v="${Math.round(ingTuyo.total)}">Sumar garantía y comisión de mi alquiler (${bs(ingTuyo.total)}) a la inversión inicial</button>` : ''}</div>
     <p class="note">Tu alquiler actual en el paso «Personal y gastos»: <b>${bs(alq)}</b> al mes${+(cfg.presupuesto || {}).local > 0 ? ` · garantía y comisión en tu inversión: <b>${bs(cfg.presupuesto.local)}</b>` : ''}.</p>
     <details class="more"><summary>Ver los ${lista.length} anuncios que respaldan el rango${excl.length ? ` y ${excl.length} excluidos` : ''}</summary><div class="np-tw"><table class="ftbl np-tabla"><thead><tr><th>Anuncio</th><th>m²</th><th>Precio publicado</th><th>Bs al mes</th><th>Bs por m²</th><th>Fecha</th><th>Condiciones</th></tr></thead><tbody>
      ${lista.map(a => { const m = ALQ.montoBs(a, tc); return `<tr><td data-l="Anuncio"><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.ubic)}</a> <small>${esc(a.fuente)} · ${esc(a.id)}${a.tipo === 'gastro' ? ' · apto gastronomía' : ''}</small></td><td data-l="m²">${q(a.m2, 0)}</td>
        <td data-l="Publicado">${a.bs != null ? bs(a.bs) : ''}${a.bs != null && a.usd != null ? ' · ' : ''}${a.usd != null ? 'US$ ' + fx(a.usd, 0) : ''}</td><td data-l="Bs al mes">${bs(m.bs)}${m.origen === 'usd' ? ' <small>(convertido)</small>' : ''}</td><td data-l="Bs por m²">${fx(m.bs / a.m2, 1)}</td><td data-l="Fecha">${fechaTxt(a.fecha)}</td><td data-l="Condiciones">${esc(a.cond || '—')}</td></tr>` }).join('')}
      ${excl.map(a => `<tr class="np-excl"><td data-l="Excluido" colspan="7"><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.ubic)}</a> (${esc(a.id)}): ${esc(a.excl)}</td></tr>`).join('')}</tbody></table></div></details></div>`;
  }
  function recomendacionHTML(rec, ventas) {
    const top = rec.filter(r => r.respaldo !== 'sin datos').slice(0, 3);
    if (!top.length) return '';
    return `<div class="np-recz"><h4>${icono('bulb')} Zonas que encajan con tu presupuesto y tus ventas</h4>
     <p class="note">El orden usa solo: si tu presupuesto alcanza, cuánto pesaría el alquiler en ${ventas ? `las ventas que estimaste (${bs(ventas)} al mes)` : 'tus ventas (completa tus estimaciones en el paso «¿Vale la pena?» para verlo)'}, si hay anuncios aptos para cocina y cuántos anuncios lo respaldan. <b>No</b> se usan niveles de demanda ni de poder adquisitivo por zona: no hay datos verificables.</p>
     ${top.map((r, i) => `<div class="np-recz-i"><b>${i + 1}. ${esc(r.n)}</b> <small>alquiler mediano ${bs(r.est.med)} al mes</small>
      ${r.ventajas.length ? `<p><span class="up">Ventajas:</span> ${r.ventajas.map(esc).join(' ')}</p>` : ''}${r.desventajas.length ? `<p><span class="down">Desventajas:</span> ${r.desventajas.map(esc).join(' ')}</p>` : ''}
      <p><span class="np-ries">Riesgos:</span> ${r.riesgos.map(esc).join(' ')}</p></div>`).join('')}</div>`;
  }
  function preciosComidaHTML() {
    return `<details class="more"><summary>Precios de comida observados en noticias (competencia)</summary><div class="np-tw"><table class="ftbl np-tabla"><thead><tr><th>Lugar</th><th>Producto</th><th>Precio</th><th>Fecha</th><th>Fuente</th></tr></thead><tbody>
     ${ALQ.PRECIOS_COMIDA.map(p => `<tr><td data-l="Lugar">${esc(p.lugar)}</td><td data-l="Producto">${esc(p.producto)}</td><td data-l="Precio">${p.antes != null ? `${bs(p.antes)} → ` : ''}<b>${bs(p.ahora)}</b></td><td data-l="Fecha">${fechaTxt(p.fecha)}</td><td data-l="Fuente"><a href="${p.url}" target="_blank" rel="noopener">${esc(p.fuente)}</a></td></tr>`).join('')}</tbody></table></div>
     <p class="note">Son precios de puestos y mercados citados en noticias, no un promedio de la zona. No se encontraron datos verificables de demanda ni del perfil de consumidores por zona. Separa el análisis: un alquiler alto no significa que puedas cobrar más por tus platos.</p></details>`;
  }

  /* ================= PASO 1 · MODALIDAD, FRECUENCIAS, UNIDADES ================= */
  function modoHTML(c) {
    const cfg = C(), m = cfg.modoInsumos === 'compra' ? 'compra' : 'receta', hayRec = (cfg.menu || []).some(p => (p.receta || []).length);
    const card = (k, t, d) => `<label class="np-modo ${m === k ? 'on' : ''}"><input type="radio" name="np-modo" data-cf="modoInsumos" value="${k}" ${m === k ? 'checked' : ''}><b>${t}</b><span>${d}</span></label>`;
    return `<div class="panel np-sec"><h3 class="np-h">${icono('box')} ¿Cómo anotas tus ingredientes?</h3>
     <div class="np-modos" role="radiogroup" aria-label="Modalidad de registro">${card('receta', 'A · Por plato', 'Escribes la receta de cada plato. Es lo más preciso.')}
     ${card('compra', 'B · Por compra', 'Anotas lo que compras y cada cuánto. No necesitas recetas.')}</div>
     ${m === 'compra' ? `<div class="np-grid">${fld('¿Cuántos platos al día vendes con lo que compras?', 'compraGeneral.platosDia', { t: 'n', suf: 'platos', step: '1' })}</div>
      ${hayRec ? `<div class="btns"><button class="btn ghost sm" data-nx="desdeRecetas">Calcular mis compras a partir de mis recetas</button></div>` : ''}
      <details class="np-como" data-pid="como-modoB" ${ab('como-modoB')}><summary>¿Cómo se calcula el costo sin recetas?</summary><div><p>Lo que gastas en ingredientes al día ÷ los platos que vendes al día = costo promedio de ingredientes por plato. Como no hay recetas, ese costo se reparte entre tus platos según su precio (supuesto del simulador).${hayRec ? ' Tus recetas se conservan: se usan si vuelves a la modalidad A.' : ''}</p></div></details>` : ''}
     <details class="np-como np-opc" data-pid="opc-compras" ${ab('opc-compras')}><summary>${icono('tag')} Opciones: frecuencia para todos y equivalencias de unidades</summary><div>
     <div class="np-grid">${fld('Frecuencia general (insumos sin frecuencia propia)', 'compra', { t: 'sel', opts: [['semanal', 'Cada semana'], ['quincenal', 'Cada 15 días'], ['mensual', 'Una vez al mes']], help: 'Los perecibles sin frecuencia propia se compran cada 2 días.' })}
     <label class="np-f"><span>Poner la misma frecuencia a todos</span><span class="np-in np-in-btn"><select id="nx-frec-todos">${NP.FRECS.filter(r => r[0] !== 'pers').map(r => `<option value="${r[0]}">${r[1]}</option>`).join('')}</select><button class="btn ghost sm" data-nx="frecTodos">Aplicar</button></span></label></div>
     ${factoresHTML()}</div></details></div>`;
  }
  function factoresHTML() {
    const cfg = C(), F = cfg.factores, T = UN.tabla(F);
    return `<details class="more np-fac"><summary>${icono('tag')} Unidades y equivalencias (puedes cambiarlas)</summary>
     <p class="note">Gramo, kilo y libra internacional son definiciones fijas. Libra comercial, arroba, quintal y cuartilla cambian según el mercado, el producto o el proveedor: aquí defines la equivalencia general y en cada insumo puedes poner la suya. La cuartilla no tiene valor por defecto: defínela si la usas.</p>
     <div class="np-tw"><table class="ftbl np-tabla"><thead><tr><th>Unidad</th><th>Equivale a</th><th>En kilos</th><th>Origen</th></tr></thead><tbody>
     ${T.map(r => `<tr><td data-l="Unidad">${esc(r.n)} (${esc(r.s)})</td><td data-l="Equivale a">${r.conf ? `<span class="np-in np-eq"><input type="number" inputmode="decimal" min="0" step="any" data-cf="factores.${r.u}.n" data-t="n" data-vacio="1" value="${r.n_ ?? ''}" aria-label="Cantidad de la equivalencia de ${esc(r.n)}"><select data-cf="factores.${r.u}.ref" aria-label="Unidad de referencia">${['', ...UN.REFS[r.u]].map(k => `<option value="${k}" ${k === (r.ref || '') ? 'selected' : ''}>${k ? UN.U[k].n : 'elige…'}</option>`).join('')}</select></span>` : r.u === 'g' ? '1 g' : r.u === 'kg' ? '1.000 g' : '453,59237 g'}</td>
       <td data-l="En kilos">${r.kg == null ? '<span class="down">sin definir</span>' : fx(r.kg, 4)}</td><td data-l="Origen">${{ definición: 'Definición', referencia: 'Referencia inicial', general: 'Tu valor', 'sin definir': 'Falta definir' }[r.origen] || r.origen}</td></tr>`).join('')}</tbody></table></div>
     <div class="btns"><button class="btn ghost sm" data-nx="facReset">Volver a las referencias iniciales</button></div>
     <p class="note">Litros, mililitros, unidades y docenas no se convierten a peso: para eso hace falta la densidad o el peso por unidad. Si la receta usa otra clase de unidad que la compra, el sistema lo bloquea.</p></details>`;
  }
  /* Campos extra de cada insumo (dentro de su tarjeta). */
  /* Texto corto de la frecuencia de compra de un insumo. */
  function compraTxt(x) {
    const f = NP.FRECS.find(r => r[0] === (x || {}).frec);
    if (f) return f[0] === 'pers' ? `cada ${q(+x.frecDias || 0, 0)} días` : f[1].toLowerCase().replace('todos los días', 'diaria').replace('cada semana', 'semanal').replace('una vez al mes', 'mensual');
    return x && x.perecible ? 'cada 2 días' : ({ semanal: 'semanal', quincenal: 'cada 15 días', mensual: 'mensual' }[C().compra] || 'semanal');
  }
  const uTxt = u => { const c = UN.codigo(u); return c ? (UN.U[c].d === 'masa' || c === 'litro' || c === 'ml' ? UN.U[c].n : UN.U[c].n) : (u || 'unidad') };
  /* Vista compacta del insumo (lo que se ve con la tarjeta cerrada): precio por unidad y frecuencia de compra. */
  function resumenInsumo(x) {
    const modo = C().modoInsumos === 'compra';
    return `<span>Precio: <b>${bs(+x.costo || 0, 2)}</b> por ${esc(uTxt(x.unidad))}</span><span>Compra: <b>${esc(compraTxt(x))}</b>${modo && +x.qCompra > 0 ? ` · ${q(x.qCompra)} ${esc(uTxt(x.unidad))}` : ''}</span>`;
  }
  /* Selector de unidad con la lista completa y ordenada (peso, volumen, unidades) más «otra». */
  function unidadSel(x, i) {
    const v = UN.valorSelector(x.unidad), propia = !v && String(x.unidad || '') !== '';
    return `<select class="np-uni" data-un="${i}" aria-label="Unidad de compra de ${esc(x.n || 'este insumo')}">${UN.GRUPOS.map(([g, l]) => `<optgroup label="${g}">${l.map(([val, n]) => `<option value="${esc(val)}" ${val === v ? 'selected' : ''}>${n}</option>`).join('')}</optgroup>`).join('')}
      <optgroup label="Otra"><option value="__otra" ${!v ? 'selected' : ''}>${propia ? esc(x.unidad) : 'Otra unidad (escríbela)'}</option></optgroup></select>`;
  }
  /* Campos principales: nombre, precio de compra con su unidad y frecuencia (y, en la modalidad B, cuánto compras). */
  function insumoPrincipal(x, i) {
    const cfg = C(), modo = cfg.modoInsumos === 'compra', v = UN.valorSelector(x.unidad), fr = x.frec || '';
    const opts = [['', `Regla general (${x.perecible ? 'cada 2 días' : compraTxt({})})`], ...NP.FRECS.map(r => [r[0], r[1]])], sug = x.origen === 'sugerido' && !x.editado;
    return `<div class="np-grid np-main">${fld('Nombre', `insumos.${i}.n`, { ph: 'Ej.: Papa' })}
     <label class="np-f" for="cf-insumos-${i}-costo"><span>Precio de compra</span><span class="np-in np-precio"><i>Bs</i><input id="cf-insumos-${i}-costo" data-cf="insumos.${i}.costo" data-t="n" type="number" inputmode="decimal" min="0" step="0.01" value="${x.costo ?? ''}"><b class="np-por">por</b>${unidadSel(x, i)}</span>${sug ? '<small>Precio ilustrativo: cámbialo por el de tu proveedor.</small>' : ''}</label>
     ${!v ? fld('Escribe la unidad', `insumos.${i}.unidad`, { max: 15, ph: 'Ej.: paquete, bolsa, lata' }) : ''}
     ${fld('¿Cada cuánto lo compras?', `insumos.${i}.frec`, { t: 'sel', opts })}${fr === 'pers' ? fld('Cada cuántos días', `insumos.${i}.frecDias`, { t: 'n', suf: 'días', step: '1' }) : ''}
     ${modo ? fld('Cantidad que compras cada vez', `insumos.${i}.qCompra`, { t: 'n', suf: esc(uTxt(x.unidad)), step: '0.01' }) : ''}</div>`;
  }
  /* Detalles técnicos (dentro de «Más detalles»): presentación, duración, equivalencia propia y precio por kg. */
  function insumoDetalles(x, i) {
    const cfg = C(), cu = UN.codigo(x.unidad), conf = cu && UN.U[cu].conf, pm = UN.precioMasa(x.costo, x.unidad, cfg.factores, x.eq), b = cu ? UN.base(cu, cfg.factores, x.eq) : null;
    return `<div class="np-grid np-extra">${fld('Se vende de a (opcional)', `insumos.${i}.present`, { t: 'n', suf: esc(uTxt(x.unidad)), step: '0.01', help: 'Si el proveedor solo vende presentaciones enteras, la compra se redondea hacia arriba.' })}
     ${x.perecible ? fld('Dura sin echarse a perder (opcional)', `insumos.${i}.vida`, { t: 'n', suf: 'días', step: '1' }) : ''}
     ${conf ? `<label class="np-f"><span>1 ${esc(UN.U[cu].n)} de este producto equivale a</span><span class="np-in np-eq"><input type="number" inputmode="decimal" min="0" step="any" data-cf="insumos.${i}.eq.${cu}.n" data-t="n" data-vacio="1" value="${(x.eq && x.eq[cu] && x.eq[cu].n) ?? ''}" placeholder="${(() => { const r = UN.tabla(cfg.factores).find(t => t.u === cu); return r && r.n_ ? q(r.n_, 3) : 'defínelo' })()}" aria-label="Equivalencia propia"><select data-cf="insumos.${i}.eq.${cu}.ref" aria-label="Unidad de referencia">${['', ...UN.REFS[cu]].map(k => `<option value="${k}" ${k === ((x.eq && x.eq[cu] && x.eq[cu].ref) || '') ? 'selected' : ''}>${k ? UN.U[k].n : 'la general'}</option>`).join('')}</select></span><small>Vacío = equivalencia general. ${b == null ? '<b class="down">Falta definirla.</b>' : `Hoy: 1 ${esc(UN.U[cu].n)} = ${q(b / 1000, 4)} kg.`}</small></label>` : ''}</div>
     ${pm ? `<p class="note np-pm">Precio equivalente: <b>${bs(pm.kg, 2)} por kg</b> · ${bs(pm.g, 4)} por g.</p>` : ''}`;
  }

  /* ================= PLAN DE COMPRAS (en vivo, paso 1) ================= */
  function planHTML(c) {
    const cfg = C(); if (!c.usados.some(Boolean)) return '';
    const P = NP.planCompras(cfg), T = P.tot, cmp = NP.comparaFrecuencias(cfg), est = (cfg.evaluacion || {}).est || {}, desdeEst = (+est.clientesDia || 0) > 0 && c.modo !== 'compra';
    const alerta = f => [f.riesgoAgota ? `<span class="down">Se agota ${f.diasAgotado} ${f.diasAgotado === 1 ? 'día' : 'días'} (faltan ${q(f.faltanteQ)} ${esc(f.unidad)})</span>` : '', f.riesgoVence ? `<span class="down">Dura ${f.vida} días y lo compras cada ${q(f.ciclo, 1)}: se puede echar a perder</span>` : '', f.sobraCompra ? '<span class="np-ries">Compras más de lo que usas: se acumula inventario</span>' : ''].filter(Boolean).join('<br>') || '✓';
    return `<div class="panel np-live np-plan"><h3 class="np-h">${icono('calendar')} Plan de compras del primer mes</h3>
     <p class="note">Vendiendo <b>${q(P.platosDia, 1)} platos al día</b> durante ${P.dias} días.</p>
     <div class="rsm np-4"><div class="t-gas"><span>Costo de lo que se consume</span><b>${bs(T.consumoBs)}</b><small>ingredientes usados en platos</small></div><div class="t-per"><span>Dinero que sale en compras</span><b>${bs(T.comprasBs)}</b><small>en el mes, además de la apertura</small></div>
      <div class="t-ing"><span>Inventario al cerrar el mes</span><b>${bs(T.invFinBs)}</b><small>empezaste con ${bs(T.inv0Bs)}</small></div><div class="t-caja"><span>Próxima compra</span><b>${bs(T.proximaBs)}</b><small>la primera del mes siguiente</small></div></div>
     <details class="np-como" data-pid="como-plan" ${ab('como-plan')}><summary>¿Cómo se calcula?</summary><div><p>Platos al día: ${c.modo === 'compra' ? 'los que abastecen tus compras' : desdeEst ? 'tus ventas estimadas (clientes × platos por cliente)' : 'la situación inicial'}. Se empieza con el inventario de apertura y, cada día de compra, se repone lo que falta hasta la compra siguiente <b>descontando lo que ya hay</b>.</p><p>Control: inventario inicial ${bs(T.inv0Bs)} + compras ${bs(T.comprasBs)} − consumo ${bs(T.consumoBs - T.faltanteBs)} = inventario final ${bs(T.invFinBs)} ${T.cuadra ? '✓' : '⚠'}. El costo de lo consumido no depende de cada cuánto compras; el dinero que sale cada día sí.</p></div></details>
     ${P.cajaAlcanzaDia1 ? '' : `<div class="np-msg err"><b>La caja inicial no alcanza para las compras del primer día</b><p>Faltan ${bs(P.faltanCaja)}. Compra con más frecuencia y en menor cantidad, o aumenta tu capital.</p></div>`}
     <details class="more np-plan-d" data-pid="plan-insumos" ${ab('plan-insumos')}><summary>Ver el plan por insumo: cuándo y cuánto comprar</summary><div class="np-tw"><table class="ftbl np-tabla np-plan-t"><thead><tr><th>Insumo</th><th>Frecuencia</th><th>Consumo</th><th>Compras del mes</th><th>Próxima compra</th><th>Al cerrar el mes</th><th>Alertas</th></tr></thead><tbody>
     ${P.filas.map(f => `<tr><td data-l="Insumo"><b>${esc(f.n)}</b>${f.proveedor ? `<small>${esc(f.proveedor)}</small>` : ''}</td><td data-l="Frecuencia">${esc(f.frecTexto)}</td>
       <td data-l="Consumo">${q(f.consumoDia, 3)} ${esc(f.unidad)}/día<small>${q(f.consumoQ)} ${esc(f.unidad)} al mes = ${bs(f.consumoBs, 2)}</small></td>
       <td data-l="Compras del mes">${f.compras.length} ${f.compras.length === 1 ? 'vez' : 'veces'} · ${q(f.comprasQ)} ${esc(f.unidad)}<small>${bs(f.comprasBs, 2)}${f.compras[0] ? ` · 1.ª: ${fecha(f.compras[0].fecha)}, ${q(f.compras[0].q)} ${esc(f.unidad)}` : ' · alcanza el inventario de apertura'}</small></td>
       <td data-l="Próxima compra">${fecha(f.proxima.fecha)}<small>${q(f.proxima.q)} ${esc(f.unidad)} · ${bs(f.proxima.bs, 2)}</small></td>
       <td data-l="Al cerrar el mes">${q(f.stockFin)} ${esc(f.unidad)}<small>${bs(f.valorFin, 2)}</small></td><td data-l="Alertas">${alerta(f)}</td></tr>`).join('')}</tbody></table></div></details>
     ${P.filas.some(f => f.riesgoAgota || f.riesgoVence) ? `<p class="np-msg av"><b>${icono('warn')} Revisa las alertas del plan</b> (${P.filas.filter(f => f.riesgoAgota || f.riesgoVence).map(f => esc(f.n)).join(', ')}).</p>` : ''}
     <details class="more" data-pid="plan-poco" ${ab('plan-poco')}><summary>${icono('wallet')} ¿Tienes poco capital? Mira cada cuánto conviene comprar</summary>
     <div class="np-tw"><table class="ftbl np-tabla"><thead><tr><th>Si compras todo</th><th>Sale el primer día</th><th>Inventario máximo</th><th>Compras del mes</th><th>Costo de lo consumido</th></tr></thead><tbody>
     ${cmp.map(r => `<tr><td data-l="Frecuencia">${esc(r.n)}</td><td data-l="Primer día">${bs(r.dia1Bs)}</td><td data-l="Inventario máximo">${bs(r.maxInvBs)}</td><td data-l="Compras del mes">${bs(r.comprasBs)}</td><td data-l="Costo consumido">${bs(r.consumoBs)}</td></tr>`).join('')}</tbody></table></div>
     <p class="note">Comprar a diario pide menos dinero de golpe e inmoviliza menos inventario; el costo de lo consumido es el mismo. Si tu proveedor te da mejor precio por comprar más, cambia ese precio en el insumo: así la diferencia sale de un dato real y no de un supuesto. La caja al empezar es ${bs(c.caja0, 2)} (después de la compra de apertura de ${bs(c.invCosto, 2)}).</p></details></div>`;
  }

  /* ================= PASO 2 · unidad de la receta ================= */
  function unidadReceta(i, j, r, ins) {
    if (!ins) return '';
    const cfg = C(), opts = UN.compatibles(ins.unidad), u = r.u || ins.unidad;
    if (opts.length < 2) return `<i>${esc(ins.unidad)}</i>`;
    return `<select class="np-ur" data-cf="menu.${i}.receta.${j}.u" aria-label="Unidad de la receta">${opts.map(k => `<option value="${k}" ${UN.codigo(u) === k || u === k ? 'selected' : ''}>${esc(UN.U[k] ? UN.U[k].s : k)}</option>`).join('')}</select>`;
  }

  /* ================= acciones ================= */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-nx]'); if (!t || !ui.crear) return; const a = t.dataset.nx, cfg = C();
    if (a === 'usarAlq') { cfg.gastos.alquiler = +t.dataset.v; toast(`<b>Alquiler actualizado</b>${bs(+t.dataset.v)} al mes en «Personal y gastos». Puedes cambiarlo allí.`) }
    else if (a === 'usarIngreso') { cfg.presupuesto.local = +t.dataset.v; toast(`<b>Inversión inicial actualizada</b>Garantía y comisión del local: ${bs(+t.dataset.v)} (paso «Capital»).`) }
    else if (a === 'frecTodos') { const v = (document.getElementById('nx-frec-todos') || {}).value; if (!v) return; cfg.insumos.forEach(x => { x.frec = v }); toast(`<b>Frecuencia aplicada</b>${esc(NP.FRECS.find(r => r[0] === v)[1])} para todos los insumos.`) }
    else if (a === 'facReset') { cfg.factores = UN.factores(null) }
    else if (a === 'desdeRecetas') {
      const k = JSON.parse(JSON.stringify(cfg)); k.modoInsumos = 'receta'; const c = NP.calcular(k), est = (cfg.evaluacion || {}).est || {};
      const pd = +((cfg.compraGeneral || {}).platosDia) || ((+est.clientesDia || 0) * (+est.platosCliente || 1)) || c.platosDia;
      cfg.compraGeneral = { ...(cfg.compraGeneral || {}), platosDia: Math.round(pd * 10) / 10 };
      cfg.insumos.forEach((x, i) => { if (c.usados[i]) x.qCompra = Math.round(c.need[i] * pd * NP.ciclo(x, cfg) * 1000) / 1000 });
      toast('<b>Compras calculadas con tus recetas</b>Cantidad por compra = consumo por plato × platos al día × días entre compras.');
    } else return;
    NPU.guardarBorradorYa(); const y = window.scrollY; render(); window.scrollTo(0, y);
  });
  // Selector de unidad: guarda el texto de la unidad; «Otra» deja escribir una unidad propia.
  document.addEventListener('change', e => {
    const t = e.target; if (!ui.crear || !t.dataset || t.dataset.un === undefined) return; const x = C().insumos[+t.dataset.un]; if (!x) return;
    const viejo = x.unidad, cfg = C();
    if (t.value === '__otra') { if (UN.codigo(x.unidad)) x.unidad = '' } else x.unidad = t.value;
    // Cambiar la unidad de compra no debe cambiar el significado de lo ya anotado: las recetas sin unidad propia quedan en la
    // unidad anterior, y existencias, compra y precio se convierten si las unidades son de la misma clase.
    if (viejo && x.unidad && UN.limpia(viejo) !== UN.limpia(x.unidad)) {
      (cfg.menu || []).forEach(m => (m.receta || []).forEach(r => { if (r.ins === x.id && !r.u) r.u = UN.codigo(viejo) || viejo }));
      const fr = UN.factor(viejo, x.unidad, cfg.factores, x.eq);
      if (fr.ok && fr.f > 0) { const r3 = v => Math.round(v * 10000) / 10000; ['cantidad', 'qCompra', 'present'].forEach(k => { if (+x[k] > 0) x[k] = r3(+x[k] * fr.f) }); if (+x.costo > 0) x.costo = r3(+x.costo / fr.f); toast(`<b>Unidad cambiada</b>Convertimos precio y cantidades de ${esc(viejo)} a ${esc(x.unidad)}. Revisa el precio de tu proveedor.`) }
    }
    if (x.origen === 'sugerido') x.editado = true; NPU.guardarBorradorYa(); const y = window.scrollY; render(); window.scrollTo(0, y);
  });
  // La zona y el barrio elegidos describen la ubicación en la partida (texto de identidad.zona).
  function syncZona() { const cfg = C(), u = cfg.ubicacion; if (!u) return; const z = ALQ.ZONAS[u.zona]; cfg.identidad.zona = [u.barrio, z ? z.n.replace(/ \(.*\)$/, '') : '', u.precisa].filter(Boolean).join(', ').slice(0, 60) || cfg.identidad.zona }
  document.addEventListener('input', e => { const d = e.target.dataset; if (ui.crear && d && d.cf && /^ubicacion\.(barrio|precisa)/.test(d.cf)) syncZona() });
  // Campos de texto o número que cambian otras partes de la pantalla (unidad, superficie, equivalencias…): los totales en vivo
  // se actualizan al escribir; la pantalla completa se repinta cuando el usuario sale de los campos (no al pasar de un campo
  // a otro, para no quitarle el foco mientras completa la tarjeta).
  let pendiente = false;
  document.addEventListener('change', e => {
    const d = e.target.dataset; if (!ui.crear || !d || !d.cf || e.target.tagName === 'SELECT' || e.target.type === 'radio' || e.target.type === 'checkbox') return;
    if (/^(ubicacion\.|factores\.|compraGeneral\.|insumos\.\d+\.(eq|unidad|present|vida|frecDias|qCompra)|evaluacion\.est\.(inicioDia|mesesArranque|crec|crecFunc|manual|registros|clientesDia|platosCliente|diasMes))/.test(d.cf) && ui.crear.paso === 9) pendiente = true;
    else if (/^(ubicacion\.|factores\.|compraGeneral\.|insumos\.\d+\.(eq|unidad|present|vida|frecDias|qCompra))/.test(d.cf)) pendiente = true;
  });
  document.addEventListener('focusout', e => {
    if (!pendiente || !ui.crear) return; const r = e.relatedTarget;
    if (r && /^(INPUT|SELECT|TEXTAREA)$/.test(r.tagName)) return;
    clearTimeout(tRep); tRep = setTimeout(repintar, 300); // margen para que un toque sobre un botón llegue a su destino antes de repintar
  });
  let tRep = null;
  function repintar() { if (!pendiente || !ui.crear) return; const a = document.activeElement; if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.dataset && a.dataset.cf) return; pendiente = false; const y = window.scrollY; NPU.guardarBorradorYa(); render(); window.scrollTo(0, y) }
  document.addEventListener('click', () => { if (pendiente) { clearTimeout(tRep); tRep = setTimeout(repintar, 0) } });

  window.NPX = { ubicacionHTML, modoHTML, insumoPrincipal, insumoDetalles, resumenInsumo, compraTxt, unidadSel, planHTML, unidadReceta, factoresHTML };
})();
