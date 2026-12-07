/* «Cómo abrir tu negocio legalmente» (Simulador de Negocios V5.2).
   Guía informativa de trámites para formalizar un negocio gastronómico en Bolivia, adaptada a las respuestas del usuario.
   Toda la información se revisó en fuentes oficiales el 11/11/2026 (ver FUENTES). Lo que no se pudo verificar se marca
   como «pendiente de confirmar»: no se inventan requisitos, plazos ni tarifas. Las normas cambian: la guía pide confirmar
   siempre en la institución. Marcar un paso como completado solo registra el avance en el simulador. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FORMAL = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const VERIFICADO = '11/11/2026';
  const TIPOS = { obligatorio: 'Trámite obligatorio', condicionado: 'Depende de tu negocio', recomendacion: 'Recomendación', pendiente: 'Pendiente de confirmar' };
  const ESTADOS = [['pendiente', 'Pendiente'], ['proceso', 'En proceso'], ['completado', 'Completado']];

  /* Fuentes consultadas. oficial: sitio de la institución o del Estado; si no, se aclara que es una compilación no oficial. */
  const FUENTES = {
    seprec1: { n: 'SEPREC · Inscripción de comerciante individual o empresa unipersonal (Trámite 1)', url: 'https://www.seprec.gob.bo/index.php/tramite1', oficial: true },
    seprec2: { n: 'SEPREC · Inscripción de S.R.L., sociedad colectiva o en comandita simple (Trámite 2)', url: 'https://www.seprec.gob.bo/index.php/tramite2/', oficial: true },
    seprec10: { n: 'SEPREC · Renovación de matrícula de comercio (Trámite 10)', url: 'https://www.seprec.gob.bo/index.php/tramite10/', oficial: true },
    seprecT: { n: 'SEPREC · Portal de trámites (con Ciudadanía Digital)', url: 'https://tramites.seprec.gob.bo/', oficial: true },
    sinRnc: { n: 'Infoleyes · RND 102500000017 del SIN: inscripción, modificación y baja del NIT (texto compilado, no oficial)', url: 'https://bolivia.infoleyes.com/norma/8447/resolucion-normativa-de-directorio-sin-2025-102500000017', oficial: false },
    sin: { n: 'Servicio de Impuestos Nacionales', url: 'https://www.impuestos.gob.bo/', oficial: true },
    ds3698: { n: 'Lexivox · DS 3698, actualización de montos del RTS, 25/10/2018 (texto compilado, no oficial)', url: 'https://www.lexivox.org/norms/BO-DS-N3698.html', oficial: false },
    rts: { n: 'SIN · DS 24484, Régimen Tributario Simplificado', url: 'https://www.impuestos.gob.bo/wp-content/uploads/2025/09/D.S.-24484-de-29-01-1997-Regimen-Tributario-Simplificado-1.pdf', oficial: true },
    ley1733: { n: 'SIN · RND 102600000019, reglamento de la Ley 1733 de Alivio Tributario (27/05/2026)', url: 'https://www.impuestos.gob.bo/wp-content/uploads/2026/06/rnd-19.pdf', oficial: true },
    fact1733: { n: 'SIN · RND 102600000034, ajustes al sistema de facturación por la Ley 1733 (01/09/2026)', url: 'https://www.impuestos.gob.bo/wp-content/uploads/2026/09/RND-1026000000034.pdf', oficial: true },
    rte: { n: 'SIN · Nota de prensa del proyecto de Régimen Tributario Especial (19/02/2026)', url: 'https://www.impuestos.gob.bo/index.php/nota_prensa/nuevo-regimen-tributario-especial-permitira-formalizar-a-pequenos-proveedores-con-pago-unico-del-5-bimensual/', oficial: true },
    lpz: { n: 'GAMLP · Licencia de funcionamiento con inspección', url: 'https://lapaz.bo/wp-content/uploads/2025/01/3-Licencia-de-funcionamiento-con-inspeccion.pdf', oficial: true },
    lpzSin: { n: 'GAMLP · Licencia de funcionamiento sin inspección', url: 'https://lapaz.bo/wp-content/uploads/2025/01/5-Licencia-de-funcionamiento-sin-inspeccion.pdf', oficial: true },
    igob: { n: 'GAMLP · Plataforma iGob 24/7', url: 'https://igob247.lapaz.bo/', oficial: true },
    scz: { n: 'GAMSCS · Trámites municipales', url: 'https://www.gmsantacruz.gob.bo/Tramites-Municipales/', oficial: true },
    sczDig: { n: 'GAMSCS · Trámites digitales', url: 'https://tramites-digitales.gmsantacruz.gob.bo/#/', oficial: true },
    sczFicha: { n: 'GAMSCS · 55 actividades ya no necesitan ficha técnica ambiental (26/07/2024)', url: 'https://www.gmsantacruz.gob.bo/Noticias/Detalle/?id=420', oficial: true },
    sczGaceta: { n: 'GAMSCS · Gaceta Municipal: Leyes Autonómicas Municipales (incluye la Ley 1879, abrogatoria de la Ordenanza 091/2006, y la Ley 1889 de exención para nuevos emprendimientos, 11/09/2026)', url: 'https://www.gmsantacruz.gob.bo/Gaceta-Municipal/Leyes_Autonomicas_Municipales/', oficial: true },
    sczLey1889: { n: 'GAMSCS · Ley Autonómica Municipal 1889 (PDF escaneado)', url: 'https://www.gmsantacruz.gob.bo/pdf/Leyes-Autonomicas-Municipales/LEY%201889.pdf', oficial: true },
    sczExencion: { n: 'El Mundo · «Alcaldía promulga Ley que exonera de tasas y patentes a nuevos emprendimientos» (15/09/2026)', url: 'https://elmundo.com.bo/alcaldia-promulga-ley-que-exonera-de-tasas-y-patentes-a-nuevos-emprendimientos/', oficial: false, prensa: true },
    sczSat: { n: 'GAMSCS · Servicio de Administración Tributaria: trámites de actividades económicas', url: 'https://sat.gmsantacruz.gob.bo/testimonial/actividades-economicas/', oficial: true },
    sczMercados: { n: 'GAMSCS · Decreto Municipal 18/2021, Reglamento de los Centros de Abastecimiento Minoristas', url: 'https://www.gmsantacruz.gob.bo/pdf/Decretos-Municipales/DM-2021-018a-3rCj59cMG7.pdf', oficial: true },
    sedesScz: { n: 'Red Uno · «Gobernación digitaliza el Carnet Sanitario en Santa Cruz» (12/08/2026)', url: 'https://www.reduno.com.bo/noticias/se-acabo-la-corrupcion-en-ventanilla-gobernacion-digitaliza-el-carnet-sanitario-en-santa-cruz-2026812105356', oficial: false, prensa: true },
    sucreLic: { n: 'GAM Sucre · Reglamento para la obtención de la licencia de funcionamiento (RG.M. 144/2007)', url: 'https://gacetamunicipalsucre.gob.bo/docs/normas/reglamento/33479/rg.-m.-144-2007-reglamento-para-la-obtencion-de-licencia-de-funcionamiento.pdf', oficial: true },
    sucre: { n: 'GAM Sucre · Decreto Municipal 89/24, control de venta y consumo de bebidas alcohólicas', url: 'https://gacetamunicipalsucre.gob.bo/docs/normas/reglamento/40115/RG.M.-089-2024-1741964636.pdf', oficial: true },
    alimentos: { n: 'Guía normativa de la seguridad alimentaria en Bolivia (Fundación Alternativas, 2022, publicada por el GAMLP)', url: 'https://lapaz.bo/wp-content/uploads/2025/01/Guia-Normativa-de-la-seguridad-alimentaria-en-Bolivia.pdf', oficial: true },
    ds26510: { n: 'Infoleyes · DS 26510, etiquetado y registro sanitario de alimentos preenvasados (texto compilado, no oficial)', url: 'https://bolivia.infoleyes.com/norma/3596/decreto-supremo-26510', oficial: false },
    bomberos: { n: 'Lexivox · Ley 449 de Bomberos, 4/12/2013 (texto compilado, no oficial)', url: 'https://www.lexivox.org/norms/BO-L-N449.html', oficial: false },
    ovt: { n: 'Ministerio de Trabajo · Oficina Virtual de Trámites (ROE y planillas)', url: 'https://ovt.mintrabajo.gob.bo/', oficial: true },
    ovtRoe: { n: 'Ministerio de Trabajo · Manual de usuario OVT: Registro Obligatorio de Empleadores', url: 'https://ovt.mintrabajo.gob.bo/soporte/recursos/Manual%20de%20usuario%20OVT%20-%20ROE%2001_03_21.pdf', oficial: true },
    asuss: { n: 'Ministerio de Trabajo · ASUSS: Reglamento de afiliación, desafiliación y reafiliación (RA ASUSS 0038/2022)', url: 'https://www.mintrabajo.gob.bo/wp-content/uploads/2023/08/EXP_TALLERES_MAT_DIFUSION/Exposiciones/presentacion%20ASUSS%20afiliaciones.pdf', oficial: true },
    gestora: { n: 'Gestora Pública · Folleto para trabajadores dependientes (anterior a la Ley 1582: todavía indica 3 % de aporte patronal solidario)', url: 'https://www.gestora.bo/pdf/folletos/1%20Tript%20Trab%20Dependientes.pdf', oficial: true },
    gestora35: { n: 'Gestora Pública · Formulario de aportes del empleador: aporte patronal solidario 3,5 % y prima de riesgo profesional 1,71 %', url: 'https://gestora.bo/archivos/bajar?id=5418', oficial: true },
    ley1582: { n: 'Ministerio de Economía · Ley 1582 de 01/10/2024 (sube el aporte patronal solidario de 3 % a 3,5 %)', url: 'https://www.economiayfinanzas.gob.bo/sites/default/files/2024-10/L15821807NCPP.pdf', oficial: true },
    ds986: { n: 'Lexivox · DS 986 de 21/09/2011, aporte patronal del 2 % para vivienda (texto compilado, no oficial)', url: 'https://www.lexivox.org/norms/BO-DS-N986.html', oficial: false },
    ley924: { n: 'Infoleyes · Ley 924 de 15/04/1987, aporte patronal del 10 % al seguro de salud (texto compilado, no oficial)', url: 'https://bolivia.infoleyes.com/norma/2271/ley-924', oficial: false }
  };

  const DEPARTAMENTOS = {
    'La Paz': ['La Paz', 'El Alto', 'Viacha', 'Achocalla', 'Copacabana'],
    'Santa Cruz': ['Santa Cruz de la Sierra', 'Montero', 'Warnes', 'La Guardia', 'Cotoca', 'El Torno', 'Camiri'],
    'Cochabamba': ['Cochabamba', 'Quillacollo', 'Sacaba', 'Tiquipaya', 'Colcapirhua', 'Vinto'],
    'Chuquisaca': ['Sucre', 'Monteagudo'],
    'Oruro': ['Oruro'],
    'Potosí': ['Potosí', 'Uyuni', 'Villazón', 'Tupiza'],
    'Tarija': ['Tarija', 'Yacuiba', 'Bermejo'],
    'Beni': ['Trinidad', 'Riberalta', 'Guayaramerín'],
    'Pando': ['Cobija']
  };
  const FORMAS = [['unipersonal', 'Empresa unipersonal (un solo dueño)'], ['sociedad', 'Sociedad (S.R.L., con socios)'], ['otra', 'Otra forma o todavía no lo sé']];
  const LOCALES = [['alquilado', 'Local alquilado'], ['propio', 'Local propio'], ['puesto', 'Puesto autorizado (vía pública, feria o mercado)']];
  const ALIMENTOS = [['elabora', 'Preparo y cocino los alimentos'], ['manipula', 'Solo sirvo o armo alimentos que compro preparados'], ['envasados', 'Además vendo productos envasados con mi marca a otras tiendas'], ['reventa', 'Solo revendo productos envasados por otros (no preparo ni sirvo comida)']];

  /* Respuestas por defecto a partir de la configuración del negocio (el usuario las confirma). */
  function asegurar(cfg) {
    const f = cfg.formal = cfg.formal || {}, per = cfg.personal || {}, tipo = (cfg.identidad || {}).tipo;
    // V5.3.1: la ubicación registrada en el paso 1 propone el departamento y el municipio (el usuario puede cambiarlos)
    const u = cfg.ubicacion || null, depU = u && DEPARTAMENTOS[u.depto] ? u.depto : '', ciuU = u ? String(u.ciudad || '').trim() : '';
    if (f.departamento === undefined) f.departamento = depU;
    if (f.municipio === undefined) f.municipio = depU && ciuU ? (DEPARTAMENTOS[depU].includes(ciuU) ? ciuU : 'otro') : '';
    if (f.municipioOtro === undefined) f.municipioOtro = f.municipio === 'otro' ? ciuU : '';
    if (f.forma === undefined) f.forma = '';
    if (f.trabajadores === undefined) f.trabajadores = (per.puestos || []).some(x => +x.cantidad > 0) ? 'si' : 'no';
    if (f.local === undefined) f.local = tipo === 'puesto' || (u && u.tipoLocal === 'puesto') ? 'puesto' : 'alquilado';
    if (f.alimentos === undefined) f.alimentos = 'elabora';
    if (!f.estados || typeof f.estados !== 'object') f.estados = {};
    return f;
  }
  function faltan(f) {
    const x = [];
    if (!f.departamento) x.push('Elige tu departamento.');
    if (!f.municipio || (f.municipio === 'otro' && !String(f.municipioOtro || '').trim())) x.push('Elige o escribe tu municipio.');
    if (!f.forma) x.push('Elige la forma jurídica prevista.');
    return x;
  }
  const municipioDe = f => f.municipio === 'otro' ? String(f.municipioOtro || '').trim() : f.municipio;

  /* Licencia de funcionamiento según el municipio: solo se detalla lo verificado. */
  function municipal(f) {
    const m = municipioDe(f), puesto = f.local === 'puesto';
    const gen = { tipo: 'obligatorio', que: [], docs: [], costo: 'No se verificó una tarifa oficial para tu municipio: consúltala en tu gobierno municipal.', plazo: 'No se verificó un plazo oficial para tu municipio.', links: [], pend: [] };
    gen.que.push({ tipo: 'obligatorio', t: `Solicita la licencia de funcionamiento de tu actividad económica en el Gobierno Autónomo Municipal de ${m || 'tu municipio'}. Sin licencia emitida no debes abrir.` });
    if (puesto) gen.que.push({ tipo: 'pendiente', t: 'Si vendes en la vía pública, una feria o un mercado, necesitas además la autorización del municipio (o del mercado) para usar ese espacio. Sus requisitos no se verificaron: pregúntalos en tu alcaldía.' });
    if (m === 'La Paz') {
      gen.que.push({ tipo: 'obligatorio', t: 'En La Paz se tramita en la plataforma iGob 24/7 o en una plataforma de atención (PIAC). Iniciar el trámite no autoriza a funcionar: solo la licencia emitida.' });
      gen.docs = ['Persona natural: registro ciudadano (cédula de identidad) en iGob 24/7; fotografía del letrero con sus medidas y del frente del inmueble; NIT o inscripción en el Régimen Simplificado.',
        'Persona jurídica (sociedad): registro de la persona jurídica en iGob 24/7, testimonio de constitución, matrícula de comercio (SEPREC), NIT, poder del representante legal y las fotografías del letrero y del frente.'];
      gen.costo = 'Sin costo (según la ficha del GAMLP). La patente municipal se paga aparte.';
      gen.plazo = 'De 2 a 15 días hábiles (licencia con inspección).';
      gen.links = ['lpz', 'lpzSin', 'igob'];
      gen.pend.push('La ficha del GAMLP no menciona expresamente restaurantes ni requisitos sanitarios: confirma en la Unidad de Actividades Económicas si tu actividad va «con» o «sin» inspección.');
    } else if (m === 'Santa Cruz de la Sierra') {
      gen.que.push({ tipo: 'obligatorio', t: 'En Santa Cruz de la Sierra la licencia la otorga el Gobierno Autónomo Municipal (Secretaría de Administración Tributaria); hay un portal de trámites digitales.' });
      gen.que.push({ tipo: 'condicionado', t: 'Ficha ambiental: la Ley Autonómica Municipal 1879 abrogó la Ordenanza Municipal 091/2006, que la exigía para la licencia de funcionamiento (según la prensa, desde el 1/07/2026 para actividades de bajo impacto). Las obligaciones ambientales nacionales siguen vigentes: confirma en el GAMSCS si tu cocina queda exenta.' });
      gen.que.push({ tipo: 'condicionado', t: 'Exención para emprendimientos nuevos: la Ley Autonómica Municipal 1889 (11/09/2026, «ley transitoria de atracción de inversiones y exención tributaria para nuevos emprendimientos») figura en la Gaceta Municipal. Según la prensa, exonera de patentes y tasas municipales el primer año de funcionamiento y excluye a los locales de consumo y expendio de bebidas alcohólicas. El texto oficial es un escaneo que no se pudo leer: confirma requisitos y plazo para acogerte.' });
      if (puesto) gen.que.push({ tipo: 'condicionado', t: 'Si tu puesto está en un centro de abastecimiento (mercado) municipal, el uso del puesto se autoriza por contrato con la Secretaría Municipal de Seguridad Ciudadana; el Decreto Municipal 18/2021 exige buenas prácticas de manipulación e higiene y limpieza y desinfección profunda del puesto cuatro veces al año.' });
      gen.docs = ['Los requisitos vigentes de la licencia nueva están en el portal de Trámites Digitales y en el Servicio de Administración Tributaria del GAMSCS: sus páginas no permiten la lectura automática y no se pudieron verificar en esta revisión.'];
      gen.links = ['sczDig', 'sczSat', 'scz', 'sczGaceta', 'sczLey1889', 'sczExencion'].concat(puesto ? ['sczMercados'] : []);
      gen.pend.push('Requisitos documentales, costo y plazo de la licencia nueva en Santa Cruz de la Sierra: pendientes de confirmar en el GAMSCS (la prensa de 2024 habló de 3 documentos y 24 horas por la vía digital, sin detallarlos).');
    } else if (m === 'Sucre') {
      gen.que.push({ tipo: 'condicionado', t: 'En Sucre, si vendes bebidas alcohólicas (un restaurante que sirve cerveza, por ejemplo), rige además el Decreto Municipal 89/24: licencia anual, trámite de 13 días hábiles y condiciones de seguridad (ventilación, salidas, extintores, botiquín y cámaras).' });
      gen.que.push({ tipo: 'obligatorio', t: 'En Sucre, el Reglamento RG.M. 144/2007 publicado en la Gaceta Municipal fija el trámite en la Jefatura de Ingresos: presentación de requisitos, orden de pago, inspección (obligatoria en todos los casos) y registro; plazo máximo de 5 días hábiles si cumples los requisitos. Las actividades de mayor impacto pasan por un proceso con certificación previa, que puede incluir una tarjeta de control de inspección sanitaria.' });
      gen.docs = ['Persona natural (RG.M. 144/2007, art. 18): fotocopia de la cédula de identidad del propietario o encargado; factura de luz o agua de su domicilio y del local; formulario RAE llenado; poder notarial si no tramita personalmente. Presenta los originales para verificar.',
        'Persona jurídica: cédula del representante legal, factura de luz o agua del local, formulario RAE, testimonio de constitución y poder del representante, y fotocopia del NIT.'];
      gen.plazo = 'Hasta 5 días hábiles si cumples los requisitos (RG.M. 144/2007, art. 9). Confirma que el reglamento sigue vigente.';
      gen.costo = 'El reglamento remite el valor de la carpeta y el derecho de registro a otra norma: no se verificó el monto. La patente municipal se paga aparte.';
      gen.links = ['sucreLic', 'sucre'];
      gen.pend.push('El texto publicado del RG.M. 144/2007 conserva notas de borrador y no indica vigencia ni renovación: confirma en el GAM de Sucre si sigue vigente y si un restaurante va por el proceso con certificación previa.');
    } else {
      gen.pend.push(`Los requisitos, el costo y el plazo de la licencia en ${m || 'tu municipio'} no se verificaron en esta revisión: consúltalos directamente en tu gobierno municipal.`);
      gen.sinEnlace = `No se verificó un enlace oficial del Gobierno Autónomo Municipal de ${m || 'tu municipio'}: búscalo en su sitio web o acude a sus oficinas.`;
    }
    if (f.forma === 'sociedad' && m !== 'La Paz') gen.docs.push('Si eres sociedad, ten a mano la matrícula de comercio, el NIT y el poder de tu representante legal: los municipios suelen pedirlos (confírmalo).');
    gen.que.push({ tipo: 'obligatorio', t: 'Paga cada año la patente municipal de tu actividad. El simulador ya la incluye en «Patente y tasas municipales».' });
    return gen;
  }

  /* Lista de pasos adaptada a las respuestas y, si existe, al resultado de la evaluación financiera (régimen tributario). */
  function guia(cfg, ev) {
    const f = asegurar(cfg), F = faltan(f); if (F.length) return { listo: false, faltan: F, pasos: [] };
    const soc = f.forma === 'sociedad', otra = f.forma === 'otra', trab = f.trabajadores === 'si', regimen = ev && ev.ok ? ev.regimen : null, m = municipioDe(f), pasos = [];
    const P = o => pasos.push({ estado: f.estados[o.id] || 'pendiente', docs: [], pend: [], links: [], ...o });

    P({ id: 'forma', n: 'Elige la forma jurídica', tipo: 'obligatorio',
      que: [{ tipo: 'obligatorio', t: soc ? 'Vas a constituir una sociedad. La más común para un negocio pequeño es la Sociedad de Responsabilidad Limitada (S.R.L.): se constituye con escritura pública ante notario y luego se inscribe en SEPREC.' : otra ? 'Antes de inscribirte decide si serás empresa unipersonal o sociedad: de eso dependen los trámites y los costos.' : 'Como empresa unipersonal eres el único dueño. Es la forma más simple y barata de inscribir: el trámite en SEPREC es en línea y cuesta Bs 130.' },
        { tipo: 'recomendacion', t: 'Diferencia práctica: en la empresa unipersonal decides solo y no necesitas notario; en una S.R.L. compartes la propiedad con socios, necesitas escritura pública ante notario y publicación en la Gaceta, y se rige por el Código de Comercio (arts. 195 a 216). Pregunta a un abogado cómo responde cada forma por las deudas del negocio antes de elegir.' },
        { tipo: 'recomendacion', t: 'Si tienes dudas, consulta con un abogado o contador antes de inscribirte: cambiar de forma después cuesta más.' }],
      paraQue: 'Define quién es el dueño legal del negocio, quién responde por sus deudas y qué trámites debes hacer.',
      donde: 'Es una decisión tuya; la sociedad se formaliza ante un notario de fe pública y en SEPREC.',
      costo: 'Inscripción en SEPREC: empresa unipersonal Bs 130; S.R.L. Bs 455 más Bs 192 de publicación en la Gaceta Electrónica. Los honorarios del notario no tienen una tarifa verificada en esta revisión.',
      plazo: 'No aplica.', links: ['seprec1', 'seprec2'] });

    P({ id: 'seprec', n: 'Inscríbete en el Registro de Comercio (SEPREC)', tipo: 'obligatorio',
      que: [{ tipo: 'obligatorio', t: soc ? 'Inscribe la sociedad: control de homonimia (nombre disponible), formulario virtual, testimonio de constitución, poder del representante si corresponde, pago y publicación en la Gaceta Electrónica. Recibes la Matrícula de Comercio.' : 'Inscribe tu empresa unipersonal con el formulario virtual del portal de SEPREC (se aprueba con Ciudadanía Digital) y paga en línea. Descargas la Matrícula de Comercio con código QR.' },
        { tipo: 'obligatorio', t: 'Renueva la matrícula cada año (Trámite 10 de SEPREC).' },
        { tipo: 'pendiente', t: 'Si tu negocio queda en el Régimen Tributario Simplificado, confirma con SEPREC si te corresponde inscribirte: en esta revisión no se encontró una regla oficial que lo aclare.' }],
      paraQue: 'Inscribe tu negocio en el Registro de Comercio y te entrega la Matrícula de Comercio. Otros trámites la piden: por ejemplo, el ROE del Ministerio de Trabajo (empresas con fines de lucro) y la licencia de funcionamiento de La Paz para sociedades.',
      donde: 'Portal de trámites de SEPREC (tramites.seprec.gob.bo), con Ciudadanía Digital. Las sociedades presentan además los documentos en una plataforma de SEPREC, salvo el trámite virtual con notario del SINPLU.',
      docs: soc ? ['Formulario virtual de inscripción (declaración jurada) aprobado con Ciudadanía Digital del representante legal.', 'Testimonio de la escritura pública de constitución.', 'Testimonio de poder del representante legal, si la constitución no lo nombra.', 'Comprobante de pago y de publicación en la Gaceta Electrónica.']
        : ['Formulario virtual de inscripción (declaración jurada) aprobado con tu Ciudadanía Digital.', 'Pago en la plataforma habilitada.', 'Solo si tu actividad está regulada por ley: la autorización del ente regulador en PDF.'],
      costo: soc ? 'Inscripción de S.R.L.: Bs 455 + publicación en la Gaceta Bs 192. Renovación anual: Bs 455.' : 'Inscripción de empresa unipersonal: Bs 130. Renovación anual: Bs 260.',
      plazo: soc ? 'Control de homonimia: hasta 8 horas hábiles; reserva del nombre: 10 días hábiles; inscripción: 24 horas desde el día hábil siguiente a la presentación.' : 'Según SEPREC, se resuelve al momento de realizado el pago.',
      links: [soc ? 'seprec2' : 'seprec1', 'seprec10', 'seprecT'] });

    const rtsTxt = 'Régimen Tributario Simplificado (RTS, DS 24484 con los montos del DS 3698): para pequeños negocios con capital de hasta Bs 60.000 y ventas de hasta Bs 184.000 al año, y con un precio por plato dentro del límite para vivanderos. Reemplaza al IVA, el IT y el IUE: pagas una cuota fija cada bimestre según tu capital (de Bs 47 a Bs 350), no puedes emitir facturas y debes exigirlas a tus proveedores del régimen general.';
    const genTxt = 'Régimen general: emites facturas y declaras cada mes el IVA (13 %) y el IT (3 %); al cierre de la gestión, el IUE (25 % de la utilidad).';
    P({ id: 'sin', n: 'Obtén tu NIT y define tu régimen tributario (SIN)', tipo: 'obligatorio',
      que: [{ tipo: 'obligatorio', t: 'Inscríbete en el Padrón Nacional de Contribuyentes del Servicio de Impuestos Nacionales y registra tu actividad económica (venta de comidas). El trámite se puede iniciar en línea (SIAT en línea) o en una plataforma del SIN; el SIN puede inspeccionar tu domicilio.' },
        { tipo: 'obligatorio', t: regimen === 'rts' ? `Con tus datos, tu negocio entraría en el ${rtsTxt}` : regimen === 'general' ? `Con tus ventas estimadas te corresponde el ${genTxt} ${ev.excRTS && ev.excRTS.length ? 'Superas el RTS por: ' + ev.excRTS.join('; ') + '.' : ''}` : `${genTxt} O el ${rtsTxt}` },
        { tipo: 'pendiente', t: 'Precio máximo por plato en el RTS: el DS 24484 original fijaba Bs 100 para vivanderos y prevé actualizarlo; el simulador usa Bs 148. No se encontró la norma que fija el monto vigente: confírmalo en el SIN.' },
        { tipo: 'pendiente', t: 'La Ley 1733 (27/05/2026) cambiará el IVA a «por fuera» del precio cuando se publique su decreto reglamentario; el SIN prepara los sistemas de facturación (pruebas hasta el 16/11/2026). Confirma si ya está vigente.' },
        { tipo: 'pendiente', t: 'El «Régimen Tributario Especial» del 5 % se anunció en un proyecto de ley de febrero de 2026, pero no forma parte de la Ley 1733 aprobada. No lo consideres vigente salvo que el SIN lo confirme.' }],
      paraQue: 'El NIT te identifica ante Impuestos: sin él no puedes facturar ni operar legalmente, y lo piden SEPREC, la alcaldía y el Ministerio de Trabajo.',
      donde: 'Servicio de Impuestos Nacionales: SIAT en línea o plataformas de atención.',
      docs: ['Los documentos los fija el Anexo Técnico de la RND 102500000017 (vigente desde el 2/06/2025) según tu tipo de contribuyente y actividad; no se pudo leer en esta revisión. Ten a mano tu cédula de identidad, la dirección del negocio y, si eres sociedad, la matrícula de comercio y el poder del representante (pendiente de confirmar).'],
      costo: 'No se verificó una tarifa oficial para la inscripción (pendiente de confirmar).',
      plazo: 'Inspección del domicilio: hasta 5 días hábiles si lo solicitas en línea, o hasta 10 días hábiles si es presencial (RND 102500000017, art. 7).',
      links: ['sin', 'sinRnc', 'rts', 'ds3698', 'ley1733', 'fact1733', 'rte'] });

    const mu = municipal(f);
    P({ id: 'municipal', n: `Licencia de funcionamiento (${m})`, tipo: 'obligatorio', que: mu.que,
      paraQue: 'Autoriza a tu local a funcionar en ese lugar y para esa actividad. Sin licencia, la alcaldía puede clausurar el negocio.',
      donde: `Gobierno Autónomo Municipal de ${m}.`, docs: mu.docs, costo: mu.costo, plazo: mu.plazo, links: mu.links, sinEnlace: mu.sinEnlace || '', pend: mu.pend });

    const alim = [
      { tipo: 'condicionado', t: 'Como vendes comida, el control de calidad y sanidad de lo que elaboras y vendes corresponde a tu gobierno municipal (Constitución Política del Estado, art. 302, citada en la guía de seguridad alimentaria). Pregunta qué certificado o carné sanitario deben tener las personas que manipulan alimentos y si tu local necesita una inspección sanitaria antes de abrir.' },
      { tipo: 'pendiente', t: `Los requisitos sanitarios exactos (carné de manipulador, cursos, inspecciones y su costo) en ${m} no se verificaron en esta revisión.` }];
    if (f.departamento === 'Santa Cruz') alim.splice(1, 0, { tipo: 'condicionado', t: 'En el departamento de Santa Cruz, el carnet sanitario para trabajar con alimentos lo emite la Unidad de Inocuidad y Control Sanitario del SEDES (Gobernación). Según la prensa (12/08/2026) ya se tramita en línea: cédula de identidad, NIT válido, ubicación del establecimiento y fotografías; las brigadas del SEDES toman muestras en el lugar de trabajo. Costo y vigencia no verificados.' });
    if (f.alimentos === 'envasados') alim.push({ tipo: 'condicionado', t: 'Si vendes alimentos preenvasados con etiqueta (por ejemplo, salsas o salteñas congeladas para otras tiendas), necesitas el número de registro sanitario del SENASAG y un etiquetado según la norma NB 314001 (DS 26510). No alcanza a lo que envasas en tu local frente al cliente el mismo día.' });
    alim.push({ tipo: 'recomendacion', t: 'Aplica buenas prácticas de manipulación: lavado de manos, cadena de frío para lo perecible, separación de alimentos crudos y cocidos, y registro de proveedores.' });
    P({ id: 'sanitario', n: 'Requisitos sanitarios', tipo: 'condicionado', que: alim,
      paraQue: 'Protege la salud de tus clientes y evita sanciones o clausuras por problemas de higiene.',
      donde: `Gobierno Autónomo Municipal de ${m} (control sanitario de alimentos)${f.alimentos === 'envasados' ? ' y SENASAG (registro sanitario de productos envasados)' : ''}.`,
      costo: 'No se verificó una tarifa oficial (pendiente de confirmar).', plazo: 'No se verificó un plazo oficial.', links: ['alimentos'].concat(f.departamento === 'Santa Cruz' ? ['sedesScz'] : [], f.alimentos === 'envasados' ? ['ds26510'] : []),
      pend: [`Requisitos sanitarios municipales en ${m}: pendientes de confirmar.`] });

    P({ id: 'seguridad', n: 'Seguridad del local y prevención de incendios', tipo: 'condicionado',
      que: [{ tipo: 'condicionado', t: 'La Ley 449 de Bomberos (art. 32) exige, para el funcionamiento de actividades comerciales, la certificación de la Dirección Departamental de Bomberos de la Policía Boliviana, coordinada con el gobierno municipal. El certificado de prevención y protección contra incendios depende del nivel de riesgo del inmueble (art. 3).' },
        { tipo: 'pendiente', t: `Si en ${m} piden ese certificado para un local de comida como el tuyo, y con qué requisitos y costo, no se verificó: pregúntalo en tu alcaldía y en Bomberos de ${f.departamento}.` },
        { tipo: 'recomendacion', t: f.local === 'puesto' ? 'En un puesto con garrafa: revisa mangueras y reguladores, ten un extintor a mano y no cocines bajo toldos que se quemen fácilmente.' : 'Ten extintores adecuados para cocina, botiquín, salida libre y señalizada, y revisa la instalación de gas y electricidad. ' + (f.local === 'alquilado' ? 'En un local alquilado, acuerda por escrito con el propietario quién paga las adecuaciones.' : '') }],
      paraQue: 'Reduce el riesgo de incendios y accidentes; es parte de los requisitos para funcionar donde se exige.',
      donde: `Dirección Departamental de Bomberos de ${f.departamento} y Gobierno Autónomo Municipal de ${m}.`,
      costo: 'No se verificó una tarifa oficial.', plazo: 'No se verificó un plazo oficial.', links: ['bomberos'] });

    P({ id: 'laboral', n: 'Obligaciones laborales', tipo: trab ? 'obligatorio' : 'condicionado',
      que: trab ? [
        { tipo: 'obligatorio', t: 'Inscríbete en el Registro Obligatorio de Empleadores (ROE) del Ministerio de Trabajo en su Oficina Virtual de Trámites (OVT). Piden NIT y, para empresas con fines de lucro, la matrícula de comercio.' },
        { tipo: 'obligatorio', t: 'Afilia tu empresa a un ente gestor de salud (por ejemplo, la Caja Nacional de Salud) dentro de los 5 días hábiles de iniciada la actividad, y a cada trabajador dentro de los 5 días hábiles de empezar a trabajar (Reglamento de la ASUSS).' },
        { tipo: 'obligatorio', t: 'Registra a cada trabajador en la Gestora Pública de la Seguridad Social: el trabajador se registra dentro de los 10 días hábiles de empezar. Cada mes retienes su aporte laboral (12,71 %) y pagas el aporte patronal de largo plazo (7,21 %: aporte patronal solidario 3,5 % desde octubre de 2024 por la Ley 1582, prima de riesgo profesional 1,71 % y vivienda 2 %) hasta el último día hábil del mes siguiente. Al seguro de salud pagas además el 10 % del total ganado. En total, 17,21 % sobre el total ganado, como usa el simulador.' },
        { tipo: 'obligatorio', t: 'Paga al menos el salario mínimo nacional por jornada completa, presenta las planillas en la OVT y paga el aguinaldo cada año. El simulador ya suma el aporte a salud y a la Gestora y el aguinaldo a tus sueldos.' },
        { tipo: 'pendiente', t: 'Costo del ROE, visado de contratos y calendario de planillas: no se verificaron en esta revisión; confírmalos en el Ministerio de Trabajo.' }]
        : [{ tipo: 'pendiente', t: 'Sin trabajadores no pagas aportes. Según una guía no oficial, las empresas deben inscribirse en el ROE aunque no tengan personal: confírmalo en el Ministerio de Trabajo.' },
          { tipo: 'recomendacion', t: 'Si más adelante contratas a alguien, haz estos trámites antes de que empiece a trabajar.' }],
      paraQue: 'Protege a tus trabajadores (salud, jubilación, riesgos) y evita multas e intereses por aportes atrasados.',
      donde: 'Ministerio de Trabajo (OVT), un ente gestor de salud de corto plazo y la Gestora Pública de la Seguridad Social.',
      docs: trab ? ['NIT y credenciales del SIN para la OVT.', 'Matrícula de comercio (empresas con fines de lucro).', 'Contrato de trabajo y datos de cada trabajador.'] : [],
      costo: 'No se verificó una tarifa oficial del ROE. Los aportes dependen de los sueldos.', plazo: trab ? 'Afiliación al seguro de salud: 5 días hábiles. Registro en la Gestora: 10 días hábiles. Aportes: hasta el último día hábil del mes siguiente.' : 'No aplica mientras no contrates.',
      links: ['ovt', 'ovtRoe', 'asuss', 'gestora35', 'ley1582', 'ds986', 'ley924', 'gestora'] });

    P({ id: 'posteriores', n: 'Obligaciones después de abrir', tipo: 'obligatorio',
      que: [{ tipo: 'obligatorio', t: regimen === 'rts' ? 'RTS: paga tu cuota cada bimestre y conserva las facturas de tus compras.' : 'Emite factura por cada venta con el sistema de facturación del SIN, lleva el registro de compras y ventas y presenta cada mes las declaraciones del IVA y del IT; al cierre de la gestión, la del IUE.' },
        { tipo: 'obligatorio', t: 'Renueva cada año la matrícula de comercio (SEPREC) y paga la patente municipal; renueva la licencia de funcionamiento cuando tu municipio lo exija.' },
        { tipo: 'condicionado', t: trab ? 'Cada mes: sueldos, aportes a la Gestora y al seguro de salud, y planillas en la OVT. Cada año: aguinaldo.' : 'Si contratas personal, se suman las obligaciones laborales mensuales.' },
        { tipo: 'condicionado', t: 'Mantén las condiciones sanitarias y de seguridad: el municipio puede inspeccionar tu local.' },
        { tipo: 'recomendacion', t: 'Abre una cuenta bancaria solo para el negocio y registra tus retiros personales: es la misma separación entre dinero del negocio y dinero personal que usa el simulador.' },
        { tipo: 'pendiente', t: 'Las fechas exactas de vencimiento dependen del último dígito del NIT y del calendario del SIN: revísalas en impuestos.gob.bo.' }],
      paraQue: 'Mantener tu negocio en regla evita multas, intereses y clausuras.',
      donde: 'SIN, SEPREC, gobierno municipal y, si tienes personal, Ministerio de Trabajo, Gestora y ente gestor de salud.',
      costo: 'Renovación de matrícula: Bs 260 (unipersonal) o Bs 455 (S.R.L.). Los demás pagos dependen de tus ventas, sueldos y municipio.', plazo: 'Mensual, bimestral o anual según cada obligación.',
      links: ['sin', 'seprec10', 'gestora'] });

    /* V5.3.1 · personalización: a cada trámite se le agrega por qué le corresponde a ESTE negocio, si aplica ahora y si su costo
       y su plazo están verificados (si no, la interfaz no muestra un monto). No se agrega ningún requisito nuevo. */
    const al = f.alimentos, puesto = f.local === 'puesto', ICONOS = { forma: 'users', seprec: 'receipt', sin: 'coin', municipal: 'building', sanitario: 'shield', seguridad: 'warn', laboral: 'users', posteriores: 'calendar' };
    const PORQUE = {
      forma: 'Porque antes de inscribirte debes decidir si el negocio estará a tu nombre o tendrá socios: de eso dependen los demás trámites.',
      seprec: `Porque vas a abrir ${soc ? 'una sociedad' : 'un negocio'} con fines de lucro y otros trámites piden la matrícula de comercio.${regimen === 'rts' ? ' Como tu negocio quedaría en el Régimen Simplificado, confirma con SEPREC si te corresponde.' : ''}`,
      sin: `Porque venderás ${al === 'reventa' ? 'productos' : 'comida'} y sin NIT no puedes operar legalmente.${regimen ? ` Con tus datos quedarías en el ${regimen === 'rts' ? 'Régimen Tributario Simplificado' : 'régimen general'}.` : ''}`,
      municipal: `Porque tu negocio funcionará en ${m}${puesto ? ', en un puesto' : ', en un local'}: la alcaldía autoriza cada actividad en su lugar.`,
      sanitario: al === 'reventa' ? 'Porque vendes alimentos, aunque no los prepares. Confirma en tu municipio qué te exigen: los requisitos para quienes cocinan podrían no aplicarte.' : al === 'manipula' ? 'Porque sirves o armas alimentos para tus clientes.' : `Porque preparas alimentos para tus clientes${al === 'envasados' ? ' y además vendes productos envasados con tu marca' : ''}.`,
      seguridad: `Porque tu ${puesto ? 'puesto' : 'local'} recibe clientes${al === 'elabora' || al === 'envasados' ? ' y tiene cocina (gas, fuego y electricidad)' : ''}.`,
      laboral: trab ? 'Porque tendrás trabajadores: hay que asegurarlos y pagar sus aportes desde el primer día.' : 'Por ahora no tienes trabajadores. Te corresponderá si contratas a alguien.',
      posteriores: 'Porque, una vez abierto, hay pagos y renovaciones periódicas para seguir en regla.' };
    const sanit = pasos.find(p => p.id === 'sanitario');
    if (al === 'reventa' && sanit) { sanit.que.unshift({ tipo: 'pendiente', t: 'No preparas ni sirves comida: confirma en tu municipio si igual te piden carné sanitario o inspección para vender productos envasados. No se verificó una regla específica para tu caso.' }); sanit.paraQue = 'Asegura que los alimentos que vendes se conserven bien y protege la salud de tus clientes.' }
    const nv = t => !t || /^No se verificó|^No aplica|pendiente de confirmar/i.test(t);
    pasos.forEach(p => { p.porque = PORQUE[p.id] || ''; p.icono = ICONOS[p.id] || 'receipt'; p.aplica = p.id === 'laboral' ? trab : true; p.costoVerif = !nv(p.costo); p.plazoVerif = !nv(p.plazo) });
    const necesarios = pasos.filter(p => p.aplica), noAplican = pasos.filter(p => !p.aplica);
    const hechos = necesarios.filter(p => p.estado === 'completado').length;
    return { listo: true, faltan: [], pasos, necesarios, noAplican, hechos, total: necesarios.length, obligatorios: necesarios.filter(p => p.tipo === 'obligatorio').length, municipio: m, verificado: VERIFICADO };
  }

  return { VERIFICADO, TIPOS, ESTADOS, FUENTES, DEPARTAMENTOS, FORMAS, LOCALES, ALIMENTOS, asegurar, faltan, guia, municipioDe };
});
