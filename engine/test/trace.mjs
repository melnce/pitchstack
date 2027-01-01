// node test/trace.mjs seed deckA deckB levelA levelB : readable game log
import { newGame, legal, applyInPlace, bot, CARDS } from '../index.js';
const [seed = 1, a = 'rhinar_cb', b = 'dorinthea_cb', la = 'basic', lb = la] = process.argv.slice(2);
const s = newGame({ seed: +seed, decks: [a, b] }); const nm = (i) => CARDS[s.o[i].c].name + (CARDS[s.o[i].c].pitch ? '/' + 'RYB'[CARDS[s.o[i].c].pitch - 1] : '');
let t = 0;
while (!s.over) {
  if (s.turn !== t) { t = s.turn; console.log(`\n== turn ${t} P${s.tp}  life ${s.P[0].life}-${s.P[1].life}  hand ${s.P.map((P) => P.hand.map(nm).join(', ')).join('  ||  ')}  ars ${s.P.map((P) => P.ars.map(nm)).join('|')} deck ${s.P.map((P) => P.deck.length)}`); }
  const d = legal(s), x = bot.choose(s, d.player, { level: d.player ? lb : la });
  const ev = applyInPlace(s, x);
  console.log(`P${d.player} ${d.kind}: ${x.label}`, ev.filter((e) => ['damage', 'hit', 'blocked', 'destroy', 'discard', 'intimidate', 'goAgain', 'create', 'trigger', 'chainClose'].includes(e.e)).map((e) => e.e + (e.amount ?? '') + (e.id ? ':' + e.id : '')).join(' '));
}
console.log('winner', s.winner);
