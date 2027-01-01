// node test/smartcheck.mjs deckA deckB [games]: smart bots play each other; also reports errors that a look-ahead hides.
import { newGame, legal, applyInPlace, bot } from '../index.js';
import { check } from './invariants.mjs';
const [a, b, n = 1] = process.argv.slice(2), errs = {}, w = { 0: 0, 1: 0, draw: 0 }; let turns = 0;
globalThis.BOTERR = (e) => { errs[e.stack.split('\n').slice(0, 2).join(' ')] = 1; };
for (let k = 0; k < n; k++) { bot.setBotSeed(k); const s = newGame({ seed: k + 50, decks: [a, b], first: k % 2 }); let c = 0;
  while (!s.over && c++ < 6000) { applyInPlace(s, bot.choose(s, legal(s).player, { level: 'smart', playouts: 8 })); check(s); } w[s.winner]++; turns += s.turn; }
console.log(a, b, JSON.stringify(w), 'turns', turns / n, Object.keys(errs).length ? Object.keys(errs) : 'ok');
