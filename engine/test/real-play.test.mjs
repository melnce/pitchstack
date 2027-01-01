// Turns seen in recorded tournament games, adapted to the Rhinar and Dorinthea decks. Sources: knowledge/06-matches-studied.md
import test from 'node:test'; import assert from 'node:assert/strict';
import { T } from './helpers.mjs';
const eq = assert.equal, R = 0, D = 1;
const b3 = ['en_garde_red', 'hit_and_run_blue', 'titanium_bauble_blue', 'slice_and_dice_yellow'];

test('V01 Run Through: bonus belongs to the next swing only, go again even when the first swing is stopped', () => {
  for (const blocked of [false, true]) {
    const t = new T({ tp: D, hands: [['clearing_bellow_blue'], ['run_through_yellow', 'titanium_bauble_blue']] });
    t.act_('dawnblade_resplendent'); if (t.d.kind === 'pitch') t.pitch('titanium_bauble_blue');
    blocked ? t.block('clearing_bellow') : t.block();
    t.play('run_through'); eq(t.power(), 2); t.until((s) => s.st !== 'reaction');
    eq(t.life(R), blocked ? 20 : 18); eq(t.P[D].ap, 1);
    t.act_('dawnblade_resplendent'); eq(t.power(), 5);
  }
});
test('V02 reprise: a defense reaction counts from hand, not from arsenal', () => {
  for (const [where, dmg] of [['hand', 3], ['arsenal', 0]]) {
    const t = new T({ tp: D, hands: [where === 'hand' ? ['dodge_blue'] : [], ['ironsong_response_red', 'titanium_bauble_blue']], ars: [where === 'arsenal' ? 'dodge_blue' : null, null] });
    t.act_('dawnblade_resplendent'); if (t.d.kind === 'pitch') t.pitch('titanium_bauble_blue');
    if (t.d.kind === 'defend') t.block();
    eq(t.d.player, D); t.pass(); eq(t.d.player, R); t.play('dodge');
    t.until((s) => s.st !== 'reaction' || t.d.player === D && !s.stack.length);
    t.play('ironsong_response'); t.close(); eq(t.life(R), 20 - dmg);
  }
});
test('V03 "fewer than 2 defending cards" is also true with no defender', () => {
  for (const [n, dmg] of [[0, 9], [1, 6], [2, 0]]) {
    const t = new T({ hands: [['barraging_beatdown_yellow', 'pack_hunt_red', 'clearing_bellow_blue'], [...b3]] });
    t.play('barraging_beatdown').play('pack_hunt'); if (t.d.kind === 'pitch') t.pitch('clearing_bellow_blue');
    const c = t.d.actions.filter((a) => a.iid && t.s.o[a.iid].z === 'hand').slice(0, n).map((a) => t.s.o[a.iid].c);
    t.block(...c).close(); eq(t.life(D), 20 - dmg);
  }
});
