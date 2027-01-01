// Classic Battles: Rhinar vs Dorinthea.
import { def, v } from '../db.js';

// helper: attack by record number
const A = (g, d) => g.findA(d.n);
const active = (g) => g.link()?.A;
export const isSword = (g, l) => g.c(l.A.i).has('Sword');
export const isWeaponAtk = (g, l) => !!l.A.w;
export const reprise = (g) => (g.link()?.fh || 0) > 0;
/** "Draw a card, then discard a random card. If 6+ power was discarded, ..." */
const drawDiscard = (then) => ({ onAttack(g, me, d) { g.draw(me.p); const r = g.discardRandom(me.p); if (r && r.big) then(g, me, A(g, d)); } });
const revealTop = (g, me, p = me.p) => { const t = g.top(p); if (t === null) return; g.reveal(p, t, 'deck'); if (!g.big(t)) g.toBottom(t); };

// ---------------- Rhinar ----------------
def('rhinar', { on: { discard(g, me, e) { if (e.p === me.p && e.big && g.isTurn(me.p) && g.s.st !== 'start' && !g.s.st.startsWith('end')) g.trig(me, 'intimidate'); } }, intimidate(g, me) { g.intimidate(me.p); } });
def('bone_basher', { abil: [{ type: 'action', attack: 1, cost: 2 }] });
def('bone_vizier', { onDestroy(g, me) { g.trig(me, 'look'); }, look(g, me) { revealTop(g, me, me.o); } });
def('blossom_of_spring', { abil: [{ type: 'action', label: 'destroy to gain 1 resource', destroy: 1, ga: 1, fn(g, me) { g.gainRes(me.o, 1); } }] });
def(['ironhide_gauntlet', 'ironhide_legs'], {
  onDefend(g, me) { g.mayPay(me, 1, `${g.c(me.i).name}: pay 1 for +2 defense? It is destroyed when the chain closes.`, 'paid'); },
  paid(g, me, [a]) { if (a === 'yes' && me.z === 'chain') { g.mod(me.i, { def: 2 }, 'chain'); me.brk = 1; } },
});
const lesson = (g, me, want) => {
  g.counter(me.i, 'lesson', 1);
  if (g.n(me.i, 'lesson') < 2) return;
  const p = me.o; g.banish(me.i); g.e('search', { player: p });
  const k = g.P(p).deck.find((i) => g.o(i).c === want);
  if (k !== undefined) g.toArsenal(k, true);
  g.shuffle(g.P(p).deck); g.e('shuffle', { player: p });
};
const flip = {
  flipQ(g, me) { g.yesno(me, `Turn ${g.c(me.i).name} face up in your arsenal?`, 'flip'); },
  flip(g, me, [a]) { if (a === 'yes' && me.z === 'arsenal' && me.fd) { delete me.fd; g.e('flip', { player: me.o, iid: me.i, id: me.c }); g.faceUpArsenal(me.i, 'arsenal'); } },
  faceDownStart(g, me) { g.trig(me, 'flipQ'); },
};
def('chief_rukutan', {
  ...flip, arsenalOn: 1,
  on: { play(g, me, e) { if (e.p === me.o && (g.power(e.i) ?? 0) >= 6) g.trig(me, 'lesson'); } },
  lesson(g, me) { if (me.z !== 'arsenal') return; g.intimidate(me.o); lesson(g, me, 'alpha_rampage_red'); },
});
def('alpha_rampage', { keep: 1, payAdd(g, me) { g.discardRandom(me.p); }, onAttack(g, me) { g.intimidate(me.p); } });
def('beast_mode', { pow: (g, me, a) => (g.P(a.p).t.intim ? 2 : 0) });
def(['pack_hunt', 'smash_instinct'], { onAttack(g, me) { g.intimidate(me.p); } });
def('bare_fangs', drawDiscard((g, me, a) => g.buffA(a, 2)));
def('wild_ride', drawDiscard((g, me, a) => g.giveGA(a)));
def('wrecking_ball', drawDiscard((g, me) => g.intimidate(me.p)));
def('awakening_bellow', { play(g, me) { g.intimidate(me.p); g.next(me, 'bruteAA', { pow: v(g.c(me.i), 3, 2, 1), label: 'Next Brute attack action card' }); } });
def('pack_call', { onDefend(g, me) { revealTop(g, me); } });
def('wounded_bull', { onPlay(g, me, d) { if (g.P(me.p).life < g.P(1 - me.p).life) g.buffA(A(g, d), 1); } });
def('barraging_beatdown', { play(g, me) { g.next(me, 'brute', { dyn: { k: 'few', n: 2, pow: v(g.c(me.i), 4, 3, 2) }, label: 'Next Brute attack: bonus if defended by fewer than 2 non-equipment cards' }); g.intimidate(me.p); } });
def(['rally_the_rearguard', 'rally_the_coast_guard'], {
  abil: [{ type: 'instant', once: 1, label: 'discard a card for +3 defense', keep: 1, ok: (g, me, p, l) => me.z === 'chain' && l && l.def.includes(me.i),
    payAdd(g, me) { g.ask(me, { prompt: 'Discard a card', opts: g.P(me.p).hand.slice() }, 'disc'); },
    fn(g, me) { if (me.z === 'chain') g.mod(me.i, { def: 3 }, 'chain'); } }],
  disc(g, me, [i]) { g.discard(me.p, i); },
});
def('wrecker_romp', { keep: 1, payAdd(g, me) { g.discardRandom(me.p); } });
def('come_to_fight', { play(g, me) { g.next(me, 'aa', { pow: v(g.c(me.i), 3, 2, 1), label: 'Next attack action card' }); } });
def('clearing_bellow', { play(g, me) { g.intimidate(me.p); } });

// ---------------- Dorinthea ----------------
def('dorinthea_quicksilver_prodigy', { on: { getGA(g, me, e) {
  const t = g.P(me.p).t;
  if (e.A.p !== me.p || g.o(e.A.i).c !== 'dawnblade_resplendent' || t.dori) return;
  t.dori = 1; const w = g.o(e.A.i); w.u = { ...(w.u || {}), extra: ((w.u && w.u.extra) || 0) + 1 };
} } });
def('dawnblade_resplendent', {
  abil: [{ type: 'action', attack: 1, cost: 1 }],
  on: { attack(g, me, e) { if (e.A.w && e.A.i === me.i) { me.u = { ...(me.u || {}), atk: ((me.u && me.u.atk) || 0) + 1 }; if (me.u.atk === 2) g.trig(me, 'second'); } } },
  second(g, me) { g.mod(me.i, { pow: 1 }); },
});
def('gallantry_gold', { abil: [{ type: 'action', cost: 1, label: 'destroy: weapon attacks get +1 this turn', destroy: 1, ga: 1, fn(g, me) { g.fx({ k: 'all', p: me.o, m: 'weapon', pow: 1, src: me.c, label: 'Weapon attacks' }); } }] });
def('hala_goldenhelm', {
  ...flip, arsenalOn: 1,
  on: { hit(g, me, e) { if (e.A.p === me.o && g.c(e.A.i).has('Sword')) g.trig(me, 'lesson', { n: e.A.n }); } },
  lesson(g, me, d) { g.giveGA(A(g, d)); if (me.z === 'arsenal') lesson(g, me, 'glistening_steelblade_yellow'); },
});
def('glistening_steelblade', {
  play(g, me) {
    g.next(me, 'dawnblade', { ga: 1, label: 'Next Dawnblade attack' });
    g.fx({ k: 'on', ev: 'hit', c: 'glistening_steelblade', f: 'hit', i: me.i, p: me.p, src: me.c, label: 'Dawnblade gets a +1 counter whenever it hits a hero' });
  },
  hit(g, me, f, e) { if (e.A.p === f.p && e.A.w && g.c(e.A.i).name.startsWith('Dawnblade')) g.trig(me, 'count', { w: e.A.i }, f.p); },
  count(g, me, d) { g.counter(d.w, 'power', 1); },
});
const nextWeapon = (r, y, b, x = {}) => ({ play(g, me) { g.next(me, 'weapon', { pow: v(g.c(me.i), r, y, b), label: 'Next weapon attack', ...x }); } });
def(['en_garde', 'sharpen_steel'], nextWeapon(3, 2, 1));
def('driving_blade', nextWeapon(3, 2, 1, { ga: 1 }));
def('warriors_valor', { ...nextWeapon(3, 2, 1, { g: { on: 'hit', c: 'warriors_valor', f: 'hitGA' } }), hitGA(g, me, d) { g.giveGA(A(g, d)); } });
def('second_swing', { play(g, me) { if (g.P(me.p).t.wAtk) g.next(me, 'any', { pow: v(g.c(me.i), 4, 3, 2), label: 'Next attack' }); } });
def('slice_and_dice', { play(g, me) { const n = g.c(me.i), lab = (k) => `${k} sword or dagger attack this turn`;
  g.fx({ k: 'nth', nth: 1, p: me.p, m: 'swordDagger', pow: v(n, 2, 1, 1), src: me.c, label: lab('First') });
  g.fx({ k: 'nth', nth: 2, p: me.p, m: 'swordDagger', pow: v(n, 3, 2, 1), src: me.c, label: lab('Second') }); } });
def('on_a_knife_edge', { play(g, me) { g.next(me, 'sword', { ga: 1, label: 'Next sword attack' }); } });
def('visit_the_blacksmith', { play(g, me) { g.next(me, 'sword', { pow: v(g.c(me.i), 3, 2, 1), label: 'Next sword attack' }); } });
def('hit_and_run', { play(g, me) { g.next(me, 'weapon', { ga: 1, label: 'Next weapon attack' }); if (g.P(me.p).t.wAtk) g.next(me, 'any', { pow: v(g.c(me.i), 3, 2, 1), label: 'Next attack' }); } });

const swordOk = (g, me, p, l) => isSword(g, l);
const weaponOk = (g, me, p, l) => isWeaponAtk(g, l);
def('run_through', { ok: swordOk, play(g, me) { g.giveGA(active(g)); g.next(me, 'sword', { pow: v(g.c(me.i), 3, 2, 1), label: 'Next sword attack' }); } });
def('thrust', { ok: swordOk, play(g, me) { g.buffA(active(g), 3); } });
def('blade_flash', { ok: swordOk, play(g) { g.giveGA(active(g)); } });
def('in_the_swing', { ok: (g, me, p, l) => l.A.w && (g.P(p).t.wAtk || 0) >= 2, play(g, me) { g.buffA(active(g), v(g.c(me.i), 3, 2, 1)); } });
def('ironsong_response', { ok: weaponOk, play(g, me) { if (reprise(g)) g.buffA(active(g), v(g.c(me.i), 3, 2, 1)); } });
def('out_for_blood', { ok: weaponOk, play(g, me) { g.buffA(active(g), v(g.c(me.i), 3, 2, 1)); if (reprise(g)) g.next(me, 'any', { pow: 1, label: 'Next attack' }); } });
def('sigil_of_solace', { play(g, me) { g.life(me.p, v(g.c(me.i), 3, 2, 1)); } });
def('flock_of_the_feather_walkers', {
  reserve: (g, i) => { const c = g.c(i).cost; return c !== null && c <= 1; },
  declare(g, me, L, n) { g.reserveQ(me, L, n, 'Reveal a card with cost 1 or less', 'reserved', (i) => this.reserve(g, i), 1); },
  reserved(g, me, [i], d) { g.layer(d.lid).x.res = [i]; },
  payAdd(g, me, _, d) { g.reveal(me.p, g.layer(d.lid).x.res[0], 'hand'); },
  onAttack(g, me) { g.create(me.p, 'quicken'); },
});
def('quicken', { on: { playAttack(g, me, e) { if (e.p === me.p) g.trig(me, 'go', { n: e.A.n }); } }, go(g, me, d) { if (me.z !== 'arena') return; g.destroy(me.i); g.giveGA(A(g, d)); } });
// No scripted text: ironrot_helm, ironrot_legs (Blade Break), toughen_up, dodge, titanium_bauble, smash_with_big_tree, muscle_mutt, raging_onslaught.
