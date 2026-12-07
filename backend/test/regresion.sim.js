// Regresión del motor V5 sin navegador: miles de partidas completas con 7 estilos de juego automáticos.
// Comprueba en cada paso que Activo = Pasivo + Patrimonio, que no hay valores no numéricos, que cada partida tiene 25 situaciones
// y 12 cierres, y resume finales, quiebras y etapas. Uso: node test/regresion.sim.js [partidas por modalidad y estilo]
const M = require('../../frontend/motor.js');
const FP = require('../../frontend/finanzas-personales.js');
const N = +process.argv[2] || 60;
const quiet = process.argv.includes('--quiet');
let semilla = 12345; Math.random = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
const score = {
  growth: e => (e.g || 0) * 30 + (e.cust || 0) * 10 + (e.cap || 0) * 5 + (e.debt > 0 ? .5 : 0) + (e.price < 0 ? -e.price * 6 : 0),
  inno: e => (e.inno || 0),
  profit: e => -(e.vc || 0) * 10 - (e.fixed || 0) * 10 + (e.price || 0) * 5 + (e.prod || 0) / 20 - (e.own < 0 ? 5 : 0) - (e.cap < 0 ? 5 : 0) - (e.debt > 0 ? 2 : 0),
  conserv: e => { if (e.debt > 0 || e.own < 0 || e.cap < 0) return -10; return -Math.max(0, -(e.cash || 0) - .025) * 20 + (e.cust || 0) * 6 + (e.g || 0) * 8 + (e.prod || 0) / 30 - (e.fixed || 0) * 30 - (e.vc || 0) * 5 - (e.cust < 0 ? 1 : 0) + (e.pay ? 1 : 0) + ((e.sat || 0) + (e.rep || 0)) / 40 - (e.emp > 0 ? .3 : 0) }
};
score.growthP = score.growth; score.innoP = score.inno; score.mixP = e => (e.inno || 0) / 4 + score.growth(e);
const bots = ['rand', 'growth', 'growthP', 'inno', 'profit', 'conserv', 'mixP'];
const res = { partidas: 0, errores: [], maxDif: 0, nan: 0, sit25: 0, cierres12: 0, porBiz: {}, porBot: {}, etapas: {} };
for (const biz of ['delivery', 'ecommerce', 'comida']) {
  for (let g = 0; g < N * bots.length; g++) {
    const bot = bots[g % bots.length]; let s;
    try {
      M.newGame(biz, {}); s = M.s; let guard = 0, retiros = 0;
      while (s.phase !== 'end' && guard++ < 400) {
        if (s.phase === 'intro') {
          // el dueño retira para vivir (más en comida: es su ingreso) y gasta parte
          const quiere = biz === 'comida' ? 1500 + (g % 3) * 500 : 3000;
          const max = FP.maximoRetiro(s); if (max > quiere * 1.5) { FP.retirar(s, quiere); FP.gastar(s, Math.round(quiere * .8), 'Alimentación'); retiros += quiere }
          M.openDecision();
        } else if (s.phase === 'dec') {
          const d = s.queue[s.qi], n = d.o.length; let k;
          if (bot === 'rand') k = Math.floor(Math.random() * n);
          else { let best = -1e9; const pr = bot.endsWith('P'), rk = M.met(s).risk; d.o.forEach((o, i) => { const e = o.e || {}; let v = score[bot](e); if (pr && ((e.debt > 0 && rk >= 40) || (-(e.cash || 0) * s.S * (M.BIZ[biz].p.dineroK || 1) > Math.max(s.cash, 0) * .7))) v = -5; if (v >= best) { best = v; k = i } }) }
          M.choose(k);
        } else if (s.phase === 'res') M.avanzar();
        else if (s.phase === 'month') M.nextMonth();
        const b = M.balance(s); res.maxDif = Math.max(res.maxDif, Math.abs(b.dif));
        if (Math.abs(b.dif) > 0.01) throw new Error(`balance descuadrado ${b.dif.toFixed(4)} en mes ${s.month} fase ${s.phase}`);
        if (![s.cash, s.debt, s.cust, s.price, s.inv ? s.inv.u : 0, s.resAcum].every(Number.isFinite)) throw new Error('valor no numérico');
      }
      res.partidas++;
      const sit = s.log.filter(x => !x.yr).length, cierres = s.log.filter(x => x.yr).length;
      if (sit === 25 || s.bankrupt) res.sit25++; if (cierres === 12 || s.bankrupt) res.cierres12++;
      if (!s.bankrupt && (sit !== 25 || cierres !== 12)) res.errores.push(`${biz}/${bot}: ${sit} situaciones y ${cierres} cierres`);
      const m = M.met(s), h = s.hist[s.hist.length - 1], fin = M.ending()[1];
      if (!Number.isFinite(m.index) || !Number.isFinite(m.value)) res.nan++;
      const B = res.porBiz[biz] = res.porBiz[biz] || { n: 0, fin: {}, quiebra: 0, ventasX: 0, resMes: 0, idx: 0, caja: 0, deuda: 0 };
      B.n++; B.fin[fin] = (B.fin[fin] || 0) + 1; B.quiebra += s.bankrupt ? 1 : 0; B.ventasX += h.sales * 12 / s.S0; B.resMes += h.profit; B.idx += m.index; B.caja += s.cash; B.deuda += s.debt;
      const O = res.porBot[bot] = res.porBot[bot] || { n: 0, idx: 0, quiebra: 0, ventasX: 0, fin: {} };
      O.n++; O.idx += m.index; O.quiebra += s.bankrupt ? 1 : 0; O.ventasX += h.sales * 12 / s.S0; O.fin[fin] = (O.fin[fin] || 0) + 1;
      if (typeof global.etapaDe === 'function') { const e = global.etapaDe(s); const E = res.etapas[biz] = res.etapas[biz] || { niv: [0, 0, 0, 0], dif: 0 }; E.niv[e.nivel]++; if (e.dificultades) E.dif++ }
    } catch (e) { res.errores.push(`${biz}/${bot}: ${e.message}`) }
  }
}
const pc = (a, n) => (100 * a / n).toFixed(1) + '%';
if (!quiet) {
  console.log(`Partidas: ${res.partidas}. Diferencia máxima Activo − (Pasivo + Patrimonio): ${res.maxDif.toExponential(2)}. Valores no numéricos: ${res.nan}. Errores: ${res.errores.length}`);
  for (const [b, B] of Object.entries(res.porBiz)) console.log(`${b}: quiebra ${pc(B.quiebra, B.n)} · ventas finales ×${(B.ventasX / B.n).toFixed(2)} · resultado último mes ${Math.round(B.resMes / B.n)} · índice ${(B.idx / B.n).toFixed(1)} · caja ${Math.round(B.caja / B.n)} · deuda ${Math.round(B.deuda / B.n)}\n   ` + Object.entries(B.fin).sort((a, c) => c[1] - a[1]).map(([k, v]) => `${k} ${pc(v, B.n)}`).join(' | '));
  for (const [b, O] of Object.entries(res.porBot)) console.log(`  ${b.padEnd(8)} índice ${(O.idx / O.n).toFixed(1)} quiebra ${pc(O.quiebra, O.n)} ventas ×${(O.ventasX / O.n).toFixed(2)} · ` + Object.entries(O.fin).sort((a, c) => c[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${pc(v, O.n)}`).join(' | '));
  if (res.errores.length) console.log(res.errores.slice(0, 10));
}
module.exports = res;
if (require.main === module) process.exit(res.errores.length || res.nan ? 1 : 0);
