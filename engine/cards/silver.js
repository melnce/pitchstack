// Silver Age decks: Dorinthea, Bravo, Kayo, Azalea, Boltyn, Briar.
import { def, v, scr } from '../db.js';

const A = (g, d) => g.findA(d.n);
const active = (g) => g.link()?.A;
const opp = (p) => 1 - p;
const reprise = (g) => (g.link()?.fh || 0) > 0;
const pitch6 = (g, p) => g.P(p).pitch.some((i) => g.big(i));
const charged = (g, p) => !!g.P(p).t.charged;
const bump = (me, k, n = 1) => { me.u = { ...(me.u || {}), [k]: ((me.u && me.u[k]) || 0) + n }; return me.u[k]; };
const above = (g) => { const a = active(g); return a && g.atkPower(a) > g.c(a.i).power; }; // power greater than its base
const defendedByAA = (g, l) => !!l && l.def.some((i) => g.c(i).aa);
/** Continue with the chosen equipment getting a -1 defense counter. */
const hurtEquip = { eqq(g, me) { const e = g.P(opp(me.p)).eq.filter((i) => g.c(i).defense !== null); g.ask(me, { kind: 'target', prompt: 'Put a -1 defense counter on which equipment?', opts: e }, 'eq'); }, eq(g, me, [i]) { if (i !== undefined) g.counter(i, 'defense', -1); } };
/** p discards a card of their choice. */
const chooseDiscard = { dq(g, me, p) { g.ask(me, { p, prompt: 'Discard a card', opts: g.P(p).hand.slice() }, 'dd', { p }, this.base); }, dd(g, me, [i], d) { if (i !== undefined) g.discard(d.p, i); } };
const reload = { reloadQ(g, me) { if (g.arsenalEmpty(me.p) && g.P(me.p).hand.length) g.ask(me, { kind: 'arsenal', prompt: 'Reload: put a card from your hand face down into your arsenal?', opts: g.P(me.p).hand.slice(), min: 0, max: 1, force: 1 }, 'reload'); }, reload(g, me, [i]) { if (i !== undefined && g.arsenalEmpty(me.p)) g.toArsenal(i); } };
const loadArrow = { loadQ(g, me, d = {}) { const a = g.P(me.p).hand.filter((i) => g.c(i).has('Arrow')); if (g.arsenalEmpty(me.p) && a.length) g.ask(me, { prompt: 'Put an arrow from your hand face up into your arsenal?', opts: a, min: 0, max: 1, force: 1 }, 'load', d); }, load(g, me, [i]) { if (i !== undefined) g.toArsenal(i, true); } };
const nextFx = (m, r, y, b, x = {}) => ({ play(g, me) { g.next(me, m, { pow: v(g.c(me.i), r, y, b), ...x }); } });

// ---------------- shared tokens ----------------
const startToken = (f) => ({ on: { startTurn(g, me, e) { if (e.p === me.p) g.trig(me, 'pop'); } }, pop(g, me) { if (me.z !== 'arena') return; g.destroy(me.i); f(g, me); } });
def('agility', startToken((g, me) => g.next(me, 'any', { ga: 1, label: 'Next attack' })));
def('might', startToken((g, me) => g.next(me, 'any', { pow: 1, label: 'Next attack' })));
def('vigor', startToken((g, me) => g.gainRes(me.p, 1)));
def('seismic_surge', { on: { actionPhase(g, me, e) { if (e.p === me.p) g.trig(me, 'pop'); } }, pop(g, me) { if (me.z !== 'arena') return; g.destroy(me.i); g.fx({ k: 'cheaper', p: me.p, cls: 'Guardian', n: 1, src: me.c, label: 'Next Guardian attack card costs 1 less' }); } });
def('courage', { on: { playAttack(g, me, e) { if (e.p === me.p) g.trig(me, 'pop', { n: e.A.n }); } }, pop(g, me, d) { if (me.z !== 'arena') return; g.destroy(me.i); g.buffA(A(g, d), 1); } });
def('flurry', { on: { playAttack(g, me, e) { if (e.p === me.p && e.A.w) g.trig(me, 'pop', { w: e.A.i }); } }, pop(g, me, d) { if (me.z !== 'arena') return; g.destroy(me.i); const w = g.o(d.w); w.u = { ...(w.u || {}), extra: Math.max(1, (w.u && w.u.extra) || 0) }; } });
def('runechant', { on: { playAttack(g, me, e) { if (e.p === me.p) g.trig(me, 'pop'); } }, pop(g, me) { if (me.z !== 'arena') return; const p = me.p; g.destroy(me.i); g.damage(me, opp(p), 1, 'arcane', null, {}, null, p); } });
def('embodiment_of_lightning', { on: { playAttack(g, me, e) { if (e.p === me.p && !e.A.w) g.trig(me, 'pop', { n: e.A.n }); } }, pop(g, me, d) { if (me.z !== 'arena') return; g.destroy(me.i); g.giveGA(A(g, d)); } });
def('embodiment_of_earth', { defMod: (g, me, o) => (o.p === me.p && o.z === 'chain' && o.df && g.c(o.i).naa ? 1 : 0), on: { actionPhase(g, me, e) { if (e.p === me.p) g.trig(me, 'pop'); } }, pop(g, me) { if (me.z === 'arena') g.destroy(me.i); } });
const endToken = (f) => ({ on: { endPhase(g, me, e) { if (e.p === me.p) g.trig(me, 'pop'); } }, pop(g, me) { if (me.z !== 'arena') return; g.destroy(me.i); f(g, me); } });
def('bloodrot_pox', { ...endToken((g, me) => g.mayPay(me, 3, 'Bloodrot Pox: pay 3, or take 2 damage?', 'paid')), paid(g, me, [a]) { if (a !== 'yes') g.damage(me, me.o, 2, 'generic'); } });
def('frailty', { ...endToken(() => {}), atkMod: (g, me, a) => (a.p === me.p && (a.w || a.from === 'arsenal') ? -1 : 0) });
def('inertia', endToken((g, me) => { for (const i of [...g.P(me.o).hand, ...g.P(me.o).ars]) g.toBottom(i); }));

// ---------------- generic equipment ----------------
def('garland_of_spring', scr('blossom_of_spring'));
const beckoner = { def: (g, o) => (o.df && g.s.chain.some((l) => l.A.w && l.def.includes(o.i)) ? 1 : 0) };
def(['blade_beckoner_helm', 'blade_beckoner_gauntlets', 'blade_beckoner_boots'], beckoner);
def('talismanic_lens', { abil: [{ type: 'instant', label: 'destroy to opt 2', destroy: 1, fn(g, me) { g.opt(me, 2, me.o); } }] });
const nimble = (g, p) => (g.P(p).t.played || []).some((c) => c.startsWith('nimblism'));
def('quick_clicks', { abil: [{ type: 'action', label: 'destroy: next attack gets go again', destroy: 1, ga: 1, ok: (g, me, p) => nimble(g, p), fn(g, me) { g.next(me, 'any', { ga: 1, label: 'Next attack' }, me.o); } }] });
def('swiftstrike_bracers', { abil: [{ type: 'action', label: 'destroy: next attack gets +2', destroy: 1, ga: 1, ok: (g, me, p) => nimble(g, p), fn(g, me) { g.next(me, 'any', { pow: 2, label: 'Next attack' }, me.o); } }] });
def('flat_trackers', { abil: [{ type: 'action', label: 'destroy to create an Agility token', destroy: 1, ga: 1, fn(g, me) { g.create(me.o, 'agility'); } }] });

// ---------------- generic cards ----------------
def('scar_for_a_scar', { onPlay(g, me, d) { if (g.P(me.p).life < g.P(opp(me.p)).life) g.giveGA(A(g, d)); } });
def('wreck_havoc', { noDR: 1,
  onHit(g, me) { const a = g.P(opp(me.p)).ars; if (a.length) g.ask(me, { prompt: "Turn the opponent's arsenal card face up?", opts: a.slice(), min: 0, max: 1, force: 1 }, 'flip'); },
  flip(g, me, [i]) { if (i === undefined) return; const o = g.o(i); if (o.fd) { delete o.fd; g.e('flip', { player: o.o, iid: i, id: o.c }); g.faceUpArsenal(i, 'arsenal'); } if (g.c(i).dr) g.destroy(i); } });
def('oasis_respite', { play(g, me) {
  const q = opp(me.p), l = g.s.chain.length ? g.link() : null, src = [];
  if (l && !l.res && l.A.p === q) src.push(l.A.i); // the likeliest sources first
  for (const x of g.s.stack) if (x.p === q) src.push(x.i);
  for (const i of [...g.P(q).wpn, ...g.P(q).arena]) if (g.P(q).wpn.includes(i) || g.c(i).base === 'runechant') src.push(i);
  g.ask(me, { kind: 'target', prompt: 'Prevent damage from which source?', opts: [...new Set(src)] }, 'from');
}, from(g, me, [i]) {
  if (i !== undefined) g.fx({ k: 'shield', p: me.p, n: 4, only: i, src: me.c, label: `Prevent the next 4 damage from ${g.c(i).name}` });
  if (g.P(me.p).life < g.P(opp(me.p)).life) g.life(me.p, 1);
} });
def('springboard_somersault', { play(g, me, L) { if (L.from === 'arsenal') L.x.def = 2; } });
def('nip_at_the_heels', { ok: (g, me, p, l) => g.c(l.A.i).power <= 3, play(g) { g.buffA(active(g), 1); } });
def('put_in_context', { canDefend: (g, me, a) => g.c(a.i).power <= 3 });
def('energy_potion', { abil: [{ type: 'instant', label: 'destroy to gain 2 resources', destroy: 1, fn(g, me) { g.gainRes(me.o, 2); } }] });
def('trot_along', { play(g, me) { g.next(me, 'low', { ga: 1, label: 'Next attack with 3 or less base power' }); } });
def('zealous_belting', { ga: (g, me, a) => g.P(a.p).pitch.some((i) => (g.power(i) ?? -1) > g.c(me.i).power) });
def('ravenous_rabble', { onAttack(g, me, d) { const t = g.top(me.p); if (t === null) return; g.reveal(me.p, t, 'deck'); g.buffA(A(g, d), -(g.c(t).pitch || 0)); } });
def('nimblism', nextFx('aaCost1', 3, 2, 1, { label: 'Next attack action card with cost 1 or less' }));
def('scout_the_periphery', { play(g, me) { const t = g.top(opp(me.p)); if (t !== null) g.e('look', { player: me.p, iid: t, id: g.o(t).c }); g.next(me, 'aaArs', { pow: v(g.c(me.i), 3, 2, 1), label: 'Next attack action card from arsenal' }); } });
def('snatch', { onHit(g, me) { g.draw(me.p); } });
def('memorial_ground', { ok: (g, me, p) => g.P(p).gy.some((i) => g.c(i).aa && g.c(i).cost <= v(g.c(me.i), 2, 1, 0)), play(g, me) { g.ask(me, { kind: 'target', prompt: 'Put which attack on top of your deck?', opts: g.P(me.p).gy.filter((i) => g.c(i).aa && g.c(i).cost <= v(g.c(me.i), 2, 1, 0)) }, 'up'); }, up(g, me, [i]) { if (i !== undefined) g.toTop(i); } });
def('arcane_polarity', { play(g, me) { const n = v(g.c(me.i), 4, 3, 2); g.life(me.p, g.P(me.p).t.arcTaken ? n : 1); } });
def('jack_be_quick', { onAttack(g, me, d) { const n = g.P(me.p).gy.filter((i) => g.c(i).base === 'nimblism'); if (n.length) g.ask(me, { prompt: 'Banish a Nimblism from your graveyard for +1 and go again?', opts: n, min: 0, max: 1, force: 1 }, 'ban', d); }, ban(g, me, [i], d) { if (i === undefined) return; g.banish(i); g.buffA(A(g, d), 1); g.giveGA(A(g, d)); } });

// ---------------- Dorinthea ----------------
def('dorinthea', { on: { hit(g, me, e) { const t = g.P(me.p).t; if (e.A.p !== me.p || !e.A.w || t.dori) return; t.dori = 1; bump(g.o(e.A.i), 'extra'); } } });
def('dawnblade', { abil: [{ type: 'action', attack: 1, cost: 1 }],
  onHit(g, me) { if (!me.u || me.u.hit !== 2 || me.u.grew) return; bump(me, 'grew'); g.counter(me.i, 'power', 1); },
  on: { endPhase(g, me, e) { if (e.p === me.p && !(me.u && me.u.hit) && g.n(me.i, 'power')) g.trig(me, 'dull'); } },
  dull(g, me) { const n = g.n(me.i, 'power'); if (n > 0) g.counter(me.i, 'power', -n); } });
def(['helm_of_unity', 'gauntlets_of_unity'], { onDefendIf: (g, me, d) => d.hand.length > 0, onDefend(g, me) { g.mod(me.i, { def: 1 }); } });
def('refraction_bolters', { on: { hit(g, me, e) { if (e.A.p === me.p && e.A.w) g.trig(me, 'q', { n: e.A.n }); } },
  q(g, me, d) { if (me.z === 'equipment' || me.z === 'chain') g.yesno(me, 'Destroy Refraction Bolters to give the attack go again?', 'yes', d); }, yes(g, me, [a], d) { if (a === 'yes') { g.destroy(me.i); g.giveGA(A(g, d)); } } });
def('agile_engagement', { ok: (g, me, p, l) => g.c(l.A.i).has('Warrior'), play(g, me) { g.buffA(active(g), v(g.c(me.i), 3, 2, 1)); if (defendedByAA(g, g.link())) g.create(me.p, 'agility'); } });
const weaponOk = (g, me, p, l) => !!l.A.w;
def('overpower', { ok: weaponOk, play(g, me) { g.buffA(active(g), v(g.c(me.i), 4, 3, 2) + (reprise(g) ? 2 : 0)); } });
def('puncture', { ok: (g, me, p, l) => g.c(l.A.i).has('Sword') || g.c(l.A.i).has('Dagger'), play(g, me) { const a = active(g); g.buffA(a, v(g.c(me.i), 3, 2, 1)); a.pierce = (a.pierce || 0) + 1; } });
def('stroke_of_foresight', { ok: weaponOk, play(g, me) { g.buffA(active(g), v(g.c(me.i), 3, 2, 1)); if (reprise(g)) { g.draw(me.p); g.ask(me, { prompt: 'Put a card from your hand on the top or bottom of your deck', opts: g.P(me.p).hand.slice() }, 'pick'); } },
  pick(g, me, [i]) { if (i !== undefined) g.ask(me, { kind: 'mode', prompt: `Put ${g.c(i).name} on the top or bottom?`, opts: ['top', 'bottom'], labels: { top: 'Top of deck', bottom: 'Bottom of deck' } }, 'put', { i }); }, put(g, me, [w], d) { w === 'top' ? g.toTop(d.i) : g.toBottom(d.i); } });
def('lead_with_speed', { play(g, me) { g.next(me, 'bruteWarrior', { pow: v(g.c(me.i), 3, 2, 1), label: 'Next Brute or Warrior attack' }); g.create(me.p, 'agility'); } });
def('goblet_of_bloodrun_wine', { play(g, me) { g.create(me.p, 'agility'); g.create(me.p, 'vigor'); } });

// ---------------- Bravo ----------------
def('bravo_flattering_showman', { abil: [{ type: 'action', cost: 2, tap: 1, ga: 1, label: 'turn your arsenal card face up (crush: +2 and dominate)', ok: (g, me, p) => g.P(p).ars.some((i) => g.o(i).fd), fn(g, me) { const i = g.P(me.p).ars.find((k) => g.o(k).fd); if (i === undefined) return; const o = g.o(i); delete o.fd; g.e('flip', { player: me.p, iid: i, id: o.c }); g.faceUpArsenal(i, 'arsenal'); if (g.c(i).keywords.includes('Crush')) g.mod(i, { pow: 2, dom: 1 }); } }] });
def('sledge_of_anvilheim', { abil: [{ type: 'action', attack: 1, many: 1, cost: 4 }] });
def('titans_fist', { abil: [{ type: 'action', attack: 1, cost: 3 }], pow: (g, me, a) => (g.P(a.p).pitch.some((i) => (g.c(i).cost ?? 0) >= 3) ? 1 : 0) });
def('magmatic_carapace', { on: { play(g, me, e) { if (e.p === me.p && g.c(e.i).has('Aura') && !me.tap) g.trig(me, 'q'); } }, q(g, me) { if (!me.tap) g.mayPay(me, 1, 'Magmatic Carapace: tap and pay 1 to create a Seismic Surge?', 'paid'); }, paid(g, me, [a]) { if (a === 'yes') { g.tap(me.i); g.create(me.p, 'seismic_surge'); } } });
def('basalt_boots', { def: (g, me) => (g.controls(me.p, 'seismic_surge') !== undefined ? 1 : 0) });
const crush = (f, x = {}) => ({ crush: f, ...x });
def('boulder_drop', crush((g, me) => { const p = opp(me.p); g.ask(me, { p, prompt: 'Put a card from your hand on top of your deck', opts: g.P(p).hand.slice() }, 'up'); }, { up(g, me, [i]) { if (i !== undefined) g.toTop(i); } }));
def('buckling_blow', { ...hurtEquip, crush(g, me) { this.eqq(g, me); } });
def('cartilage_crush', crush((g, me) => g.fx({ k: 'tax', p: opp(me.p), n: 1, until: 'nextTurn', on: g.s.turn, src: me.c, label: 'First action next turn costs 1 more' })));
def('chokeslam', crush((g, me) => g.fx({ k: 'noPow', p: opp(me.p), until: 'nextTurn', on: g.s.turn, src: me.c, label: "Attack cards can't gain power next turn" })));
def('debilitate', crush((g, me) => g.fx({ k: 'next', m: 'any', pow: -2, p: opp(me.p), until: 'nextTurn', on: g.s.turn, src: me.c, label: 'First attack next turn' })));
def('crush_the_weak', crush((g, me) => g.fx({ k: 'noLowAA', p: opp(me.p), until: 'nextTurn', on: g.s.turn, src: me.c, label: "Can't play attack cards with 3 or less base power next turn" })));
def('fault_line', crush((g) => { for (const p of [0, 1]) for (const i of g.P(p).ars.slice()) g.toBottom(i); }, { pow: (g, me, a) => (g.P(a.p).ars.length ? 1 : 0) }));
def('disable', crush((g, me) => { const a = g.P(opp(me.p)).ars; if (a.length) g.toBottom(a[0]); }));
def('flatten_the_field', crush((g, me) => { const i = g.controls(opp(me.p), 'seismic_surge'); if (i !== undefined) g.destroy(i); }));
def('pummel', { ok: (g, me, p, l) => { const c = g.c(l.A.i); return l.A.w ? c.has('Club') || c.has('Hammer') : c.cost >= 2; },
  play(g, me) { const a = active(g); g.buffA(a, v(g.c(me.i), 4, 3, 2)); if (!a.w) a.g.push({ on: 'hit', c: 'pummel', f: 'hit' }); }, hit(g, me) { this.dq(g, me, opp(me.p)); }, ...chooseDiscard });
def('staunch_response', { declare(g, me, L) { if (g.canPay(me.p, g.cost(me.p, me.i) + 4)) g.yesno(me, 'Pay 4 more for +3 defense?', 'more', { lid: L.id }, me.p, null, 1); }, more(g, me, [a], d) { if (a === 'yes') g.layer(d.lid).x.extra = 4; }, play(g, me, L) { if (L.x.extra) L.x.def = 3; } });
def('crash_and_bash', { onDefend(g, me) { const c = g.P(me.p).hand.filter((i) => g.c(i).keywords.includes('Crush')); if (c.length) g.ask(me, { prompt: 'Reveal a card with crush to create a Seismic Surge?', opts: c, min: 0, max: 1, force: 1 }, 'rev'); }, rev(g, me, [i]) { if (i === undefined) return; g.reveal(me.p, i, 'hand'); g.create(me.p, 'seismic_surge'); } });
const clashFor = (tok) => ({ onDefend(g, me) { g.clash(me, 'won'); }, won(g, me, [w]) { if (w !== null) g.create(w, tok); } });
def(['clash_of_vigor', 'test_of_vigor'], clashFor('vigor'));
def(['clash_of_might', 'test_of_might'], clashFor('might'));
def(['clash_of_agility', 'test_of_agility'], clashFor('agility'));
def('edge_of_their_seats', { onLeave(g, me, p) { g.next(me, 'any', { pow: v(g.c(me.i), 5, 4, 3), label: 'Next attack' }, p); } });
def('the_suspense_is_killing_me', { atkMod: (g, me, a) => (a.p === me.p && a.first ? 1 : 0) });

// ---------------- Kayo ----------------
def('kayo', { aaPower: 1, on: { discard(g, me, e) { const t = g.P(me.p).t; if (e.p === me.p && e.big && !t.kayo && g.isTurn(me.p) && g.s.st !== 'start' && !g.s.st.startsWith('end')) { t.kayo = 1; g.trig(me, 'might'); } } }, might(g, me) { g.create(me.p, 'might'); } });
def('mandible_claw', { abil: [{ type: 'action', attack: 1, cost: 2 }], ga: (g, me, a) => !!g.P(a.p).t.disc6 });
def('knucklehead', { abil: [{ type: 'action', label: 'destroy: roll a die for your intellect this turn', destroy: 1, fn(g, me) { const n = g.rnd(6) + 1; g.e('roll', { player: me.o, value: n }); g.fx({ k: 'int', p: me.o, n, src: me.c, label: `Intellect ${n} this turn` }); } }] });
const controlsBig = (g, p) => g.s.stack.some((l) => l.p === p && l.k === 'card' && g.big(l.i)) || g.s.chain.some((l) => (l.A.p === p && g.atkPower(l.A) >= 6) || l.def.some((i) => g.o(i).p === p && (g.c(i).power ?? 0) >= 6));
def('predatory_plating', { abil: [{ type: 'instant', label: 'destroy to gain 1 resource', destroy: 1, ok: (g, me, p) => controlsBig(g, p), fn(g, me) { g.gainRes(me.o, 1); } }] });
def('beaten_trackers', { on: { discard(g, me, e) { if (e.p === me.p && e.big && e.random) g.trig(me, 'q'); } }, q(g, me) { if (me.z === 'equipment' || me.z === 'chain') g.yesno(me, 'Destroy Beaten Trackers to gain 1 action point?', 'yes'); }, yes(g, me, [a]) { if (a === 'yes') { const p = me.p; g.destroy(me.i); g.gainAP(p); } } });
def('buckwild', { ga: (g, me, a) => pitch6(g, a.p) });
def('rough_up', { pow: (g, me, a) => (pitch6(g, a.p) ? 1 : 0) });
def('high_pitched_howl', { onAttack(g, me) { if (pitch6(g, me.p)) g.create(me.p, 'vigor'); } });
def('pulping', { onAttack(g, me, d) { g.draw(me.p); const r = g.discardRandom(me.p); if (r && r.big) { const a = A(g, d); if (a) { a.dom = 1; g.e('buff', { iid: me.i, keyword: 'Dominate', power: 0, defense: 0 }); } } }, ga: (g, me, a, l) => !!l && l.def.filter((i) => !g.c(i).equipment).length < 2 });
def('savage_feast', { keep: 1, payAdd(g, me, _, d) { const r = g.discardRandom(me.p); if (r && r.big) g.layer(d.lid).A.fed = 1; }, onAttack(g, me, d) { if (A(g, d)?.fed) g.draw(me.p); } });
def('strongest_survive', { ...chooseDiscard, onHit(g, me, d) { const p = opp(me.p), ok = g.P(p).hand.filter((i) => (g.power(i) ?? -1) > d.dmg); if (!g.P(p).hand.length) return; if (ok.length) g.ask(me, { p, prompt: `Reveal a card with more than ${d.dmg} power, or discard a card`, opts: ok, min: 0, max: 1, force: 1 }, 'rev'); else this.dq(g, me, p); }, rev(g, me, [i]) { if (i !== undefined) g.reveal(opp(me.p), i, 'hand'); else this.dq(g, me, opp(me.p)); } });
def('agile_windup', { handAbil: 1, abil: [{ type: 'instant', label: 'discard to create an Agility token', payAdd(g, me) { g.discard(me.p, me.i); }, fn(g, me) { g.create(me.o, 'agility'); } }] });
def('bear_hug', { ok: (g, me, p) => !!g.P(p).t.pitch6 });
def('run_roughshod', { ok: (g, me, p) => !!g.P(p).t.disc6 });
def('reincarnate', { onDiscard(g, me, d) { if (d.random) g.trig(me, 'back'); }, back(g, me) { if (me.z === 'graveyard') g.toBottom(me.i); } });
def('unexpected_backhand', { onClashWin(g, me) { g.damage(me, opp(me.o), 1, 'generic'); } });

// ---------------- Azalea ----------------
def('azalea', { abil: [{ type: 'action', once: 1, ga: 1, label: 'swap your arsenal card for the top card of your deck', ok: (g, me, p) => g.P(p).ars.length > 0, fn(g, me) { const P = g.P(me.p); if (!P.ars.length) return; g.toBottom(P.ars[0]); const t = g.top(me.p); if (t === null) return; g.toArsenal(t, true); if (g.c(t).has('Arrow')) g.mod(t, { dom: 1 }); } }] });
def('death_dealer', { abil: [{ type: 'action', once: 1, ga: 1, cost: 1, label: 'load an arrow and draw a card', fn(g, me) { this.q(g, me); }, q(g, me) { loadArrow.loadQ(g, me); } }], load(g, me, [i]) { if (i === undefined) return; g.toArsenal(i, true); g.draw(me.p); } });
def('crows_nest', { on: { faceUpArsenal(g, me, e) { if (e.p === me.p && e.from === 'deck' && g.c(e.i).has('Arrow')) g.trig(me, 'q', { i: e.i }); } }, q(g, me, d) { if (g.o(d.i).z === 'arsenal') g.mayPay(me, 1, "Crow's Nest: pay 1 for an aim counter?", 'paid', d); }, paid(g, me, [a], d) { if (a === 'yes' && g.o(d.i).z === 'arsenal') g.counter(d.i, 'aim', 1); } });
def('bulls_eye_bracers', { abil: [{ type: 'action', label: 'destroy to load an arrow with +1', destroy: 1, ga: 1, ok: (g, me, p) => g.arsenalEmpty(p), fn(g, me) { loadArrow.loadQ(g, me); } }], load(g, me, [i]) { if (i === undefined) return; g.toArsenal(i, true); g.mod(i, { pow: 1 }); } });
def('boltn_boots', { abil: [{ type: 'ar', cost: 1, label: 'destroy: the arrow gets go again', destroy: 1, ok: (g, me, p, l) => g.c(l.A.i).has('Arrow') && above(g), fn(g) { g.giveGA(active(g)); } }] });
def('boltn_shot', { ...reload, ga: (g, me, a) => g.atkPower(a) > g.c(me.i).power, onHit(g, me, d) { const l = g.s.chain.find((x) => x.A.n === d.n); if (l && l.pw > g.c(me.i).power) this.reloadQ(g, me); } });
const aim1 = (g, me) => (g.n(me.i, 'aim') ? 1 : 0);
def('drill_shot', { ...hurtEquip, pierce: aim1, onHit(g, me) { this.eqq(g, me); } });
def('dry_powder_shot', { onFaceUp(g, me) { if (me.z === 'arsenal') g.mod(me.i, { pow: 2 }); } });
def('entangling_shot', { onFaceUp(g, me) { const t = g.P(opp(me.o)).hero; if (!g.o(t).tap) g.yesno(me, "Tap the opponent's hero?", 'tap', {}, me.o); }, tap(g, me, [a]) { if (a === 'yes') g.tap(g.P(opp(me.o)).hero); } });
def('infecting_shot', { pow: aim1, onHit(g, me) { g.create(opp(me.p), 'bloodrot_pox'); } });
def('murkmire_grapnel', { pow: aim1, noPrevent: true });
def('ridge_rider_shot', { onFaceUp(g, me) { g.opt(me, 1, me.o); } });
def('searing_shot', { onHit(g, me) { g.life(opp(me.p), -1); } });
def('swift_shot', { onFaceUp(g, me) { if (me.z === 'arsenal') g.mod(me.i, { ga: 1 }); } });
def('spire_sniping', { onFaceUp(g, me) { const d = g.P(me.o).deck, c = d.slice(-2).reverse(); if (c.length > 1) g.ask(me, { p: me.o, kind: 'order', prompt: 'Order the top cards of your deck. The first one you pick is drawn first.', opts: c, min: 2, max: 2, force: 1 }, 'ord'); }, ord(g, me, p) { const D = g.P(me.o).deck; D.length -= 2; D.push(p[1], p[0]); } });
def('widowmaker', { noDR: 1, pow: (g, me, a, l) => (!l || l.def.length < 2 ? 3 : 0) });
def('call_in_the_big_guns', { ...loadArrow, play(g, me) { g.next(me, 'arrow', { pow: v(g.c(me.i), 3, 2, 1), label: 'Next arrow attack' }); this.loadQ(g, me); } });
const arrowHit = (name, f) => def(name, { play(g, me) { g.next(me, 'arrow', { pow: v(g.c(me.i), 3, 2, 1), g: { on: 'hit', c: name, f: 'hit' }, label: 'Next arrow attack' }); }, hit: f });
arrowHit('drop_the_anchor', (g, me) => g.tap(g.P(opp(me.p)).hero));
arrowHit('lace_with_bloodrot', (g, me) => g.create(opp(me.p), 'bloodrot_pox'));
arrowHit('lace_with_frailty', (g, me) => g.create(opp(me.p), 'frailty'));
arrowHit('lace_with_inertia', (g, me) => g.create(opp(me.p), 'inertia'));
def('read_the_glide_path', { play(g, me) { g.next(me, 'arrow', { pow: v(g.c(me.i), 3, 2, 1), label: 'Next arrow attack' }); g.opt(me, 1); } });
def('release_the_tension', nextFx('arrow', 3, 2, 1, { noDR: 'arsenal', label: 'Next arrow attack (no defense reactions from arsenal)' }));
def('take_aim', { ...reload, play(g, me) { g.next(me, 'rangerAA', { pow: v(g.c(me.i), 3, 2, 1), label: 'Next Ranger attack action card' }); this.reloadQ(g, me); } });

// ---------------- Boltyn ----------------
def('boltyn', { atkMod: (g, me, a, l) => (a.p === me.p && charged(g, me.p) && defendedByAA(g, l) ? 1 : 0),
  abil: [{ type: 'ar', label: 'banish a card from your soul: the attack gets go again', ok: (g, me, p) => g.P(p).soul.length > 0 && above(g), payAdd(g, me) { g.ask(me, { prompt: 'Banish which card from your soul?', opts: g.P(me.p).soul.slice() }, 'pay'); }, fn(g) { g.giveGA(active(g)); } }], pay(g, me, [i]) { g.banish(i); } });
def('raydn_duskbane', { abil: [{ type: 'action', attack: 1, cost: 0 }], pow: (g, me, a) => (charged(g, a.p) ? 3 : 0) });
def('halo_of_illumination', { abil: [{ type: 'instant', cost: 1, destroy: 1, keep: 1, label: 'destroy: put a hand card into your soul, draw if it is Light', fn(g, me) { g.ask(me, { p: me.o, prompt: 'Put which card into your soul?', opts: g.P(me.o).hand.slice() }, 'soul'); } }], soul(g, me, [i]) { if (i === undefined) return; const light = g.c(i).has('Light'); g.toSoul(i); if (light) g.draw(me.o); } });
def('radiant_touch', { abil: [{ type: 'instant', label: 'banish this and a soul card: prevent the next 2 damage', ok: (g, me, p) => g.P(p).soul.length > 0, payAdd(g, me) { g.ask(me, { prompt: 'Banish which card from your soul?', opts: g.P(me.p).soul.slice() }, 'pay'); }, fn(g, me) { g.fx({ k: 'shield', p: me.o, n: 2, src: me.c, label: 'Prevent the next 2 damage' }); } }], pay(g, me, [i]) { g.banish(i); g.banish(me.i); } });
/** "As an additional cost you may charge your soul." onCharge(g, me, layer, card) */
const charge = (x = {}, onCharge = null, many = false) => ({
  declare(g, me, L, n) { g.reserveQ(me, L, n, 'Charge a card to your soul?'); },
  reserved(g, me, [i], d) { if (i === undefined) return; const L = g.layer(d.lid); (L.x.res ||= []).push(i); if (many) g.reserveQ(me, L, d.n, 'Charge another card to your soul?'); },
  payAdd(g, me, _, d) { const L = g.layer(d.lid); for (const i of L.x.res || []) { const c = g.c(i); g.charge(me.p, i); if (onCharge) onCharge(g, me, L, c); } }, ...x });
const yellowBonus = (g, me, L, c) => { if (c.pitch === 2) L.A.yel = 1; };
def('beaming_bravado', charge({ pow: (g, me, a) => (a.yel ? 1 : 0) }, yellowBonus));
def('bolt_of_courage', charge({ onHit(g, me) { if (charged(g, me.p)) g.draw(me.p); } }));
def('engulfing_light', charge({ onHit(g, me) { if (charged(g, me.p) && me.z === 'chain') g.toSoul(me.i); } }));
def('light_the_way', charge({ onHit(g, me, d) { const a = A(g, d); if (a && a.yel) g.giveGA(a); } }, yellowBonus));
def('take_flight', charge({ ga: (g, me, a) => charged(g, a.p) }));
def('v_of_the_vanguard', charge({}, (g, me, L, c) => { if (c.has('Light')) g.fx({ k: 'all', p: me.p, m: 'any', pow: 1, until: 'chain', src: me.c, label: 'Attacks this combat chain' }); }, true));
def('duty_bound_blitz', { ok: (g, me, p) => !!g.P(p).t.yellowSoul });
def('illuminate', { onHit(g, me) { if (me.z === 'chain') g.toSoul(me.i); } });
def('valiant_thrust', { pow: (g, me, a) => (charged(g, a.p) ? 3 : 0) });
def('courageous_steelhand', { play(g, me) { if (charged(g, me.p)) g.buffA(active(g), v(g.c(me.i), 3, 2, 1)); } });
const dullSwords = { dullQ(g, me, f) { g.trig(me, 'dull', { w: f.w }, f.p); }, dull(g, me, d) { for (const i of d.w) { const n = g.n(i, 'power'); if (n > 0) g.counter(i, 'power', -n); } } };
const cleanUp = (g, me, c) => g.fx({ k: 'on', ev: 'endPhase', c, f: 'dullQ', i: me.i, p: me.p, w: g.P(me.p).wpn.slice() });
def('edict_of_steel', { ...dullSwords, ok: (g, me, p) => g.P(p).wpn.some((i) => g.c(i).has('Sword')),
  play(g, me) { g.ask(me, { kind: 'target', prompt: 'Sharpen which sword?', opts: g.P(me.p).wpn.filter((i) => g.c(i).has('Sword')) }, 'sharpen'); },
  sharpen(g, me, [w]) { if (w === undefined) return; g.counter(w, 'power', 1); cleanUp(g, me, 'edict_of_steel'); if (g.n(w, 'power') >= 1) g.create(me.p, 'flurry'); } });
def('glisten', { ...dullSwords, ok: (g, me, p) => g.P(p).wpn.length > 0,
  play(g, me) { const n = v(g.c(me.i), 4, 3, 2), w = g.P(me.p).wpn; if (!w.length) return; cleanUp(g, me, 'glisten'); if (w.length === 1) g.counter(w[0], 'power', n); else this.put(g, me, n); },
  put(g, me, n) { if (n) g.ask(me, { prompt: `Put a +1 power counter on which weapon? ${n} left`, opts: g.P(me.p).wpn.slice(), min: 0, max: 1, force: 1 }, 'one', { n }); }, // one counter at a time
  one(g, me, [w], d) { if (w === undefined) return; g.counter(w, 'power', 1); this.put(g, me, d.n - 1); } });
def('toe_the_line', { play(g, me) { g.fx({ k: 'shield', p: me.p, n: 2, once: 1, src: me.c, c: 'toe_the_line', f: 'kept', i: me.i, label: 'Prevent 2 of the next damage' }); }, kept(g, me, f) { g.create(f.p, 'flurry'); } });
def('banneret_of_salvation', { solflare(g, me) { g.fx({ k: 'on', ev: 'hit', c: 'banneret_of_salvation', f: 'heal', i: me.i, p: me.o, src: me.c, label: 'Gain 1 life the next time you hit' }); }, heal(g, me, f, e) { if (e.A.p !== f.p) return; g.s.fx.splice(g.s.fx.indexOf(f), 1); g.life(f.p, 1); } });
def('roaring_beam', { play(g, me) { g.create(me.p, 'courage'); if (g.P(me.p).soul.length) return; const p = me.p; g.toHand(me.i); g.ask(me, { p, prompt: 'Charge a card to your soul', opts: g.P(p).hand.slice() }, 'charge', { p }); }, charge(g, me, [i], d) { if (i !== undefined) g.charge(d.p, i); } });

// ---------------- Briar ----------------
const arcane = (g, me, n, fn = null, d = {}, p = opp(me.p)) => g.damage(me, p, n, 'arcane', fn, d, null, me.p);
def('briar', { on: {
  damaged(g, me, e) { const t = g.P(me.p).t; if (t.briarE || e.by !== me.p || e.p === me.p || e.src === null || !g.c(e.src).aa) return; t.briarE = 1; g.trig(me, 'earth'); },
  play(g, me, e) { const t = g.P(me.p).t; if (e.p !== me.p || !g.c(e.i).naa || e.L.x.half) return; t.naa = (t.naa || 0) + 1; if (t.naa === 2) g.trig(me, 'light'); },
}, earth(g, me) { g.create(me.p, 'embodiment_of_earth'); }, light(g, me) { g.create(me.p, 'embodiment_of_lightning'); } });
def('star_fall', { abil: [{ type: 'action', attack: 1, cost: 1 }], pow: (g, me, a) => (g.P(a.p).t.lightning ? 1 : 0), ga: (g, me, a) => !!g.P(a.p).t.lightning });
def('scorpio_comet_tail', { abil: [{ type: 'action', attack: 1, many: 1, tap: 1, ok: (g, me, p) => g.s.chain.some((l) => l.A.p === p && g.c(l.A.i).has('Lightning')) }], onHit(g, me) { arcane(g, me, 1); } });
def('crown_of_dichotomy', { abil: [{ type: 'action', cost: 1, destroy: 1, label: 'destroy: return a Runeblade attack and non-attack card to the top of your deck', ok: (g, me, p) => crownT(g, p, true).length > 0 && crownT(g, p, false).length > 0, fn(g, me) { g.ask(me, { p: me.o, kind: 'target', prompt: 'Which attack action card?', opts: crownT(g, me.o, true) }, 'one'); } }],
  one(g, me, [a]) { g.ask(me, { p: me.o, kind: 'target', prompt: 'Which non-attack action card?', opts: crownT(g, me.o, false) }, 'two', { a }); }, two(g, me, [b], { a }) { if (a === undefined || b === undefined) return; g.ask(me, { p: me.o, kind: 'order', prompt: 'Which one do you want to draw first?', opts: [a, b] }, 'ord', { a, b }); }, ord(g, me, [x], { a, b }) { g.toTop(x === a ? b : a); g.toTop(x); } });
const crownT = (g, p, aa) => g.P(p).gy.filter((i) => g.c(i).has('Runeblade') && (aa ? g.c(i).aa : g.c(i).naa));
/** Lightning Fusion: may reveal a Lightning card from hand as an additional cost. */
const fusion = (x) => ({
  declare(g, me, L, n) { g.reserveQ(me, L, n, 'Reveal a Lightning card to fuse?', 'reserved', (i) => g.c(i).has('Lightning')); },
  reserved(g, me, [i], d) { if (i !== undefined) g.layer(d.lid).x.res = [i]; },
  payAdd(g, me, _, d) { const L = g.layer(d.lid); if (!L.x.res) return; g.reveal(me.p, L.x.res[0], 'hand'); L.A.fused = 1; }, ...x });
def('arcanic_shockwave', fusion({ onAttack(g, me, d) { if (A(g, d)?.fused) arcane(g, me, 1); } }));
def('entwine_lightning', fusion({ ga: (g, me, a) => !!a.fused }));
def('lightning_surge', { ga: (g, me, a) => a.from === 'arsenal' });
def('path_of_same_ends', { onAttack(g, me, d) { arcane(g, me, 1, 'dealt', d); }, dealt(g, me, [n], d) { if (n > 0) g.giveGA(A(g, d)); }, abil: [{ type: 'instant', cost: 1, label: 'this gets go again', ok: (g, me) => me.z === 'chain' && active(g)?.i === me.i && !g.hasGA(active(g)), fn(g, me) { const a = active(g); if (a && a.i === me.i) g.giveGA(a); } }] });
def('rush_of_power', { pow: (g, me, a) => (g.hasGA(a) ? 1 : 0), onHit(g, me) { arcane(g, me, 1); } });
def('second_strike', { onAttack(g, me, d) { if (g.P(me.p).t.dealt) { g.buffA(A(g, d), 1); g.giveGA(A(g, d)); } } });
def('static_shock', { onHit(g, me) { if (g.P(me.p).t.lightning) arcane(g, me, 1); } });
def('sigil_of_suffering', { play(g, me) { arcane(g, me, 1); }, def: (g, me) => (me.z === 'chain' && g.P(me.p).t.arcane ? 1 : 0) });
// Meld cards: right() is the instant half, play() the action half.
def('arcane_seeds_life', { split: 1, right(g, me) { g.life(me.p, 1); }, play(g, me, L) { if (L.x.half) return this.right(g, me, L); g.create(me.p, 'runechant'); g.create(me.p, 'runechant'); } });
def('burn_up_shock', { split: 1, right(g, me) { arcane(g, me, 1); }, play(g, me, L) { if (L.x.half) return this.right(g, me, L); g.fx({ k: 'on', ev: 'hit', c: 'burn_up_shock', f: 'burn', i: me.i, p: me.p, src: me.c, label: 'Next hit deals 4 arcane damage' }); }, burn(g, me, f, e) { if (e.A.p !== f.p) return; g.s.fx.splice(g.s.fx.indexOf(f), 1); g.trig(me, 'four', {}, f.p); }, four(g, me, d, _, L) { g.damage(me, opp(L.p), 4, 'arcane', null, {}, null, L.p); } });
def('sizzle', nextFx('lightEle', 3, 2, 1, { label: 'Next Lightning or Elemental attack' }));
def('sprout_strength', nextFx('any', 3, 2, 1, { label: 'Next attack' }));
def('weave_lightning', nextFx('lightEleAA', 3, 2, 1, { gaFused: 1, label: 'Next Lightning or Elemental attack card (go again if fused)' }));
def('cloud_cover', { play(g, me) { g.fx({ k: 'shield', p: me.p, n: 3, once: 1, src: me.c, label: 'Prevent 3 of the next damage' }); } });
def('lightning_press', { ok: (g, me, p) => pressT(g).length > 0, play(g, me) { const t = pressT(g); g.ask(me, { kind: 'target', prompt: 'Which attack gets the bonus?', opts: t }, 'hit'); }, hit(g, me, [i]) { if (i === undefined) return; const l = g.s.chain.find((x) => x.A.i === i && !x.A.w), s = g.s.stack.find((x) => x.A && x.A.i === i); g.buffA(l ? l.A : s && s.A, v(g.c(me.i), 3, 2, 1)); } });
const pressT = (g) => [...g.s.chain.filter((l) => !l.res).map((l) => l.A), ...g.s.stack.filter((l) => l.A).map((l) => l.A)].filter((a) => !a.w && g.c(a.i).cost <= 1).map((a) => a.i);
