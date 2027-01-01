// Combinations between cards, each worked out by hand from the printed texts and the Comprehensive Rules.
import test from 'node:test'; import assert from 'node:assert/strict';
import { T } from './helpers.mjs'; import { G } from '../core.js';
const eq = assert.equal, ok = assert.ok, B = 'titanium_bauble_blue';
const mk = (a, b, o) => new T({ decks: [a + '_sa', b + '_sa'], ...o });
const pitchAll = (t) => { while (t.d.kind === 'pitch') t.do('pick'); return t; };
const put = (t, p, id) => { const g = new G(t.s); g.create(p, id); t.refresh(); };
const to = (t, kind, p) => t.until(() => t.d.kind === kind && (p === undefined || t.d.player === p));
const main = (t) => t.until((s) => s.st === 'main' && !s.stack.length && t.d.kind === 'priority');

test('Meld resolves the right half first and gives priority before the left half [5.3.4d]', () => {
  const t = mk('briar', 'bravo', { hands: [['burn_up_shock_red', B], [B, 'sigil_of_solace_blue']] });
  t.play('burn_up_shock'); to(t, 'priority', 1); eq(t.life(1), 20); t.pass(); // Shock resolves
  to(t, 'priority', 1); eq(t.life(1), 19); eq(t.s.stack.length, 1); eq(t.view().effects.length, 0); ok(t.has('play', 'sigil_of_solace'));
  main(t); eq(t.view().effects.length, 1); eq(t.P[0].ap, 1); eq(t.P[0].gy.length, 1);
});
test('A melded card is an action and pays Cartilage Crush; the instant half does not', () => {
  const t = mk('bravo', 'briar', { hands: [[B, 'cartilage_crush_red'], ['arcane_seeds_life_red', B]] }); t.play('cartilage_crush').pitch(B); to(t, 'defend').block(); t.endTurn();
  const a = t.d.actions.filter((x) => x.type === 'play' && /Arcane Seeds|Life/.test(x.label)); eq(a.find((x) => !x.half).cost, 1); eq(a.find((x) => x.half).cost, 0);
});
test('Cartilage Crush is used up by an action played as an instant', () => {
  const t = mk('bravo', 'blaze', { hands: [[B, 'cartilage_crush_red'], ['cindering_foresight_red', 'snapback_red', 'snapback_red', B]] }); t.play('cartilage_crush').pitch(B); to(t, 'defend').block(); t.endTurn();
  eq(t.act('play', 'cindering_foresight').cost, 1); t.play('cindering_foresight'); pitchAll(t); main(t); eq(t.act('play', 'snapback').cost, 1);
});
test('Dominate: a second defense reaction from hand fails when the first one already defends [5.3.2b]', () => {
  const t = mk('bravo', 'dorinthea', { hands: [[B, B, B], ['springboard_somersault_yellow', 'springboard_somersault_yellow', B]], ars: ['chokeslam_red', null] });
  t.act_('bravo_flattering_showman'); pitchAll(t); main(t); t.play('chokeslam'); pitchAll(t); to(t, 'defend'); t.done(); t.until((s) => s.st === 'reaction' && t.d.player === 1);
  t.play('springboard_somersault').play('springboard_somersault'); // the second answers the first and resolves first
  t.until(() => t.P[1].life < 20); eq(t.life(1), 20 - (10 - 2)); eq(t.n('fizzle'), 1); eq(t.n('defenseReaction'), 1);
});
test('Spellvoid works while the helmet is defending', () => {
  const t = mk('briar', 'boltyn', { hands: [['rush_of_power_red'], []] }); t.play('rush_of_power'); to(t, 'defend').block('halo_of_illumination');
  to(t, 'choose'); eq(t.d.player, 1); t.do('pick', 'halo_of_illumination'); main(t); eq(t.life(1), 17);
});
test('Oasis Respite against a chosen source: the sword is blocked out, the Runechant is not', () => {
  const t = mk('briar', 'dorinthea', { hands: [['snatch_red'], ['oasis_respite_red', B]] }); put(t, 0, 'runechant'); put(t, 0, 'runechant');
  t.play('snatch'); to(t, 'priority', 1); t.play('oasis_respite').pitch(B); to(t, 'target'); ok(t.d.actions.length >= 3); t.pick('snatch'); main(t); eq(t.life(1), 18);
});
test('Kayo: a 5-power blue counts as 6 in the pitch zone, but attacks for 5', () => {
  const t = mk('kayo', 'dorinthea', { hands: [['reincarnate_blue', 'reincarnate_blue', 'buckwild_red'], []] });
  t.play('buckwild'); pitchAll(t); to(t, 'defend').block(); t.until((s) => s.st === 'resolution'); eq(t.P[0].ap, 1);
  const u = mk('kayo', 'dorinthea', { hands: [['reincarnate_blue', B], []] }); u.play('reincarnate').pitch(B); to(u, 'defend').block(); main(u); eq(u.life(1), 15);
});
test('Boltyn: an attack card blocking a charged attack raises it above its base, so his reaction works', () => {
  const t = mk('boltyn', 'kayo', { hands: [['beaming_bravado_red', 'illuminate_red', B], ['bear_hug_blue']] });
  t.play('beaming_bravado').pick('illuminate'); to(t, 'defend').block('bear_hug'); eq(t.power(), 4); t.until((s) => s.st === 'reaction' && t.d.player === 0); ok(t.has('activate', 'boltyn')); t.act_('boltyn'); t.until((s) => s.st === 'resolution'); eq(t.P[0].ap, 1); eq(t.P[0].soul.length, 0);
  const u = mk('boltyn', 'kayo', { hands: [['beaming_bravado_red', 'illuminate_red', B], ['bear_hug_blue']] });
  u.play('beaming_bravado').pick('illuminate'); to(u, 'defend').block(); u.until((s) => s.st !== 'defended'); ok(!u.has('activate', 'boltyn'));
});
test('Runechants hit before the attack does, so Second Strike counts them', () => {
  const t = mk('briar', 'dorinthea', { hands: [['second_strike_red'], []] }); put(t, 0, 'runechant'); t.play('second_strike'); to(t, 'defend'); eq(t.life(1), 19); eq(t.power(), 4); t.block(); main(t); eq(t.P[0].ap, 1);
});
test('Chokeslam stops Nimblism on attack cards but not go again or weapons', () => {
  const t = mk('bravo', 'briar', { hands: [[B, B, 'chokeslam_red'], ['nimblism_red', 'fry_red', 'sizzle_red']] }); t.play('chokeslam'); pitchAll(t); to(t, 'defend').block(); t.endTurn();
  t.play('nimblism'); main(t); t.play('fry'); to(t, 'defend'); eq(t.power(), 3); ok(t.view().chain[0].keywords.includes('Go again'));
});
test('Inertia empties the hand before the draw, so the next hand is four new cards', () => {
  const t = mk('azalea', 'bravo', { hands: [[], [B, B, B]], ars: [null, 'chokeslam_red'], tp: 1 }); put(t, 1, 'inertia'); t.endTurn(); eq(t.P[1].hand.length, 4); eq(t.P[1].ars.length, 0); eq(t.any(1, 'chokeslam').z, 'deck');
});
test('Drop the Anchor: a tapped Bravo cannot use his ability on his next turn', () => {
  const t = mk('azalea', 'bravo', { hands: [['drop_the_anchor_red'], [B, B]], ars: ['searing_shot_red', 'chokeslam_red'] }); t.play('drop_the_anchor'); main(t); t.play('searing_shot'); to(t, 'defend').block(); main(t); eq(t.life(1), 20 - 7 - 1);
  t.endTurn(); ok(!t.has('activate', 'bravo_flattering_showman')); t.endTurn(); t.endTurn(); ok(!t.any(1, 'bravo_flattering_showman').tap);
});
test('Frailty weakens weapons and arsenal attacks only', () => {
  const t = mk('briar', 'azalea', { hands: [['snatch_red'], []], ars: ['lightning_surge_red', null] }); put(t, 0, 'frailty'); t.play('lightning_surge'); to(t, 'defend'); eq(t.power(), 3); t.block(); t.until((s) => s.st === 'resolution'); t.play('snatch'); to(t, 'defend'); eq(t.power(), 4);
});
test('Amp is added before Arcane Barrier prevents', () => {
  const t = mk('blaze', 'dash', { hands: [['photon_splicing_blue', 'voltic_bolt_red', B], [B]] }); t.act_('photon_splicing'); main(t); t.play('voltic_bolt'); pitchAll(t); to(t, 'choose'); eq(t.d.player, 1); t.do('pick', 'achilles_accelerator'); main(t); eq(t.life(1), 15);
});
test('Fealty makes a Ninja card Draconic; it is spent by the next card even if that is no attack', () => {
  let t = mk('fai', 'kayo', { hands: [['dragon_power_blue', B, B], []] }); put(t, 0, 'fealty'); t.act_('fealty'); main(t); t.play('dragon_power'); pitchAll(t); to(t, 'defend'); eq(t.power(), 5);
  t = mk('fai', 'kayo', { hands: [['rise_from_the_ashes_red', 'dragon_power_blue', B, B], []] }); put(t, 0, 'fealty'); t.act_('fealty'); main(t); t.play('rise_from_the_ashes'); t.until(() => t.d.kind === 'yesno').pick('no'); main(t); t.play('dragon_power'); pitchAll(t); to(t, 'defend'); eq(t.power(), 5);
});
test('Intimidated cards come back at the start of the end phase', () => {
  const t = new T({ hands: [['clearing_bellow_blue'], [B, B]] }); t.play('clearing_bellow'); main(t); eq(t.P[1].hand.length, 1); t.endTurn(); eq(t.P[1].hand.length, 2);
});
test('The player orders their own different triggers; equal ones and harmless ones are not asked about', () => {
  for (const first of ['Runechant', 'Embodiment of Lightning']) {
    const t = mk('briar', 'dorinthea', { hands: [['snatch_red'], []] }); put(t, 0, 'runechant'); put(t, 0, 'runechant'); put(t, 0, 'embodiment_of_lightning');
    t.play('snatch'); eq(t.d.kind, 'order'); eq(t.d.player, 0); eq(t.d.actions.length, 2); ok(t.d.actions.some((a) => a.label === 'Runechant x2' && t.s.o[a.card].c === 'runechant'));
    t.do('pick', t.d.actions.find((a) => a.label.startsWith(first)).key); main(t);
    const ids = t.log.filter((e) => e.e === 'resolve' && /runechant|embodiment/.test(e.id)).map((e) => e.id); eq(ids.length, 3); eq(ids[0], first.toLowerCase().replaceAll(' ', '_')); eq(t.life(1), 14);
  }
  const u = mk('kayo', 'dorinthea', { hands: [[], []], tp: 1 }); put(u, 0, 'might'); put(u, 0, 'vigor'); put(u, 0, 'agility'); u.endTurn(); u.until((s) => s.st === 'main'); eq(u.log.filter((e) => e.e === 'destroy').length, 3); eq(u.P[0].res, 1);
});
test('Ponder before Inertia loses the drawn card, Inertia first keeps it', () => {
  for (const [first, hand] of [['Ponder', 0], ['Inertia', 1]]) {
    const t = mk('blaze', 'azalea', { hands: [[B, B], []] }); put(t, 0, 'inertia'); put(t, 0, 'ponder'); t.pass(); to(t, 'order'); t.do('pick', t.d.actions.find((a) => a.label === first).key);
    if (t.s.st === 'endArsenal') eq(t.P[0].hand.length, hand); else eq(hand, 0); eq(t.P[0].arena.some((i) => ['inertia', 'ponder'].includes(t.s.o[i].c)), false);
  }
});

// Optional extra costs are chosen before the resources are paid, and carried out after [5.1.3b, 5.1.7, 5.1.9]
test('Charge: chosen before pitching, the chosen card cannot be pitched, and it moves only after payment', () => {
  const t = mk('boltyn', 'kayo', { hands: [['v_of_the_vanguard_yellow', 'illuminate_red', 'banneret_of_salvation_yellow', B, B], []] });
  t.play('v_of_the_vanguard'); eq(t.d.prompt, 'Charge a card to your soul?'); ok(t.d.cancelable); t.pick('illuminate');
  eq(t.d.prompt, 'Charge another card to your soul?'); ok(!t.has('pick', 'illuminate')); eq(t.P[0].soul.length, 0); t.pick('banneret_of_salvation'); t.done();
  eq(t.d.kind, 'pitch'); ok(!t.has('pick', 'illuminate') && !t.has('pick', 'banneret_of_salvation')); eq(t.P[0].soul.length, 0);
  t.pitch(B); eq(t.P[0].soul.length, 2); eq(t.P[0].hand.length, 1); t.until((s) => s.st === 'defend' || s.pend?.kind === 'defend'); eq(t.power(), 5);
});
test('Charge: a card is not offered when the rest of the hand could not pay', () => {
  const t = mk('boltyn', 'kayo', { hands: [['v_of_the_vanguard_yellow', 'illuminate_red', B], []] });
  t.play('v_of_the_vanguard').pick('illuminate'); ok(t.d.kind !== 'choose'); eq(t.P[0].soul.length, 1); eq(t.P[0].pitch.length, 1); eq(t.P[0].hand.length, 0);
  const u = mk('boltyn', 'kayo', { hands: [['v_of_the_vanguard_yellow', 'illuminate_red'], []] });
  u.play('v_of_the_vanguard'); ok(u.d.kind !== 'choose'); eq(u.P[0].soul.length, 0); eq(u.P[0].pitch.length, 1);
});
test('Boost: decided before pitching, the deck card is banished only after payment', () => {
  const t = mk('dash', 'kayo', { hands: [['out_pace_red', B, B], []], tops: [['throttle_red'], null] });
  t.play('out_pace'); ok(/^Boost/.test(t.d.prompt)); ok(t.d.cancelable); t.pick('yes'); eq(t.d.kind, 'pitch'); eq(t.P[0].ban.length, 0); t.pitch(B); eq(t.P[0].ban.length, 1);
});
test('Fusion: the revealed card is chosen first, cannot be pitched and stays in hand', () => {
  const t = mk('briar', 'kayo', { hands: [['arcanic_shockwave_red', 'fry_red', B, B], []] }); t.s.fx.push({ k: 'tax', p: 0, n: 2, on: -1 }); t.refresh(); // actions cost 2 more
  t.play('arcanic_shockwave'); ok(/fuse/.test(t.d.prompt)); t.pick('fry_red'); eq(t.d.kind, 'pitch'); ok(!t.has('pick', 'fry_red')); eq(t.n('reveal'), 0); t.pitch(B); eq(t.n('reveal'), 1); ok(t.find(0, 'fry_red', ['hand']));
});
test('Glisten: each counter goes to the weapon you choose, and you may stop early', () => {
  const t = mk('boltyn', 'briar', { hands: [['glisten_red', B], []] }), P = t.P[0], w = P.wpn[0], x = P.deck.shift();
  t.s.o[x] = { ...t.s.o[w], i: x, c: 'star_fall' }; P.wpn.push(x); t.refresh(); t.play('glisten').pitch(B); to(t, 'choose');
  t.pick('star_fall').pick('raydn_duskbane').pick('star_fall').done(); const g = () => new G(t.s); eq(g().n(x, 'power'), 2); eq(g().n(w, 'power'), 1); ok(t.d.kind !== 'choose');
  t.endTurn(); eq(g().n(x, 'power'), 0); eq(g().n(w, 'power'), 0);
});
test('Flock of the Feather Walkers: the revealed card is chosen before paying and cannot be pitched', () => {
  const t = new T({ tp: 1, hands: [[], ['flock_of_the_feather_walkers_red', B, 'sigil_of_solace_blue', 'thrust_red']] });
  t.play('flock_of_the_feather_walkers'); eq(t.d.prompt, 'Reveal a card with cost 1 or less'); ok(t.d.cancelable); ok(!t.has('done')); t.pick('sigil_of_solace'); eq(t.d.kind, 'pitch'); ok(!t.has('pick', 'sigil_of_solace')); eq(t.n('reveal'), 0); t.pitch(B); eq(t.n('reveal'), 1);
});
test('Blaze: X is paid first, the opponent can respond, then a spell with exactly that damage is banished', () => {
  const t = mk('blaze', 'bravo', { hands: [['voltic_bolt_red', 'snapback_red', 'emeritus_scolding_red', B], [B, 'sigil_of_solace_blue']] }); t.s.o[t.P[0].hero].n = { energy: 5 }; t.refresh();
  t.act_('blaze_firemind'); assert.deepEqual(t.d.actions.map((a) => a.label), ['5 energy', '4 energy', '3 energy']); t.pick('x3');
  eq(t.s.o[t.P[0].hero].n.energy, 2); eq(t.P[0].ban.length, 0); to(t, 'priority', 1); eq(t.P[0].ban.length, 0); ok(t.has('play', 'sigil_of_solace')); t.pass(); main(t);
  eq(t.P[0].ban.length, 1); eq(t.s.o[t.P[0].ban[0]].c, 'snapback_red');
});
test('A spell may be aimed at your own hero: Open the Flood Gates draws 2 even against a hero who would prevent it', () => {
  const t = mk('blaze', 'kayo', { hands: [['open_the_flood_gates_blue', B, B], []] }); t.act_('crucible_of_aetherweave').pitch(B); main(t);
  t.play('open_the_flood_gates'); eq(t.d.kind, 'target'); eq(t.d.actions.length, 2); eq(t.d.actions[0].iid, t.P[1].hero); ok(t.d.cancelable); t.pick('blaze_firemind'); pitchAll(t); main(t);
  eq(t.life(0), 18); eq(t.life(1), 20); eq(t.n('draw'), 2);
});
