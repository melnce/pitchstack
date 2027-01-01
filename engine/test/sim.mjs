// node test/sim.mjs [games] [deckA] [deckB] [levelA] [levelB]
import { newGame, legal, applyInPlace, bot, CARDS } from '../index.js';
import { check } from './invariants.mjs';
const [n = 200, a = 'rhinar_cb', b = 'dorinthea_cb', la = 'random', lb = 'random'] = process.argv.slice(2);
const W = { 0: 0, 1: 0, draw: 0 }; let turns = 0, acts = 0, first = 0; const seen = new Set();
const t0 = Date.now();
const off = +(process.env.OFF || 0);
for (let k = off; k < off + +n; k++) { bot.setBotSeed(k);
  const s = newGame({ seed: k + 1, decks: [a, b], first: k % 2 }); const hist = [];
  const count = s.P.map((_, p) => s.o.filter((o) => o.o === p).length);
  try {
    while (!s.over) {
      const d = legal(s); if (!d.actions.length) throw new Error('no actions in ' + d.kind);
      const x = bot.choose(s, d.player, { level: d.player === 0 ? la : lb }); hist.push(x.id);
      for (const e of applyInPlace(s, x)) if (e.id) seen.add(`${e.e === 'play' ? 'play' : e.e === 'pitch' ? 'pitch' : e.e}:${e.id}`);
      check(s); acts++;
      if (hist.length > 20000) throw new Error('too long');
    }
  } catch (e) { console.log('FAILED seed', k + 1, 'turn', s.turn, 'st', s.st, 'after', hist.slice(-8).join(' ')); console.log(e.stack); process.exit(1); }
  W[s.winner]++; turns += s.turn; if (s.winner === k % 2) first++;
}
const label = `${la}-${lb}`;
const ms = Date.now() - t0;
console.log(`${label} ${n} games ${a} vs ${b}: ${JSON.stringify(W)} firstPlayerWins ${first} avgTurns ${(turns / n).toFixed(1)} actions/game ${(acts / n).toFixed(0)} ${(ms / n).toFixed(1)} ms/game`);
if (process.env.SEEN) { const used = Object.values(CARDS).filter((c) => c.playable && ![...seen].includes('play:' + c.id)).map((c) => c.id); console.log('never played:', used.join(' ')); }
