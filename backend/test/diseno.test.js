// Pruebas de la paleta: contraste de texto según WCAG 2.2 (1.4.3: 4,5:1 texto normal) y ausencia de tema oscuro.
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'index.html'), 'utf8');
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : fail++; console.log((cond ? 'PASA  ' : 'FALLA ') + name); };
const root = html.slice(html.indexOf(':root{'), html.indexOf('}', html.indexOf(':root{')));
const vars = {}; for (const m of root.matchAll(/--([\w-]+):\s*([^;]+);/g)) vars[m[1]] = m[2].trim();
const val = n => { let v = vars[n]; for (let i = 0; i < 5 && v && v.startsWith('var('); i++) v = vars[v.slice(6, -1)]; return v; };
const lum = hex => { const c = hex.replace('#', '').match(/../g).map(h => parseInt(h, 16) / 255).map(x => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
ok('no hay tema oscuro: sin bloques prefers-color-scheme: dark ni data-theme="dark"', !/prefers-color-scheme:\s*dark/.test(html) && !/data-theme="dark"/.test(html));
ok('el fondo general y el de las tarjetas son claros', lum(val('bg')) > 0.85 && lum(val('surface')) > 0.9);
for (const v of ['color-principal', 'color-secundario', 'color-acento', 'fondo', 'fondo-tarjeta', 'texto', 'texto-secundario', 'exito', 'advertencia', 'error', 'borde', 'sombra']) ok(`variable --${v} definida`, !!vars[v]);
const pares = [['ink', 'bg'], ['ink', 'surface'], ['ink2', 'surface'], ['ink2', 'bg'], ['mute', 'surface'], ['on-accent', 'accent'], ['good', 'surface'], ['bad', 'surface'], ['warn', 'surface'], ['blue', 'surface'], ['ink', 'coral'], ['ink', 'amarillo'], ['ink', 'celeste'], ['ink', 'accent-soft'], ['bad', 'bad-soft'], ['ink', 'warn-soft']];
for (const [t, f] of pares) { const r = ratio(val(t), val(f)); ok(`contraste --${t} sobre --${f}: ${r.toFixed(2)}:1 (mínimo 4,5)`, r >= 4.5); }
console.log(`\n${pass} pruebas pasaron, ${fail} fallaron.`);
process.exit(fail ? 1 : 0);
