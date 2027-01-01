import test from 'node:test'; import assert from 'node:assert/strict';
import { T } from './helpers.mjs';
const eq = assert.equal, R = 0, D = 1;
const block3 = ['en_garde_red', 'hit_and_run_blue', 'titanium_bauble_blue', 'slice_and_dice_yellow'];

test('T01 plain attack, blade break', () => {
  const t = new T({ hands: [['raging_onslaught_yellow', 'clearing_bellow_blue', 'wrecker_romp_blue', 'pack_hunt_red'], ['sharpen_steel_red', ...block3.slice(0, 3)]] });
  t.play('raging_onslaught').pitch('clearing_bellow_blue').block('sharpen_steel', 'ironrot_helm');
  eq(t.life(D), 18); eq(t.n('hit'), 1); eq(t.any(D, 'ironrot_helm').z, 'graveyard'); eq(t.P[D].hand.length, 3); eq(t.P[R].ap, 0);
  const ev = t.log.map((e) => e.e); assert.ok(ev.indexOf('destroy') > ev.indexOf('damage'));
  t.endTurn(); eq(t.P[R].hand.length, 4);
});
test('T02 intimidate', () => {
  const t = new T({ hands: [['smash_instinct_yellow', 'clearing_bellow_blue'], block3] });
  t.play('smash_instinct').pitch; eq(t.P[D].hand.length, 3); eq(t.d.kind, 'defend');
  const ids = t.d.actions.filter((a) => a.iid && t.s.o[a.iid].z === 'hand').slice(0, 2).map((a) => t.s.o[a.iid].c);
  t.block(...ids); eq(t.life(D), 20); eq(t.n('hit'), 0); t.endTurn(); eq(t.P[D].hand.length, 2);
});
test('T03 two swings', () => {
  const t = new T({ tp: D, hands: [['wrecker_romp_blue', 'pack_hunt_red'], ['sharpen_steel_red', 'on_a_knife_edge_yellow', 'titanium_bauble_blue', 'in_the_swing_red']] });
  t.play('sharpen_steel').play('on_a_knife_edge').act_('dawnblade_resplendent').pitch('titanium_bauble_blue');
  eq(t.power(), 5); t.block(); assert.ok(!t.has('play', 'in_the_swing'));
  eq(t.life(R), 15); eq(t.P[D].ap, 1); eq(t.d.player, D);
  t.act_('dawnblade_resplendent'); eq(t.power(), 3); t.block('wrecker_romp').play('in_the_swing'); eq(t.life(R), 12);
  assert.ok(!t.has('activate', 'dawnblade_resplendent')); t.endTurn(); eq(t.P[D].hand.length, 4); eq(t.P[D].res, 0);
});
test('T04 reprise', () => {
  for (const [b, dmg] of [['bone_vizier', 1], ['clearing_bellow', 2]]) {
    const t = new T({ tp: D, hands: [['clearing_bellow_blue'], ['ironsong_response_red', 'titanium_bauble_blue']] });
    t.act_('dawnblade_resplendent'); if (t.d.kind === 'pitch') t.pitch('titanium_bauble_blue'); t.block(b).play('ironsong_response'); eq(t.life(R), 20 - dmg);
  }
});
test('T05 no setup card while the chain is open', () => {
  const t = new T({ tp: D, hands: [['pack_hunt_red'], ['on_a_knife_edge_yellow', 'titanium_bauble_blue', 'sharpen_steel_red']] });
  t.play('on_a_knife_edge').act_('dawnblade_resplendent').pitch('titanium_bauble_blue').block(); eq(t.s.st, 'resolution');
  assert.ok(!t.has('play', 'sharpen_steel')); assert.ok(t.has('activate', 'dawnblade_resplendent'));
  t.pass(); eq(t.P[D].ap, 1); eq(t.P[D].res, 2); t.play('sharpen_steel').act_('dawnblade_resplendent'); eq(t.power(), 6);
});
test('T06 random discard cost, trigger before attack', () => {
  const t = new T({ hands: [['alpha_rampage_red', 'wrecker_romp_blue', 'pack_hunt_red'], block3] });
  t.play('alpha_rampage').pitch('wrecker_romp_blue'); eq(t.n('intimidate'), 2); eq(t.P[D].hand.length, 2);
  const ev = t.log.map((e) => e.e); assert.ok(ev.indexOf('intimidate') < ev.indexOf('attack'));
  t.block(...t.P[D].hand.map((i) => t.s.o[i].c)); eq(t.life(D), 17); t.endTurn(); eq(t.P[D].hand.length, 2);
});
test('T07 unpayable additional cost', () => {
  const t = new T({ hands: [['alpha_rampage_red', 'wrecker_romp_blue'], block3] }); assert.ok(!t.has('play', 'alpha_rampage'));
});
test('T08 defense reaction paid on the opponent turn', () => {
  const t = new T({ hands: [['pack_hunt_red', 'titanium_bauble_blue'], ['toughen_up_blue', 'titanium_bauble_blue', 'titanium_bauble_blue']] });
  t.s.rs = 3; t.play('pack_hunt');
  if (t.find(D, 'toughen_up_blue', ['hand'])) { assert.ok(!t.has('pick', 'toughen_up')); t.block().play('toughen_up'); if (t.d.kind === 'pitch') t.pitch('titanium_bauble_blue'); eq(t.life(D), 18); const b = t.P[D].pitch[0]; t.endTurn(); eq(t.P[D].deck[0], b); eq(t.P[D].res, 0); } else assert.fail('seed hides the card, change the seed');
});
test('T09 ironhide', () => {
  const t = new T({ tp: D, hands: [['dodge_blue'], ['titanium_bauble_blue']] });
  t.act_('dawnblade_resplendent').block('ironhide_gauntlet').pick('yes'); eq(t.life(R), 20); eq(t.n('hit'), 0); t.close(); eq(t.any(R, 'ironhide_gauntlet').z, 'graveyard');
});
test('T10 go again from a hit', () => {
  const mk = () => new T({ tp: D, hands: [['clearing_bellow_blue', 'wrecker_romp_blue'], ['warriors_valor_red', 'titanium_bauble_blue']] }).play('warriors_valor').act_('dawnblade_resplendent');
  const a = mk().block(); eq(a.P[D].ap, 1); a.act_('dawnblade_resplendent').block(); eq(a.life(R), 12);
  const b = mk().block('clearing_bellow', 'wrecker_romp'); eq(b.life(R), 20); eq(b.P[D].ap, 0); assert.ok(!b.has('activate', 'dawnblade_resplendent'));
});
test('T11 first turn refill', () => {
  const t = new T({ turn: 1, hands: [['raging_onslaught_yellow', 'clearing_bellow_blue', 'wrecker_romp_blue', 'pack_hunt_red'], block3] });
  t.play('raging_onslaught').pitch('clearing_bellow_blue').block('en_garde', 'hit_and_run').endTurn(); eq(t.P[R].hand.length, 4); eq(t.P[D].hand.length, 4);
});
test('T12 arsenal then draw', () => {
  const t = new T({ tp: D, hands: [[], ['thrust_red']] }); t.pass(); eq(t.d.kind, 'arsenal'); t.pick('thrust_red'); eq(t.P[D].ars.length, 1); eq(t.P[D].hand.length, 4);
});
test('T13 nearly empty deck', () => {
  const t = new T({ hands: [['clearing_bellow_blue'], []] }); const P = t.P[R];
  const i = P.hand[0]; P.hand = []; P.pitch = [i]; t.s.o[i].z = 'pitch'; for (const k of P.deck.splice(0, P.deck.length - 2)) { t.s.o[k].z = 'graveyard'; P.gy.push(k); }
  t.refresh(); t.pass(); eq(P.hand.length, 3); eq(P.deck.length, 0); eq(t.s.over, false);
});
test('T14 draw then random discard', () => {
  let a = 0, b = 0;
  for (let k = 0; k < 20; k++) {
    const t = new T({ hands: [['wild_ride_red', 'pack_call_yellow', 'smash_instinct_yellow'], block3], tops: [['clearing_bellow_blue'], null] }); t.s.rs = k * 7919;
    t.play('wild_ride').pitch('pack_call_yellow'); const big = t.any(R, 'smash_instinct_yellow').z === 'graveyard' || t.log.some((e) => e.e === 'discard' && e.id === 'smash_instinct_yellow');
    eq(t.n('intimidate'), big ? 1 : 0); eq(t.view().chain[0].goAgain, big); big ? a++ : b++;
  }
  assert.ok(a && b);
});
test('T15 flock reveal', () => {
  const t = new T({ tp: D, hands: [[], ['flock_of_the_feather_walkers_red', 'titanium_bauble_blue', 'visit_the_blacksmith_blue']] });
  t.play('flock_of_the_feather_walkers'); eq(t.d.actions.length, 1); t.pitch('titanium_bauble_blue'); eq(t.n('reveal'), 1); eq(t.P[D].arena.length, 1);
  eq(t.view().chain[0].goAgain, false); t.close(); eq(t.P[D].arena.length, 1);
});
test('T16 discard off turn does not intimidate', () => {
  const t = new T({ tp: D, hands: [['rally_the_rearguard_blue', 'pack_hunt_red', 'pack_hunt_red'], ['sharpen_steel_red', 'titanium_bauble_blue', 'thrust_red']] });
  t.play('sharpen_steel').act_('dawnblade_resplendent').pitch('titanium_bauble_blue').block('rally_the_rearguard');
  while (t.d.player === D) t.pass(); t.do('activate', 'rally_the_rearguard').pick('pack_hunt_red'); eq(t.n('intimidate'), 0);
  if (t.d.player === R) assert.ok(!t.has('activate', 'rally_the_rearguard')); t.close(); eq(t.n('hit'), 0); eq(t.life(R), 20);
});
test('T17 equipment defends once per chain', () => {
  const t = new T({ tp: D, hands: [['clearing_bellow_blue'], ['on_a_knife_edge_yellow', 'titanium_bauble_blue']] });
  t.play('on_a_knife_edge').act_('dawnblade_resplendent').block('bone_vizier').act_('dawnblade_resplendent'); assert.ok(!t.has('pick', 'bone_vizier')); t.block().close(); eq(t.n('destroy'), 1); eq(t.n('reveal'), 1);
});
test('Mentor: turns up, learns twice, fetches', () => {
  const t = new T({ tp: R, hands: [[], ['titanium_bauble_blue', 'titanium_bauble_blue', 'titanium_bauble_blue']], ars: [null, 'hala_goldenhelm'] }); t.endTurn(); t.pick('yes'); eq(t.view(R).players[D].arsenal[0].id, 'hala_goldenhelm');
  const P = t.P[D]; P.hand.forEach((i) => { t.s.o[i].c = 'titanium_bauble_blue'; }); t.s.o[P.deck[3]].c = 'glistening_steelblade_yellow';
  for (const i of P.deck.slice(4)) if (t.s.o[i].c.startsWith('glistening')) t.s.o[i].c = 'thrust_red';
  t.refresh(); t.act_('dawnblade_resplendent'); if (t.d.kind === 'pitch') t.pitch('titanium_bauble_blue'); t.block(); eq(t.s.st, 'resolution'); eq(t.P[D].ap, 1); t.act_('dawnblade_resplendent').block(); t.close();
  eq(t.s.o[P.ban[0]].c, 'hala_goldenhelm'); eq(t.s.o[P.ars[0]].c, 'glistening_steelblade_yellow');
});
test('hidden information stays hidden', () => {
  const t = new T({}); const v = JSON.stringify(t.view(0).players[1].hand); assert.ok(!/"id"/.test(v));
});
