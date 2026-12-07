/* Interfaz de «Crea tu propio negocio»: asistente por pasos, tarjetas de la pantalla de inicio, ajustes del mes,
   panel «Menú e insumos» y guardado en el navegador para quien juega sin cuenta.
   Script clásico: usa las funciones globales de index.html (render, esc, money, nf, pct, toast, persist, ...) en el momento
   del clic, y la lógica de NP (negocio-propio.js). No hace cálculos financieros: los toma de NP.calcular y del motor. */
(function () {
  const LS_BORRADOR = 'sn-propio-borrador', LS_PARTIDA = 'sn-propio-partida';
  /* Pasos del asistente. El número de cada paso es su identificador interno (los errores de NP.calcular lo usan);
     ORDEN es el recorrido que ve el emprendedor (V5.3.2): las ventas se piden antes de los gastos para poder mostrar el
     resultado durante el recorrido; «Situación inicial» (5) es una opción de la simulación de 12 meses y se elige al crearla;
     «Revisión» (6) se reemplazó por el resultado («¿Te conviene?»), que usa las mismas cifras de la evaluación. */
  const PASOS = [
    ['Tu negocio', 'building', 'Qué tipo de comida vendes, cómo se llama y dónde estará.'],
    ['Ingredientes', 'box', 'Qué compras, a qué precio y cada cuánto.'],
    ['Menú y precios', 'plate', 'Tus platos, a cuánto los vendes y qué lleva cada uno.'],
    ['Personal y gastos', 'users', 'Quién trabaja y cuánto pagas cada mes (alquiler, luz, gas…).'],
    ['Dinero para empezar', 'wallet', 'Cuánto dinero tienes y en qué lo vas a invertir.'],
    ['Situación inicial', 'compass', 'En qué momento está tu negocio al empezar la simulación.'],
    ['Revisión', 'check', 'Revisa todo antes de crear tu negocio.'],
    ['¿Te conviene?', 'coin', 'Si tu negocio gana dinero, si te alcanza el efectivo y qué mejorar.'],
    ['Trámites', 'receipt', 'Los trámites que necesitas para abrir legalmente.'],
    ['Tus ventas', 'users', '¿Cuántos clientes esperas atender? Es el dato que más cambia el resultado.']];
  const ORDEN = [0, 1, 2, 9, 3, 4, 7, 8];
  const posDe = p => { const i = ORDEN.indexOf(p); return i >= 0 ? i : p === 5 || p === 6 ? ORDEN.indexOf(7) : 0 };
  const pasoVisible = p => (p === 5 || p === 6 ? 7 : p); // errores de pasos que ya no se muestran: se ven en el resultado
  const EMBLEMAS = { plato: '🥘', burger: '🍔', pizza: '🍕', cafe: '☕', olla: '🍲', saltena: '🥟', taco: '🌮', ensalada: '🥗', pollo: '🍗', helado: '🍨' };
  const COLORES = { turquesa: '#0A7894', coral: '#E0533F', amarillo: '#C98A00', celeste: '#246FB8', verde: '#1F8551', morado: '#7B4FB8' };
  const UNIDADES = ['unidad', 'kg', 'g', 'libra', 'libra comercial', 'arroba', 'cuartilla', 'quintal', 'litro', 'ml', 'docena', 'paquete', 'bolsa', 'lata', 'botella'];
  const CATEGORIAS = ['Plato principal', 'Acompañamiento', 'Bebida', 'Postre', 'Entrada', 'Desayuno', 'Combo', 'Snack'];
  const disponible = k => k === 'comida' || k === 'propio';
  const ls = { get(k) { try { return localStorage.getItem(k) } catch (e) { return null } }, set(k, v) { try { localStorage.setItem(k, v) } catch (e) { } }, del(k) { try { localStorage.removeItem(k) } catch (e) { } } };
  const fijo = (x, d) => new Intl.NumberFormat('es-BO', { minimumFractionDigits: d, maximumFractionDigits: d }).format(x);
  const bs = (x, d = 0) => 'Bs ' + fijo(x, d); // el asistente trabaja siempre en bolivianos; con decimales fijos (Bs 1,20)
  const icono = n => (typeof ico === 'function' ? ico(n) : '');

  /* ---------- pantalla de inicio: modalidades ---------- */
  function picksHTML() {
    const card = (k, extra = '') => { const x = BIZ[k]; return `<div class="pick t-${k} soon" data-k="${k}" aria-disabled="true" role="group" aria-label="${x.name}: próximamente">${IL.svg(k, { nivel: 0 }, { clase: 'scene' })}<span class="cinta" aria-hidden="true">PRÓXIMAMENTE</span><div><b>${x.name}</b><span>${x.desc}</span><em class="prox">${icono('hourglass')} Disponible pronto</em></div>${extra}</div>` };
    return `<div class="picks picks5">
     <button class="pick t-propio destacada np-pick-1" data-np="abrir" aria-label="Crea tu propio negocio: descubre si te conviene abrir tu negocio de comida">${artePropio()}<div><span class="tag-p nuevo">¿Quieres abrir un negocio?</span><b>Crea tu propio negocio</b><span>Descubre cuánto necesitas invertir, cuánto podrías ganar y qué trámites necesitas.</span><em>Empezar</em></div></button>
     <button class="pick t-comida destacada" data-act="negocio" data-k="comida" aria-label="Comida rápida: ${BIZ.comida.desc}">${IL.svg('comida', { nivel: 0 }, { clase: 'scene' })}<div><span class="tag-p">Juego de práctica</span><b>${BIZ.comida.name}</b><span>${BIZ.comida.desc}</span><em>Entrar</em></div></button>
     ${card('delivery')}${card('ecommerce')}</div>`
  }
  function artePropio(e = '🥘', color = '#E0533F', nombre = 'TU MARCA') {
    return `<svg class="scene" viewBox="0 0 320 180" role="img" aria-label="Ilustración de un local de comida con tu marca" data-biz="propio"><rect width="320" height="180" fill="var(--sky)"/><circle cx="44" cy="34" r="16" fill="var(--sun)"/>
     <rect y="140" width="320" height="40" fill="var(--ground)"/><rect x="70" y="58" width="180" height="92" rx="6" fill="#FFF8EE" stroke="#2C3E50" stroke-width="2"/>
     <path d="M62 62 L258 62 L246 40 L74 40 Z" fill="${color}"/><path d="M74 62v8M98 62v8M122 62v8M146 62v8M170 62v8M194 62v8M218 62v8M242 62v8" stroke="#fff" stroke-width="10" opacity=".55"/>
     <rect x="96" y="76" width="128" height="24" rx="5" fill="${color}"/>${(() => { const n = String(nombre).slice(0, 22).toUpperCase(); return `<text x="160" y="93" text-anchor="middle" font-size="${Math.min(13, Math.max(8, 190 / Math.max(1, n.length)))}" font-weight="700" fill="#fff" style="font-family:var(--display)">${esc(n)}</text>` })()}
     <rect x="88" y="108" width="48" height="42" rx="3" fill="#BDE3F2" stroke="#2C3E50"/><rect x="184" y="108" width="40" height="42" rx="3" fill="#7A5A3A"/><circle cx="218" cy="130" r="2" fill="#fff"/>
     <text x="112" y="138" text-anchor="middle" font-size="22">${e}</text><circle cx="270" cy="146" r="7" fill="#2C3E50"/><rect x="263" y="152" width="14" height="18" rx="4" fill="#4FB3E8"/><circle cx="46" cy="146" r="7" fill="#2C3E50"/><rect x="39" y="152" width="14" height="18" rx="4" fill="#FF9F43"/></svg>`
  }
  function localCard() {
    if (ACC.me || s || ui.crear) return ''; const raw = ls.get(LS_PARTIDA); if (!raw) return ''; let o; try { o = JSON.parse(raw) } catch (e) { return '' }
    return `<div class="card np-cont"><div class="banner b-blue"><span class="big">${EMBLEMAS[(o.cfg && o.cfg.identidad || {}).emblema] || '🥘'}</span><div><span class="hud-k">Tu negocio propio (guardado en este navegador)</span><h3>${esc(o.name)} · mes ${o.month} de 12</h3></div></div>
     <div class="btns"><button class="btn" data-np="continuarLocal">Continuar la partida</button><button class="btn ghost" data-np="borrarLocal">Descartar</button></div></div>`
  }

  /* ---------- asistente ---------- */
  function abrir() {
    let cfg = null; const b = ls.get(LS_BORRADOR); if (b) { try { cfg = JSON.parse(b) } catch (e) { } }
    ui.crear = { paso: 0, max: 0, cfg: cfg && cfg.v === 1 ? cfg : NP.ejemplo(), intento: {}, borrador: !!(cfg && cfg.v === 1), elegir: true }; ui.info = false; ui.tab = 'inicio'; ACC.view = 'app'; render(); window.scrollTo(0, 0)
  }
  const C = () => ui.crear.cfg;
  function getP(o, path) { return path.split('.').reduce((a, k) => a == null ? a : a[k], o) }
  function setP(o, path, v) { if (/^factores\./.test(path) && !o.factores) o.factores = UN.factores(null); const ks = path.split('.'), last = ks.pop(), t = ks.reduce((a, k) => (a[k] == null ? (a[k] = {}) : a[k]), o); t[last] = v }
  let tGuardar = null; const guardarBorrador = () => { clearTimeout(tGuardar); tGuardar = setTimeout(() => { if (ui.crear) ls.set(LS_BORRADOR, JSON.stringify(C())) }, 300) };

  const fld = (l, path, o = {}) => {
    const v = getP(C(), path), id = 'cf-' + path.replace(/\./g, '-'), help = o.help ? `<small>${o.help}</small>` : '';
    if (o.t === 'sel') return `<label class="np-f ${o.cls || ''}" for="${id}"><span>${l}</span><select id="${id}" data-cf="${path}">${o.opts.map(([k, n]) => `<option value="${k}" ${String(v) === String(k) ? 'selected' : ''}>${n}</option>`).join('')}</select>${help}</label>`;
    if (o.t === 'area') return `<label class="np-f ${o.cls || ''}" for="${id}"><span>${l}</span><textarea id="${id}" data-cf="${path}" maxlength="${o.max || 200}" rows="2" placeholder="${o.ph || ''}">${esc(v || '')}</textarea>${help}</label>`;
    if (o.t === 'chk') return `<label class="np-chk ${o.cls || ''}" for="${id}"><input id="${id}" type="checkbox" data-cf="${path}" ${v ? 'checked' : ''}><span>${l}</span></label>`;
    const n = o.t === 'n';
    return `<label class="np-f ${o.cls || ''}" for="${id}"><span>${l}</span><span class="np-in">${o.pre ? `<i>${o.pre}</i>` : ''}<input id="${id}" data-cf="${path}" ${n ? `data-t="n" type="number" inputmode="decimal" min="${o.min ?? 0}" step="${o.step || 'any'}"` : `type="text" maxlength="${o.max || 40}"`} ${o.list ? `list="${o.list}"` : ''} ${o.nulo ? 'data-vacio="1"' : ''} value="${esc(v ?? '')}" placeholder="${o.ph || ''}">${o.suf ? `<i>${o.suf}</i>` : ''}</span>${help}</label>`
  };
  const errsHTML = (c, paso, forzar) => {
    const E = c.errores.filter(x => pasoVisible(x.paso) === paso), A = c.avisos.filter(x => pasoVisible(x.paso) === paso);
    return (E.length && (forzar || ui.crear.intento[paso] || (paso === 7 && ui.crear.intento[6])) ? `<div class="np-msg err" role="alert"><b>${icono('warn')} Corrige esto para continuar</b><ul>${E.map(x => `<li>${x.t}</li>`).join('')}</ul></div>` : '') +
      (A.length ? `<div class="np-msg av"><b>Ten en cuenta</b><ul>${A.map(x => `<li>${x.t}</li>`).join('')}</ul></div>` : '')
  };

  function html() {
    const W = ui.crear; if (W.elegir) return inicioHTML();
    const c = NP.calcular(C()), p = W.paso, P = PASOS[p], pos = posDe(p), N = ORDEN.length;
    const pasos = `<ol class="np-pasos" aria-label="Pasos para crear tu negocio">${ORDEN.map((k, i) => `<li class="${i === pos ? 'on' : i <= W.max ? 'ok' : ''}"><button data-np="ir" data-k="${k}" ${i > W.max ? 'disabled' : ''} aria-current="${i === pos ? 'step' : 'false'}"><i>${i < pos || (i <= W.max && i !== pos) ? icono('check') : i + 1}</i><span>${PASOS[k][0]}</span></button></li>`).join('')}</ol>`;
    const cuerpo = { 0: pIdentidad, 1: pInsumos, 2: pMenu, 3: pPersonal, 4: pCapital, 5: pSituacion, 6: pRevision, 7: () => EVU.paso(C()), 8: () => EVU.pasoGuia(C()), 9: () => EVU.pasoVentas(C()) }[p](c);
    const ev = p === 7 || p === 8 ? EVA.evaluar(C()) : null, listo = c.ok && ev && ev.ok, viable = listo && ev.clase === 'viable';
    const crear = `<button class="btn ghost" data-np="crear" ${listo ? '' : 'aria-disabled="true"'}>${icono('play')} Practicar 12 meses</button>`;
    const der = p === 4 ? '<button class="btn" data-np="sig">Ver si me conviene →</button>' : p === 7 ? `<span class="np-nav-d">${crear}<button class="btn ${viable ? '' : 'ghost'}" data-np="sig">${viable ? 'Ver trámites para abrirlo →' : 'Ver trámites (informativo) →'}</button></span>` : p === 8 ? crear : '<button class="btn" data-np="sig">Siguiente →</button>';
    return `<div class="stage crea"><div class="crea-h"><div class="np-paso-top"><span class="eyebrow">Paso ${pos + 1} de ${N}</span>${W.ejemplo ? `<span class="np-ej">Ejemplo con datos ilustrativos · <button class="link" data-np="propioDesdeEjemplo">Empezar con mi negocio</button></span>` : ''}</div>
      <h2>${icono(P[1])} ${P[0]}</h2><p class="sub">${P[2]}</p>
      <div class="np-barra" role="progressbar" aria-valuemin="1" aria-valuemax="${N}" aria-valuenow="${pos + 1}" aria-label="Avance"><i style="width:${(pos + 1) / N * 100}%"></i></div></div>
     ${pasos}<div id="np-marc">${p !== 7 && p !== 8 ? marcadorHTML() : ''}</div>${cuerpo}<div id="np-msgs">${errsHTML(c, p)}</div>
     <div class="np-nav"><button class="btn ghost" data-np="${pos ? 'atras' : 'salir'}">${pos ? '← Atrás' : 'Salir'}</button>${der}</div></div>`
  }
  /* Marcador en vivo (V5.3.2): desde que hay datos suficientes, cada paso muestra la ganancia estimada, la inversión y la
     conclusión de la evaluación. Las cifras son las de EVA (no hay un segundo cálculo). */
  function marcadorHTML() {
    let ev; try { ev = EVA.evaluar(C()) } catch (e) { return '' }
    if (!ev || !ev.ok) return '';
    const V = EVU.veredicto(ev), g = ev.esp.normal.ganancia;
    return `<button class="np-marc ${V.cls}" data-np="ir" data-k="7" aria-label="Ver el resultado completo"><span class="np-marc-i"><small>Ganarías al mes</small><b class="${g < 0 ? 'down' : 'up'}">${(g < 0 ? '−' : '') + bs(Math.abs(g))}</b></span><span class="np-marc-i"><small>Inversión</small><b>${bs(ev.inversion)}</b></span><span class="np-marc-v">${V.t}</span></button>`;
  }
  /* Pantalla de inicio del asistente: elegir entre empezar con mi negocio o ver un ejemplo. */
  function inicioHTML() {
    const hay = ui.crear.borrador;
    return `<div class="stage crea np-start"><div class="np-start-h"><span class="eyebrow">Crea tu propio negocio</span><h2>¿Te conviene abrir tu negocio de comida?</h2>
      <p class="sub">Responde unas preguntas sobre tu idea y en unos minutos sabrás:</p>
      <ul class="np-start-l"><li>${icono('wallet')}<span><b>Cuánto necesitas invertir</b> para abrir</span></li><li>${icono('coin')}<span><b>Cuánto podrías ganar</b> cada mes</span></li><li>${icono('shield')}<span><b>Qué riesgos tienes</b> y qué hacer para mejorar</span></li><li>${icono('receipt')}<span><b>Qué trámites</b> necesitas para abrir</span></li></ul></div>
      <div class="np-start-o">${hay ? `<button class="np-start-b prim" data-np="seguirBorrador"><b>Seguir con mi negocio</b><span>Recuperamos lo que dejaste a medias en este navegador.</span></button>` : ''}
       <button class="np-start-b ${hay ? '' : 'prim'}" data-np="blanco"><b>Empezar con mi negocio</b><span>Eliges tu tipo de comida y te sugerimos ingredientes y platos para que no empieces de cero.</span></button>
       <button class="np-start-b" data-np="ejemplo"><b>Ver un ejemplo primero</b><span>Una hamburguesería con datos ilustrativos, para ver cómo funciona.</span></button></div>
      <p class="note">No necesitas saber contabilidad: te explicamos cada dato. Puedes volver atrás cuando quieras.</p>
      <div class="np-nav"><button class="btn ghost" data-np="salir">Salir</button></div></div>`;
  }

  /* Etiqueta que distingue las sugerencias (valores ilustrativos) de lo que el usuario creó o modificó. */
  const origenTag = x => x.origen === 'sugerido' ? (x.editado ? '<span class="np-tag sug ed">Sugerencia editada</span>' : '<span class="np-tag sug">Sugerencia</span>') : '<span class="np-tag tuyo">Tuyo</span>';
  const nombreTipo = t => (NP.TIPOS[t] || NP.TIPOS.otro).n;
  function avisoTipo() {
    const a = ui.crear.avisoTipo; if (!a) return '';
    const t = nombreTipo(a.tipo), partes = [];
    if (a.cargar) return `<div class="np-msg av" role="status"><b>${esc(t)}</b><p>Empezaste en blanco. Hay ${a.nIns} insumos y ${a.nPl} platos sugeridos para este tipo de negocio.</p><div class="btns"><button class="btn sm" data-np="cargarSug">Cargar las sugerencias</button><button class="btn ghost sm" data-np="cerrarAviso">Seguir en blanco</button></div></div>`;
    partes.push(a.nIns || a.nPl ? `Cargamos ${a.nIns} insumos y ${a.nPl} platos sugeridos para ${esc(t)}.` : `${esc(t)} no tiene sugerencias: arma tu lista desde cero.`);
    if (a.quitadosIns || a.quitadosPl) partes.push(`Quitamos ${a.quitadosIns} insumos y ${a.quitadosPl} platos sugeridos del tipo anterior que no habías cambiado.`);
    if (a.conservadosIns || a.conservadosPl) partes.push(`Conservamos ${a.conservadosIns} insumos y ${a.conservadosPl} platos tuyos o modificados${a.repartido ? ' y repartimos la participación del menú en partes iguales' : ''}.`);
    return `<div class="np-msg bien" role="status"><b>${icono('check')} Cambiaste a ${esc(t)}</b><p>${partes.join(' ')}</p><div class="btns"><button class="btn ghost sm" data-np="deshacerTipo">Deshacer el cambio</button><button class="btn ghost sm" data-np="cerrarAviso">Entendido</button></div></div>`
  }
  function pIdentidad(c) {
    const cfg = C(), id = cfg.identidad, ab = (ui.crear.abiertos || {})['marca'] ? 'open' : '';
    return `<div class="panel np-sec"><div class="np-grid">${fld('¿Qué tipo de comida venderás?', 'identidad.tipo', { t: 'sel', opts: Object.entries(NP.TIPOS).map(([k, x]) => [k, x.n]), help: 'Según tu elección te sugerimos ingredientes y platos para empezar. Lo que tú cambies se conserva.' })}
     ${fld('Nombre de tu negocio', 'identidad.empresa', { max: 28, ph: 'Ej.: Sabor Cruceño' })}</div>
     <div id="np-aviso-tipo">${avisoTipo()}</div>
     <details class="np-como" data-pid="marca" ${ab}><summary>Opcional: tu nombre, descripción y logo</summary><div>
     <div class="np-grid">${fld('Tu nombre', 'identidad.dueno', { max: 28, ph: 'Tu nombre' })}${fld('Descripción', 'identidad.descripcion', { t: 'area', cls: 'full', max: 160, ph: 'Qué vendes y qué te hace diferente' })}</div>
     <div class="np-chips" role="radiogroup" aria-label="Emblema">${Object.entries(EMBLEMAS).map(([k, e]) => `<label class="np-chip"><input type="radio" name="np-emb" data-cf="identidad.emblema" value="${k}" ${id.emblema === k ? 'checked' : ''}><span>${e}</span></label>`).join('')}</div>
     <div class="np-chips" role="radiogroup" aria-label="Color">${Object.entries(COLORES).map(([k, c]) => `<label class="np-chip col"><input type="radio" name="np-col" data-cf="identidad.color" value="${k}" ${id.color === k ? 'checked' : ''}><span style="background:${c}" title="${k}"></span></label>`).join('')}</div>
     <div class="np-prev">${artePropio(EMBLEMAS[id.emblema] || '🥘', COLORES[id.color] || COLORES.coral, id.empresa || 'TU MARCA')}</div></div></details></div>
     ${NPX.ubicacionHTML(c)}`
  }

  function pInsumos(c) {
    const cfg = C(), tipo = cfg.identidad.tipo, haySug = (NP.SUGERENCIAS[tipo] || {}).ins && NP.SUGERENCIAS[tipo].ins.length, usos = id => cfg.menu.filter(p => (p.receta || []).some(r => r.ins === id)).map(p => p.n || 'un plato');
    const faltanSug = haySug ? NP.SUGERENCIAS[tipo].ins.filter(([k]) => !NP.buscarInsumo(cfg, k)).length : 0;
    return `<div class="panel np-sec"><p class="note">${haySug ? `Insumos sugeridos para <b>${esc(nombreTipo(tipo))}</b>. Las cantidades y los precios son <b>valores ilustrativos</b>, no precios de mercado verificados: cámbialos por los de tus proveedores.` : 'Arma tu lista de insumos desde cero.'}</p>
     ${faltanSug ? `<div class="btns"><button class="btn ghost sm" data-np="cargarSug">+ Agregar ${faltanSug} insumos sugeridos para ${esc(nombreTipo(tipo))}</button></div>` : ''}</div>
     ${NPX.modoHTML(c)}
     ${cfg.insumos.map((x, i) => { const u = usos(x.id), ab = (ui.crear.abiertos || {})[x.id] || ui.crear.borrarIns === x.id || cfg.insumos.length <= 3 || !x.n; return `<details class="panel np-item ${x.origen === 'sugerido' && !x.editado ? 'np-sug' : ''}" ${ab ? 'open' : ''} data-pid="${x.id}"><summary class="np-item-h"><b>${icono('box')} ${esc(x.n || 'Insumo ' + (i + 1))} ${origenTag(x)}</b><span class="np-sum" data-live="i${i}">${resumenInsumo(x)}</span></summary>
       ${ui.crear.borrarIns === x.id ? `<div class="np-msg err" role="alert"><b>«${esc(x.n)}» se usa en ${u.length} ${u.length === 1 ? 'plato' : 'platos'}: ${u.map(esc).join(', ')}.</b><p>Si lo eliminas, se quita de esas recetas y su costo baja. Revisa luego esos platos.</p><div class="btns"><button class="btn sm" data-np="delInsSi" data-k="${i}">Eliminar y quitar de las recetas</button><button class="btn ghost sm" data-np="delInsNo">Cancelar</button></div></div>` : ''}
       ${NPX.insumoPrincipal(x, i)}
       <details class="np-mas" data-pid="mas-${x.id}" ${(ui.crear.abiertos || {})['mas-' + x.id] ? 'open' : ''}><summary>Más detalles <small>existencias, proveedor y conversiones</small></summary><div class="np-mas-b">
       <div class="np-grid">${fld('Existencias (lo que ya tienes o compras para abrir)', `insumos.${i}.cantidad`, { t: 'n', suf: esc(x.unidad || ''), step: '0.01' })}
       ${fld('Proveedor (opcional)', `insumos.${i}.proveedor`, { max: 40, ph: 'Ej.: Mercado Abasto' })}${fld('Se echa a perder si sobra (perecible)', `insumos.${i}.perecible`, { t: 'chk' })}</div>
       ${NPX.insumoDetalles(x, i)}
       <p class="note np-usos">${u.length ? `Se usa en: ${u.map(esc).join(', ')}.` : 'Todavía no se usa en ningún plato.'}</p>
       <div class="btns"><button class="btn ghost sm np-del" data-np="delIns" data-k="${i}" aria-label="Eliminar ${esc(x.n || 'insumo')}">Eliminar insumo</button></div></div></details></details>` }).join('')}
     <button class="btn ghost np-add" data-np="addIns">+ Agregar un insumo propio</button>
     <div id="np-live">${liveInsumos(c)}</div>`
  }
  const resumenInsumo = x => NPX.resumenInsumo(x);
  function liveInsumos(c) {
    const lim = c.limita, iL = lim ? c.ins.findIndex(x => x.id === lim.id) : -1, sobra = Math.max(0, c.invPedido - c.invCosto);
    return `<div class="panel np-live"><h3 class="np-h">${icono('box')} Tu inventario para abrir</h3><div class="rsm rsm3 np-inv">
     <div class="t-gas"><span>Valor de lo que anotaste</span><b>${bs(c.invPedido, 2)}</b><small>${c.ins.length} ${c.ins.length === 1 ? 'insumo' : 'insumos'} · Σ cantidad × precio</small></div>
     <div class="t-caja"><span>Platos completos que alcanzas a preparar</span><b>${nf(c.porciones)}</b><small>${lim ? `Se agota primero: ${esc(lim.n)} (${nf(lim.cantidad, 2)} ${esc(lim.unidad)}; cada plato usa en promedio ${nf(c.need[iL], 3)} ${esc(lim.unidad)})` : (c.modo === 'compra' ? 'Anota cuánto compras de cada insumo y cuántos platos al día abastece.' : 'Define tus recetas en el paso Menú para calcularlo.')}</small></div>
     <div class="t-ing"><span>Lo que realmente se compra</span><b>${bs(c.invCosto, 2)}</b><small>${sobra > .005 ? `Es ${bs(sobra, 2)} menos: los ingredientes que sobran y no alcanzan para completar otro plato no se compran; ese dinero queda en caja.` : 'Coincide con lo que anotaste: no sobra ningún ingrediente.'}</small></div></div>
     <details class="np-como" data-pid="como-inv" ${(ui.crear.abiertos || {})['como-inv'] ? 'open' : ''}><summary>¿Qué significan estas cifras?</summary><div><p><b>Valor de lo que anotaste:</b> existencias × precio de compra de todos tus insumos.</p><p><b>Platos completos:</b> cuántos platos alcanzas a preparar; manda el insumo que se acaba primero.</p><p><b>Lo que realmente se compra:</b> solo los ingredientes de esos platos completos; lo demás queda en caja.</p></div></details></div>${NPX.planHTML(c)}`
  }

  function pMenu(c) {
    const cfg = C(), tipo = cfg.identidad.tipo, opts = cfg.insumos.map(x => [x.id, x.n || 'sin nombre']), ideas = NP.ideasMenu(cfg, tipo);
    return `<datalist id="np-cat">${CATEGORIAS.map(u => `<option value="${u}">`).join('')}</datalist>
     ${c.modo === 'compra' ? '<div class="np-msg av"><b>Estás en la modalidad B (compra general)</b><p>No necesitas recetas: registra tus platos, su precio y su participación. El costo de ingredientes de cada plato es un promedio de tus compras, repartido según el precio. Si escribes recetas, se guardan para la modalidad A.</p></div>' : ''}
     <div class="panel np-sec"><p class="note">Cada plato usa los insumos que registraste. Su <b>costo de preparación</b> se calcula con las cantidades de la receta y los precios de compra: si cambias el precio de un insumo, cambia el costo de todos los platos que lo usan.</p></div>
     ${cfg.menu.map((p, i) => { const k = c.productos[i] || {}; return `<details class="panel np-item ${p.origen === 'sugerido' && !p.editado ? 'np-sug' : ''}" ${(ui.crear.abiertos || {})[p.id] || cfg.menu.length <= 2 ? 'open' : ''} data-pid="${p.id}"><summary class="np-item-h"><b>${icono('plate')} ${esc(p.n || 'Plato ' + (i + 1))} ${origenTag(p)}</b><span class="np-sum" data-live="p${i}">${resumenPlato(k)}</span></summary>
       <div class="np-grid">${fld('Nombre del plato', `menu.${i}.n`, { ph: 'Ej.: Salchipapa' })}${fld('Categoría', `menu.${i}.cat`, { list: 'np-cat', max: 30 })}
       ${fld('¿Qué parte de tus ventas es este plato?', `menu.${i}.mix`, { t: 'n', suf: '%', step: '1', help: 'De cada 100 platos que vendes, cuántos son de este. Entre todos deben sumar 100.' })}${fld('Tiempo de preparación', `menu.${i}.prep`, { t: 'n', suf: 'min', step: '0.5', help: 'Minutos de trabajo por plato.' })}
       ${fld('Descripción', `menu.${i}.desc`, { t: 'area', cls: 'full', max: 120 })}</div>
       <div class="np-rec"><b>Receta: ingredientes por plato</b>${(p.receta || []).map((r, j) => { const ins = cfg.insumos.find(x => x.id === r.ins); return `<div class="np-rec-f ${ins ? '' : 'falta'}">
         <label class="np-f"><span class="sr">Ingrediente</span><select data-cf="menu.${i}.receta.${j}.ins" aria-label="Ingrediente">${ins ? '' : '<option selected value="">⚠ Falta: elige un insumo</option>'}${opts.map(([v, n]) => `<option value="${v}" ${v === r.ins ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
         <label class="np-f"><span class="sr">Cantidad</span><span class="np-in"><input data-cf="menu.${i}.receta.${j}.q" data-t="n" type="number" inputmode="decimal" min="0" step="any" value="${r.q}" aria-label="Cantidad por plato">${NPX.unidadReceta(i, j, r, ins)}</span></label>
         <button class="btn ghost sm np-x" data-np="delRec" data-k="${i}.${j}" aria-label="Quitar ingrediente">✕</button></div>` }).join('')}
       ${cfg.insumos.length ? `<button class="btn ghost sm" data-np="addRec" data-k="${i}">+ Ingrediente</button>` : '<p class="note">Primero agrega insumos en el paso anterior.</p>'}</div>
       <div class="np-costeo" data-live="c${i}">${costeoHTML(k)}</div>
       <div class="np-grid">${fld('Precio de venta', `menu.${i}.precio`, { t: 'n', pre: 'Bs', step: '0.5', help: p.origen === 'sugerido' && !p.editado ? 'Precio ilustrativo: fija el tuyo.' : '' })}${fld('Otros costos directos por plato', `menu.${i}.otros`, { t: 'n', pre: 'Bs', step: '0.1', help: 'Lo que pagas al vender y no guardas en inventario (opcional).' })}</div>
       <div class="btns"><button class="btn ghost sm np-del" data-np="delProd" data-k="${i}">Eliminar plato</button></div></details>` }).join('')}
     <div class="btns"><button class="btn ghost np-add" data-np="addProd">+ Crear un plato propio</button>${cfg.menu.length > 1 ? '<button class="btn ghost sm" data-np="repartir">Repartir la participación en partes iguales</button>' : ''}</div>
     ${ideas.length ? `<div class="panel np-sec np-ideas"><h3 class="np-h">${icono('bulb')} Más ideas para ${esc(nombreTipo(tipo))}</h3><p class="note">Platos sugeridos que aún no están en tu menú. Se agregan con 0 % de participación: luego asígnale la suya.</p>
      ${ideas.map(d => `<div class="np-idea"><div><b>${esc(d.n)}</b> <small>${esc(d.cat)} · precio ilustrativo ${bs(d.precio)}</small><small>Usa: ${d.ingredientes.map(esc).join(', ')}</small>
       ${d.faltan.length ? `<small class="np-falta">${icono('warn')} Falta en tus insumos: ${d.faltan.map(f => esc(f.n)).join(', ')}</small>` : '<small class="np-tiene">✓ Tienes todos los ingredientes</small>'}</div>
       <div class="btns">${d.faltan.length ? `<button class="btn ghost sm" data-np="idea" data-k="${d.i}" data-con="1">Agregar con ${d.faltan.length === 1 ? 'el insumo que falta' : 'los insumos que faltan'}</button>${d.faltan.length < d.ingredientes.length ? `<button class="btn ghost sm" data-np="idea" data-k="${d.i}">Agregar solo con lo que tengo</button>` : ''}` : `<button class="btn ghost sm" data-np="idea" data-k="${d.i}">Agregar al menú</button>`}</div></div>`).join('')}</div>` : ''}
     <div id="np-live">${liveMenu(c)}</div>`
  }
  const pct2 = x => fijo(x * 100, 2) + ' %';
  const resumenPlato = k => k.n ? `${bs(k.precio, 2)} · costo ${bs(k.costo, 2)} · <b class="${k.margen < 0 ? 'down' : 'up'}">margen ${pct2(k.mc)}</b>` : '';
  /* Costeo del plato: todas las cifras salen de NP.calcular (cantidad de la receta × precio de compra del insumo). */
  function costeoHTML(k) {
    if (!k || !k.filas) return '';
    if (C().modoInsumos === 'compra') return `<table class="ftbl np-cost"><tbody><tr><td colspan="2">Ingredientes (promedio de tus compras, repartido según el precio)</td><td>${bs(k.costoIng, 2)}</td></tr>${k.otros > 0 ? `<tr><td colspan="2">Otros costos directos</td><td>${bs(k.otros, 2)}</td></tr>` : ''}<tr class="tot"><td colspan="2">Costo estimado por plato</td><td>${bs(k.costo, 2)}</td></tr></tbody></table>`;
    return `<table class="ftbl np-cost"><thead><tr><th>Ingrediente</th><th>Cantidad × precio de compra</th><th>Costo utilizado</th></tr></thead><tbody>
     ${k.filas.map(f => f.falta ? `<tr class="np-falta-f"><td colspan="3">${icono('warn')} Ingrediente que no está en tus insumos: elígelo en la receta o agrégalo en el paso Insumos</td></tr>` : f.errU ? `<tr class="np-falta-f"><td colspan="3">${icono('warn')} ${esc(f.n)}: ${esc(f.errU)}</td></tr>` : `<tr><td>${esc(f.n)}</td><td>${nf(f.q, 3)} ${esc(UN.simbolo(f.u))} × ${bs(f.precio, f.precio < 1 ? 4 : 2)}${UN.limpia(f.u) !== UN.limpia(f.unidad) ? ` <small>(= ${nf(f.qC, 4)} ${esc(f.unidad)})</small>` : ''}</td><td>${bs(f.costo, 2)}</td></tr>`).join('')}
     ${k.otros > 0 ? `<tr><td colspan="2">Otros costos directos</td><td>${bs(k.otros, 2)}</td></tr>` : ''}
     <tr class="tot"><td colspan="2">Costo de preparación</td><td>${bs(k.costo, 2)}</td></tr></tbody></table>
     <div class="rsm np-rent"><div class="t-gas"><span>Costo de preparación</span><b>${bs(k.costo, 2)}</b></div><div class="t-ing"><span>Precio de venta</span><b>${bs(k.precio, 2)}</b></div>
      <div class="${k.margen < 0 ? 't-per' : 't-gan'}"><span>Ganancia estimada por unidad</span><b>${bs(k.margen, 2)}</b></div><div class="${k.margen < 0 ? 't-per' : 't-gan'}"><span>Margen sobre ventas</span><b>${k.precio > 0 ? pct2(k.mc) : '—'}</b><small>ganancia ÷ precio</small></div></div>`
  }
  function liveMenu(c) {
    const mixT = C().menu.reduce((a, p) => a + (+p.mix || 0), 0);
    return `<div class="panel np-live"><h3 class="np-h">${icono('receipt')} Resumen del menú</h3>
     <table class="ftbl np-menu-t"><thead><tr><th>Plato</th><th>Lo vendes a</th><th>Te cuesta</th><th>Te queda</th></tr></thead><tbody>
     ${c.productos.map(p => `<tr><td>${esc(p.n)}<small>${nf(p.mix, 1)} % de tus ventas</small></td><td>${bs(p.precio, 2)}</td><td>${bs(p.costo, 2)}</td><td class="${p.margen < 0 ? 'down' : 'up'}"><b>${bs(p.margen, 2)}</b><small>${p.precio > 0 ? pct2(p.mc) : '—'}</small></td></tr>`).join('')}</tbody></table>
     <div class="rsm rsm3"><div class="t-ing"><span>Precio promedio por plato</span><b>${bs(c.precio, 2)}</b><small>ponderado por la participación</small></div><div class="t-gas"><span>Costo promedio por plato</span><b>${bs(c.vc, 2)}</b><small>ingredientes + otros costos</small></div>
     <div class="${Math.abs(mixT - 100) > .5 ? 't-per' : 't-gan'}"><span>Participación total</span><b>${nf(mixT, 1)} %</b><small>debe sumar 100 %</small></div></div></div>`
  }

  const PRINCIPALES = ['alquiler', 'luz', 'agua', 'gas'];
  function pPersonal(c) {
    const cfg = C(), P = cfg.personal, jor = [[1, 'Jornada completa'], [.75, '3/4 de jornada'], [.5, 'Media jornada'], [.25, 'Un cuarto de jornada']];
    return `<div class="panel np-sec"><h3 class="np-h">${icono('users')} Personal</h3><div class="np-grid">${fld('Yo trabajo en el negocio (sin sueldo: vivo de mis retiros)', 'personal.duenoTrabaja', { t: 'chk', cls: 'full' })}
     ${fld('Platos que el local puede producir como máximo al día', 'personal.capLocal', { t: 'n', suf: 'platos', step: '1', help: 'Límite de tu cocina y equipos.' })}${fld('Horario de atención', 'personal.horario', { max: 60, ph: 'Ej.: de 11:00 a 21:00, lunes a sábado' })}</div></div>
     ${P.puestos.length ? `<p class="note np-smn">Salario mínimo 2026: ${bs(SMN)} al mes por jornada completa (DS 5516).</p>` : ''}
     ${P.puestos.map((x, i) => `<div class="panel np-item np-puesto"><div class="np-item-h"><b>${icono('user')} ${esc(x.n || 'Puesto ' + (i + 1))}</b><button class="btn ghost sm np-del" data-np="delPuesto" data-k="${i}">Eliminar</button></div>
      <div class="np-grid">${fld('Puesto', `personal.puestos.${i}.n`, { ph: 'Ej.: Cocinero' })}${fld('Personas', `personal.puestos.${i}.cantidad`, { t: 'n', step: '1' })}
      ${fld('Jornada', `personal.puestos.${i}.jornada`, { t: 'sel', opts: jor })}${fld('Sueldo al mes (cada uno)', `personal.puestos.${i}.sueldo`, { t: 'n', pre: 'Bs', step: '50' })}</div></div>`).join('')}
     <button class="btn ghost np-add" data-np="addPuesto">+ Agregar puesto</button>
     <div class="panel np-sec"><h3 class="np-h">${icono('receipt')} Gastos de cada mes</h3><p class="note">Lo que pagas cada mes aunque vendas poco. Si no tienes uno, déjalo en 0.</p>
     <div class="np-grid g3">${NP.GASTOS.filter(([k]) => PRINCIPALES.includes(k)).map(([k, l]) => fld(l, 'gastos.' + k, { t: 'n', pre: 'Bs', step: '10', help: k === 'alquiler' && +((cfg.ubicacion || {}).zona ? 1 : 0) ? 'Puedes compararlo con los alquileres de tu zona en el paso 1.' : '' })).join('')}</div>
     <details class="np-como" data-pid="gastos-otros" ${(ui.crear.abiertos || {})['gastos-otros'] ? 'open' : ''}><summary>Otros gastos: internet, transporte, publicidad, limpieza y patente <b data-live="gotros">${bs(NP.GASTOS.filter(([k]) => !PRINCIPALES.includes(k)).reduce((a, [k]) => a + (+cfg.gastos[k] || 0), 0))} al mes</b></summary><div><div class="np-grid g3">${NP.GASTOS.filter(([k]) => !PRINCIPALES.includes(k)).map(([k, l]) => fld(l, 'gastos.' + k, { t: 'n', pre: 'Bs', step: '10' })).join('')}
     ${fld('Patente y tasas municipales (al año)', 'gastos.patente', { t: 'n', pre: 'Bs', step: '10', help: 'Es anual: el simulador la reparte en 12 meses.' })}</div></div></details></div>
     <div id="np-live">${livePersonal(c)}</div>`
  }
  function livePersonal(c) {
    const otros = document.querySelector('[data-live="gotros"]'); if (otros) otros.textContent = bs(NP.GASTOS.filter(([k]) => !PRINCIPALES.includes(k)).reduce((a, [k]) => a + (+C().gastos[k] || 0), 0)) + ' al mes';
    return `<div class="panel np-live"><div class="np-total"><span>Tus gastos fijos al mes</span><b>${bs(c.personalMes + c.gastosMes + c.patente / 12)}</b><small>sueldos con aportes + gastos del local. Los pagas aunque vendas poco.</small></div><div class="rsm rsm3"><div class="t-gas"><span>Sueldos con aportes y aguinaldo</span><b>${bs(c.personalMes)}</b><small>al mes · sueldos ${bs(c.planilla)} + 17,21 % + 1/12</small></div>
     <div class="t-gas"><span>Gastos operativos y tasas</span><b>${bs(c.gastosMes + c.patente / 12)}</b><small>al mes</small></div>
     <div class="t-caja"><span>Platos que puedes producir al día</span><b>${nf(Math.floor(c.capDia))}</b><small>personal: ${nf(Math.floor(c.capPersonal))} · local: ${nf(c.capLocal)}</small></div></div></div>`
  }

  function pCapital(c) {
    return `<div class="panel np-sec"><div class="np-grid">${fld('Capital inicial (tu dinero)', 'presupuesto.capital', { t: 'n', pre: 'Bs', step: '100' })}${fld('Préstamo bancario (opcional)', 'presupuesto.prestamo', { t: 'n', pre: 'Bs', step: '100', help: '12 % de interés anual; se devuelve el 20 % del saldo cada año.' })}
     ${fld('Equipamiento (cocina, refrigerador, mesas…)', 'presupuesto.equipos', { t: 'n', pre: 'Bs', step: '100' })}${fld('Acondicionamiento del local', 'presupuesto.acondicionamiento', { t: 'n', pre: 'Bs', step: '100' })}
     ${fld('Garantía y comisión del local', 'presupuesto.local', { t: 'n', pre: 'Bs', step: '100', help: 'Lo que pagas para entrar al local, aparte del alquiler mensual. Puedes calcularlo en el paso «Identidad».' })}
     ${fld('Reserva para emergencias', 'presupuesto.reserva', { t: 'n', pre: 'Bs', step: '100', help: 'Queda en la caja del negocio; no se gasta al empezar.' })}</div></div>
     <div id="np-live">${liveCapital(c)}</div>`
  }
  function liveCapital(c) {
    const f = c.fuentes || 0, uso = f > 0 ? Math.min(100, c.usos / f * 100) : 0, rojo = c.usos > f + .005;
    return `<div class="panel np-live"><h3 class="np-h">${icono('wallet')} ¿Te alcanza el dinero?</h3>
     <div class="np-medidor ${rojo ? 'mal' : ''}"><i style="width:${uso}%"></i></div><p class="note">Usas ${pct(f > 0 ? c.usos / f : 0)} del dinero disponible al empezar.</p>
     <table class="ftbl"><tbody><tr><td>Capital propio</td><td>${bs(c.capital)}</td></tr><tr><td>+ Préstamo</td><td>${bs(c.prestamo)}</td></tr><tr class="sub"><td>Dinero disponible</td><td>${bs(f)}</td></tr>
     <tr><td>− Equipamiento</td><td class="down">${bs(c.equipos)}</td></tr><tr><td>− Acondicionamiento</td><td class="down">${bs(c.acond)}</td></tr>${c.local > 0 ? `<tr><td>− Garantía y comisión del local</td><td class="down">${bs(c.local)}</td></tr>` : ''}<tr><td>− Inventario inicial (de los pasos Insumos y Menú)</td><td class="down">${bs(c.invCosto, 2)}</td></tr>
     <tr class="tot"><td>Caja al empezar</td><td class="${c.caja0 < 0 ? 'down' : ''}">${bs(c.caja0, 2)}</td></tr><tr><td>de la cual, reserva para emergencias</td><td>${bs(c.reserva)}</td></tr></tbody></table></div>`
  }

  function pSituacion(c) {
    const cfg = C(), capDia = c.capDia;
    return `<div class="np-esc" role="radiogroup" aria-label="Situación inicial">${Object.entries(NP.ESCENARIOS).map(([k, e]) => {
      const pd = k === 'personalizado' ? +(cfg.esc.platosDia || 0) : Math.round(capDia * e.dem), deuda = k === 'personalizado' ? +(cfg.esc.deuda || 0) : (e.deudaK || 0) * c.capital;
      return `<label class="panel np-escc ${cfg.escenario === k ? 'on' : ''}"><input type="radio" name="np-esc" data-cf="escenario" value="${k}" ${cfg.escenario === k ? 'checked' : ''}><b>${e.n}</b><span>${e.d}</span>
       ${k !== 'personalizado' ? `<dl><dt>Platos al día al empezar</dt><dd>${nf(pd)}</dd><dt>Reputación</dt><dd>${e.rep}/100</dd>${deuda ? `<dt>Deuda que arrastra</dt><dd>${bs(deuda)}</dd>` : ''}${e.mermaK ? `<dt>Desperdicio de ingredientes</dt><dd>+${pct(e.mermaK - 1)}</dd>` : ''}</dl>` : ''}</label>` }).join('')}</div>
     ${cfg.escenario === 'personalizado' ? `<div class="panel np-sec"><div class="np-grid">${fld('Platos que vendes al día al empezar', 'esc.platosDia', { t: 'n', step: '1' })}${fld('Reputación (10 a 90)', 'esc.rep', { t: 'n', step: '1', min: 10 })}
       ${fld('Satisfacción de tus clientes (10 a 90)', 'esc.sat', { t: 'n', step: '1', min: 10 })}${fld('Deuda que ya tiene el negocio', 'esc.deuda', { t: 'n', pre: 'Bs', step: '100', help: 'Deuda anterior con el banco: reduce tu patrimonio, no tu caja.' })}</div></div>` : ''}
     ${c.inicio === 'estimado' ? `<p class="np-msg av">Elegiste empezar la partida con tus ventas estimadas del primer mes (${new Intl.NumberFormat('es-BO', { maximumFractionDigits: 1 }).format(c.platosDia)} platos al día, paso 8): los «platos al día al empezar» de estas tarjetas no se usarán. La reputación y la deuda sí siguen la situación que elijas.</p>` : ''}
     <p class="note">La deuda que arrastra un negocio se registra como deuda bancaria: no te da efectivo nuevo y reduce tu patrimonio inicial.</p>`
  }

  function pRevision(c) {
    const cfg = C(), id = cfg.identidad, esc0 = NP.ESCENARIOS[cfg.escenario], T = NP.TIPOS[id.tipo] || NP.TIPOS.otro, ir = k => `<button class="link" data-np="ir" data-k="${k}">Editar</button>`;
    return `<div class="panel np-rev"><div class="np-rev-h">${artePropio(EMBLEMAS[id.emblema] || '🥘', COLORES[id.color] || COLORES.coral, id.empresa || 'TU MARCA')}<div><span class="eyebrow">${esc(T.n)}${id.zona ? ' · ' + esc(id.zona) : ''}</span><h3>${esc(id.empresa || 'Sin nombre')}</h3><p class="sub">${esc(id.descripcion || '')}</p><p class="note">Propietario: ${esc(id.dueno || 'Tú')} · ${esc0.n} ${ir(5)}</p></div></div></div>
     <div class="panel"><div class="head"><h2>${icono('coin')} Así empezaría tu negocio</h2><span class="note">estimación con tus datos, antes de mermas e impuestos</span></div>
     <div class="rsm"><div class="t-ing"><span>Ventas del primer mes</span><b>${bs(c.ventasMes)}</b><small>${nf(c.platosDia)} platos al día × ${NP.DIAS} días × ${bs(c.precio, 2)}</small></div>
      <div class="t-gas"><span>Costos y gastos del mes</span><b>${bs(c.ventasMes - c.resultadoMes)}</b><small>ingredientes, sueldos, gastos y depreciación</small></div>
      <div class="${c.resultadoMes < 0 ? 't-per' : 't-gan'}"><span>Resultado aproximado</span><b>${bs(c.resultadoMes)}</b><small>al mes</small></div>
      <div class="t-caja"><span>Caja al empezar</span><b>${bs(c.caja0)}</b><small>${c.prestamo + c.deudaPrev ? 'deuda ' + bs(c.prestamo + c.deudaPrev) : 'sin deuda'}</small></div>
      <div class="${isFinite(c.equilibrioDia) && c.equilibrioDia <= c.capDia ? 't-gan' : 't-per'}"><span>Para no perder</span><b>${isFinite(c.equilibrioDia) ? nf(Math.ceil(c.equilibrioDia)) + ' platos/día' : '—'}</b><small>punto de equilibrio · capacidad ${nf(Math.floor(c.capDia))}</small></div></div>
      <p class="note">Las cifras reales salen del motor del simulador cada mes: incluyen la regla de demanda, las mermas, los impuestos (${c.regimen === 'rts' ? 'Régimen Tributario Simplificado' : 'régimen general, IUE 25 %'}) y tus decisiones.</p></div>
     <div class="fin np-rev-g">
      <div class="panel"><div class="head"><h2>${icono('plate')} Menú (${cfg.menu.length})</h2>${ir(2)}</div><ul class="np-lista">${c.productos.map(p => `<li><span>${esc(p.n)} <small>${pct(p.w)} de las ventas</small></span><b>${bs(p.precio, 2)} <small class="${p.margen < 0 ? 'down' : 'up'}">margen ${pct(p.mc)}</small></b></li>`).join('')}</ul></div>
      <div class="panel"><div class="head"><h2>${icono('box')} Insumos (${cfg.insumos.length})</h2>${ir(1)}</div><p>Inventario inicial: <b>${nf(c.porciones)} platos completos</b> (${bs(c.invCosto, 2)}).${c.limita ? ` Te limita: ${esc(c.limita.n)}.` : ''}</p>
       ${c.sobrante.length ? `<p class="note">No se compran (sobran o no se usan): ${c.sobrante.slice(0, 6).map(o => `${esc(o.n)} ${nf(o.q, 2)} ${esc(o.unidad)}`).join(', ')}. Ese dinero (${bs(c.invPedido - c.invCosto, 2)}) queda en caja.</p>` : ''}</div>
      <div class="panel"><div class="head"><h2>${icono('users')} Personal y gastos</h2>${ir(3)}</div><p>${cfg.personal.duenoTrabaja ? 'Tú trabajas en el negocio' : 'Tú diriges sin trabajar en la cocina'}${c.J ? ` y contratas ${nf(c.J, 2)} jornadas (${bs(c.personalMes)} al mes con aportes)` : ''}. Gastos operativos: ${bs(c.gastosMes)} al mes. Capacidad: ${nf(Math.floor(c.capDia))} platos al día.</p></div>
      <div class="panel"><div class="head"><h2>${icono('wallet')} Capital</h2>${ir(4)}</div><p>Capital ${bs(c.capital)}${c.prestamo ? ` + préstamo ${bs(c.prestamo)}` : ''}. Inviertes ${bs(c.equipos + c.acond)} en equipos y local. Caja al empezar: <b>${bs(c.caja0, 2)}</b>.</p></div></div>
     ${c.errores.length ? `<div class="np-msg err" role="alert"><b>${icono('warn')} Falta corregir antes de crear tu negocio</b><ul>${c.errores.map(x => `<li>${x.t} <button class="link" data-np="ir" data-k="${x.paso}">Ir al paso ${x.paso + 1}</button></li>`).join('')}</ul></div>` : `<div class="np-msg ok"><b>${icono('check')} Todo listo.</b> Tu negocio cumple las reglas del simulador.</div>`}
     ${c.avisos.length ? `<div class="np-msg av"><b>Advertencias</b><ul>${c.avisos.map(x => `<li>${x.t}</li>`).join('')}</ul></div>` : ''}`
  }

  function refrescarVivo() {
    const W = ui.crear; if (!W) return; const c = NP.calcular(C()), live = document.getElementById('np-live');
    const f = { 1: liveInsumos, 2: liveMenu, 3: livePersonal, 4: liveCapital, 7: () => EVU.vivo(C()), 8: () => EVU.guiaHTML(C()), 9: () => EVU.ventasVivo(C()) }[W.paso]; if (live && f) live.innerHTML = iconize(f(c));
    const mk = document.getElementById('np-marc'); if (mk && W.paso !== 7 && W.paso !== 8) mk.innerHTML = iconize(marcadorHTML());
    if (W.paso === 1) C().insumos.forEach((x, i) => { const el = document.querySelector(`[data-live="i${i}"]`); if (el) el.innerHTML = resumenInsumo(x) });
    if (W.paso === 2) c.productos.forEach((k, i) => { const el = document.querySelector(`[data-live="p${i}"]`); if (el) el.innerHTML = resumenPlato(k); const co = document.querySelector(`[data-live="c${i}"]`); if (co) co.innerHTML = iconize(costeoHTML(k)) });
    const m = document.getElementById('np-msgs'); if (m) m.innerHTML = iconize(errsHTML(c, W.paso));
    if (W.paso === 7 || W.paso === 8) { const listo = c.ok && EVA.evaluar(C()).ok; document.querySelectorAll('.np-nav [data-np=crear]').forEach(b => listo ? b.removeAttribute('aria-disabled') : b.setAttribute('aria-disabled', 'true')) }
  }
  function pintar(arriba) { render(); { const ol = document.querySelector('.crea .np-pasos'), on = ol && ol.querySelector('li.on'); if (on) ol.scrollLeft = on.offsetLeft - ol.offsetLeft - 24 } if (arriba) { const st = document.querySelector('.crea'); if (st) st.scrollIntoView({ block: 'start' }) } }

  function confirmar() {
    const c = NP.calcular(C()); if (!c.ok) { const pe = pasoVisible(c.errores[0].paso); ui.crear.intento[pe] = true; ui.crear.intento[6] = true; ui.crear.paso = pe; pintar(true); toast('<b>Aún falta corregir algo</b>Revisa los mensajes en rojo.'); return }
    const ev = EVA.evaluar(C()); if (!ev.ok) { if (ui.crear.paso !== 7) { ui.crear.paso = 9; ui.crear.max = Math.max(ui.crear.max, posDe(9)) } pintar(true); toast('<b>Falta tu evaluación</b>Completa tus estimaciones de ventas: el análisis se hace antes de empezar.'); return }
    const K = EVU.CLASES[ev.clase];
    const id = C().identidad;
    $('modal').innerHTML = iconize(`<div class="overlay" data-act="close"><div class="modal" role="dialog" aria-modal="true" aria-label="Confirmar la creación del negocio"><span class="eyebrow">Practica antes de invertir</span><h3>¿Simulamos 12 meses de ${esc(id.empresa)}?</h3><p class="note">Es un juego de práctica: cada mes tomas decisiones (precios, compras, publicidad) y ves qué pasa con tu dinero. No crea ningún negocio real.</p>
     <p>Empezarás el mes 1 con <b>${bs(c.caja0, 2)}</b> en caja, ${nf(c.porciones)} platos de ingredientes en inventario y ${C().menu.length} platos en tu menú. La partida arranca vendiendo unos <b>${new Intl.NumberFormat('es-BO', { maximumFractionDigits: 1 }).format(c.platosDia)} platos al día</b> (${c.inicio === 'estimado' ? 'tus ventas estimadas del primer mes' : 'situación inicial habitual del simulador'}). Después podrás cambiar precios y compras cada mes, pero no la configuración inicial.</p>
     <p class="np-veredicto ${K.cls} np-v-mini"><b>Tu evaluación: ${K.n}</b></p>
     <label class="np-f"><span>¿Cómo empieza tu negocio en la simulación?</span><select data-np-esc="1">${Object.entries(NP.ESCENARIOS).filter(([k]) => k !== 'personalizado' || C().escenario === 'personalizado').map(([k, e]) => `<option value="${k}" ${C().escenario === k ? 'selected' : ''}>${e.n}: ${e.d}</option>`).join('')}</select><small>Solo cambia el punto de partida de la práctica (clientes, reputación y deudas anteriores). Un negocio que recién abre es un «Emprendimiento nuevo».</small></label>${ev.clase !== 'viable' ? '<p class="note">Puedes jugar igual para aprender, pero revisa las recomendaciones de tu informe antes de invertir dinero real.</p>' : ''}
     ${s && s.phase !== 'end' ? `<p class="impact i-warn">Tienes una partida en curso (${esc(s.name)}). Si creas este negocio, esa partida ${ACC.canSave ? 'quedará como abandonada' : 'se perderá'}.</p>` : ''}
     <div class="btns"><button class="btn" data-np="confirmar">Sí, empezar la práctica</button><button class="btn ghost" data-act="close">Volver</button></div></div></div>`)
  }
  function iniciarPartida(cfg) {
    s = NP.iniciar(cfg); FP.asegurar(s); ui.biz = 'propio'; ui.cfgPropio = JSON.parse(JSON.stringify(cfg)); ui.crear = null; ui.info = false; ui.tab = 'sim'; ui.det = null; ui.visCambio = null; ACC.view = 'app';
    ls.del(LS_BORRADOR); onNuevaPartida(); guardarLocal(); render(); window.scrollTo(0, 0)
  }

  /* ---------- guardado en el navegador (solo partidas del negocio propio de quien juega sin cuenta) ---------- */
  function guardarLocal() { if (s && s.biz === 'propio' && !ACC.canSave) ls.set(LS_PARTIDA, serialize()) }
  function continuarLocal() {
    const raw = ls.get(LS_PARTIDA); if (!raw) return;
    try { s = restore(raw) } catch (e) { toast('<b>No se pudo abrir la partida guardada</b>Puedes crear un negocio nuevo.'); ls.del(LS_PARTIDA); render(); return }
    ui.biz = 'propio'; ui.cfgPropio = s.cfg; ui.tab = 'sim'; ACC.view = 'app'; render(); window.scrollTo(0, 0)
  }

  /* ---------- simulación: ajustes del mes y panel de menú e insumos ---------- */
  function ajustesHTML() {
    if (!s || s.biz !== 'propio' || !s.cfg) return ''; const c = NP.calcular(s.cfg), pr = NP.precios(s), m = met(s), fc = s.vc / (c.vc || 1), plan = s.compraManual != null ? s.compraManual : m.objetivoU;
    return `<div class="plan np-aj"><b>${icono('tag')} Precios de tu menú este mes</b>
     <div class="np-precios">${c.productos.map((p, i) => `<label class="np-f"><span>${esc(p.n)} <small>costo ${money(p.costo * fc, 2)}</small></span><span class="np-in"><i>Bs</i><input type="number" inputmode="decimal" min="0.5" step="0.5" data-npp="${i}" value="${+pr[i].toFixed(2)}" aria-label="Precio de ${esc(p.n)} en bolivianos"></span></label>`).join('')}</div>
     <div class="row"><button class="btn ghost sm" data-np="precios">Aplicar precios</button><span class="note">Precio promedio actual: ${money(s.price, 2)}. Si subes precios, la regla de demanda reduce tus clientes; si los bajas, vienen más.</span></div>
     <details class="more"><summary>Ingredientes que vas a comprar este mes (${nf(plan)} porciones)</summary><table class="ftbl evol np-tabla"><thead><tr><th>Insumo</th><th>Por plato</th><th>En inventario</th><th>A comprar</th><th>Proveedor</th></tr></thead><tbody>
      ${NP.insumosMes(s).map(x => `<tr><td data-l="Insumo">${esc(x.n)}</td><td data-l="Por plato">${nf(x.porPlato, 3)} ${esc(x.unidad)}</td><td data-l="En inventario">${nf(x.final, 2)} ${esc(x.unidad)}</td><td data-l="A comprar">${nf(plan * x.porPlato, 2)} ${esc(x.unidad)}</td><td data-l="Proveedor">${esc(x.proveedor || '—')}</td></tr>`).join('')}</tbody></table></details></div>`
  }
  function finPanel() {
    if (!s || s.biz !== 'propio' || !s.cfg) return ''; const H = s.hist.slice(1), h = H[H.length - 1], abierto = s.phase !== 'end' && s.phase !== 'month';
    const menu = NP.menuMes(s, null), pr = NP.precios(s);
    const ins = h ? NP.insumosMes(s, h) : null, q = (v, u) => v == null ? '—' : nf(v, 2) + ' ' + esc(u);
    return `${EVU.panelPartida(s)}<div class="panel full"><div class="head"><h2>${icono('plate')} Tu menú ${abierto ? `· mes ${s.month} (proyección)` : ''}</h2><span class="note">las ventas se reparten según la participación de cada plato</span></div>
     <table class="ftbl evol np-tabla"><thead><tr><th>Plato</th><th>Platos</th><th>Precio</th><th>Costo</th><th>Margen</th><th>Ventas</th></tr></thead><tbody>
     ${menu.map((p, i) => `<tr><td data-l="Plato">${esc(p.n)}</td><td data-l="Platos">${nf(p.platos)}</td><td data-l="Precio">${money(pr[i], 2)}</td><td data-l="Costo">${money(p.costo, 2)}</td><td data-l="Margen" class="${p.margen < 0 ? 'down' : ''}">${money(p.margen, 2)}</td><td data-l="Ventas">${money(p.ventas)}</td></tr>`).join('')}</tbody></table></div>
     <div class="panel full"><div class="head"><h2>${icono('box')} Consumo de insumos ${h ? '· mes ' + h.m + ' (cerrado)' : ''}</h2><span class="note">cantidades según tus recetas</span></div>
     ${ins ? `<table class="ftbl evol np-tabla"><thead><tr><th>Insumo</th><th>Inicial</th><th>Comprado</th><th>Usado en platos</th><th>Perdido</th><th>Final</th></tr></thead><tbody>
      ${ins.map(x => `<tr><td data-l="Insumo">${esc(x.n)}</td><td data-l="Inicial">${q(x.inicial, x.unidad)}</td><td data-l="Comprado">${q(x.comprado, x.unidad)}</td><td data-l="Usado en platos">${q(x.consumido, x.unidad)}</td><td data-l="Perdido">${q(x.perdido, x.unidad)}</td><td data-l="Final">${q(x.final, x.unidad)}</td></tr>`).join('')}</tbody></table>
      <p class="note">Control: inicial + comprado − usado − perdido = final. «Perdido» incluye las mermas de fin de mes y los ingredientes vencidos.</p>` : '<p class="note">Se completa al cerrar el primer mes.</p>'}</div>`
  }

  /* ---------- eventos ---------- */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-np]'); if (!t) return; const a = t.dataset.np, k = t.dataset.k, W = ui.crear;
    if (a === 'abrir') { abrir(); return }
    if (a === 'continuarLocal') { continuarLocal(); return }
    if (a === 'borrarLocal') { ls.del(LS_PARTIDA); render(); toast('<b>Partida descartada</b>'); return }
    if (a === 'confirmar') { clearTimeout(tGuardar); $('modal').innerHTML = ''; const ev = EVA.evaluar(C()); if (ev.ok) { C().evaluacion.fecha = new Date().toLocaleDateString('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric' }); C().evaluacion.clase = ev.clase } iniciarPartida(C()); return }
    if (a === 'precios') {
      if (!s || s.biz !== 'propio') return; const antes = s.price; let ok = true;
      document.querySelectorAll('[data-npp]').forEach(i => { const v = parseFloat(i.value); if (!(v > 0)) ok = false; else NP.fijarPrecio(s, +i.dataset.npp, v) });
      if (!ok) { toast('<b>Revisa los precios</b>Cada plato necesita un precio mayor que cero.'); return }
      persist(); guardarLocal(); render(); toast(`<b>Precios aplicados</b>Precio promedio: ${money(antes, 2)} → ${money(s.price, 2)}`); return
    }
    if (!W) return; const cfg = C();
    if (a === 'ir') { const p = +k; if (posDe(p) <= W.max || p === 7 && marcadorHTML()) { W.paso = p; W.max = Math.max(W.max, posDe(p)); pintar(true) } return }
    if (a === 'seguirBorrador') { W.elegir = false; pintar(true); return }
    if (a === 'propioDesdeEjemplo') { W.cfg = NP.vacio(); W.ejemplo = false; W.borrador = false; W.max = 0; W.paso = 0; W.intento = {}; W.avisoTipo = null; W.deshacer = null; guardarBorrador(); pintar(true); return }
    if (a === 'salir') { ui.crear = null; render(); window.scrollTo(0, 0); return }
    if (a === 'atras') { W.paso = ORDEN[Math.max(0, posDe(W.paso) - 1)]; pintar(true); return }
    if (a === 'sig') {
      const c = NP.calcular(cfg);
      if (W.paso === 9 && !EVU.ventasListas(cfg)) { W.intento[9] = true; pintar(); toast('<b>Completa tus ventas</b>Clientes por día, platos por cliente y días que abres.'); return }
      if (W.paso === 7 && !EVA.evaluar(cfg).ok) { const m = document.getElementById('np-live'); if (m) m.scrollIntoView({ block: 'center', behavior: 'smooth' }); toast('<b>Completa tus estimaciones</b>Clientes por día, platos por cliente y días que abres.'); return }
      if (c.errores.some(x => x.paso === W.paso)) { W.intento[W.paso] = true; refrescarVivo(); const m = document.getElementById('np-msgs'); if (m) m.scrollIntoView({ block: 'center', behavior: 'smooth' }); return }
      const pos = Math.min(ORDEN.length - 1, posDe(W.paso) + 1); W.paso = ORDEN[pos]; W.max = Math.max(W.max, pos); pintar(true); return
    }
    if (a === 'crear') { confirmar(); return }
    if (a === 'ejemplo' || a === 'blanco') { W.cfg = a === 'ejemplo' ? NP.ejemplo() : NP.vacio(); W.ejemplo = a === 'ejemplo'; W.elegir = false; W.paso = 0; W.borrador = false; W.max = 0; W.intento = {}; W.avisoTipo = null; W.deshacer = null; guardarBorrador(); pintar(); return }
    if (a === 'addIns') { const id = NP.nid('i'); (W.abiertos = W.abiertos || {})[id] = 1; cfg.insumos.push({ id, n: '', unidad: 'kg', costo: 0, cantidad: 0, perecible: true, proveedor: '', origen: 'propio' }) }
    else if (a === 'delIns') { const x = cfg.insumos[+k]; if (cfg.menu.some(p => (p.receta || []).some(r => r.ins === x.id))) { W.borrarIns = x.id; (W.abiertos = W.abiertos || {})[x.id] = 1 } else { cfg.insumos.splice(+k, 1); W.borrarIns = null } }
    else if (a === 'delInsSi') { const x = cfg.insumos.splice(+k, 1)[0]; cfg.menu.forEach(p => { const n0 = (p.receta || []).length; p.receta = (p.receta || []).filter(r => r.ins !== x.id); if (p.receta.length !== n0 && p.origen === 'sugerido') p.editado = true }); W.borrarIns = null; toast(`<b>Insumo eliminado</b>«${esc(x.n)}» se quitó de las recetas que lo usaban.`) }
    else if (a === 'delInsNo') W.borrarIns = null;
    else if (a === 'cargarSug') { W.deshacer = JSON.stringify(cfg); const r = NP.aplicarSugerencias(cfg, cfg.identidad.tipo); W.avisoTipo = r; toast(`<b>Sugerencias cargadas</b>${r.nIns} insumos y ${r.nPl} platos de ${esc(nombreTipo(r.tipo))}.`) }
    else if (a === 'deshacerTipo') { if (W.deshacer) { W.cfg = JSON.parse(W.deshacer); W.deshacer = null } W.avisoTipo = null }
    else if (a === 'cerrarAviso') W.avisoTipo = null;
    else if (a === 'idea') { const r = NP.agregarIdea(cfg, cfg.identidad.tipo, +k, t.dataset.con === '1'); if (r) { (W.abiertos = W.abiertos || {})[r.plato.id] = 1; toast(`<b>«${esc(r.plato.n)}» agregado al menú</b>${r.nuevos.length ? `También agregamos a tus insumos: ${r.nuevos.map(x => esc(x.n)).join(', ')} (cantidad 0 y precio ilustrativo: complétalos en el paso Insumos).` : 'Asígnale su participación en las ventas.'}`) } }
    else if (a === 'addProd') { const id = NP.nid('p'); cfg.menu.push({ id, n: '', cat: 'Plato principal', desc: '', precio: 0, otros: 0, mix: 0, prep: 5, receta: [], origen: 'propio' }); (W.abiertos = W.abiertos || {})[id] = 1 }
    else if (a === 'delProd') cfg.menu.splice(+k, 1);
    else if (a === 'addRec') { const p = cfg.menu[+k], usado = new Set((p.receta || []).map(r => r.ins)), libre = cfg.insumos.find(x => !usado.has(x.id)) || cfg.insumos[0]; (p.receta = p.receta || []).push({ ins: libre ? libre.id : '', q: 1 }); if (p.origen === 'sugerido') p.editado = true; (W.abiertos = W.abiertos || {})[p.id] = 1 }
    else if (a === 'delRec') { const [i, j] = k.split('.').map(Number); cfg.menu[i].receta.splice(j, 1); if (cfg.menu[i].origen === 'sugerido') cfg.menu[i].editado = true; (W.abiertos = W.abiertos || {})[cfg.menu[i].id] = 1 }
    else if (a === 'repartir') { const n = cfg.menu.length, base = Math.floor(100 / n * 10) / 10; cfg.menu.forEach((p, i) => p.mix = i === n - 1 ? +(100 - base * (n - 1)).toFixed(1) : base) }
    else if (a === 'addPuesto') cfg.personal.puestos.push({ id: NP.nid('e'), n: '', cantidad: 1, jornada: 1, sueldo: SMN });
    else if (a === 'delPuesto') cfg.personal.puestos.splice(+k, 1);
    else return;
    guardarBorrador(); const y = window.scrollY; render(); window.scrollTo(0, y)
  });
  document.addEventListener('change', e => { const t = e.target; if (!t.dataset || !t.dataset.npEsc || !ui.crear) return; C().escenario = t.value; guardarBorrador(); confirmar() });
  document.addEventListener('toggle', e => { const d = e.target; if (ui.crear && d.dataset && d.dataset.pid) (ui.crear.abiertos = ui.crear.abiertos || {})[d.dataset.pid] = d.open ? 1 : 0 }, true);
  // Una sugerencia que el usuario modifica pasa a ser «Sugerencia editada»: ya no se reemplaza al cambiar de tipo.
  function marcarEditado(path) { const m = /^(insumos|menu)\.(\d+)\./.exec(path); if (!m) return; const x = C()[m[1]][+m[2]]; if (x && x.origen === 'sugerido' && !x.editado) { x.editado = true; const b = document.querySelector(`[data-cf="${path}"]`), card = b && b.closest('.np-item'); if (card) { card.classList.remove('np-sug'); const tg = card.querySelector('.np-tag'); if (tg) tg.outerHTML = '<span class="np-tag sug ed">Sugerencia editada</span>' } } }
  const leer = i => i.type === 'checkbox' ? i.checked : i.dataset.t === 'n' ? (i.value === '' ? (i.dataset.vacio ? null : 0) : Math.round(parseFloat(i.value) * 1000) / 1000) : i.value;
  document.addEventListener('input', e => {
    const i = e.target; if (!i.dataset || !i.dataset.cf || !ui.crear) return;
    if (i.dataset.cf === 'identidad.tipo') return; // se procesa en «change», con aviso y opción de deshacer
    if (i.dataset.t === 'n' && i.value !== '' && !isFinite(parseFloat(i.value))) return;
    setP(C(), i.dataset.cf, leer(i)); if (i.type !== 'radio' && i.type !== 'checkbox' && i.tagName !== 'SELECT') marcarEditado(i.dataset.cf); guardarBorrador();
    if (i.type !== 'radio' && i.type !== 'checkbox' && i.tagName !== 'SELECT') refrescarVivo()
  });
  document.addEventListener('change', e => {
    const i = e.target; if (!i.dataset || !i.dataset.cf || !ui.crear) return;
    if (i.type === 'radio' || i.type === 'checkbox' || i.tagName === 'SELECT') {
      const cfg = C(), W = ui.crear;
      if (i.dataset.cf === 'identidad.tipo') { // el tipo cambia las sugerencias: se avisa y se puede deshacer
        W.deshacer = JSON.stringify({ ...cfg, identidad: { ...cfg.identidad } }); setP(cfg, 'identidad.tipo', leer(i));
        if (cfg.sinSugerencias) { const S = NP.SUGERENCIAS[cfg.identidad.tipo] || { ins: [], platos: [] }; W.avisoTipo = S.ins.length ? { tipo: cfg.identidad.tipo, cargar: true, nIns: S.ins.length, nPl: S.platos.filter(p => p.mix > 0).length } : null }
        else W.avisoTipo = NP.aplicarSugerencias(cfg, cfg.identidad.tipo);
      } else { setP(cfg, i.dataset.cf, leer(i)); marcarEditado(i.dataset.cf); if (i.dataset.cf === 'formal.departamento') cfg.formal.municipio = '' }
      guardarBorrador(); const y = window.scrollY; render(); window.scrollTo(0, y) }
  });

  window.NPU = { ORDEN, posDe, marcadorHTML, picksHTML, html, localCard, ajustesHTML, finPanel, guardarLocal, borrarPartidaLocal: () => ls.del(LS_PARTIDA), disponible, abrir, EMBLEMAS, fld, guardarBorradorYa: () => { if (ui.crear) ls.set(LS_BORRADOR, JSON.stringify(C())) } };
})();
