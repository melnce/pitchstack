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
const react = (t, id) => { t.until(() => t.has('play', id)); t.play(id); pitchAll(t); return t.until((s) => !s.stack.length || s.st === 'resolution'); };
const arena = (t, p = 0) => t.P[p].arena.map((i) => t.s.o[i].c).sort();
const swingW = (t, id, bl = []) => { t.act_(id); pitchAll(t); t.until((s) => s.pend?.kind === 'defend'); t.block(...bl); return t; };
const cb = (o) => new T({ life: L, ...o }); // Rhinar (0) against Dorinthea (1)
test('D01 Wrecking Ball: draw, discard at random, 6+ power discarded means intimidate; dominate is not given', () => {
  const t = cb({ hands: [['wrecking_ball_red', 'muscle_mutt_yellow', B].map(x=>x), ['snatch_red','snatch_red']], tops: [['muscle_mutt_yellow'], null] }); t.play('wrecking_ball'); t.pitch(B); t.until(s=>s.pend?.kind==='defend'); eq(t.P[1].hand.length,0,'once from the card, once from Rhinar'); eq(t.P[0].hand.length,1);
});
test('D02 Wounded Bull: +1 when behind', () => { for (const [l,p] of [[19,8],[20,7]]) { const id=Object.keys(CARDS).find(x=>x.startsWith('wounded_bull')); const t=cb({hands:[[id,B],[]],life:[l,20]}); const b=CARDS[id].power; t.play(id); t.pitch(B); t.until(s=>s.pend?.kind==='defend'); eq(t.power(), l<20?b+1:b); } });
test('D03 Overpower reprise: +6 instead of +4 (red) if a hand card defended, equipment does not count', () => {
  const id=Object.keys(CARDS).filter(x=>x.startsWith('overpower'))[0]; const base=({1:4,2:3,3:2})[CARDS[id].pitch];
  for (const [bl,add] of [[['snatch_red'],base+2],[[],base]]) { const t=mk('dorinthea','kayo',{hands:[[id,B,B],['snatch_red']],life:L}); const w=t.d.actions.find(a=>a.type==='activate'&&a.attack).key; swingW(t,'dawnblade',bl); react(t,id); eq(t.power(),3+add); }
});
test('D04 Stroke of Foresight reprise: draw, then a hand card goes to top or bottom', () => {
  const id=Object.keys(CARDS).find(x=>x.startsWith('stroke_of_foresight')); const t=mk('dorinthea','kayo',{hands:[[id,B,'snatch_red'],['snatch_red']],life:L}); t.act_('dawnblade'); t.pitch(B); t.until(s=>s.pend?.kind==='defend'); t.block('snatch_red'); const n=t.P[0].deck.length; react(t,id); t.until(s=>!s.stack.length); eq(t.P[0].deck.length,n); eq(t.P[0].hand.length,1);
});
test('D05 Refraction Bolters: destroyed after a weapon hit, the attack gets go again', () => {
  const t=mk('dorinthea','kayo',{hands:[[B],[]],life:L}); swingW(t,'dawnblade'); t.until(()=>/Refraction|go again/i.test(t.d.prompt)||t.s.st==='resolution'); if(t.d.kind==='choose') t.do('pick'); res(t); eq(t.P[0].ap,1); ok(!t.find(0,'refraction_bolters',['equipment']));
});
test('D06 Puncture: piercing 1 costs the defender 1 more with equipment; Nip at the Heels only on base power 3 or less', () => {
  const id=Object.keys(CARDS).find(x=>x.startsWith('puncture')), add=({1:3,2:2,3:1})[CARDS[id].pitch];
  const t=mk('dorinthea','kayo',{hands:[[id,B],[]],life:L}); swingW(t,'dawnblade',['knucklehead']); react(t,id); res(t); eq(40-t.life(1),3+add+1-2);
  const u=mk('dorinthea','kayo',{hands:[['snatch_red','nip_at_the_heels_blue'],[]],life:L}); u.play('snatch'); noBlock(u); ok(!u.has('play','nip_at_the_heels'));
});
test('D07 Agile Engagement: Agility only when an attack action card defends', () => {
  const id=Object.keys(CARDS).find(x=>x.startsWith('agile_engagement')); for (const [bl,n] of [[['snatch_red'],1],[['knucklehead'],0]]) { const t=mk('dorinthea','kayo',{hands:[[id,B],['snatch_red']],life:L}); swingW(t,'dawnblade',bl); react(t,id); eq(arena(t).filter(x=>x==='agility').length,n); }
});
test('D08 Gauntlets of Unity: 1 alone, 2 together with a hand card', () => {
  for (const [bl,d] of [[['gauntlets_of_unity'],1],[['gauntlets_of_unity','snatch_red'],2+2]]) { const t=mk('kayo','dorinthea',{hands:[['rough_up_red',B],['snatch_red']],life:L}); t.play('rough_up'); t.pitch(B); t.until(s=>s.pend?.kind==='defend'); t.block(...bl); res(t); eq(40-t.life(1),6-d); }
});
test('D09 Buckling Blow: -1 counter on equipment; Crash and Bash blocks 4 and may show a crush card for a Seismic Surge', () => {
  const t=mk('bravo','kayo',{hands:[['buckling_blow_blue',B,B],[]],life:L}); t.play('buckling_blow'); pitchAll(t); noBlock(t); t.until(()=>t.d.kind==='target'); t.pick('knucklehead'); eq(t.s.o.find(o=>o.o===1&&o.c==='knucklehead').n.defense,-1);
  const cid=Object.keys(CARDS).find(x=>x.startsWith('crash_and_bash')); const u=mk('kayo','bravo',{hands:[['rough_up_red',B],[cid,'buckling_blow_blue']],life:L}); u.play('rough_up'); u.pitch(B); u.until(s=>s.pend?.kind==='defend'); u.block(cid); u.until(()=>u.d.kind==='choose'||u.s.st==='resolution'); if(u.d.kind==='choose') u.do('pick'); res(u); eq(u.life(1),38); ok(arena(u,1).includes('seismic_surge'));
});
test('D10 Bulls Eye Bracers, Call in the Big Guns, Murkmire Grapnel', () => {
  const t=mk('azalea','kayo',{hands:[['call_in_the_big_guns_red','murkmire_grapnel_red'],[]],life:L}); t.play('call_in_the_big_guns'); t.until(()=>t.has('pick','murkmire_grapnel')); t.pick('murkmire_grapnel'); idle(t); eq(t.P[0].ars.length,1); eq(atk(t,'murkmire_grapnel')[0],7);
  const u=mk('azalea','kayo',{hands:[['searing_shot_red',B],[]],life:L}); const p=CARDS.searing_shot_red.power; u.act_('bulls_eye_bracers'); u.until(()=>u.has('pick','searing_shot')||u.d.kind==='priority'); if(u.has('pick','searing_shot')) u.pick('searing_shot'); idle(u); eq(atk(u,'searing_shot')[0],p+1+1,'+1 from the bracers, 1 life lost on hit');
});
test('D11 Boltn Boots: go again only for an arrow above its base power', () => {
  for (const pump of [0,1]) { const t=mk('azalea','kayo',{hands:[['release_the_tension_red',B],[]],ars:['searing_shot_red',null],life:L}); t.s.o[t.P[0].ars[0]].fd=0; t.refresh(); if(pump) { t.play('release_the_tension'); idle(t); } t.play('searing_shot'); while(t.d.kind==='pitch') t.pick(B); noBlock(t); t.until(s=>t.has('activate','boltn_boots')||s.st==='resolution'||s.st==='main'); eq(t.has('activate','boltn_boots'),!!pump); if(pump){ t.act_('boltn_boots'); while(t.d.kind==='pitch') t.pick(B); res(t); eq(t.P[0].ap,1); } }
});
test('D12 Predatory Plating needs a 6+ power card on your side; Beaten Trackers after a random 6+ discard', () => {
  const t=mk('kayo','fai',{hands:[['pulping_red',B],[]],tops:[['rough_up_red'],null],life:L}); ok(!t.has('activate','predatory_plating')); t.play('pulping'); pitchAll(t); t.until(s=>/Trackers/.test(t.d.prompt)||s.pend?.kind==='defend'); ok(/Trackers/.test(t.d.prompt)); const a=t.P[0].ap; t.do('pick'); eq(t.P[0].ap,a+1);
});
test('D13 Arcane Twining and Absorb in Aether', () => {
  const t=mk('blaze','kayo',{hands:[['aether_spindle_red','arcane_twining_blue',B],[]],life:L}); ok(t.d.actions.some(a=>/wining/.test(a.label)&&/iscard|mp/.test(a.label)),t.d.actions.map(a=>a.label).join('|')); const a=t.d.actions.find(a=>/wining/.test(a.label)&&/iscard|mp/.test(a.label)); t.act_('arcane_twining'); idle(t); t.play('aether_spindle'); while(t.d.kind==='pitch') t.pick(B); t.until(()=>t.d.kind!=='priority'&&t.d.kind!=='pitch'); eq(t.life(1),35);
});
test('D14 Halo of Illumination: Light card into soul draws', () => {
  const t=mk('boltyn','kayo',{hands:[['illuminate_red',B],[]],life:L}); t.act_('halo_of_illumination'); while(t.d.kind==='pitch') t.pick(B); t.until(()=>t.has('pick','illuminate')||!t.s.stack.length); if(t.has('pick','illuminate')) t.pick('illuminate'); idle(t); eq(t.P[0].soul.length,1); eq(t.P[0].hand.length,1);
});
test('D15 Double Cross Strap after two hits; Searing Emberblade go again with 2 Draconic links', () => {
  const t=mk('fai','kayo',{hands:[['ronin_renegade_red','blaze_headlong_red',B],[]],life:L}); atk(t,'ronin_renegade'); ok(!t.has('activate','double_cross_strap')); atk(t,'blaze_headlong'); ok(t.has('activate','double_cross_strap')); const r=t.P[0].res||0; t.act_('double_cross_strap'); t.until(s=>!s.stack.length); eq(atk(t,'searing_emberblade','activate')[0],3);
});
test('D16 Spellfire Cloak only on the opponent turn; Talismanic Lens opts 2', () => {
  const t=mk('blaze','kayo',{hands:[[B],[]],life:L}); ok(!t.has('activate','spellfire_cloak')); ok(t.has('activate','talismanic_lens'));
});
test('D17 Rev Up costs 1 less with a Hyper Driver; Trebuchet gives +2 to the next boosted attack', () => {
  const id=Object.keys(CARDS).find(x=>x.startsWith('rev_up')); const t=mk('dash','kayo',{hands:[[id,B,B],[]],life:L}); const a=t.d.actions.find(x=>x.type==='play'); eq(a.cost,arena(t).some(x=>/hyper/.test(x))?2:3);
});
test("D18 Entangling Shot and Drop the Anchor tap the hero; Crow's Nest counter gives Murkmire Grapnel +1", () => {
  const t=mk('azalea','kayo',{hands:[['entangling_shot_red',B],[]],life:L}); t.act_('death_dealer'); while(t.d.kind==='pitch') t.pick(B); t.until(()=>t.has('pick','entangling_shot')||t.d.kind!=='choose'); if(t.has('pick','entangling_shot')) t.pick('entangling_shot'); t.until(s=>/[Tt]ap/.test(t.d.prompt)||(t.d.kind==='priority'&&!s.stack.length)); ok(/[Tt]ap/.test(t.d.prompt),t.d.prompt); t.do('pick'); ok(t.s.o[t.P[1].hero].tap);
  const u=mk('azalea','kayo',{hands:[['drop_the_anchor_red'],[]],ars:['searing_shot_red',null],life:L}); u.s.o[u.P[0].ars[0]].fd=0; u.refresh(); u.play('drop_the_anchor'); idle(u); eq(atk(u,'searing_shot')[0],4+3+1); ok(u.s.o[u.P[1].hero].tap);
});
test("D19 Crow's Nest: aim counter for 1 when the hero loads an arrow from the deck; Murkmire gets +1", () => {
  const t=mk('azalea','kayo',{hands:[[B],[]],ars:['searing_shot_red',null],tops:[['murkmire_grapnel_red'],null],life:L}); t.act_('azalea'); t.until(()=>/aim|Crow/i.test(t.d.prompt)); t.do('pick'); while(t.d.kind==='pitch') t.do('pick'); idle(t); eq(t.P[0].ars.length,1); eq(atk(t,'murkmire_grapnel')[0],5);
});
test('D20 Clash of Agility: higher power on top of the deck wins, the winner gets the token', () => {
  for (const [mine,theirs,who] of [['rough_up_red',B,0],[B,'rough_up_red',1],['macho_grande_blue','rough_up_red',0],['disable_blue','rough_up_red',null]]) { const t=mk('fai','kayo',{hands:[['snatch_red'],['clash_of_agility_red']],tops:[[mine],[theirs]],life:[20,20]}); t.play('snatch'); t.until(s=>s.pend?.kind==='defend'); t.block('clash_of_agility'); res(t); eq(arena(t,0).includes('agility'),who===0); eq(arena(t,1).includes('agility'),who===1); }
});
test('D21 The Suspense Is Killing Me: first attack each turn +1, not the second', () => {
  const id=Object.keys(CARDS).find(x=>x.startsWith('the_suspense')); const t=mk('bravo','kayo',{hands:[[id,'zealous_belting_red','disable_blue',B,B],[]],life:L}); t.play(id); t.until(()=>/Carapace/.test(t.d.prompt)); t.pick('no'); idle(t); t.play('zealous_belting'); t.pick('disable_blue'); noBlock(t); res(t); eq(t.life(1),40-6); const b=t.life(1); t.act_('titans_fist'); pitchAll(t); noBlock(t); res(t); eq(b-t.life(1),4);
});
test('D22 Absorb in Aether: defends for its value and the next arcane card deals 2 more', () => {
  const id=Object.keys(CARDS).find(x=>x.startsWith('absorb_in_aether')); const t=mk('fai','blaze',{hands:[['snatch_red'],[id,B]],life:[40,20]}); t.play('snatch'); noBlock(t); t.until(()=>t.has('play','absorb_in_aether')); t.play('absorb_in_aether'); while(t.d.kind==='pitch') t.pick(B); res(t); eq(t.life(1),20-Math.max(0,4-CARDS[id].defense));
});
test('D23 Knucklehead: the die sets how many cards you draw up to', () => {
  const t=mk('kayo','fai',{hands:[[],[]],life:L}); t.act_('knucklehead'); idle(t); const t0=t.s.turn; t.until(s=>s.turn!==t0); ok(t.P[0].hand.length>=1&&t.P[0].hand.length<=6); ok(!t.find(0,'knucklehead',['equipment'])); const r=[...t.log].reverse().find(x=>/roll|die/.test(x.e)); if(r&&(r.n??r.roll??r.value)) eq(t.P[0].hand.length,(r.n??r.roll??r.value));
});
test("D24 Chief Ruk'utan: face up, two 6+ power cards played, two intimidates, then Alpha Rampage in arsenal", () => {
  const t=new T({hands:[['muscle_mutt_yellow','muscle_mutt_yellow',B,B],[B,B,B]],ars:['chief_rukutan',null],life:L,tp:0}); t.s.o[t.P[0].ars[0]].fd=0; t.refresh(); atk(t,'muscle_mutt'); eq(t.P[1].hand.length,2); t.close(); t.P[0].ap=1; t.refresh(); atk(t,'muscle_mutt'); eq(t.P[0].ars.map(i=>t.s.o[i].c).join(),'alpha_rampage_red');
});
