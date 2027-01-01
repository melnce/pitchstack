// Silver Age decks: Dash (Mechanologist), Fai (Draconic Ninja), Blaze (Wizard).
import { def, v, scr } from '../db.js';

const A = (g, d) => g.findA(d.n);
const opp = (p) => 1 - p;
const onEndPhase = (fn) => (g, me, e) => { if (e.p === me.p) g.trig(me, fn); };

// ---------------- generic ----------------
def('hope_merchants_hood', { abil: [{ type: 'instant', label: 'destroy: shuffle any number of hand cards away and redraw', destroy: 1, ok: (g, me, p) => g.P(p).hand.length > 0, fn(g, me) { const h = g.P(me.o).hand; if (h.length) g.ask(me, { p: me.o, prompt: 'Shuffle which cards into your deck?', opts: h.slice(), min: 0, max: h.length, force: 1 }, 'swap'); } }],
  swap(g, me, picks) { if (!picks.length) return; for (const i of picks) g.toTop(i); g.shuffle(g.P(me.o).deck); g.e('shuffle', { player: me.o }); for (const i of g.P(me.o).deck) delete g.o(i).kb; g.draw(me.o, picks.length); } });
def('talishar_the_lost_prince', { abil: [{ type: 'action', attack: 1, cost: 2, payAdd(g, me) { g.counter(me.i, 'rust', 1); } }], on: { endPhase(g, me, e) { if (e.p === me.p && g.n(me.i, 'rust') >= 3) g.trig(me, 'fall'); } }, fall(g, me) { g.destroy(me.i); } });
const richer = (g, p) => g.P(p).life < g.P(opp(p)).life;
def('fyendals_fighting_spirit', { onAttack(g, me) { if (richer(g, me.p)) g.life(me.p, 1); }, onDefend(g, me) { if (richer(g, me.p)) g.life(me.p, 1); } });
def('look_tuff', { onAttack(g, me, d) { g.mayPay(me, 1, 'Look Tuff: pay 1, or it gets -1 power?', 'paid', d); }, paid(g, me, [a], d) { if (a !== 'yes') g.buffA(A(g, d), -1); } });
def('seekers_mitts', { abil: [{ type: 'instant', cost: 1, destroy: 1, label: 'destroy: prevent the next 1 damage, opt 1', fn(g, me) { g.fx({ k: 'shield', p: me.o, n: 1, src: me.c, label: 'Prevent the next 1 damage' }); g.opt(me, 1, me.o); } }] });
def('whisper_of_the_oracle', { play(g, me) { g.opt(me, v(g.c(me.i), 4, 3, 2)); } });

// ---------------- Dash ----------------
// Dash's start-of-game item is part of the deck list (arena: [...]).
def('plasma_barrel_shot', { pow: (g, me, a) => 1 + (g.P(a.p).bc || 0), abil: [
  { type: 'action', attack: 1, cost: 0, ok: (g, me) => g.n(me.i, 'steam') > 0, payAdd(g, me) { g.counter(me.i, 'steam', -1); } },
  { type: 'action', cost: 2, ga: 1, label: 'load a steam counter', ok: (g, me) => !g.n(me.i, 'steam'), fn(g, me) { if (!g.n(me.i, 'steam')) g.counter(me.i, 'steam', 1); } }] });
def('achilles_accelerator', { abil: [{ type: 'instant', destroy: 1, label: 'destroy to gain 1 action point', ok: (g, me, p) => !!g.P(p).t.boost && g.isTurn(p), fn(g, me) { g.gainAP(me.o); } }] });
const driver = (g, p) => g.controls(p, 'hyper_driver');
const steam = (g, p) => { const i = driver(g, p); if (i !== undefined) g.counter(i, 'steam', 1); };
def('hyper_driver', { enters(g, me) { g.counter(me.i, 'steam', v(g.c(me.i), 3, 2, 1)); },
  on: { boost(g, me, e) { if (e.p !== me.p || (me.u && me.u.ran)) return; me.u = { ...(me.u || {}), ran: 1 }; g.trig(me, 'run'); } },
  run(g, me) { if (me.z !== 'arena' || !g.n(me.i, 'steam')) return; g.counter(me.i, 'steam', -1); g.gainRes(me.p, 1); if (!g.n(me.i, 'steam')) g.destroy(me.i); } });
def(['crankshaft', 'big_bertha'], { onBoosted(g, me) { steam(g, me.o); } });
def('fender_bender', { pow: (g, me, a, l) => (l ? l.def.filter((i) => g.c(i).equipment).length : 0) });
def(['jump_start', 'rev_up'], { cost: (g, me) => (driver(g, me.o) !== undefined ? -1 : 0) });
def('out_pace', { noEquip: 1 });
def('overblast', { pow: (g, me, a) => g.P(a.p).bc || 0 });
def('under_loop', { onHit(g, me) { if (me.z === 'chain') g.toBottom(me.i); } });
def('re_charge', { play(g, me) { steam(g, me.p); g.fx({ k: 'nextBoost', p: me.p, pow: v(g.c(me.i), 4, 3, 2), src: me.c, label: 'Next attack you boost' }); } });
def('teklo_trebuchet_2000', { onAttack(g, me) { g.fx({ k: 'nextBoost', p: me.p, pow: 2, until: 'chain', src: me.c, label: 'Next attack you boost this chain' }); } });
def('boom_grenade', { enters(g, me) { g.counter(me.i, 'steam', 1); },
  on: { startTurn(g, me, e) { if (e.p === me.p) g.trig(me, 'tick'); }, hit(g, me, e) { if (e.A.p === me.p && !e.A.w && g.c(e.A.i).has('Mechanologist')) g.trig(me, 'boom'); } },
  tick(g, me) { if (me.z !== 'arena') return; if (g.n(me.i, 'steam')) g.yesno(me, 'Remove the steam counter to keep Boom Grenade?', 'keep'); else g.destroy(me.i); },
  keep(g, me, [a]) { if (a === 'yes') g.counter(me.i, 'steam', -1); else g.destroy(me.i); },
  boom(g, me) { if (me.z !== 'arena') return; const p = me.p; g.destroy(me.i); g.damage(me, opp(p), v(g.c(me.i), 4, 3, 2), 'generic', null, {}, null, p); } });

// ---------------- Fai ----------------
const dl = (g, p) => g.dracLinks(p);
const flameIn = (g, p, z) => g.P(p)[z].find((i) => g.c(i).base === 'phoenix_flame');
const otherRed = (g, p) => (g.P(p).t.red || 0) >= 2; // this red card counts as the first
def('fai', { abil: [{ type: 'instant', once: 1, cost: (g, me) => Math.max(0, 3 - dl(g, me.p)), label: 'return a Phoenix Flame from your graveyard to your hand', ok: (g, me, p) => flameIn(g, p, 'gy') !== undefined, fn(g, me) { const i = flameIn(g, me.p, 'gy'); if (i !== undefined) g.toHand(i); } }] });
def('searing_emberblade', { abil: [{ type: 'action', attack: 1, cost: 2 }], ga: (g, me, a) => dl(g, a.p) >= 2 });
def('mask_of_the_swarming_claw', {});
def('blood_scent', { abil: [{ type: 'instant', destroy: 1, label: 'destroy to gain 1 resource', ok: (g, me, p) => !!g.P(p).t.tiger, fn(g, me) { g.gainRes(me.o, 1); } }] });
def('double_cross_strap', { abil: [{ type: 'instant', destroy: 1, label: 'destroy to gain 1 resource', ok: (g, me, p) => g.s.chain.filter((l) => l.A.p === p && l.hit).length >= 2, fn(g, me) { g.gainRes(me.o, 1); } }] });
def('tearing_shuko', { abil: [{ type: 'instant', destroy: 1, label: 'destroy: next Crouching Tiger gets +2', fn(g, me) { g.next(me, 'tiger', { pow: 2, label: 'Next Crouching Tiger' }, me.o); } }] });
def('pouncing_paws', { abil: [{ type: 'instant', destroy: 1, label: 'destroy: create a Crouching Tiger you may play this turn', fn(g, me) { const i = g.make('crouching_tiger', me.o, 'banished'); g.P(me.o).ban.push(i); g.o(i).pl = g.s.turn; g.e('create', { player: me.o, iid: i, id: 'crouching_tiger', zone: 'banished' }); } }] });
def('crouching_tiger', { onPlay(g, me) { g.P(me.p).t.tiger = 1; } });
def('art_of_the_dragon_fire', { onAttack(g, me, d) { if (A(g, d)?.drac) g.damage(me, opp(me.p), 2, 'generic'); } });
def('blaze_headlong', { ga: (g, me, a) => otherRed(g, a.p) });
def('brand_with_cinderclaw', { onAttack(g, me) { g.fx({ k: 'drac', p: me.p, until: 'chain', src: me.c, label: 'Next attack is Draconic' }); } });
def('display_loyalty', { ga: (g, me, a) => dl(g, a.p) >= 2, onAttack(g, me) { if (dl(g, me.p) >= 2) fealty(g, me.p); } });
const fealty = (g, p) => { g.create(p, 'fealty'); g.P(p).t.fealty = 1; };
def('fealty', { abil: [{ type: 'instant', destroy: 1, label: 'destroy: your next card is Draconic', fn(g, me) { g.fx({ k: 'drac', p: me.o, card: 1, src: me.c, label: 'Next card is Draconic' }); } }],
  on: { endPhase: onEndPhase('fade') }, fade(g, me) { const t = g.P(me.p).t; if (me.z === 'arena' && !t.fealty && !t.drac) g.destroy(me.i); } });
def('enflame_the_firebrand', { onAttack(g, me, d) { const n = dl(g, me.p), a = A(g, d); if (!a) return; if (n >= 2) g.giveGA(a); if (n >= 3) { for (const l of g.s.chain) if (l.A.p === me.p) l.A.drac = 1; g.fx({ k: 'drac', all: 1, p: me.p, until: 'chain', src: me.c, label: 'Your attacks are Draconic this chain' }); } if (n >= 4) g.buffA(a, 2); } });
def('fire_tenet_strike_first', { onAttack(g, me) { g.next(me, 'draconic', { pow: v(g.c(me.i), 1, 1, 1), until: 'chain', label: 'Next Draconic attack this chain' }); } });
def('fire_that_burns_within', { onAttack(g, me, d) { const h = g.P(me.p).hand.filter((i) => g.c(i).base === 'phoenix_flame'); if (h.length) g.ask(me, { prompt: 'Discard a Phoenix Flame to draw a card and get +2?', opts: h, min: 0, max: 1, force: 1 }, 'burn', d); }, burn(g, me, [i], d) { if (i === undefined) return; g.discard(me.p, i); g.draw(me.p); g.buffA(A(g, d), 2); } });
def('flamecall_awakening', { onAttack(g, me) { if (otherRed(g, me.p)) g.yesno(me, 'Search your deck for a Phoenix Flame?', 'find'); }, find(g, me, [a]) { if (a !== 'yes') return; const p = me.p; g.e('search', { player: p }); const i = flameIn(g, p, 'deck'); if (i !== undefined) { g.reveal(p, i, 'deck'); g.toHand(i); } g.shuffle(g.P(p).deck); for (const k of g.P(p).deck) delete g.o(k).kb; g.e('shuffle', { player: p }); } });
def('hot_on_their_heels', { ga: (g, me, a) => dl(g, a.p) >= 2, onHit(g, me) { if (dl(g, me.p) >= 2) { g.P(opp(me.p)).mark = 1; g.e('mark', { player: opp(me.p) }); } } });
def('lava_burst', { pow: (g, me, a) => (a.ln >= 4 ? 3 : 0) });
const exile = (gift) => ({ onHit(g, me) { const n = dl(g, me.p), h = g.P(me.p).hand.filter((i) => g.c(i).aa && g.c(i).cost < n); if (h.length) g.ask(me, { prompt: 'Banish an attack card you may play this turn?', opts: h, min: 0, max: 1, force: 1 }, 'out'); }, out(g, me, [i]) { if (i === undefined) return; g.banish(i); g.o(i).pl = g.s.turn; gift(g, i); } });
def('mounting_anger', exile((g, i) => g.mod(i, { pow: 1 })));
def('rising_resentment', exile((g, i) => { g.o(i).less = 1; }));
def('phoenix_flame', { pow: (g, me, a) => (dl(g, a.p) >= 2 ? 1 : 0) });
def('wax_on', { def: (g, me) => { const l = g.s.chain.find((x) => x.def.includes(me.i)); return l && !l.A.w && g.c(l.A.i).cost === 0 ? 2 : 0; } });
def('rise_from_the_ashes', { play(g, me) { g.next(me, 'draconicNinjaAA', { pow: v(g.c(me.i), 3, 2, 1), label: 'Next Draconic or Ninja attack card' }); if (flameIn(g, me.p, 'gy') !== undefined) g.yesno(me, 'Return a Phoenix Flame from your graveyard to your hand?', 'back'); }, back(g, me, [a]) { const i = flameIn(g, me.p, 'gy'); if (a === 'yes' && i !== undefined) g.toHand(i); } });
def('salt_the_wound', { pow: (g, me, a) => g.s.chain.filter((l) => l.A.p === a.p && l.hit).length });
def('cinderskin_devotion', { ga: (g, me, a) => dl(g, a.p) >= 2 });
def('dragon_power', { onAttack(g, me, d) { const a = A(g, d); if (a && a.drac) g.buffA(a, 3); } });

// ---------------- Blaze ----------------
/** Script for a card that deals arcane damage. arc(c) = printed amount. then(g, me, dealt, lid) runs after the damage. */
const zap = (r, y, b, then = null, x = {}) => ({
  arc: (c) => v(c, r, y, b),
  play(g, me, L) { const n = v(g.c(me.i), r, y, b) + (x.more ? x.more(g, me) : 0) + (L.x.arc || 0); g.damage(me, L.x.tgt ?? opp(L.p), n, 'arcane', then ? 'dealt' : null, { lid: L.id }, null, L.p); },
  ...(then ? { dealt(g, me, [n], d) { then(g, me, n, g.layer(d.lid)); } } : {}), ...x.also,
});
/** "Target hero" or "any target" on spells that reward the damage itself: hitting yourself can make sense, so ask while announcing [5.1.4]. */
const aimed = {
  declare(g, me, L) { g.ask(me, { kind: 'target', prompt: 'Which hero takes the damage?', opts: [g.P(opp(me.p)).hero, g.P(me.p).hero], undo: 1 }, 'aim', { lid: L.id }); },
  aim(g, me, [h], d) { g.layer(d.lid).x.tgt = g.o(h).o; },
};
const ampDiscard = { handAbil: 1, abil: [{ type: 'instant', label: 'discard: your next arcane damage is 1 higher', payAdd(g, me) { g.discard(me.p, me.i); }, fn(g, me) { g.fx({ k: 'amp', p: me.o, n: 1, src: me.c, label: 'Next arcane damage +1' }); } }] };
const nextArc = (g, me, n, p = me.p) => g.fx({ k: 'nextArc', p, n, src: me.c, label: `Next arcane damage card +${n}` });
const boltOf = (g, p, x) => g.P(p).hand.filter((i) => { const c = g.c(i), S = scr(c.id); return c.naa && c.has('Wizard') && S.arc && S.arc(c) <= x; });
const xOf = (g, p, e) => [...new Set(boltOf(g, p, e).map((i) => scr(g.o(i).c).arc(g.c(i))))].sort((a, b) => b - a);
def('blaze_firemind', {
  on: { opt(g, me, e) { if (e.p === me.p) g.trig(me, 'charge', { k: e.n }); } },
  charge(g, me, d) { g.counter(me.i, 'energy', d.k); },
  abil: [{ type: 'instant', once: 1, label: 'spend energy to play a Wizard spell at instant speed', ok: (g, me, p) => boltOf(g, p, g.n(me.i, 'energy')).length > 0,
    declare(g, me, L) { const X = xOf(g, me.p, g.n(me.i, 'energy')); g.ask(me, { prompt: 'Spend how much energy? You may then banish a spell with that much damage and play it this turn as an instant.', opts: X.map((x) => 'x' + x), labels: Object.fromEntries(X.map((x) => ['x' + x, `${x} energy`])), undo: 1 }, 'setX', { lid: L.id }); },
    payAdd(g, me, L) { g.counter(me.i, 'energy', -L.x.X); },
    fn(g, me, L) { const X = L.x.X; g.ask(me, { prompt: 'Banish which spell? You may play it this turn as an instant.', opts: boltOf(g, me.p, X).filter((i) => scr(g.o(i).c).arc(g.c(i)) === X) }, 'out'); } }],
  setX(g, me, [x], d) { g.layer(d.lid).x.X = +x.slice(1); },
  out(g, me, [i]) { if (i === undefined) return; g.banish(i); const o = g.o(i); o.pl = g.s.turn; o.inst = 1; },
});
def('crucible_of_aetherweave', { abil: [{ type: 'instant', once: 1, cost: 1, label: 'next arcane damage card deals 1 more', fn(g, me) { nextArc(g, me, 1); } }] });
def('spellfire_cloak', { abil: [{ type: 'instant', destroy: 1, label: 'destroy to gain 1 resource', ok: (g, me, p) => !g.isTurn(p), fn(g, me) { g.gainRes(me.o, 1); } }] });
def('absorb_in_aether', { play(g, me) { nextArc(g, me, v(g.c(me.i), 2, 2, 2)); } });
def('aether_spindle', zap(4, 3, 2, (g, me, n) => { if (n > 0) g.opt(me, n); }));
def('cindering_foresight', { asInstant: (g, me, p) => !g.isTurn(p), play(g, me) { nextArc(g, me, 1); g.opt(me, v(g.c(me.i), 3, 2, 1)); } });
def('emeritus_scolding', zap(4, 3, 2, null, { more: (g, me) => (g.isTurn(me.p) ? 0 : 2) }));
def('snapback', zap(3, 2, 1, null, { also: { asInstant: (g, me, p) => (g.P(p).t.wiz || 0) >= 1 } }));
def('turn_to_mindfire', zap(5, 4, 3, (g, me, n) => { if (n > 0 && !g.o(g.P(me.p).hero).tap) g.yesno(me, 'Tap your hero to create a Ponder token?', 'ponder'); }, { also: { ponder(g, me, [a]) { if (a === 'yes') { g.tap(g.P(me.p).hero); g.create(me.p, 'ponder'); } }, ...aimed } }));
def('voltic_bolt', zap(5, 4, 3));
def('aether_quickening', zap(4, 3, 2, (g, me, n, L) => { if (n > v(g.c(me.i), 4, 3, 2)) L.x.ga = 1; }, { also: aimed }));
def('arcane_twining', zap(3, 2, 1, null, { also: ampDiscard }));
def('photon_splicing', zap(4, 3, 2, null, { also: ampDiscard }));
def('open_the_flood_gates', zap(3, 2, 1, (g, me, n) => { if (n > v(g.c(me.i), 3, 2, 1)) g.draw(me.p, 2); }, { also: aimed }));
def('ponder', { on: { endPhase: onEndPhase('think') }, think(g, me) { if (me.z !== 'arena') return; const p = me.p; g.destroy(me.i); g.draw(p); } });
