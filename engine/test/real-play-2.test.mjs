import test from 'node:test'; import assert from 'node:assert/strict';
import { T } from './helpers.mjs';
const eq = assert.equal, ok = assert.ok, B = 'titanium_bauble_blue';
const mk = (a, b, o) => new T({ decks: [a + '_sa', b + '_sa'], ...o });
const pitchAll = (t) => { while (t.d.kind === 'pitch') t.do('pick'); return t; };
const noBlock = (t) => { t.until((s) => s.pend?.kind === 'defend' || s.st === 'main'); if (t.d.kind === 'defend') t.block(); return t; };
const res = (t) => t.until((s) => s.st === 'resolution' || s.st === 'main');
const swing = (t, id) => { t.play(id); pitchAll(t); noBlock(t); return res(t); };
test('V04 Fai finish: Mounting Anger hits, Lava Burst is banished and played late in the chain for 2+3+1', () => {
  const t = mk('fai', 'kayo', { hands: [['ronin_renegade_red','ronin_renegade_red','mounting_anger_red','lava_burst_red','ronin_renegade_red',B], []], life: [20, 40] });
  swing(t,'ronin_renegade'); swing(t,'ronin_renegade');
  t.play('mounting_anger').pitch(B); noBlock(t); t.until(()=>/Banish an attack/.test(t.d.prompt)); t.pick('lava_burst'); res(t);
  const b=t.life(1); t.do('play','lava_burst'); noBlock(t); eq(t.power?.() ?? 6,6); res(t); eq(t.life(1),b-6); eq(t.P[0].ap,0);
});
test('V05 Scar for a Scar: go again only when behind on life', () => {
  for (const [l,ap] of [[19,1],[20,0]]) { const t = mk('briar','fai',{hands:[['scar_for_a_scar_red',B],[]],life:[l,20]}); swing(t,'scar_for_a_scar'); eq(t.P[0].ap,ap); }
});
test('V06 Embodiment of Lightning is used up by the next attack card even if it already has go again', () => {
  const t = mk('briar','fai',{hands:[['nimblism_red','nimblism_yellow','fry_red','snatch_red'],[]]});
  t.play('nimblism_red').until(s=>s.st==='main'&&!s.stack.length); t.play('nimblism_yellow').until(s=>s.st==='main'&&!s.stack.length);
  eq(t.P[0].arena.length,1); swing(t,'fry'); eq(t.P[0].arena.length<=1,true); eq(t.life(1),12); eq(t.P[0].ap,1);
  ok(!t.P[0].arena.some(i=>t.s.o[i].c==='embodiment_of_lightning'));
});
test('V07 Flamecall Awakening finds a Phoenix Flame that was pitched back into the deck', () => {
  const t = mk('fai','kayo',{hands:[['ronin_renegade_red','flamecall_awakening_red',B],[]],tops:[['snatch_red'],null]});
  swing(t,'ronin_renegade'); t.play('flamecall_awakening'); pitchAll(t); t.until(()=>/Search/.test(t.d.prompt)); t.pick('yes'); ok(t.find(0,'phoenix_flame',['hand']));
});
const idle = (t) => t.until((s) => s.st === 'main' && !s.stack.length);
test('V08 Azalea turn: two Lace with Inertia on one Boltn Shot: 10 power, go again, two tokens, reload, then the hero swaps the reloaded card for a dominated arrow', () => {
  const t = mk('azalea','kayo',{hands:[['lace_with_inertia_red','lace_with_inertia_red','boltn_shot_red','ravenous_rabble_red','take_aim_red'],[B,B]],tops:[['snatch_red','searing_shot_red'],null],life:[20,40]});
  t.play('lace_with_inertia'); idle(t); t.play('lace_with_inertia'); idle(t);
  t.act_('death_dealer'); while(t.d.kind==='pitch') t.pick('take_aim'); t.until(()=>/arrow/i.test(t.d.prompt)); t.pick('boltn_shot'); idle(t);
  ok(t.find(0,'snatch',['hand']));
  t.play('boltn_shot'); t.until((s)=>s.pend?.kind==='defend'); eq(t.power(),10); t.block(); t.until(()=>/Reload/.test(t.d.prompt)||t.s.st==='main'); ok(/Reload/.test(t.d.prompt)); t.pick('ravenous_rabble');
  res(t); eq(t.life(1),30); eq(t.P[0].ap,1); eq(t.P[1].arena.filter(i=>t.s.o[i].c==='inertia').length,2);
  t.until(s=>s.st==='main'); t.act_('azalea'); t.until(()=>t.d.kind==='yesno').pick('no'); idle(t); ok(t.find(0,'searing_shot',['arsenal']));
  t.play('searing_shot'); t.until((s)=>s.pend?.kind==='defend'); t.block(B); t.close(); eq(t.life(1),28); // 4-3=1, then lose 1
  eq(t.P[0].deck[0]!==undefined && t.s.o[t.P[0].deck[0]].c,'ravenous_rabble_red');
});
test('V09 Boltyn: V of the Vanguard charged once is 4, the hero reaction gives it go again, and the +1 stays for Raydn (3+1)', () => {
  const t = mk('boltyn','bravo',{hands:[['v_of_the_vanguard_yellow','illuminate_red','banneret_of_salvation_yellow'],[]],life:[20,40]});
  t.play('v_of_the_vanguard'); let g=0; while(t.s.st!=='defend'&&g++<20&&t.d.kind!=='priority'){ if(t.d.kind==='pitch') t.pick('banneret_of_salvation'); else if(/Charge/.test(t.d.prompt)){ if(t.d.picked?.length||!t.has('pick','illuminate')) t.done(); else t.pick('illuminate'); } else break; }
  noBlock(t); t.until(()=>t.has('activate','boltyn')||t.s.st==='main'); eq(t.power(),4); t.act_('boltyn'); while(t.d.kind!=='priority') t.do('pick'); res(t);
  eq(t.life(1),36); eq(t.P[0].ap,1); t.act_('raydn_duskbane'); noBlock(t); res(t); eq(t.life(1),32);
});
test('V10 Boltyn: +1 only while an attack action card defends; equipment does not count', () => {
  for (const [c,l] of [['chokeslam_red',19],['basalt_boots',18]]) { // charged Raydn 3: attack card blocks 3 of 4; boots block 1 of 3
    const t = mk('boltyn','bravo',{hands:[['take_flight_red','illuminate_red','banneret_of_salvation_yellow'],['chokeslam_red']],life:[20,20]});
    t.play('take_flight'); let g=0; while(g++<8&&t.d.kind!=='priority'&&t.d.kind!=='defend'){ if(t.d.kind==='pitch') t.pick('banneret_of_salvation'); else if(t.has('pick','illuminate')) t.pick('illuminate'); else t.done(); }
    noBlock(t); res(t); const b=t.life(1); eq(b,16); t.act_('raydn_duskbane'); t.until(s=>s.pend?.kind==='defend'); t.block(c); res(t); eq(b-t.life(1),20-l);
  }
});
test('V11 Equipment that defended can defend again once a non-attack action has closed the chain', () => {
  const t = mk('briar','bravo',{hands:[['fry_red','weave_lightning_red','lightning_surge_red'],[]],life:[20,40]});
  t.play('fry'); t.until(s=>s.pend?.kind==='defend'); t.block('steelbraid_buckler'); res(t); eq(t.life(1),39);
  t.until(s=>s.st==='main'); eq(t.P[0].ap,1); t.play('weave_lightning'); idle(t); t.play('lightning_surge'); t.until(s=>s.pend?.kind==='defend'); t.block('steelbraid_buckler'); res(t); eq(t.life(1),39-7+1);
});
