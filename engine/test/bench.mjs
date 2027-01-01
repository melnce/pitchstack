// node test/bench.mjs deck level games [offset] [only,these]: deck against every other deck, both sides at the same bot level. Prints wins/draws/games.
// H=4 gives the tested deck's bot another value for a card in hand; H=card=0.8,hit=2 changes other numbers in K.
// With the deck itself in the opponent list it plays a mirror match.
import { newGame, legal, applyInPlace, bot, DECKS } from '../index.js';
const foe = process.env.OLD ? (await import(process.env.OLD + '/index.js')).bot : bot; // OLD=/path: the opponent uses another version's bot
const [d, level = 'basic', n = 20, off = 0, only = ''] = process.argv.slice(2); let out = [], W = 0, N = 0, D = 0;
for (const e of Object.keys(DECKS)) {
  if ((e === d && !only.split(',').includes(d)) || (only && !only.split(',').includes(e))) continue; let w = 0, dr = 0;
  for (let k = +off; k < +off + +n; k++) { bot.setBotSeed(k); foe.setBotSeed(k); const me = (k >> 1) % 2, s = newGame({ seed: k + 1000, decks: me ? [e, d] : [d, e], first: k % 2 });
    while (!s.over) applyInPlace(s, (legal(s).player === me ? bot : foe).choose(s, legal(s).player, { level, playouts: +(process.env.PO || 12), ...(process.env.OPT && legal(s).player === me ? JSON.parse(process.env.OPT) : {}), ...(process.env.H && legal(s).player === me ? { k: { ...bot.K, ...Object.fromEntries(process.env.H.split(',').map((x) => x.split('=')).map(([a, b]) => (b ? [a, +b] : ['hand', +a]))) } } : {}) }));
    if (s.winner === me) w++; else if (s.winner === 'draw') dr++; }
  out.push(`${e} ${w}${dr ? '+' + dr + 'd' : ''}`); W += w; D += dr; N += +n;
}
console.log(d, level, `${W} won, ${D} drawn of ${N} |`, out.join(', '));
