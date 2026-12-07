/* Alquileres comerciales y referencias de mercado de Santa Cruz de la Sierra (V5.3).
   BASE ACTUALIZABLE: cada registro es un anuncio observado en un portal, con su fuente, enlace y fecha de consulta.
   Para actualizar: agregar o quitar filas en ANUNCIOS (mismo formato) y cambiar CONSULTA; los rangos se recalculan solos.

   Reglas de la base (no se inventa nada):
   - Solo alquileres COMERCIALES. No hay alquileres residenciales. Oficinas, consultorios y showrooms se marcan «oficina»;
     locales donde el anuncio menciona restaurante, resto bar o cocina comercial se marcan «gastro»; locales de más de 300 m²,
     galpones y edificios «grande»; kioscos y tiendas de menos de 12 m² «kiosko». El resto, «local».
   - Precio: si el anuncio publica el monto en bolivianos, se usa ese monto (bs). Si solo hay dólares (usd), se convierte con
     el tipo de cambio que elija el usuario. Se observó que el portal muestra en dólares, a 6,96–7,00 Bs/US$, anuncios que
     el dueño publicó en bolivianos (p. ej. Bs 3.000 → US$ 431; Bs 3.600 → US$ 517); otros anuncios recientes en dólares
     usan un tipo de cambio cercano al oficial actual (Bs 4.200 → US$ 350). Por eso el tipo de cambio es un supuesto visible.
   - Fecha: la fecha de publicación solo se conoce en los anuncios cuya ficha se abrió (verif = 1); en el resto es null.
   - excl: motivo por el que un anuncio NO entra en los rangos (error evidente de superficie o moneda, duplicado, anticrético,
     fuera del municipio). Se conserva para que la exclusión sea auditable.
   - Zonas: la que indica el portal, salvo que el título nombre la Av. Mutualista o la Doble Vía La Guardia.
   Datos de demanda y perfil de consumidores: NO hay fuentes cuantitativas verificables por zona; se informa así. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ALQ = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const CONSULTA = '2026-11-17';
  const IC = 'https://www.infocasas.com.bo/', ICP = n => `${IC}alquiler/locales-comerciales/santa-cruz${n > 1 ? '/pagina' + n : ''}`, MB = 'https://mobiliario.app/listings/';
  const TC = { portal: 6.96, bcb: 11.67, bcbFecha: '2026-11-13', bcbFuente: 'https://www.bcb.gob.bo/bcb_tco_publico_ultima_cotizacion.php' };
  const ZONAS = {
    centro: { n: 'Centro (casco viejo, 1.er anillo)', datos: true },
    norte: { n: 'Zona Norte (Av. Banzer, Beni, Alemana, Hamacas)', datos: true },
    equipetrol: { n: 'Equipetrol (Av. San Martín, Sirari)', datos: true },
    mutualista: { n: 'Av. Mutualista', datos: true },
    este: { n: 'Zona Este (Paragua, Virgen de Luján, Cumavi)', datos: true },
    sur: { n: 'Zona Sur (2.º anillo sur, Santos Dumont, Melchor Pinto)', datos: true },
    doblevia: { n: 'Doble Vía La Guardia', datos: true },
    oeste: { n: 'Zona Oeste (radiales 17–19, 2.º anillo oeste)', datos: true },
    plan3000: { n: 'Plan Tres Mil', datos: false },
    villa1mayo: { n: 'Villa Primero de Mayo', datos: false },
    pampa: { n: 'Pampa de la Isla', datos: false },
    loslotes: { n: 'Los Lotes', datos: false }
  };
  const TIPOS = { local: 'Local comercial', gastro: 'Local apto para gastronomía', oficina: 'Oficina, consultorio o showroom', grande: 'Local grande, galpón o edificio', kiosko: 'Kiosko o tienda pequeña' };
  /* [código, fuente, zona, ubicación, tipo, m², Bs publicado, US$ del portal, fecha publicación, ficha abierta, condiciones, exclusión, enlace] */
  const A = [
    ['193377961', 'InfoCasas', 'norte', 'Av. Alemana entre 2.º y 3.er anillo', 'local', 52, 3850, 550, '2026-02-10', 1, '1 mes adelantado, 1 mes de garantía, 1 mes de comisión inmobiliaria; con factura', '', IC + 'local-comercialsobre-av-alemana-en-alquiler-a-solo-bs-3850/193377961'],
    ['194545831', 'InfoCasas', 'norte', 'Av. Banzer entre 2.º y 3.er anillo', 'local', 50, 4200, 350, '2026-11-12', 1, '1 mes de alquiler, 2 meses de garantía (en 2 pagos), 1 mes de servicio inmobiliario; cocina integrada', '', IC + 'local-a-estrenar-3er-av-banzer/194545831'],
    ['194149468', 'InfoCasas', 'norte', 'Av. Cristóbal de Mendoza y 2.º anillo (El Cristo), local 1', 'local', 70, 10000, 910, '2026-08-22', 1, 'Primer mes adelantado, garantía, comisión inmobiliaria', '', IC + 'en-alquiler-locales-comerciales-zona-norte-av-cristobal-de-mendoza/194149468'],
    ['194149475', 'InfoCasas', 'norte', 'Av. Cristóbal de Mendoza y 2.º anillo (El Cristo), local 2', 'local', 100, 12000, 1100, '2026-08-22', 1, 'Primer mes adelantado, garantía, comisión inmobiliaria', '', IC + 'en-alquiler-locales-comerciales-zona-norte-av-cristobal-de-mendoza/194149468'],
    ['194149478', 'InfoCasas', 'norte', 'Av. Cristóbal de Mendoza y 2.º anillo (El Cristo), local 3', 'local', 240, 28000, 2550, '2026-08-22', 1, 'Primer mes adelantado, garantía, comisión inmobiliaria', '', IC + 'en-alquiler-locales-comerciales-zona-norte-av-cristobal-de-mendoza/194149468'],
    ['194010989', 'InfoCasas', 'norte', 'Av. Cristóbal de Mendoza esq. Banzer, corporativo', 'grande', 700, 50000, 5000, null, 0, '', '', ICP(1)],
    ['190693972', 'InfoCasas', 'norte', 'Av. Roca y Coronado entre 2.º y 3.er anillo', 'local', 100, null, 1000, null, 0, 'US$ 1.000 con factura (US$ 850 sin factura); 1 mes, garantía y comisión', '', ICP(1)],
    ['191021141', 'InfoCasas', 'norte', 'Av. Banzer, 6.º anillo', 'local', 40, 2500, 360, null, 0, '', '', ICP(1)],
    ['193251343', 'InfoCasas', 'norte', '6.º anillo entre Av. Beni y Av. Banzer', 'gastro', 41, null, 503, '2026-01-07', 1, 'Título: «para oficina o restaurante»; 2 garajes; no acepta créditos', '', IC + 'en-alquiler-local-comercial-para-oficina-o-restaurante-zona-norte/193251343'],
    ['194149491', 'InfoCasas', 'norte', 'Av. Radial 27 y 4.º anillo', 'local', 200, null, 820, null, 0, '', '', ICP(1)],
    ['194149488', 'InfoCasas', 'norte', 'Av. Radial 27 y 4.º anillo', 'local', 150, null, 730, null, 0, '', '', ICP(1)],
    ['190839099', 'InfoCasas', 'norte', 'Zona Norte', 'local', 1, null, 3000, null, 0, '', 'superficie publicada de 1 m² (error del anuncio)', ICP(1)],
    ['191021540', 'InfoCasas', 'norte', 'Zona Norte, local oficina showroom', 'oficina', 240, null, 3200, null, 0, '', '', ICP(1)],
    ['190731759', 'InfoCasas', 'norte', 'Av. Monseñor Rivero', 'grande', 342, null, 3000, null, 0, '', '', ICP(1)],
    ['194149481', 'InfoCasas', 'norte', 'Av. Cristóbal de Mendoza, local 4', 'grande', 700, 50000, 4550, '2026-08-22', 1, '', 'duplicado del local corporativo de 700 m² (mismo monto en Bs)', ICP(2)],
    ['191117666', 'InfoCasas', 'norte', 'Zona Norte', 'local', 1, null, 200, null, 0, '', 'superficie publicada de 1 m² (error del anuncio)', ICP(2)],
    ['191024836', 'InfoCasas', 'norte', 'Zona Norte, sobre avenida', 'local', 90, null, 800, null, 0, 'Gastos comunes publicados iguales al alquiler (probable error)', '', ICP(2)],
    ['193977585', 'InfoCasas', 'norte', 'Barrio Hamacas', 'local', 126, null, 600, null, 0, '', '', ICP(2)],
    ['189839208', 'InfoCasas', 'norte', 'Zona Norte', 'local', 50, null, 600, null, 0, '', '', ICP(2)],
    ['193843046', 'InfoCasas', 'norte', 'Av. Beni', 'local', 65, null, 463, null, 0, '', '', ICP(2)],
    ['192601419', 'InfoCasas', 'norte', 'Av. Alemana entre 2.º y 3.er anillo', 'local', 40, null, 357, null, 0, '', '', ICP(2)],
    ['192596771', 'InfoCasas', 'norte', 'Sobre radial', 'local', 59, null, 720, null, 0, '', '', ICP(2)],
    ['190682878', 'InfoCasas', 'norte', 'Zona Norte, para empresa', 'grande', 320, null, 2000, null, 0, '', '', ICP(2)],
    ['191021536', 'InfoCasas', 'norte', 'Zona Norte, para empresa', 'grande', 2000, null, 5500, null, 0, '', '', ICP(3)],
    ['194149506', 'InfoCasas', 'norte', 'Av. Banzer entre 2.º y 3.er anillo', 'local', 140, null, 1300, null, 0, '', '', ICP(3)],
    ['193984637', 'InfoCasas', 'norte', 'Av. Monseñor Rivero, oficina', 'oficina', 98, null, 550, null, 0, '', '', ICP(3)],
    ['194012243', 'InfoCasas', 'norte', 'Zona Norte, sobre avenida', 'local', 90, null, 6300, null, 0, '', 'US$ 70 por m², muy lejos del resto (probable monto en Bs publicado como US$)', ICP(3)],
    ['194069070', 'InfoCasas', 'norte', 'Av. Monseñor Rivero', 'grande', 340, null, 2500, null, 0, '', '', ICP(3)],
    ['190376804', 'InfoCasas', 'norte', 'Av. Banzer', 'local', 170, null, 1700, null, 0, '', '', ICP(3)],
    ['191194078', 'InfoCasas', 'norte', 'Av. Ovidio Barbery entre 2.º y 3.er anillo', 'local', 80, null, 360, null, 0, '', '', ICP(3)],
    ['189618041', 'InfoCasas', 'norte', 'Av. Beni, en esquina', 'local', 140, null, 1200, null, 0, '', '', ICP(4)],
    ['192643495', 'InfoCasas', 'norte', 'Zona Norte, multifuncional', 'local', 265, null, 786, null, 0, '', '', ICP(4)],
    ['193667565', 'InfoCasas', 'norte', 'Av. Alemana (Hamacas)', 'local', 127, null, 1358, null, 0, '', '', ICP(4)],
    ['193385855', 'InfoCasas', 'norte', 'Urubó', 'local', 119, null, 1715, null, 0, '', 'Urubó está fuera del municipio de Santa Cruz de la Sierra', ICP(4)],
    ['193529505', 'InfoCasas', 'norte', 'Zona Norte', 'local', 46, null, 503, null, 0, '', '', ICP(4)],
    ['191024867', 'InfoCasas', 'norte', 'Zona Norte, sobre avenida', 'local', 120, null, 1200, null, 0, 'Gastos comunes publicados iguales al alquiler (probable error)', '', ICP(4)],
    ['194093817', 'InfoCasas', 'norte', 'Sobre 2.º anillo', 'local', 70, null, 1000, null, 0, '', '', ICP(5)],
    ['191493768', 'InfoCasas', 'norte', 'Av. Banzer, 3.er anillo externo', 'local', 60, null, 600, null, 0, '', '', ICP(5)],
    ['191744814', 'InfoCasas', 'norte', 'Zona Norte, tienda', 'local', 54, null, 750, null, 0, '', '', ICP(5)],
    ['193230006', 'InfoCasas', 'norte', 'Zona Norte', 'local', 41, null, 503, null, 0, '', 'posible duplicado de 193251343 (mismo precio y superficie)', ICP(5)],
    ['193941671', 'InfoCasas', 'norte', 'Radial 27', 'grande', 312, null, 1000, null, 0, '', '', ICP(6)],
    ['193428724', 'InfoCasas', 'norte', 'Av. Los Cusis', 'local', 114, null, 1600, null, 0, '', '', ICP(6)],
    ['193871678', 'InfoCasas', 'norte', 'Zona Norte', 'local', 120, null, 1000, null, 0, '', '', ICP(6)],
    ['190840053', 'InfoCasas', 'norte', 'Av. Alemana y 2.º anillo', 'grande', 360, null, 1600, null, 0, '', '', ICP(6)],
    ['185817497', 'InfoCasas', 'norte', '3.er anillo', 'local', 60, null, 650, null, 0, '', '', ICP(7)],
    ['185718347', 'InfoCasas', 'norte', 'Avenida y anillo (Hamacas)', 'local', 90, null, 1100, null, 0, '', '', ICP(7)],
    ['185937172', 'InfoCasas', 'norte', 'Edificio Platinum', 'grande', 280, null, 3500, null, 0, '', '', ICP(7)],
    ['190373211', 'InfoCasas', 'norte', 'Esquina y avenida', 'local', 124, null, 2150, null, 0, 'Más US$ 100 de gastos comunes', '', ICP(8)],
    ['190373201', 'InfoCasas', 'norte', 'Esquina y avenida', 'local', 124, null, 2150, null, 0, '', 'duplicado de 190373211', ICP(8)],
    ['186007989', 'InfoCasas', 'norte', 'Zona Norte', 'local', 100, null, 1500, null, 0, '', '', ICP(8)],
    ['194151246', 'InfoCasas', 'norte', 'Zona Norte, kiosko', 'kiosko', 9, null, 130, null, 0, '', '', ICP(8)],
    ['191192689', 'InfoCasas', 'equipetrol', 'Av. San Martín entre 2.º y 3.er anillo', 'grande', 883, null, 10000, null, 0, 'Con factura', '', ICP(1)],
    ['193914035', 'InfoCasas', 'equipetrol', 'Av. San Martín, a una cuadra del 3.er anillo interno (Cond. Baruc 2)', 'local', 28, 3800, 543, '2026-06-24', 1, 'Usos: oficina, salón de belleza, consultorio, exhibición', '', IC + 'local-en-equipetrol-en-alquiler/193914035'],
    ['192301939', 'InfoCasas', 'equipetrol', 'A pasos de la Av. San Martín', 'local', 237, null, 107759, null, 0, 'ANTICRÉTICO (no es alquiler mensual)', 'anticrético: se informa aparte', ICP(2)],
    ['192606791', 'InfoCasas', 'equipetrol', 'Manzano 40', 'local', 250, null, 1000, null, 0, 'Gastos comunes publicados iguales al alquiler (probable error)', '', ICP(2)],
    ['191809734', 'InfoCasas', 'equipetrol', 'Av. San Martín, oficina', 'oficina', 240, null, 3200, null, 0, '', '', ICP(2)],
    ['190387691', 'InfoCasas', 'equipetrol', 'Av. San Martín, showroom', 'oficina', 60, null, 1050, null, 0, '', '', ICP(2)],
    ['194149447', 'InfoCasas', 'equipetrol', 'Zona Equipetrol, independiente', 'local', 140, null, 1280, null, 0, '', '', ICP(3)],
    ['191425237', 'InfoCasas', 'equipetrol', 'Canal Isuto, 2.º y 3.er anillo', 'grande', 320, null, 2900, null, 0, '', '', ICP(3)],
    ['194149443', 'InfoCasas', 'equipetrol', 'Zona Equipetrol, independiente', 'local', 80, null, 730, null, 0, '', '', ICP(3)],
    ['194149455', 'InfoCasas', 'equipetrol', 'Av. San Martín', 'local', 100, null, 910, null, 0, '', '', ICP(3)],
    ['193913851', 'InfoCasas', 'equipetrol', 'Equipetrol', 'local', 120, null, 2450, null, 0, '', '', ICP(4)],
    ['194149464', 'InfoCasas', 'equipetrol', 'Av. San Martín', 'local', 180, null, 2200, null, 0, '', '', ICP(4)],
    ['194059919', 'InfoCasas', 'equipetrol', 'Equipetrol', 'local', 100, null, 1000, null, 0, '', '', ICP(4)],
    ['193675266', 'InfoCasas', 'equipetrol', 'Equipetrol, para oficinas o bancos', 'oficina', 114, null, 1930, null, 0, '', '', ICP(5)],
    ['194149452', 'InfoCasas', 'equipetrol', 'Zona Equipetrol, independiente', 'grande', 500, null, 3200, null, 0, '', '', ICP(5)],
    ['193568627', 'InfoCasas', 'equipetrol', 'Equipetrol', 'local', 114, null, 2000, null, 0, '', '', ICP(5)],
    ['194059731', 'InfoCasas', 'equipetrol', 'Equipetrol', 'local', 80, null, 800, null, 0, '', '', ICP(5)],
    ['193766268', 'InfoCasas', 'equipetrol', 'Con vidriera y parqueo para visitas', 'local', 90, null, 1300, null, 0, '', '', ICP(6)],
    ['190118090', 'InfoCasas', 'equipetrol', 'Sirari, para empresa', 'local', 82, null, 1150, null, 0, '', '', ICP(6)],
    ['193620366', 'InfoCasas', 'equipetrol', 'Equipetrol', 'local', 150, null, 2200, null, 0, '', '', ICP(7)],
    ['190440714', 'InfoCasas', 'equipetrol', 'Equipetrol', 'local', 28, null, 400, null, 0, 'Más US$ 450 de gastos comunes (mayores que el alquiler)', '', ICP(7)],
    ['185830676', 'InfoCasas', 'equipetrol', 'Equipetrol', 'local', 30, null, 600, null, 0, 'Más US$ 30 de gastos comunes', '', ICP(7)],
    ['185796556', 'InfoCasas', 'equipetrol', 'Equipetrol', 'local', 40, null, 1500, null, 0, '', '', ICP(7)],
    ['185796836', 'InfoCasas', 'equipetrol', 'Equipetrol', 'local', 142, null, 1350, null, 0, '', '', ICP(8)],
    ['185796844', 'InfoCasas', 'equipetrol', 'Equipetrol', 'local', 142, null, 1350, null, 0, '', 'duplicado de 185796836', ICP(8)],
    ['185700410', 'InfoCasas', 'equipetrol', 'Av. San Martín', 'local', 40, null, 1600, null, 0, '', '', ICP(8)],
    ['193471309', 'InfoCasas', 'mutualista', 'Av. Mutualista entre 2.º y 3.er anillo', 'local', 34, null, 330, '2026-03-06', 1, 'Apto para cualquier negocio; parqueo para clientes', '', IC + 'local-sobre-av-mutualista-2do3er-anillo/193471309'],
    ['189511567', 'InfoCasas', 'mutualista', 'Av. Mutualista entre 2.º y 3.er anillo', 'oficina', 88, null, 750, '2022-07-30', 1, 'US$ 750 con factura; «ideal para oficinas o showroom»', '', IC + 'locales-en-alquiler-a-estrenar-sobre-av-mutualista/189511567'],
    ['189330983', 'InfoCasas', 'mutualista', 'Av. Mutualista', 'oficina', 88, null, 750, null, 0, '', 'duplicado de 189511567', ICP(2)],
    ['191240458', 'InfoCasas', 'mutualista', 'Nuevo comercial Mutualista', 'kiosko', 9, null, 300, null, 0, '', '', ICP(5)],
    ['193999609', 'InfoCasas', 'este', 'A una cuadra de Av. Tres Pasos al Frente, 10.º anillo, esquina', 'local', 291, 3800, 423, null, 0, '1 mes de garantía, comisión inmobiliaria', '', ICP(1)],
    ['193188656', 'InfoCasas', 'este', 'Con showroom', 'grande', 2290, null, 7500, null, 0, '', '', ICP(3)],
    ['193843237', 'InfoCasas', 'este', 'Av. Cumavi, 3 locales', 'grande', 270, null, 2000, null, 0, '', '', ICP(3)],
    ['193730330', 'InfoCasas', 'este', 'Av. Cumavi, 3 locales', 'grande', 270, null, 2000, null, 0, '', 'duplicado de 193843237', ICP(4)],
    ['189242887', 'InfoCasas', 'este', 'Consultorios', 'oficina', 34, null, 400, null, 0, '', '', ICP(5)],
    ['193587132', 'InfoCasas', 'este', 'Sobre avenida', 'local', 22, null, 330, null, 0, '', '', ICP(6)],
    ['193351517', 'InfoCasas', 'este', 'Av. Paragua, 4.º anillo', 'gastro', 70, 3600, 517, '2026-02-03', 1, 'Bs 3.600 con factura; descripción: «restaurante u oficina»; garantía', '', IC + 'local-comercial-en-alquiler-ideal-para-tu-negocio/193351517'],
    ['189517726', 'InfoCasas', 'doblevia', 'Doble Vía La Guardia km 9', 'local', 40, 2500, 359, '2022-08-03', 1, 'Bs 2.500 con factura; 1 mes adelantado, 1 mes de garantía, 50 % de comisión', '', IC + '7-locales-comerciales-en-alquiler-en-la-doble-via-la-guardia/189517726'],
    ['194319014', 'InfoCasas', 'doblevia', 'Doble Vía La Guardia, corporativo', 'local', 150, null, 800, null, 0, '', '', ICP(2)],
    ['193657217', 'InfoCasas', 'doblevia', 'Doble Vía La Guardia, 3 cuadras del 6.º anillo', 'local', 27, 5000, 718, '2026-04-21', 1, 'Ficha marcada como ya no disponible', '', IC + 'locales-comerciales-en-alquiler-doble-via-la-guardia/193657217'],
    ['191074720', 'InfoCasas', 'doblevia', 'Tienda sobre la Doble Vía La Guardia', 'local', 72, null, 580, null, 0, '', '', ICP(8)],
    ['193480524', 'InfoCasas', 'sur', '2.º anillo, zona Sur', 'local', 70, null, 500, '2026-03-09', 1, 'Garantía, 1 mes adelantado, comisión inmobiliaria', '', IC + 'local-comercial-en-alquiler-zona-sur-2do-anillo/193480524'],
    ['192764113', 'InfoCasas', 'sur', 'Surtidor Freegas', 'local', 190, null, 1900, null, 0, '', '', ICP(2)],
    ['193964595', 'InfoCasas', 'sur', 'A pasos de Av. Irala', 'grande', 760, null, 3800, null, 0, '', '', ICP(3)],
    ['191032885', 'InfoCasas', 'sur', 'Zona Sur', 'local', 150, null, 1200, null, 0, '', '', ICP(3)],
    ['192536215', 'InfoCasas', 'sur', 'Av. Tres Pasos al Frente', 'grande', 320, null, 1720, null, 0, '', '', ICP(3)],
    ['193371342', 'InfoCasas', 'sur', 'Av. Melchor Pinto', 'local', 100, null, 500, '2026-02-07', 1, 'Condiciones a consultar', '', IC + 'local-comercial-en-alquiler-av-melchor-pinto/193371342'],
    ['193228612', 'InfoCasas', 'sur', 'Centro comercial California', 'local', 40, null, 6800, null, 0, '', 'US$ 170 por m², muy lejos del resto (probable error de precio)', ICP(7)],
    ['193261277', 'InfoCasas', 'sur', 'Centro comercial California, varias tiendas', 'local', 120, null, 6800, null, 0, '', 'probable precio de varias tiendas juntas', ICP(7)],
    ['185658778', 'InfoCasas', 'sur', 'Av. Santos Dumont, 5.º anillo', 'local', 40, null, 250, null, 0, '', '', ICP(8)],
    ['192536504', 'InfoCasas', 'centro', 'Calle Libertad, a 1½ cuadra de la plaza principal', 'local', 40, 3000, 431, '2025-06-17', 1, 'Bs 3.000 con factura; tienda, farmacia, óptica u oficina', '', IC + 'alquiler-local-comercial-con-mezanine-en-calle-libertad-en-bs-3000-centro/192536504'],
    ['193908216', 'InfoCasas', 'centro', 'Calle Bolívar (frente a Impuestos)', 'gastro', 100, 6000, 857, '2026-06-23', 1, 'Para resto bar: barra, cocina y despensa; garantía de 2 meses; precio negociable', '', IC + 'local-para-resto-bar-cbolivar-con-100m2-a-estrenar/193908216'],
    ['193723073', 'InfoCasas', 'centro', 'Calle Celso Castedo', 'local', 149, null, 575, '2026-05-08', 1, '', 'superficie ambigua (149 m² en la ficha, 60 m² construidos en la descripción)', IC + 'local-comercial-en-alquiler-centrico/193723073'],
    ['193413711', 'InfoCasas', 'centro', 'Showroom sobre avenida', 'oficina', 85, null, 700, null, 0, '', '', ICP(2)],
    ['189555434', 'InfoCasas', 'centro', 'Tienda', 'local', 64, null, 450, null, 0, '', '', ICP(2)],
    ['193270167', 'InfoCasas', 'centro', 'Zona Centro', 'grande', 350, null, 3000, null, 0, '', '', ICP(2)],
    ['189672377', 'InfoCasas', 'centro', 'Calle Chuquisaca esq. Ballivián', 'oficina', 147, null, 1000, null, 0, 'Gastos comunes publicados iguales al alquiler (probable error)', '', ICP(3)],
    ['193250934', 'InfoCasas', 'centro', 'Centro', 'grande', 302, null, 1600, null, 0, '', '', ICP(3)],
    ['192632045', 'InfoCasas', 'centro', 'Centro', 'grande', 350, null, 3000, null, 0, '', 'posible duplicado de 193270167', ICP(3)],
    ['190907244', 'InfoCasas', 'centro', 'Oficinas', 'oficina', 322, null, 2400, null, 0, '', '', ICP(3)],
    ['191521645', 'InfoCasas', 'centro', 'Zona central sobre avenida', 'local', 90, null, 500, null, 0, '', '', ICP(4)],
    ['194007167', 'InfoCasas', 'centro', 'Centro sur', 'grande', 760, null, 3700, null, 0, '', '', ICP(4)],
    ['193751311', 'InfoCasas', 'centro', 'Edificio', 'grande', 500, null, 3450, null, 0, '', '', ICP(4)],
    ['194018890', 'InfoCasas', 'centro', 'Centro', 'local', 30, null, 333, null, 0, '', '', ICP(6)],
    ['185781372', 'InfoCasas', 'centro', 'Centro', 'local', 40, null, 550, null, 0, 'Más US$ 50 de gastos comunes', '', ICP(7)],
    ['193239288', 'InfoCasas', 'centro', 'Centro', 'local', 100, null, 2600, null, 0, '', '', ICP(7)],
    ['193260009', 'InfoCasas', 'centro', 'Centro', 'grande', 700, null, 50000, null, 0, '', 'US$ 71 por m² (probable monto en Bs publicado como US$)', ICP(7)],
    ['185700419', 'InfoCasas', 'centro', 'Céntrico', 'local', 27, null, 250, null, 0, 'Más US$ 20 de gastos comunes', '', ICP(7)],
    ['185864031', 'InfoCasas', 'centro', 'Céntrico', 'local', 100, null, 550, null, 0, '', '', ICP(7)],
    ['186021999', 'InfoCasas', 'centro', 'Zona de La Ramada', 'local', 110, null, 650, null, 0, '', '', ICP(7)],
    ['185711169', 'InfoCasas', 'centro', 'Av. Cañoto', 'local', 90, null, 650, null, 0, '', '', ICP(7)],
    ['185556873', 'InfoCasas', 'centro', 'Centro', 'local', 50, null, 300, null, 0, '', '', ICP(7)],
    ['190484579', 'InfoCasas', 'centro', 'Oficinas o consultorios', 'oficina', 80, null, 750, null, 0, '', '', ICP(8)],
    ['275977', 'InfoCasas', 'centro', 'Céntrico', 'local', 45, null, 400, null, 0, '', '', ICP(8)],
    ['192850470', 'InfoCasas', 'oeste', 'Zona Oeste, a estrenar', 'local', 90, null, 1000, null, 0, 'Más US$ 10 de gastos comunes', '', ICP(3)],
    ['191036301', 'InfoCasas', 'oeste', 'Av. Radial 19 entre 3.er y 4.º anillo, local 1', 'local', 25, 1800, 330, '2024-06-12', 1, 'Mes adelantado, mes de garantía, comisión inmobiliaria', '', IC + 'en-alquiler-locales-comerciales-sobre-avenida/191036301'],
    ['191036301b', 'InfoCasas', 'oeste', 'Av. Radial 19 entre 3.er y 4.º anillo, local 2', 'local', 35, 2300, null, '2024-06-12', 1, 'Mes adelantado, mes de garantía, comisión inmobiliaria', '', IC + 'en-alquiler-locales-comerciales-sobre-avenida/191036301'],
    ['193339667', 'InfoCasas', 'oeste', 'Zona Oeste', 'local', 170, null, 1724, null, 0, '', '', ICP(6)],
    ['193763195', 'InfoCasas', 'oeste', 'Zona Oeste', 'local', 240, null, 858, null, 0, '', '', ICP(6)],
    ['186010608', 'InfoCasas', 'oeste', 'Zona Oeste', 'grande', 300, null, 900, null, 0, '', '', ICP(7)],
    ['185880838', 'InfoCasas', 'oeste', 'Sirari', 'local', 26, null, 250, null, 0, 'Más US$ 20 de gastos comunes', '', ICP(8)],
    ['185462584', 'InfoCasas', 'oeste', 'Sobre avenida', 'local', 100, null, 1400, null, 0, '', '', ICP(8)],
    ['185870137', 'InfoCasas', 'oeste', 'Sobre 2.º anillo', 'local', 45, null, 400, null, 0, 'Más US$ 30 de gastos comunes', '', ICP(8)],
    // Mobiliario.app (agregador; no muestra fechas)
    ['a73cc1fc', 'Mobiliario', 'equipetrol', 'Equipetrol Norte', 'local', 60, null, 1091, null, 0, '', '', MB + 'a73cc1fc-a76d-41a4-88ec-17121671207f'],
    ['b794d4db', 'Mobiliario', 'equipetrol', 'Equipetrol Norte', 'local', 244, null, 1200, null, 0, '', '', MB + 'b794d4db-b219-42de-b4f2-0c68af7c3478'],
    ['ab669f71', 'Mobiliario', 'norte', 'Remanso, tienda', 'local', 24, null, 200, null, 0, '', '', MB + 'ab669f71-17f7-43d7-aa50-1d5938568196'],
    ['4102d5a8', 'Mobiliario', 'sur', 'Av. El Trillo', 'local', 39, null, 208, null, 0, '', 'superficie ambigua (49 m² en el título, 39 m² en la ficha)', MB + '4102d5a8-dfa8-4a5d-ab30-861d3781aa65'],
    ['53bf730f', 'Mobiliario', 'equipetrol', 'Canal Isuto', 'local', 115, null, 750, null, 0, '', '', MB + '53bf730f-d310-4ce6-bd5f-2bc08aa6e49d'],
    ['c35ccb26', 'Mobiliario', 'sur', 'Av. El Trillo', 'local', 49, null, 250, null, 0, '', '', MB + 'c35ccb26-7482-441c-bcf0-3f69a12c91d7'],
    ['d250dc57', 'Mobiliario', 'centro', 'Tienda sobre avenida', 'local', 55, null, 368, null, 0, '', '', MB + 'd250dc57-68e0-48a8-be46-a895330e41db'],
    ['68bf8072', 'Mobiliario', 'norte', 'Av. Banzer', 'local', 78, null, 514, null, 0, '', '', MB + '68bf8072-8673-4f3e-a7e2-2ba923276d42'],
    ['311601e4', 'Mobiliario', 'equipetrol', 'Equipetrol', 'local', 44, null, 500, null, 0, '', '', MB + '311601e4-f385-4ecc-adde-fa96fada1e4a'],
    ['6e5cc3fb', 'Mobiliario', 'doblevia', 'Zona suroeste', 'local', 40, null, 171, null, 0, '', '', MB + '6e5cc3fb-cd16-46fd-9f46-8fc41ad7cd6f'],
    ['00b65dc1', 'Mobiliario', 'equipetrol', 'Edificio Itaipú', 'local', 139, null, 685, null, 0, '', '', MB + '00b65dc1-4edd-40c0-af54-12781e40d5b4'],
    ['30c167e8', 'Mobiliario', 'centro', 'Cañoto', 'local', 50, null, 342, null, 0, '', '', MB + '30c167e8-88ed-41b7-9a6b-2b7197eb7e53'],
    ['44c6bf64', 'Mobiliario', 'sur', '7.º anillo, sobre avenida', 'local', 30, null, 102, null, 0, '', '', MB + '44c6bf64-59c4-4fc3-a7c8-48a34aa79d99'],
    ['caf89415', 'Mobiliario', 'centro', 'Frente a la plaza 24 de Septiembre', 'gastro', 161, null, 1371, null, 0, 'Título: «ideal para restaurante»', '', MB + 'caf89415-fe11-494d-ab64-7281653fd555'],
    ['711ecab3', 'Mobiliario', 'plan3000', 'Radial 10 y 8.º anillo', 'grande', 500, null, 1250, null, 0, 'Galpón comercial', '', MB + '711ecab3-7057-43fb-ad01-4dccdb595da3'],
    ['0b1c10a2', 'Mobiliario', 'norte', 'Barrio Hamacas, oficina con local', 'oficina', 77, null, 556, null, 0, '', '', MB + '0b1c10a2-f285-43dd-9464-e8d6c5f10278']
  ];
  const ANUNCIOS = A.map(r => ({ id: r[0], fuente: r[1], zona: r[2], ubic: r[3], tipo: r[4], m2: r[5], bs: r[6], usd: r[7], fecha: r[8], verif: !!r[9], cond: r[10], excl: r[11], url: r[12] }));

  /* Precios de comida observados en noticias (no son precios de un local concreto ni de la zona entera). */
  const PRECIOS_COMIDA = [
    { lugar: 'Mercado Nuevo Centro (Centro)', producto: 'Almuerzo completo', antes: 15, ahora: 20, fecha: '2026-10-07', fuente: 'Red Uno', url: 'https://www.reduno.com.bo/noticias/el-costo-de-la-canasta-familiar-no-da-tregua-el-almuerzo-sube-de-bs-15-a-bs-20-en-santa-cruz-2026107154631' },
    { lugar: 'Puesto en la Av. Virgen de Luján (Este)', producto: 'Plato completo', antes: 10, ahora: 13, fecha: '2026-10-08', fuente: 'Red Uno', url: 'https://www.reduno.com.bo/noticias/sube-el-precio-del-almuerzo-en-santa-cruz-ya-no-da-para-vender-como-antes-202610813549' },
    { lugar: 'Puesto en la Av. Virgen de Luján (Este)', producto: 'Sopa', antes: 4, ahora: 7, fecha: '2026-10-08', fuente: 'Red Uno', url: 'https://www.reduno.com.bo/noticias/sube-el-precio-del-almuerzo-en-santa-cruz-ya-no-da-para-vender-como-antes-202610813549' },
    { lugar: 'Mercado Estación Argentina', producto: 'Almuerzo económico', antes: null, ahora: 15, fecha: '2026-09-10', fuente: 'eju.tv / Unitel', url: 'https://eju.tv/2026/09/no-hay-manera-de-dar-almuerzo-a-bs-10-dicen-vendedores-de-comida-ante-el-incremento-de-precios-en-los-insumos/' },
    { lugar: 'Mercados de Santa Cruz (en general)', producto: 'Almuerzo completo', antes: null, ahora: 18, fecha: '2026-09-10', fuente: 'eju.tv / Unitel', url: 'https://eju.tv/2026/09/no-hay-manera-de-dar-almuerzo-a-bs-10-dicen-vendedores-de-comida-ante-el-incremento-de-precios-en-los-insumos/' }
  ];
  const INSUMOS_OBS = [
    { producto: 'Papa', precio: 90, unidad: 'arroba', fecha: '2026-10-07', fuente: 'Red Uno', url: PRECIOS_COMIDA[0].url },
    { producto: 'Carne de res', precio: 69, unidad: 'kg', nota: 'Bs 68 a 70 el kilo', fecha: '2026-10-08', fuente: 'Red Uno', url: PRECIOS_COMIDA[1].url }
  ];

  /* ===== análisis ===== */
  const med = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null };
  /* Monto mensual en Bs de un anuncio con el tipo de cambio elegido. origen: 'bs' (publicado) o 'usd' (convertido). */
  function montoBs(a, tc) { return a.bs != null ? { bs: a.bs, origen: 'bs' } : a.usd != null ? { bs: a.usd * (+tc > 0 ? +tc : TC.portal), origen: 'usd' } : null }
  /* Anuncios que entran en los rangos según el uso buscado. Para gastronomía y locales se usan «local» y «gastro» (identificados
     por separado); las oficinas, los locales grandes y los kioscos solo entran si se piden explícitamente. */
  const GRUPOS = { local: ['local', 'gastro'], gastro: ['gastro'], oficina: ['oficina'], grande: ['grande'], kiosko: ['kiosko'] };
  function filtrar(o = {}) {
    const tipos = GRUPOS[o.grupo || 'local'] || GRUPOS.local, mMin = +o.m2Min || 0, mMax = +o.m2Max || Infinity;
    return ANUNCIOS.filter(a => !a.excl && (!o.zona || a.zona === o.zona) && tipos.includes(a.tipo) && a.m2 >= mMin && a.m2 <= mMax && (o.soloVerif ? a.verif : true));
  }
  /* Rango mínimo / mediano / máximo de Bs por m² y por mes, con el número de anuncios que lo respaldan. */
  function rango(lista, tc) {
    const v = lista.map(a => ({ a, m: montoBs(a, tc) })).filter(x => x.m && x.a.m2 > 0);
    const pm = v.map(x => x.m.bs / x.a.m2), mes = v.map(x => x.m.bs);
    return { n: v.length, nBs: v.filter(x => x.m.origen === 'bs').length, nVerif: v.filter(x => x.a.verif).length, nFecha: v.filter(x => x.a.fecha).length,
      m2: v.length ? { min: Math.min(...pm), med: med(pm), max: Math.max(...pm) } : null, mes: v.length ? { min: Math.min(...mes), med: med(mes), max: Math.max(...mes) } : null,
      sup: v.length ? { min: Math.min(...v.map(x => x.a.m2)), max: Math.max(...v.map(x => x.a.m2)) } : null };
  }
  /* Nivel de respaldo: con menos de 5 anuncios no se presenta un rango como representativo. */
  const respaldo = n => n >= 10 ? 'suficiente' : n >= 5 ? 'limitado' : n > 0 ? 'insuficiente' : 'sin datos';
  /* Tabla comparativa de zonas para un local de «m2» metros (se usan anuncios entre la mitad y el doble de esa superficie). */
  function comparar(o = {}) {
    const m2 = +o.m2 > 0 ? +o.m2 : 60, tc = +o.tc > 0 ? +o.tc : TC.portal, grupo = o.grupo || 'local';
    return Object.keys(ZONAS).map(z => {
      const cerca = rango(filtrar({ zona: z, grupo, m2Min: m2 / 2, m2Max: m2 * 2 }), tc), todos = rango(filtrar({ zona: z, grupo, m2Max: 300 }), tc);
      const base = cerca.n >= 3 ? cerca : todos, est = base.m2 ? { min: base.m2.min * m2, med: base.m2.med * m2, max: base.m2.max * m2 } : null;
      const pres = +o.presupuesto > 0 ? +o.presupuesto : null;
      return { zona: z, n: ZONAS[z].n, cerca, todos, base: cerca.n >= 3 ? 'similares' : 'todos', est, respaldo: respaldo(base.n),
        alcanza: pres && est ? (pres >= est.med ? 'si' : pres >= est.min ? 'justo' : 'no') : null };
    });
  }
  /* Condiciones de ingreso observadas en las fichas abiertas (adelanto, garantía, comisión). */
  function condiciones() {
    const v = ANUNCIOS.filter(a => a.verif && a.cond && !a.excl), t = s => v.filter(a => s.test(a.cond.toLowerCase())).length;
    return { n: v.length, garantia: t(/garant/), adelanto: t(/adelant|1 mes de alquiler/), comision: t(/comisi|servicio inmobiliario/), dosGarantia: t(/2 meses de garant|garant[ií]a de 2 meses/), factura: t(/factura/) };
  }
  /* Recomendación de zonas. Usa SOLO: el costo observado del alquiler para la superficie pedida, si hay anuncios aptos para
     gastronomía, cuánto pesa ese alquiler en las ventas que el propio emprendedor estimó, y su presupuesto.
     No usa ni supone demanda, poder adquisitivo ni precios de venta por zona (no hay datos verificables). */
  function recomendar(o = {}) {
    const filas = comparar(o).filter(f => f.est), ventas = +o.ventasMes > 0 ? +o.ventasMes : null, out = [];
    filas.forEach(f => {
      const peso = ventas ? f.est.med / ventas : null, gastro = filtrar({ zona: f.zona, grupo: 'gastro' }).length;
      const ventajas = [], desventajas = [], riesgos = [];
      if (f.alcanza === 'si') ventajas.push('Con tu presupuesto alcanzas al alquiler mediano de la zona para esa superficie.');
      if (f.alcanza === 'justo') desventajas.push('Tu presupuesto solo alcanza para los anuncios más baratos de la zona.');
      if (f.alcanza === 'no') desventajas.push('Tu presupuesto está por debajo del anuncio más barato observado para esa superficie.');
      if (gastro) ventajas.push(`${gastro} ${gastro === 1 ? 'anuncio menciona' : 'anuncios mencionan'} uso para restaurante o cocina.`);
      else riesgos.push('Ningún anuncio observado menciona uso gastronómico: confirma con el dueño que acepta cocina, gas y extractor.');
      if (peso != null) (peso <= .1 ? ventajas : peso <= .15 ? desventajas : riesgos).push(`El alquiler mediano sería ${(Math.round(peso * 1000) / 10).toLocaleString('es-BO')} % de las ventas que estimaste.`);
      if (f.respaldo !== 'suficiente') riesgos.push(`Respaldo ${f.respaldo}: ${f.base === 'similares' ? f.cerca.n : f.todos.n} anuncios. Trátalo como referencia, no como precio de mercado.`);
      riesgos.push('El alquiler de la zona no indica cuánto pueden pagar tus clientes: tu precio de venta se decide con tus costos y tu público, no con el alquiler.');
      out.push({ ...f, peso, gastro, ventajas, desventajas, riesgos, puntaje: (f.alcanza === 'si' ? 2 : f.alcanza === 'justo' ? 1 : 0) + (gastro ? 1 : 0) + (peso != null ? (peso <= .1 ? 2 : peso <= .15 ? 1 : 0) : 0) + (f.respaldo === 'suficiente' ? 1 : f.respaldo === 'limitado' ? .5 : 0) });
    });
    return out.sort((a, b) => b.puntaje - a.puntaje || a.est.med - b.est.med);
  }
  /* Desembolso inicial para entrar al local: garantía (recuperable al final del contrato), comisión y adelanto (el adelanto es el
     primer mes de alquiler: se paga antes de abrir, pero no es un costo extra porque cubre el mes 1). */
  function ingreso(alquiler, meses = {}) {
    const g = +meses.garantia >= 0 ? +meses.garantia : 1, c = +meses.comision >= 0 ? +meses.comision : 1, a = +meses.adelanto >= 0 ? +meses.adelanto : 1, x = +alquiler || 0;
    return { garantia: g * x, comision: c * x, adelanto: a * x, total: (g + c) * x, totalConAdelanto: (g + c + a) * x };
  }
  return { CONSULTA, TC, ZONAS, TIPOS, ANUNCIOS, PRECIOS_COMIDA, INSUMOS_OBS, montoBs, filtrar, rango, respaldo, comparar, condiciones, recomendar, ingreso, med };
});
