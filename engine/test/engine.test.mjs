import test from 'node:test'; import assert from 'node:assert/strict';
import { newGame, legal, apply, applyInPlace, view, eventsFor, determinize, bot, DECKS, CARDS } from '../index.js';
const keys = Object.keys(DECKS);
const norm = (s) => JSON.stringify(s, (k, v) => (k === 'init' ? undefined : v));

test('apply is pure, states survive JSON, and a game replays exactly from seed + action ids', () => {
  keys.forEach((a, k) => {
    const cfg = { seed: 100 + k, decks: [a, keys[(k + 3) % keys.length]] }; let s = newGame(cfg); const ids = []; let n = 0;
    while (!s.over) {
      const x = bot.choose(s, s.pend.p, { level: n % 3 ? 'basic' : 'random' }); ids.push(x.id);
      const before = n % 10 ? null : norm(s), r = apply(s, x); if (before) assert.equal(norm(s), before);
      s = n % 10 ? r.state : JSON.parse(JSON.stringify(r.state)); n++;
    }
    const t = newGame(cfg); for (const id of ids) applyInPlace(t, id);
    assert.equal(JSON.stringify(view(t, 'all')), JSON.stringify(view(s, 'all')));
  });
});
test('a bot\'s guess does not depend on the real hidden cards', () => {
  for (let k = 0; k < 20; k++) {
    const s = newGame({ seed: k, decks: ['briar_sa', 'bravo_sa'] }); for (let n = 0; n < 40 && !s.over; n++) applyInPlace(s, bot.choose(s));
    if (s.over) continue;
    const me = s.pend.p, t = JSON.parse(JSON.stringify(s)), P = t.P[1 - me];
    for (const i of [...P.hand, ...P.deck, ...P.ars.filter((x) => t.o[x].fd)]) t.o[i].c = 'snatch_red';
    assert.equal(norm(determinize(s, me, 5)), norm(determinize(t, me, 5)));
    assert.equal(JSON.stringify(view(s, me)), JSON.stringify(view(t, me)));
  }
});
test('the opponent\'s events never name hidden cards', () => {
  const s = newGame({ seed: 3, decks: ['kayo_sa', 'rhinar_cb'] });
  while (!s.over) for (const e of eventsFor(applyInPlace(s, bot.choose(s)), 0)) {
    if (e.player === 1 && ['draw', 'intimidate'].includes(e.e)) assert.equal(e.id, undefined);
    if (e.player === 1 && e.e === 'look') assert.equal(e.id, undefined);
  }
});
test('every deck is 40 known cards with at most two copies', () => {
  for (const d of Object.values(DECKS)) { assert.equal(d.cards.reduce((n, c) => n + c[1], 0), 40); for (const [id, n] of d.cards) { assert.ok(CARDS[id], id); assert.ok(n <= 2); } }
});
test('illegal actions are refused', () => { const s = newGame({ seed: 1, decks: ['kayo_sa', 'rhinar_cb'] }); assert.throws(() => apply(s, 'play:9999')); assert.throws(() => apply(s, 'done')); assert.ok(legal(s).actions.length); });
