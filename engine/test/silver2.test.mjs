// Dash, Fai and Blaze: each expected number is worked out by hand from the printed cards.
import test from 'node:test'; import assert from 'node:assert/strict';
import { T } from './helpers.mjs'; import { G } from '../core.js';
const eq = assert.equal, ok = assert.ok, B = 'titanium_bauble_blue';
const mk = (a, b, o) => new T({ decks: [a + '_sa', b + '_sa'], ...o });
const pitchAll = (t) => { while (t.d.kind === 'pitch') t.do('pick'); return t; };
const gained = (t) => new G(t.s);
const res = (t) => t.until((s) => s.st === 'resolution' || s.st === 'main');
const noBlock = (t) => { t.until((s) => s.pend?.kind === 'defend' || s.st === 'main'); if (t.d.kind === 'defend') t.block(); return t; };
/** play an attack unblocked and stop at the resolution step */
const swing = (t, id, pick) => { t.play(id); pitchAll(t); if (pick) t.pick(pick); pitchAll(t); noBlock(t); return res(t); };
const top = (t) => t.s.o[t.P[0].hero];

test('Dash: starts with a 3-counter Hyper Driver; boosting gives go again and a resource once per turn', () => {
  const t = mk('dash', 'kayo', { hands: [['zero_to_sixty_red', 'zero_to_sixty_red', B], []], tops: [['throttle_red', 'throttle_red'], null] });
  const h = t.any(0, 'hyper_driver'); eq(h.z, 'arena'); eq(h.n.steam, 3);
  t.play('zero_to_sixty').pick('yes'); noBlock(t); res(t); eq(h.n.steam, 2); eq(t.P[0].res, 1); eq(t.P[0].ap, 1); eq(t.P[0].ban.length, 1); eq(t.life(1), 16);
  swing(t, 'zero_to_sixty', 'yes'); eq(h.n.steam, 2); eq(t.P[0].res, 1); eq(t.life(1), 12);
});
test('Boost: no go again off a non-Mechanologist card, none when declined', () => {
  let t = mk('dash', 'kayo', { hands: [['zero_to_sixty_red', B], []], tops: [[B], null] }); swing(t, 'zero_to_sixty', 'yes'); eq(t.P[0].ap, 0); eq(t.P[0].ban.length, 1);
  t = mk('dash', 'kayo', { hands: [['zero_to_sixty_red', B], []] }); swing(t, 'zero_to_sixty', 'no'); eq(t.P[0].ap, 0); eq(t.P[0].ban.length, 0);
});
test('Crankshaft banished by boost refuels the driver', () => {
  const t = mk('dash', 'kayo', { hands: [['zero_to_sixty_red', B], []], tops: [['crankshaft_blue'], null] }); swing(t, 'zero_to_sixty', 'yes'); eq(t.any(0, 'hyper_driver').n.steam, 3); eq(t.P[0].res, 1);
});
test('Overblast and Plasma Barrel Shot count boosts this chain', () => {
  const t = mk('dash', 'kayo', { hands: [['zero_to_sixty_red', 'overblast_red', B, B], []], tops: [['throttle_red'], null] });
  t.act_('plasma_barrel_shot').pitch(B); t.until((s) => s.st === 'main' && !s.stack.length); eq(t.P[0].res, 1); eq(t.P[0].ap, 1);
  swing(t, 'zero_to_sixty', 'yes'); eq(t.P[0].res, 2); eq(t.life(1), 16);
  t.act_('plasma_barrel_shot'); noBlock(t); res(t); eq(t.life(1), 14); eq(t.P[0].ap, 0);
  const u = mk('dash', 'kayo', { hands: [['zero_to_sixty_red', 'overblast_red', B], []], tops: [['throttle_red'], null] });
  swing(u, 'zero_to_sixty', 'yes'); swing(u, 'overblast'); eq(u.life(1), 10);
  u.endTurn(); eq(u.P[0].bc, 0);
});
test('Re-Charge!: +4 to the next boosted attack; Jump Start is cheaper with a driver', () => {
  const t = mk('dash', 'kayo', { hands: [['re_charge_red', 'jump_start_red', B, B], []], tops: [['throttle_red'], null] });
  t.play('re_charge').pitch(B); t.until((s) => s.st === 'main' && !s.stack.length); eq(t.any(0, 'hyper_driver').n.steam, 4); eq(t.act('play', 'jump_start').cost, 1);
  swing(t, 'jump_start', 'yes'); eq(t.life(1), 11);
});
test('Boom Grenade: crank for an action point, then 4 damage on a hit; an uncranked one ticks down', () => {
  let t = mk('dash', 'kayo', { hands: [['boom_grenade_red', 'zero_to_sixty_red', B], []] });
  let b = t.find(0, 'boom_grenade'); t.play('boom_grenade').until(() => t.d.kind === 'yesno').pick('yes'); eq(t.P[0].ap, 1); swing(t, 'zero_to_sixty', 'no'); eq(t.life(1), 12); eq(t.s.o[b].z, 'graveyard');
  t = mk('dash', 'kayo', { hands: [['boom_grenade_red', B], []] }); b = t.find(0, 'boom_grenade'); t.play('boom_grenade').until(() => t.d.kind === 'yesno').pick('no'); eq(t.P[0].ap, 0);
  t.endTurn().endTurn(); t.until(() => t.d.kind === 'yesno'); t.pick('yes'); eq(t.s.o[b].z, 'arena'); t.endTurn().endTurn(); t.until((s) => s.st === 'main'); eq(t.s.o[b].z, 'graveyard');
});
test('Out Pace cannot be blocked with equipment; Under Loop goes under the deck', () => {
  const t = mk('dash', 'dorinthea', { hands: [['out_pace_red', 'under_loop_red', B, B], [B]], tops: [['throttle_red'], null] });
  t.play('out_pace').pitch(B).pick('yes'); t.until(() => t.d.kind === 'defend'); ok(t.d.actions.every((a) => a.iid == null || t.s.o[a.iid].z === 'hand')); t.block(); res(t);
  swing(t, 'under_loop', 'no'); eq(t.any(0, 'under_loop').z, 'deck'); eq(t.s.o[t.P[0].deck[0]].c, 'under_loop_red');
});

test('Fai: Phoenix Flame starts in the graveyard and gets cheaper with Draconic links', () => {
  const t = mk('fai', 'kayo', { hands: [['ronin_renegade_red', 'ronin_renegade_red', 'ronin_renegade_red', B], []] });
  eq(t.P[0].gy.length, 1); eq(t.act('activate', 'fai').cost, 3);
  for (let k = 1; k <= 3; k++) { swing(t, 'ronin_renegade'); eq(t.act('activate', 'fai').cost, 3 - k); }
  t.act_('fai'); t.until(() => !!t.find(0, 'phoenix_flame')); eq(t.life(1), 11); swing(t, 'phoenix_flame'); eq(t.life(1), 10); eq(t.P[0].ap, 1); ok(!t.has('activate', 'fai'));
});
test('Brand makes a Ninja attack Draconic: Dragon Power +3', () => {
  const t = mk('fai', 'kayo', { hands: [['brand_with_cinderclaw_red', 'dragon_power_blue', B, B], []] });
  swing(t, 'brand_with_cinderclaw'); swing(t, 'dragon_power'); eq(t.life(1), 12); eq(t.view().chain.length, 2);
  const u = mk('fai', 'kayo', { hands: [['dragon_power_blue', B, B], []] }); swing(u, 'dragon_power'); eq(u.life(1), 18);
});
test('Display Loyalty on link 2: go again and a Fealty token', () => {
  const t = mk('fai', 'kayo', { hands: [['ronin_renegade_red', 'display_loyalty_red', B], []] });
  swing(t, 'ronin_renegade'); swing(t, 'display_loyalty'); eq(t.P[0].ap, 1); ok(t.any(0, 'fealty')); eq(t.life(1), 14);
  t.endTurn(); eq(t.any(0, 'fealty').z, 'arena'); t.endTurn(); t.endTurn(); ok(t.any(0, 'fealty').z !== 'arena');
});
test('Lava Burst has rupture on link 4', () => {
  const t = mk('fai', 'kayo', { hands: [['ronin_renegade_red', 'ronin_renegade_red', 'ronin_renegade_red', 'lava_burst_red'], []] });
  for (let k = 0; k < 3; k++) swing(t, 'ronin_renegade'); swing(t, 'lava_burst'); eq(t.life(1), 6);
});
test('Mounting Anger: banished attack gets +1 and is playable this turn only', () => {
  const t = mk('fai', 'kayo', { hands: [['mounting_anger_red', 'snatch_red', 'snatch_red', B], []] });
  t.play('mounting_anger').pitch(B); noBlock(t); t.until(() => t.d.kind === 'choose'); t.pick('snatch'); res(t); eq(t.life(1), 16);
  const a = t.d.actions.find((x) => x.from === 'banished'); ok(a); t.do('play', a.key ?? 'snatch'); // either copy may be listed first
  const u = mk('fai', 'kayo', { hands: [['mounting_anger_red', 'snatch_red', B], []] });
  u.play('mounting_anger').pitch(B); noBlock(u); u.until(() => u.d.kind === 'choose'); u.pick('snatch'); res(u); swing(u, 'snatch'); eq(u.life(1), 11);
  const w = mk('fai', 'kayo', { hands: [['mounting_anger_red', 'snatch_red', B], []] });
  w.play('mounting_anger').pitch(B); noBlock(w); w.until(() => w.d.kind === 'choose'); w.pick('snatch'); w.endTurn().endTurn(); w.until((s) => s.st === 'main'); ok(!w.d.actions.some((x) => x.from === 'banished'));
});
test('Rising Resentment: the banished attack costs 1 less', () => {
  const t = mk('fai', 'kayo', { hands: [['ronin_renegade_red', 'rising_resentment_red', 'mounting_anger_red', B], []] });
  swing(t, 'ronin_renegade'); t.play('rising_resentment'); noBlock(t); t.until(() => t.d.kind === 'choose'); t.pick('mounting_anger'); res(t); eq(t.act('play', 'mounting_anger').cost, 0);
});
test('Flamecall Awakening needs another red card first', () => {
  let t = mk('fai', 'kayo', { hands: [['flamecall_awakening_red', B, B], []] }); swing(t, 'flamecall_awakening'); eq(t.n('search'), 0);
  t = mk('fai', 'kayo', { hands: [['ronin_renegade_red', 'flamecall_awakening_red', B], []], tops: [['phoenix_flame_red'], null] });
  swing(t, 'ronin_renegade'); t.play('flamecall_awakening').pitch(B); t.until(() => t.d.kind === 'yesno').pick('yes'); ok(t.find(0, 'phoenix_flame'));
});
test('Pouncing Paws and Tearing Shuko: a 1-power tiger at 3, gone after use', () => {
  const t = mk('fai', 'kayo', { hands: [[B], []] });
  t.act_('tearing_shuko'); t.until((s) => s.st === 'main' && !s.stack.length); t.act_('pouncing_paws'); t.until((s) => s.st === 'main' && !s.stack.length);
  swing(t, 'crouching_tiger'); eq(t.life(1), 20 - 2 - gained(t).c(t.any(0, 'crouching_tiger').i).power); eq(t.P[0].ap, 1); t.close(); t.pass(); eq(t.any(0, 'crouching_tiger').z, 'gone');
});
test('Enflame the Firebrand on link 4: go again, Draconic from now on, +2', () => {
  const t = mk('fai', 'kayo', { hands: [['ronin_renegade_red', 'ronin_renegade_red', 'ronin_renegade_red', 'enflame_the_firebrand_red'], []] });
  for (let k = 0; k < 3; k++) swing(t, 'ronin_renegade'); swing(t, 'enflame_the_firebrand'); eq(t.life(1), 7); eq(t.P[0].ap, 1);
});
test('Hot on Their Heels marks on link 2; the next hit clears the mark', () => {
  const t = mk('fai', 'kayo', { hands: [['ronin_renegade_red', 'hot_on_their_heels_red', 'ronin_renegade_red'], []] });
  swing(t, 'ronin_renegade'); swing(t, 'hot_on_their_heels'); eq(t.view().players[1].marked, true); swing(t, 'ronin_renegade'); eq(t.view().players[1].marked, false);
});

const calm = (t) => t.until((s) => (s.st === 'main' && !s.stack.length && s.pend.kind === 'priority') || s.st !== 'main');
test('Blaze: opt gives energy; a banished spell is cast as an instant without an action point', () => {
  const t = mk('blaze', 'kayo', { hands: [['whisper_of_the_oracle_red', 'voltic_bolt_red', 'voltic_bolt_red', B], []] });
  ok(!t.has('activate', 'blaze_firemind')); t.play('whisper_of_the_oracle'); calm(t); eq(top(t).n.energy, 4); ok(!t.has('activate', 'blaze_firemind'), 'Voltic Bolt needs 5');
  top(t).n.energy = 5; t.refresh(); t.act_('blaze_firemind'); if (t.d.kind !== 'priority') t.do('pick'); calm(t); ok(!(top(t).n?.energy)); eq(t.P[0].ban.length, 1);
  const a = t.d.actions.find((x) => x.from === 'banished'); ok(a.inst); t.log.push(); t.play('voltic_bolt'); pitchAll(t); calm(t);
  eq(t.life(1), 15);
});
test('Crucible, Cindering Foresight and Amp add up', () => {
  const t = mk('blaze', 'kayo', { hands: [['cindering_foresight_red', 'voltic_bolt_red', 'photon_splicing_blue', B], []] });
  t.act_('crucible_of_aetherweave').pitch(B); calm(t); eq(t.view().effects.length, 1);
  const ph = t.find(0, 'photon_splicing'); t.act_('photon_splicing'); calm(t); eq(t.s.o[ph].z, 'graveyard');
  t.play('voltic_bolt'); pitchAll(t); calm(t); eq(t.life(1), 13);
});
test('Surge: Flood Gates draws 2 only above its printed damage; Quickening gets go again', () => {
  let t = mk('blaze', 'kayo', { hands: [['open_the_flood_gates_blue', B], []] }); t.play('open_the_flood_gates').pitch(B); calm(t); eq(t.life(1), 19); eq(t.n('draw'), 0);
  t = mk('blaze', 'kayo', { hands: [['open_the_flood_gates_blue', B, B], []] }); t.act_('crucible_of_aetherweave').pitch(B); calm(t); t.play('open_the_flood_gates'); pitchAll(t); calm(t); eq(t.life(1), 18); eq(t.P[0].hand.length, 3);
  t = mk('blaze', 'kayo', { hands: [['aether_quickening_blue', B, B], []] }); t.act_('crucible_of_aetherweave').pitch(B); calm(t); t.play('aether_quickening'); pitchAll(t); calm(t); eq(t.life(1), 17); eq(t.P[0].ap, 1);
});
test("Emeritus Scolding hits for 6 on the opponent's turn; Turn to Mindfire makes a Ponder", () => {
  const t = mk('blaze', 'kayo', { hands: [['turn_to_mindfire_red', B], []] }); t.play('turn_to_mindfire').pitch(B); t.until(() => t.d.kind === 'yesno').pick('yes'); calm(t); eq(t.life(1), 15); ok(top(t).tap); eq(t.any(0, 'ponder').z, 'arena');
  const u = mk('blaze', 'kayo', { tp: 1, hands: [['emeritus_scolding_red', B], [B]] }); top(u).n = { energy: 4 }; u.refresh(); u.pass(); eq(u.d.player, 0);
  ok(!u.has('play', 'emeritus_scolding')); u.act_('blaze_firemind'); if (u.d.kind !== 'priority') u.do('pick'); u.until(() => u.d.player === 0 && u.d.kind === 'priority' && u.has('play', 'emeritus_scolding')); u.play('emeritus_scolding'); pitchAll(u); u.until((s) => !s.stack.length); eq(u.life(1), 14);
});
test('Snapback is an instant only after another Wizard action; Cindering Foresight only on their turn', () => {
  const t = mk('blaze', 'kayo', { hands: [['cindering_foresight_red', 'snapback_red', B], []] }); eq(t.act('play', 'snapback').inst, undefined); eq(t.act('play', 'cindering_foresight').inst, undefined);
  t.play('cindering_foresight'); calm(t); eq(t.P[0].ap, 0); eq(t.act('play', 'snapback').inst, 1); t.play('snapback'); pitchAll(t); calm(t); eq(t.life(1), 16);
});
