import test from 'node:test'; import assert from 'node:assert/strict';
import { T } from './helpers.mjs'; import { G } from '../core.js';
const eq = assert.equal, ok = assert.ok, B = 'titanium_bauble_blue';
const mk = (a, b, o) => new T({ decks: [a + '_sa', b + '_sa'], ...o });
/** put a card id into a zone directly */
const put = (t, p, id, zone, key) => { const P = t.P[p], i = P.deck.shift(); t.s.o[i].c = id; t.s.o[i].z = zone; P[key].push(i); return i; };
/** keep the order in which triggers happened */
const inOrder = (t) => { while (t.d.kind === 'order' && /^Several/.test(t.d.prompt)) t.do('pick'); return t; };
const pitchAll = (t) => { while (t.d.kind === 'pitch') t.do('pick'); return t; };

test('Dorinthea: second swing after a hit, counter on the second hit, lost after a dull turn', () => {
  const t = mk('dorinthea', 'bravo', { hands: [['warriors_valor_red', B], []] });
  t.play('warriors_valor').pitch(B).act_('dawnblade').until((s) => s.st === 'resolution'); eq(t.life(1), 14); t.act_('dawnblade').block().close(); eq(t.life(1), 11); eq(new G(t.s).n(t.P[0].wpn[0], 'power'), 1);
  t.endTurn(); eq(new G(t.s).n(t.P[0].wpn[0], 'power'), 1); t.endTurn(); t.endTurn(); eq(new G(t.s).n(t.P[0].wpn[0], 'power'), 0);
});
test('Unity, temper', () => {
  const t = mk('bravo', 'dorinthea', { hands: [[B, 'boulder_drop_red'], [B, B]] });
  t.play('boulder_drop').pitch(B).block('helm_of_unity', B); t.close(); eq(t.life(1), 18); const h = t.any(1, 'helm_of_unity');
  // 1 printed +1 from Unity this turn -1 temper counter = 1, so it survives this once
  eq(h.z, 'equipment'); t.endTurn(); eq(new G(t.s).defense(h.i), 0);
});
test('Crush: Boulder Drop puts a hand card on the deck only at 4+ damage', () => {
  let t = mk('bravo', 'kayo', { hands: [[B, 'boulder_drop_red'], ['bear_hug_blue', 'bear_hug_blue']] });
  t.play('boulder_drop').pitch(B).block(); eq(t.life(1), 13); eq(t.d.player, 1); t.do('pick'); eq(t.P[1].hand.length, 1);
  t = mk('bravo', 'kayo', { hands: [[B, 'boulder_drop_red'], ['bear_hug_blue', 'bear_hug_blue']] });
  t.play('boulder_drop').pitch(B).block('bear_hug', 'bear_hug'); t.close(); eq(t.life(1), 19);
});
test('Cartilage Crush taxes only the first action of the next turn', () => {
  const t = mk('bravo', 'dorinthea', { hands: [[B, 'cartilage_crush_red'], [B, 'sharpen_steel_red', 'sharpen_steel_red']] });
  t.play('cartilage_crush').pitch(B).block(); t.endTurn(); const c = (n) => t.d.actions.find((a) => a.type === n); eq(t.act('play', 'sharpen_steel').cost, 1);
  t.play('sharpen_steel'); pitchAll(t); eq(t.act('play', 'sharpen_steel').cost, 0);
});
test('Debilitate: first attack next turn -2', () => {
  const t = mk('bravo', 'dorinthea', { hands: [[B, B, 'debilitate_red'], [B, 'trot_along_blue']] });
  t.play('debilitate').pitch(B, B).block(); t.endTurn(); t.play('trot_along').act_('dawnblade'); pitchAll(t); eq(t.power(), 1);
});
test('Crush the Weak bans attack cards with low base power next turn', () => {
  const t = mk('bravo', 'briar', { hands: [[B, 'crush_the_weak_blue'], ['fry_red', 'snatch_red']] });
  t.play('crush_the_weak').pitch(B).block(); eq(t.life(1), 15); t.endTurn(); ok(!t.has('play', 'fry')); ok(t.has('play', 'snatch'));
});
test('Bravo turns up a crush card: +2, dominate', () => {
  const t = mk('bravo', 'dorinthea', { hands: [[B, B], [B, B]], ars: ['chokeslam_red', null] });
  t.act_('bravo_flattering_showman').pitch(B); eq(t.P[0].ap, 1); eq(t.P[0].res, 1); t.play('chokeslam').pitch(B); eq(t.power(), 10); eq(t.view().chain[0].dominate, true);
  t.do('pick', B); ok(!t.d.actions.some((a) => a.iid && t.s.o[a.iid].z === 'hand')); t.done(); ok(!t.has('activate', 'bravo_flattering_showman'));
  t.endTurn(); ok(!t.any(0, 'bravo_flattering_showman').tap);
});
test('Staunch Response with the extra cost', () => {
  const t = mk('kayo', 'bravo', { hands: [[B, 'buckwild_red'], ['staunch_response_red', B, B]] });
  t.play('buckwild').pitch(B).until(() => t.d.kind === 'defend').block().until(() => t.d.player === 1).play('staunch_response').pick('yes').pitch(B, B); t.until((s) => s.st !== 'reaction'); eq(t.life(1), 20);
});
test('Heave at the end of turn', () => {
  const t = mk('bravo', 'kayo', { hands: [['thunder_quake_blue', B], []] }); t.pass(); eq(t.d.kind, 'yesno'); t.pick('yes').pitch(B);
  eq(t.P[0].arena.length, 3); eq(t.s.o[t.P[0].ars[0]].fd, undefined); t.endTurn(); eq(t.P[0].arena.length, 0);
  const a = t.act('play', 'thunder_quake'); eq(a && a.cost, 3);
});
test('Suspense aura: two turns, then its bonus', () => {
  const t = mk('bravo', 'kayo', { hands: [['edge_of_their_seats_blue', B], []] }); t.play('edge_of_their_seats').pitch(B); eq(t.P[0].arena.length, 1);
  t.endTurn(); t.endTurn(); eq(t.P[0].arena.length, 1); t.endTurn(); t.endTurn(); eq(t.P[0].arena.length, 0); eq(t.view().effects.some((e) => /Next attack/.test(e.label)), true);
});
test('Guardwell wears equipment out after one defense', () => {
  const t = mk('dorinthea', 'bravo', { hands: [['trot_along_blue'], []] }); t.P[0].res = 1; t.refresh(); t.act_('dawnblade').block('blade_beckoner_helm'); eq(t.life(1), 19); t.close();
  const g = new G(t.s), h = t.any(1, 'blade_beckoner_helm'); eq(h.z, 'equipment'); eq(g.defense(h.i), 0);
});
test('Kayo: hand power +1, printed power on the chain, one Might per turn', () => {
  const t = mk('kayo', 'bravo', { hands: [['bare_fangs_yellow', 'bare_fangs_yellow', 'bare_fangs_yellow'], []], tops: [['wild_ride_yellow', 'wild_ride_yellow'], null] });
  const g = new G(t.s); eq(g.power(t.P[0].hand[0]), 6); t.play('bare_fangs').pitch('bare_fangs_yellow').until(() => t.d.kind === 'defend'); eq(t.power(), 7); eq(t.P[0].arena.length, 1);
  t.endTurn(); t.endTurn(); eq(t.P[0].arena.length, 0);
});
test('Clash: higher power wins the token', () => {
  const t = mk('bravo', 'kayo', { hands: [[B, 'boulder_drop_red'], ['clash_of_might_red']], tops: [['pummel_red'], ['wild_ride_red']] });
  t.play('boulder_drop').pitch(B).block('clash_of_might'); eq(t.n('clash'), 1); eq(t.P[1].arena.length, 1);
});
test('Unexpected Backhand pings when it wins a clash', () => {
  const t = mk('bravo', 'kayo', { hands: [[B, 'boulder_drop_red'], ['clash_of_might_red']], tops: [['pummel_red'], ['unexpected_backhand_blue']] });
  t.play('boulder_drop').pitch(B).block('clash_of_might'); t.close(); eq(t.life(0), 19);
});
test('Azalea: arrows only from arsenal, swap gives dominate, aim', () => {
  const t = mk('azalea', 'bravo', { hands: [['searing_shot_red', B], [B, B]], ars: ['take_aim_red', null], tops: [['drill_shot_red'], null] });
  ok(!t.has('play', 'searing_shot')); t.act_('azalea'); eq(t.d.kind, 'yesno'); t.pick('yes').pitch(B); eq(t.P[0].ap, 1);
  t.play('drill_shot').block('blade_beckoner_helm'); eq(t.view().chain[0].dominate, true); t.until(() => t.d.kind === 'target'); // 4 + piercing 1 - 1 = 4
  eq(t.life(1), 16);
});
test('Death Dealer loads and draws', () => {
  const t = mk('azalea', 'bravo', { hands: [['swift_shot_red', 'infecting_shot_red', B], []] }); t.act_('death_dealer').pitch(B).pick('swift_shot_red'); eq(t.P[0].hand.length, 2);
  t.play('swift_shot'); t.until((s) => s.st === 'resolution' || s.st === 'main'); eq(t.P[0].ap, 1); eq(t.life(1), 16);
});
test('Bloodrot Pox, Frailty, Inertia', () => {
  const t = mk('azalea', 'dorinthea', { hands: [['lace_with_bloodrot_red', 'lace_with_frailty_red', 'lace_with_inertia_red'], ['sharpen_steel_red', B]], ars: ['searing_shot_red', null] });
  t.play('lace_with_bloodrot').play('lace_with_frailty').play('lace_with_inertia').play('searing_shot').block(); inOrder(t); t.close(); eq(t.life(1), 20 - 13 - 1); eq(t.P[1].arena.length, 3);
  t.endTurn(); t.act_('dawnblade'); t.pitch(B); eq(t.power(), 2); t.close(); t.pass(); inOrder(t); if (t.d.kind === 'yesno') t.pick('no'); eq(t.life(1), 4); eq(t.P[1].arena.length, 0); eq(t.P[1].hand.length, 4);
});
test('Widowmaker: no defense reactions, +3 if fewer than 2 defend', () => {
  const t = mk('azalea', 'bravo', { hands: [[B], ['staunch_response_red', B, B]], ars: ['widowmaker_yellow', null] }); t.play('widowmaker').pitch(B); eq(t.power(), 6); t.block(B); ok(!t.has('play', 'staunch_response')); t.close(); eq(t.life(1), 17);
});
test('Boltyn: charge, +1 when an attack card defends, go again from soul', () => {
  const t = mk('boltyn', 'briar', { hands: [['take_flight_red', 'bolt_of_courage_yellow', B], ['snatch_red', B]] });
  t.play('bolt_of_courage').pick('take_flight_red'); eq(t.P[0].soul.length, 1); t.block('snatch'); eq(t.power(), 3); t.do('activate', 'boltyn'); t.until((s) => s.st === 'resolution'); eq(t.P[0].soul.length, 0);
  eq(t.view().chain[0].hit, true); eq(t.P[0].ap, 1); eq(t.n('draw') > 0, true); eq(t.life(1), 19);
});
test('Engulfing Light goes to the soul, Duty Bound Blitz needs yellow', () => {
  const t = mk('boltyn', 'briar', { hands: [['engulfing_light_yellow', 'illuminate_red', 'duty_bound_blitz_red'], []] }); ok(!t.has('play', 'duty_bound_blitz'));
  t.play('engulfing_light').pick('illuminate_red'); t.close(); eq(t.P[0].soul.length, 2); ok(t.P[0].t.yellowSoul);
});
test('Glisten and its clean-up', () => {
  const t = mk('boltyn', 'briar', { hands: [['glisten_red', B], []] }); t.play('glisten').pitch(B).act_('raydn_duskbane'); eq(t.power(), 4); t.endTurn(); eq(new G(t.s).n(t.P[0].wpn[0], 'power'), 0);
});
test('Edict of Steel: Flurry allows a second swing', () => {
  const t = mk('boltyn', 'briar', { hands: [['edict_of_steel_red', 'snatch_red'], []] }); t.play('edict_of_steel').act_('raydn_duskbane').close(); eq(t.life(1), 19); eq(t.P[0].arena.length, 0); eq(t.P[0].wpn.map((i) => t.s.o[i].u.extra)[0], 1);
});
test('Briar: Embodiments, runechants', () => {
  const t = mk('briar', 'dorinthea', { hands: [['arcane_seeds_life_red', 'sizzle_red', 'snatch_red', 'fry_red'], []] });
  t.play('arcane_seeds_life'); eq(t.life(0), 21); eq(t.P[0].arena.length, 2); t.play('sizzle'); eq(t.P[0].arena.length, 3);
  t.play('snatch'); inOrder(t); eq(t.life(1), 18); t.until((s) => s.st === 'resolution'); eq(t.life(1), 14); eq(t.P[0].ap, 1); eq(t.view(0).players[0].arena.some((c) => c.id === 'embodiment_of_earth'), true);
  t.play('fry'); eq(t.power(), 6);
});
test('Meld half as an instant on the opponent turn', () => {
  const t = mk('dorinthea', 'briar', { hands: [[B], ['arcane_seeds_life_red']] }); t.P[0].res = 1; t.refresh(); t.act_('dawnblade'); while (t.d.player === 0) t.pass(); t.play('arcane_seeds_life'); eq(t.life(1), 21); eq(t.P[1].arena.length, 0);
});
test('Burn Up // Shock: one arcane now, four more on the next hit', () => {
  const t = mk('briar', 'dorinthea', { hands: [['burn_up_shock_red', 'snatch_red'], []] }); t.play('burn_up_shock'); eq(t.life(1), 19); t.play('snatch').close(); eq(t.life(1), 11);
});
test('Fusion and go again', () => {
  const t = mk('briar', 'dorinthea', { hands: [['entwine_lightning_red', 'fry_red'], []] }); t.play('entwine_lightning').pick('fry_red'); t.until((s) => s.st === 'resolution'); eq(t.P[0].ap, 1);
});
test('Arcane barrier is offered and paid', () => {
  const t = mk('briar', 'bravo', { hands: [['burn_up_shock_red'], [B]] }); const e = t.any(1, 'blade_beckoner_helm'); e.c = 'enclosed_firemind'; t.refresh(); t.play('burn_up_shock'); eq(t.d.player, 1); t.do('pick', 'enclosed_firemind'); eq(t.life(1), 20); eq(t.P[1].res, 2);
});
test('Chokeslam stops attack cards gaining power', () => {
  const t = mk('bravo', 'briar', { hands: [[B, B, 'chokeslam_red'], ['sizzle_red', 'fry_red', 'nimblism_red', 'snatch_red']] }); t.play('chokeslam').pitch(B, B).block(); t.endTurn(); t.play('sizzle').play('fry'); eq(t.power(), 3);
});
test('Oasis Respite prevents four', () => {
  const t = mk('bravo', 'dorinthea', { hands: [[B, 'boulder_drop_red'], ['oasis_respite_red', B]], life: [20, 10] }); t.play('boulder_drop').pitch(B); while (t.d.player === 0) t.pass(); t.play('oasis_respite').pitch(B); t.close(); eq(t.life(1), 8); eq(t.n('damage'), 1);
});
