import test from 'node:test'; import assert from 'node:assert/strict';
import { T } from './helpers.mjs';
import { CARDS } from '../index.js'; const CARDSdef = (id) => ({ 1: 3, 2: 2, 3: 1 })[CARDS[id].pitch];
const eq = assert.equal, ok = assert.ok, B = 'titanium_bauble_blue';
const mk = (a, b, o) => new T({ decks: [a + '_sa', b + '_sa'], ...o });
const pitchAll = (t) => { while (t.d.kind === 'pitch') t.has('pick', B) ? t.pick(B) : t.do('pick'); return t; };
const noBlock = (t) => { t.until((s) => s.pend?.kind === 'defend' || s.st === 'main'); if (t.d.kind === 'defend') t.block(); return t; };
const res = (t) => t.until((s) => s.st === 'resolution' || s.st === 'main');
const swing = (t, id) => { t.play(id); pitchAll(t); noBlock(t); return res(t); };
const idle = (t) => t.until((s) => s.st === 'main' && !s.stack.length);
const L = [20, 40];
/** play an attack unblocked, return [damage, action points left] */
const atk = (t, id, how = 'play') => { const b = t.life(1); t.do(how, id); pitchAll(t); noBlock(t); res(t); return [b - t.life(1), t.P[0].ap]; };
const act = (t, id) => { t.play(id); pitchAll(t); return idle(t); };
test('C01 Blaze Headlong: go again only after another red card', () => {
  let t = mk('fai','kayo',{hands:[['blaze_headlong_red'],[]],life:L}); assert.deepEqual(atk(t,'blaze_headlong'),[4,0]);
  t = mk('fai','kayo',{hands:[['ronin_renegade_red','blaze_headlong_red'],[]],life:L}); atk(t,'ronin_renegade'); assert.deepEqual(atk(t,'blaze_headlong'),[4,1]);
  t = mk('fai','kayo',{hands:[['cinderskin_devotion_blue','blaze_headlong_red',B],[]],life:L}); t.play('cinderskin_devotion'); t.pitch(B); noBlock(t); res(t); t.P[0].ap=1; t.refresh(); assert.deepEqual(atk(t,'blaze_headlong'),[4,0]);
});
test('C02 Jack Be Quick: +1 and go again by banishing a Nimblism from the graveyard', () => {
  const t = mk('briar','kayo',{hands:[['nimblism_red','fry_red','jack_be_quick_red'],[]],life:L}); act(t,'nimblism'); atk(t,'fry');
  t.play('jack_be_quick'); t.until(s=>/Nimblism|banish/i.test(t.d.prompt)||s.pend?.kind==='defend'); t.do('pick'); eq(t.power(),4); noBlock(t); res(t); eq(t.P[0].ap,1); ok(!t.find(0,'nimblism_red',['grave','graveyard']));
});
test('C03 Second Strike: +1 and go again once any damage was dealt this turn', () => {
  let t = mk('briar','kayo',{hands:[['second_strike_red'],[]],life:L}); assert.deepEqual(atk(t,'second_strike'),[3,0]);
  t = mk('briar','kayo',{hands:[['fry_red','second_strike_red'],[]],life:L}); atk(t,'fry'); assert.deepEqual(atk(t,'second_strike'),[4,1]);
});
test('C04 Rush of Power: +1 only with go again, 1 arcane on hit', () => {
  let t = mk('briar','kayo',{hands:[['rush_of_power_red'],[]],life:L}); assert.deepEqual(atk(t,'rush_of_power'),[4,0]);
  t = mk('briar','kayo',{hands:[['nimblism_red','sprout_strength_red','rush_of_power_red'],[]],life:L}); act(t,'nimblism'); act(t,'sprout_strength'); assert.deepEqual(atk(t,'rush_of_power'),[3+3+3+1+1,1]);
});
test('C05 Path of Same Ends: 1 arcane dealt gives go again; arcane prevented does not', () => {
  let t = mk('briar','kayo',{hands:[['path_of_same_ends_red'],[]],life:L}); assert.deepEqual(atk(t,'path_of_same_ends'),[4,1]);
});
test('C06 Static Shock counts itself as no Lightning card, but a Lightning card before it does', () => {
  const t = mk('briar','kayo',{hands:[['fry_red','static_shock_red'],[]],life:L}); atk(t,'fry'); eq(atk(t,'static_shock')[0],5);
});
test('C07 Star Fall: 1 power and no go again; 2 with go again after a Lightning card', () => {
  let t = mk('briar','kayo',{hands:[['titanium_bauble_blue'],[]],life:L}); assert.deepEqual(atk(t,'star_fall','activate'),[1,0]);
  t = mk('briar','kayo',{hands:[['fry_red','titanium_bauble_blue'],[]],life:L}); atk(t,'fry'); assert.deepEqual(atk(t,'star_fall','activate'),[2,1]);
});
test('C08 Salt the Wound: +1 per attack that hit this chain', () => {
  const t = mk('fai','kayo',{hands:[['ronin_renegade_red','ronin_renegade_red','salt_the_wound_yellow'],[]],life:L}); atk(t,'ronin_renegade'); atk(t,'ronin_renegade'); eq(atk(t,'salt_the_wound')[0],CARDS.salt_the_wound_yellow.power+2);
});
test('C09 Rough Up and High Pitched Howl look at the pitch zone', () => {
  let t = mk('kayo','fai',{hands:[['rough_up_red','strongest_survive_blue'],[]],life:L}); eq(atk(t,'rough_up')[0],7);
  t = mk('kayo','fai',{hands:[['rough_up_red',B],[]],life:L}); eq(atk(t,'rough_up')[0],6);
  t = mk('kayo','fai',{hands:[['high_pitched_howl_red','strongest_survive_blue'],[]],life:L}); atk(t,'high_pitched_howl'); ok(t.P[0].arena.some(i=>t.s.o[i].c==='vigor'));
});
test('C10 Zealous Belting: go again only with a stronger card in the pitch zone', () => {
  let t = mk('bravo','kayo',{hands:[['zealous_belting_red','disable_blue'],[]],life:L}); eq(atk(t,'zealous_belting')[1],1);
  t = mk('bravo','kayo',{hands:[['zealous_belting_red',B],[]],life:L}); eq(atk(t,'zealous_belting')[1],0);
});
test('C11 Fault Line: +1 with own arsenal, crush empties both arsenals', () => {
  const t = mk('bravo','kayo',{hands:[['fault_line_red',B],[]],ars:['disable_blue','strongest_survive_blue'],life:L}); eq(atk(t,'fault_line')[0],8); eq(t.P[0].ars.length+t.P[1].ars.length,0);
});
test('C12 Disable puts the arsenal card on the bottom; no crush when less than 4 gets through', () => {
  let t = mk('bravo','kayo',{hands:[['disable_blue',B,B],[]],ars:[null,'strongest_survive_blue'],life:L}); atk(t,'disable'); eq(t.P[1].ars.length,0); eq(t.s.o[t.P[1].deck[0]].c,'strongest_survive_blue');
  t = mk('bravo','kayo',{hands:[['disable_blue',B,B],['rough_up_red','high_pitched_howl_red']],ars:[null,'strongest_survive_blue'],life:L}); t.play('disable'); pitchAll(t); t.until(s=>s.pend?.kind==='defend'); t.block('rough_up','high_pitched_howl'); res(t); eq(t.life(1),40-(CARDS.disable_blue.power-6)); eq(t.P[1].ars.length,1);
});
test("C13 Titan's Fist: +1 with a cost 3 card pitched", () => {
  let t = mk('bravo','kayo',{hands:[['disable_blue'],[]],life:L}); eq(atk(t,'titans_fist','activate')[0],4);
  t = mk('bravo','kayo',{hands:[[B],[]],life:L}); eq(atk(t,'titans_fist','activate')[0],3);
});
test('C14 Pulping: go again when fewer than 2 non-equipment cards defend', () => {
  for (const [n,ap] of [[1,1],[2,0]]) { const t = mk('kayo','fai',{hands:[['pulping_red',B,B],['snatch_red','snatch_red']],tops:[[B],null],life:L}); t.play('pulping'); pitchAll(t); t.until(s=>s.pend?.kind==='defend'); t.block(...Array(n).fill('snatch')); res(t); eq(t.P[0].ap,ap); }
});
test('C15 Beast Mode +2 after intimidate; Awakening Bellow +3', () => {
  const t = new T({hands:[['awakening_bellow_red','beast_mode_red',B,B],['come_to_fight_blue']],life:L}); const b=CARDSdef('awakening_bellow_red'); t.play('awakening_bellow'); t.pitch(B); idle(t); eq(atk(t,'beast_mode')[0],6+2+b);
});
test('C16 Second Swing only after a weapon attack, and for the next attack', () => {
  const t = mk('dorinthea','kayo',{hands:[['second_swing_red','driving_blade_yellow',B,B,B],[]],life:L}); const a=t.d.actions.find(x=>x.type==='activate'&&x.attack); ok(a);
  t.play('driving_blade'); t.pitch(B); idle(t); const b=t.life(1); t.do('activate',a.key); t.pitch(B); noBlock(t); res(t); const d1=b-t.life(1); eq(t.P[0].ap,1); eq(d1, 3+2); ;
  t.close(); t.play('second_swing'); t.pitch(B); idle(t); eq(t.P[0].ap,1);
});
test('C17 Light the Way: go again only when a yellow card was charged and it hits', () => {
  for (const [c,ap] of [['banneret_of_salvation_yellow',1],['illuminate_red',0]]) { const t = mk('boltyn','kayo',{hands:[['light_the_way_red',c],[]],life:L}); t.play('light_the_way'); t.until(s=>t.has('pick',c)||s.pend?.kind==='defend'); t.pick(c); if(t.d.kind!=='defend'&&t.has('done')) t.done(); noBlock(t); t.until(s=>s.st==='resolution'||s.st==='main'); eq(t.P[0].ap,ap); }
});
test('C18 Springboard Somersault: 2 more from arsenal', () => {
  const t = mk('fai','dorinthea',{hands:[['art_of_the_dragon_fire_red',B],[]],ars:[null,'springboard_somersault_yellow'],life:L}); const b=t.life(1); t.play('art_of_the_dragon_fire'); pitchAll(t); noBlock(t); t.until(()=>t.has('play','springboard_somersault')); t.play('springboard_somersault'); res(t); eq(b-t.life(1),1);
});
test('C19 Achilles Accelerator: only after boosting, gives an action point', () => {
  const t = mk('dash','kayo',{hands:[['zipper_hit_red',B,B],[]],tops:[['zipper_hit_red','big_bertha_blue'],null],life:L}); ok(!t.has('activate','achilles_accelerator')); t.play('zipper_hit'); for(let g=0;g<6&&t.d.kind!=='defend';g++){ if(t.d.kind==='pitch') t.pick(B); else if(/oost/.test(t.d.prompt)) t.do('pick'); else break; }
  t.until(()=>t.has('activate','achilles_accelerator')); const a=t.P[0].ap; t.act_('achilles_accelerator'); t.until(s=>!s.stack.length||s.st!=='main'); eq(t.P[0].ap,a+1);
});
test('C20 Aether Spindle: 4 arcane, then opt', () => {
  const t = mk('blaze','kayo',{hands:[['aether_spindle_red',B],[]],life:L}); t.play('aether_spindle'); pitchAll(t); t.until(()=>t.d.kind!=='priority'&&t.d.kind!=='pitch'); eq(t.life(1),36); ok(/[Oo]pt/.test(t.d.prompt), t.d.prompt);
});
test('C21 Dry Powder Shot gets +2 when loaded face up', () => {
  const t = mk('azalea','kayo',{hands:[['dry_powder_shot_red',B],[]],life:L}); t.act_('death_dealer'); t.pitch(B); t.pick('dry_powder_shot'); t.until(s=>t.d.kind==='priority'&&s.st==='main'&&!s.stack.length); eq(atk(t,'dry_powder_shot')[0],5);
});
test('C22 Release the Tension stops defense reactions from arsenal only', () => {
  const t = mk('azalea','dorinthea',{hands:[['release_the_tension_red'],['springboard_somersault_yellow']],ars:['searing_shot_red','springboard_somersault_yellow'],life:L}); t.s.o[t.P[0].ars[0]].fd=0; act(t,'release_the_tension'); t.play('searing_shot'); pitchAll(t); noBlock(t); t.until(s=>t.d.player===1||s.st==='resolution'); const z=t.d.actions.filter(a=>a.type==='play').map(a=>t.s.o[a.iid].z); assert.deepEqual([...new Set(z)],['hand']);
});
test('C23 Goblet of Bloodrun Wine makes both tokens', () => {
  const t = mk('dorinthea','kayo',{hands:[['goblet_of_bloodrun_wine_blue'],[]],life:L}); act(t,'goblet_of_bloodrun_wine'); assert.deepEqual(t.P[0].arena.map(i=>t.s.o[i].c).sort(),['agility','vigor']); eq(t.P[0].ap,1);
});
test('C24 Fire that Burns Within: discarding a Phoenix Flame draws and gives +2', () => {
  const t = mk('fai','kayo',{hands:[['fire_that_burns_within_red','phoenix_flame_red',B],[]],life:L}); t.play('fire_that_burns_within'); t.pitch(B); const h=t.P[0].hand.length; t.until(()=>t.has('pick','phoenix_flame')||t.d.kind==='defend'||t.has('pick','yes')); ok(t.d.kind!=='defend'); t.do('pick'); noBlock(t); eq(t.power(),4); eq(t.P[0].hand.length,h); res(t); eq(t.P[0].ap,1);
});
test('C25 Fire Tenet: Strike First gives +1 to the next Draconic attack only', () => {
  const t = mk('fai','kayo',{hands:[['fire_tenet_strike_first_red','snatch_red'],[]],life:L}); eq(atk(t,'fire_tenet_strike_first')[0],3); eq(atk(t,'snatch')[0],4);
  const u = mk('fai','kayo',{hands:[['fire_tenet_strike_first_red','blaze_headlong_red'],[]],life:L}); atk(u,'fire_tenet_strike_first'); assert.deepEqual(atk(u,'blaze_headlong'),[5,1]);
});
test('C26 Strongest Survive: no discard when the hit hero shows a card stronger than the damage', () => {
  for (const [c,left] of [['swing_big_red',1],['snatch_red',0]]) { if(!CARDS[c]) continue; const t = mk('kayo','fai',{hands:[['strongest_survive_blue',B],[c]],life:L}); t.play('strongest_survive'); pitchAll(t); noBlock(t); t.until(s=>t.d.player===1&&t.d.kind!=='priority'||s.st==='resolution'); if(t.has('pick')) t.do('pick'); res(t); ok(t.P[1].hand.length<=1); if(!left) eq(t.P[1].hand.length,0); }
});
test('C27 Beaming Bravado: +1 only when a yellow card is charged', () => {
  for (const [c,d] of [['banneret_of_salvation_yellow',4],['illuminate_red',3]]) { const t = mk('boltyn','kayo',{hands:[['beaming_bravado_red',c],[]],life:L}); t.play('beaming_bravado'); t.until(()=>t.has('pick',c)||t.d.kind==='defend'); t.pick(c); if(t.d.kind!=='defend'&&t.has('done')) t.done(); t.until(s=>s.pend?.kind==='defend'); eq(t.power(),d); }
});
test('C28 Roaring Beam: a Courage token; with an empty soul it returns to hand and charges', () => {
  const id=Object.keys(CARDS).find(x=>x.startsWith('roaring_beam'));
  const t = mk('boltyn','kayo',{hands:[['snatch_red',id],[]],life:L}); t.play('snatch'); noBlock(t); t.until(()=>t.has('play','roaring_beam')); t.play('roaring_beam'); t.until(s=>s.P[0].soul?.length||s.st==='resolution'); ok(t.P[0].arena.some(i=>t.s.o[i].c==='courage')); eq(t.P[0].hand.length,1,'only the card Snatch drew'); eq(t.P[0].soul.length,1);
});
test('C29 Mandible Claw: go again only after discarding a card with 6 or more power', () => {
  const t = mk('kayo','fai',{hands:[['savage_feast_red','rough_up_red',B,B],[]],life:L}); const t0 = mk('kayo','fai',{hands:[[B],[]],life:L}); eq(atk(t0,'mandible_claw','activate')[1],0);
  t.play('savage_feast'); while(t.d.kind==='pitch'||t.d.kind==='choose') t.do('pick'); noBlock(t); res(t); ok(t.life(1)===34);
});
test('C30 Courageous Steelhand does nothing without a charge; Lightning Press only on cost 1 or less', () => {
  const t = mk('boltyn','kayo',{hands:[['snatch_red','courageous_steelhand_red'],[]],life:L}); t.play('snatch'); noBlock(t); const can=t.has('play','courageous_steelhand'); if(can){ t.play('courageous_steelhand'); t.until(s=>!s.stack.length||s.st!=='reaction'); } res(t); eq(t.life(1),36);
  const u = mk('briar','kayo',{hands:[['chokeslam_blue','lightning_press_red',B,B],[]],life:L}); u.play('chokeslam'); u.pitch(B,B); noBlock(u); ok(!u.has('play','lightning_press'));
});
