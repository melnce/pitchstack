// New knobs vs default, both seats: node test/duel.mjs games '{"deck":0.5}' [deckA deckB level offset]
import { newGame, applyInPlace, bot } from '../index.js';
const [n, js, da = 'rhinar_cb', db = 'dorinthea_cb', level = 'basic', off = 0, foe = level] = process.argv.slice(2); const k = { ...bot.K, ...JSON.parse(js) };
let w = 0, t = 0, tot = 0, dr = 0; const t0 = Date.now();
for (let g = +off; g < +off + +n; g++) for (const seat of [0, 1]) { const s = newGame({ seed: 5000 + g, decks: [da, db], first: g % 2, maxTurns: 120 }); bot.setBotSeed(g); while (!s.over) { const p = s.pend.p; applyInPlace(s, bot.choose(s, p, p === seat ? { k, level } : { level: foe })); } if (s.winner === seat) w++; if (s.winner === 'draw') dr++; tot++; t += s.turn; }
console.log(js, level, foe, `${w}/${tot} draws ${dr} turns ${(t / tot).toFixed(1)} ${((Date.now() - t0) / tot).toFixed(0)}ms`);
