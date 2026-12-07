// Pruebas de seguridad (sin dependencias): límite de intentos que no se elude con cabeceras y arranque sin base de datos.
// Uso: node test/seguridad.test.js
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs'), os = require('os');
let pass = 0, failN = 0;
const ok = (name, cond, extra) => { cond ? pass++ : failN++; console.log((cond ? 'PASA  ' : 'FALLA ') + name + (!cond && extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); };
const SERVER = process.env.SERVER_JS || path.join(__dirname, '..', 'server.js'); // SERVER_JS: para comparar con otra versión del servidor
const start = (port, env) => new Promise(resolve => {
  const p = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', SERVER], { env: { PATH: process.env.PATH, PORT: String(port), DATABASE_URL: '', ADMIN_EMAILS: '', ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '', err = ''; p.stdout.on('data', d => { out += d; if (/Simulador de Negocios en/.test(out)) resolve({ p, up: true, out: () => out, err: () => err }); });
  p.stderr.on('data', d => { err += d; }); p.on('exit', code => resolve({ p, up: false, code, out: () => out, err: () => err }));
});
const post = (port, url, body, headers = {}) => fetch(`http://localhost:${port}${url}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
const login = (port, id, password, h) => post(port, '/api/login', { id, password }, h).then(r => r.status);
const reg = (port, u, h) => post(port, '/api/register', { name: 'Nombre ' + u, username: u, email: u + '@ejemplo.test', password: 'clave-segura-1', password2: 'clave-segura-1' }, h).then(r => r.status);
const cuenta = (a, v) => a.filter(x => x === v).length;

(async () => {
  // ---------- A. El límite por CUENTA no se elude con cabeceras (no depende de la IP) ----------
  const xff = i => ({ 'X-Forwarded-For': `10.9.${i}.1`, 'X-Real-IP': `9.9.9.${i}`, Forwarded: `for=8.8.8.${i}`, 'CF-Connecting-IP': `7.7.7.${i}`, 'True-Client-IP': `6.6.6.${i}` });
  let s = await start(3961, { NODE_ENV: 'production', SQLITE_PATH: ':memory:', AUTH_RATE_LIMIT: '1000', LOGIN_FAILS_LIMIT: '5', RENDER: 'true' });
  ok('A0 · se crean dos cuentas', await reg(3961, 'ana', xff(200)) === 201 && await reg(3961, 'beto', xff(201)) === 201);
  let r = []; for (let i = 0; i < 8; i++) r.push(await login(3961, 'ana', 'mala-' + i, xff(i)));
  ok('A1 · 5 fallos contra una cuenta la bloquean aunque cada intento invente todas las cabeceras de IP (antes: 0 bloqueados)', cuenta(r, 401) === 5 && cuenta(r, 429) === 3, r);
  ok('A2 · el bloqueo vale para el correo y para el usuario, con o sin mayúsculas (es la misma cuenta)', await login(3961, 'ANA', 'x', xff(51)) === 429 && await login(3961, 'ana@ejemplo.test', 'x', xff(52)) === 429);
  ok('A3 · durante el bloqueo, un navegador desconocido no entra ni con la contraseña correcta (no se revela si era correcta)', await login(3961, 'ana', 'clave-segura-1', xff(50)) === 429);
  ok('A4 · las demás cuentas no se ven afectadas', await login(3961, 'beto', 'clave-segura-1', xff(53)) === 200);
  r = []; for (let i = 0; i < 7; i++) r.push(await login(3961, 'no-existe', 'x', xff(60 + i)));
  ok('A5 · una cuenta que no existe responde igual (no revela si existe)', cuenta(r, 401) === 5 && cuenta(r, 429) === 2, r);
  r = []; for (let i = 0; i < 4; i++) r.push(await login(3961, 'beto', 'mala', xff(70 + i)));
  ok('A6 · un acceso correcto reinicia la cuenta de fallos', r.every(x => x === 401) && await login(3961, 'beto', 'clave-segura-1', xff(80)) === 200 && (await Promise.all([0, 1, 2, 3].map(i => login(3961, 'beto', 'mala', xff(90 + i))))).every(x => x === 401) && await login(3961, 'beto', 'clave-segura-1', xff(99)) === 200);
  s.p.kill();

  // ---------- B. Un tercero no puede dejar a otra persona sin entrar: dispositivo conocido ----------
  s = await start(3962, { NODE_ENV: 'development', SQLITE_PATH: ':memory:', AUTH_RATE_LIMIT: '1000', LOGIN_FAILS_LIMIT: '5' });
  const nav = () => { const jar = {}; return async (url, body) => { const res = await post(3962, url, body, { Cookie: Object.entries(jar).map(([k, v]) => k + '=' + v).join('; ') }); for (const c of res.headers.getSetCookie()) { const [kv] = c.split(';'), k = kv.slice(0, kv.indexOf('=')), v = kv.slice(kv.indexOf('=') + 1); if (v) jar[k] = v; else delete jar[k] } return { status: res.status, jar, set: res.headers.getSetCookie() } } };
  const duena = nav(); let x = await duena('/api/register', { name: 'Dueña', username: 'duena', email: 'duena@ejemplo.test', password: 'clave-segura-1', password2: 'clave-segura-1' });
  const dv = x.set.find(c => c.startsWith('dv='));
  ok('B1 · al registrarse o entrar, el navegador recibe la marca de dispositivo conocido (HttpOnly, SameSite, 180 días)', x.status === 201 && !!dv && /HttpOnly/i.test(dv) && /SameSite=Lax/i.test(dv) && /^dv=[0-9a-f-]{36}\.\d{13}\.[A-Za-z0-9_-]{43};/.test(dv));
  await duena('/api/logout', {});
  x = await duena('/api/login', { id: 'nadie', password: 'x' }); ok('B2 · tras cerrar sesión el navegador conserva «dv» y ya no tiene «sid»', !!x.jar.dv && !x.jar.sid, Object.keys(x.jar));
  r = []; for (let i = 0; i < 9; i++) r.push(await login(3962, 'duena', 'adivina-' + i));
  ok('B3 · un tercero agota los intentos de la cuenta (5 fallos → bloqueada para desconocidos)', cuenta(r, 401) === 5 && cuenta(r, 429) === 4 && await login(3962, 'duena', 'clave-segura-1') === 429, r);
  x = await duena('/api/login', { id: 'duena', password: 'clave-segura-1' });
  ok('B4 · la dueña SÍ entra desde su navegador de siempre, en pleno ataque', x.status === 200 && !!x.jar.sid);
  ok('B5 · y el ataque sigue bloqueado: que la dueña entre no reinicia el contador de desconocidos', await login(3962, 'duena', 'clave-segura-1') === 429);
  await duena('/api/logout', {});
  r = []; for (let i = 0; i < 7; i++) r.push((await duena('/api/login', { id: 'duena', password: 'mala-' + i })).status);
  ok('B6 · la marca no es un pase libre: 5 fallos desde el dispositivo conocido también lo bloquean (por si la roban)', cuenta(r, 401) === 5 && cuenta(r, 429) === 2, r);
  const falsa = dv.split(';')[0].slice(3).replace(/.$/, c => (c === 'A' ? 'B' : 'A'));
  ok('B7 · una marca con la firma alterada no sirve', (await post(3962, '/api/login', { id: 'duena', password: 'clave-segura-1' }, { Cookie: 'dv=' + falsa })).status === 429);
  const otra = nav(); await otra('/api/register', { name: 'Otra', username: 'otra', email: 'otra@ejemplo.test', password: 'clave-segura-1', password2: 'clave-segura-1' });
  ok('B8 · la marca de otra cuenta no sirve para esta', (await otra('/api/login', { id: 'duena', password: 'clave-segura-1' })).status === 429);
  s.p.kill();
  // el bloqueo es temporal: vence solo (ventana de 15 minutos; aquí se comprueba que un reinicio no deja nada permanente)
  s = await start(3962, { NODE_ENV: 'development', SQLITE_PATH: ':memory:', LOGIN_FAILS_LIMIT: '5' });
  ok('B9 · no queda nada guardado: los contadores viven en memoria y vencen a los 15 minutos (ningún bloqueo es permanente)', await login(3962, 'duena', 'x') === 401);
  s.p.kill();

  // ---------- C. Límite general por visitante: solo es fiable con una cabecera verificada (CLIENT_IP_HEADER) ----------
  s = await start(3963, { NODE_ENV: 'production', SQLITE_PATH: ':memory:', AUTH_RATE_LIMIT: '3', LOGIN_FAILS_LIMIT: '1000', CLIENT_IP_HEADER: 'X-Mi-Proxy-IP' });
  r = []; for (let i = 0; i < 5; i++) r.push(await login(3963, 'a' + i, 'x', { 'X-Mi-Proxy-IP': '198.51.100.1', ...xff(i) }));
  ok('C1 · con CLIENT_IP_HEADER, el límite por visitante no se elude inventando otras cabeceras', cuenta(r, 429) === 2 && await login(3963, 'z', 'x', { 'X-Mi-Proxy-IP': '198.51.100.2' }) === 401, r);
  ok('C2 · una cabecera de confianza con varias direcciones no se acepta como IP', await login(3963, 'c', 'x', { 'X-Mi-Proxy-IP': '1.1.1.1, 2.2.2.2' }) === 401);
  s.p.kill();
  s = await start(3964, { NODE_ENV: 'production', SQLITE_PATH: ':memory:', AUTH_RATE_LIMIT: '3', LOGIN_FAILS_LIMIT: '1000', RENDER: 'true' });
  r = []; for (let i = 0; i < 5; i++) r.push(await login(3964, 'a' + i, 'x', { 'CF-Connecting-IP': '203.0.113.7', 'X-Forwarded-For': `10.0.0.${i}` }));
  ok('C3 · sin verificar, NO se confía en CF-Connecting-IP aunque el servidor esté en Render (se usa la aproximación de siempre)', cuenta(r, 429) === 0, r);
  r = []; for (let i = 0; i < 5; i++) r.push(await login(3964, 'b' + i, 'x', { 'X-Forwarded-For': '10.0.0.77, 203.0.113.7' }));
  ok('C4 · visitantes normales siguen repartidos por su dirección: el límite general funciona para quien no falsifica', cuenta(r, 429) === 2, r);
  s.p.kill();

  // ---------- D. Sin base de datos, producción no arranca ----------
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'simseg-')), dataDir = path.join(__dirname, '..', 'data'), habia = fs.existsSync(dataDir);
  s = await start(3965, { NODE_ENV: 'production' });
  ok('D1 · producción sin DATABASE_URL ni SQLITE_PATH: el servidor NO arranca (antes arrancaba con SQLite temporal)', s.up === false && s.code === 1, { up: s.up, code: s.code });
  ok('D2 · el mensaje explica qué falta y no crea ningún archivo de datos', /Falta DATABASE_URL/.test(s.err()) && fs.existsSync(dataDir) === habia, s.err());
  if (s.up) s.p.kill();
  const noResponde = await fetch('http://localhost:3965/api/me').then(() => false).catch(() => true);
  ok('D3 · el puerto no queda atendiendo', noResponde);
  const archivo = path.join(dir, 'elegido.db');
  s = await start(3966, { NODE_ENV: 'production', SQLITE_PATH: archivo });
  ok('D4 · producción con SQLITE_PATH elegido a propósito sí arranca, en ese archivo', s.up && /SQLite/.test(s.out()) && fs.existsSync(archivo), s.err());
  if (s.up) s.p.kill();
  s = await start(3967, { NODE_ENV: 'development', SQLITE_PATH: ':memory:' });
  ok('D5 · en desarrollo sigue arrancando con SQLite sin configurar nada más', s.up && /SQLite/.test(s.out()));
  if (s.up) s.p.kill();
  s = await start(3968, { NODE_ENV: 'production', DATABASE_URL: 'postgresql://u:p@127.0.0.1:1/x', PGSSL: 'off' });
  ok('D6 · con DATABASE_URL no se usa SQLite: si la base no responde, el servidor falla (no cambia de motor a escondidas)', s.up === false && !/SQLite/.test(s.out()), { up: s.up, out: s.out() });
  if (s.up) s.p.kill();
  fs.rmSync(dir, { recursive: true, force: true });

  // ---------- E. Rol de administrador: se asigna al arrancar a la cuenta cuyo correo está en ADMIN_EMAILS ----------
  const dirE = fs.mkdtempSync(path.join(os.tmpdir(), 'simadm-')), dbE = path.join(dirE, 'adm.db'), envE = { NODE_ENV: 'development', SQLITE_PATH: dbE, ADMIN_EMAILS: ' Duena@Ejemplo.test , otro@ejemplo.test' };
  const sesion = () => { let ck = ''; return async (method, url, body) => { const r = await fetch('http://localhost:3969' + url, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(ck ? { Cookie: ck } : {}) }, body: body ? JSON.stringify(body) : undefined }); const sc = r.headers.get('set-cookie'); if (sc) ck = sc.split(';')[0]; return { status: r.status, data: await r.json().catch(() => ({})) } } };
  s = await start(3969, envE);
  const D = sesion(), U = sesion(), cuentaDe = (u, email) => ({ name: 'Nombre ' + u, username: u, email, password: 'clave-segura-1', password2: 'clave-segura-1' });
  let y; x = await D('POST', '/api/register', cuentaDe('duena', 'duena@ejemplo.test')); y = await U('POST', '/api/register', cuentaDe('visita', 'visita@ejemplo.test'));
  ok('E1 · al registrarse, la cuenta del correo administrador todavía es USER (el rol se asigna al arrancar)', x.status === 201 && x.data.user.role === 'USER' && y.data.user.role === 'USER' && (await D('GET', '/api/admin/overview')).status === 403);
  ok('E2 · nadie más puede registrar ese correo después (ni cambiando mayúsculas)', (await sesion()('POST', '/api/register', cuentaDe('impostor', 'DUENA@ejemplo.test'))).status === 409);
  s.p.kill(); await new Promise(r => setTimeout(r, 400));
  s = await start(3969, envE);
  x = await D('GET', '/api/me');
  ok('E3 · tras reiniciar el servidor, la misma sesión ya es ADMIN (sin volver a entrar)', x.status === 200 && x.data.user && x.data.user.role === 'ADMIN', x.data);
  const ov = await D('GET', '/api/admin/overview');
  ok('E4 · el administrador ve el panel con las cuentas registradas', ov.status === 200 && ov.data.users.length === 2 && ov.data.users.some(u => u.email === 'duena@ejemplo.test' && u.role === 'ADMIN'));
  ok('E5 · las demás cuentas siguen como USER y sin acceso al panel', (await U('GET', '/api/me')).data.user.role === 'USER' && (await U('GET', '/api/admin/overview')).status === 403 && ov.data.users.filter(u => u.role === 'ADMIN').length === 1);
  s.p.kill(); fs.rmSync(dirE, { recursive: true, force: true });

  console.log(`\n${pass} pruebas pasaron, ${failN} fallaron.`);
  process.exit(failN ? 1 : 0);
})();
