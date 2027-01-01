// Bots. None of them is trained. They read only what their player may see.
//   random   any legal action
//   basic    rules of thumb, instant
//   smart    tries every action, plays the next turns out with "basic" on guessed hidden cards, picks the best average
import { CARDS, scr } from './db.js';
import { G } from './core.js';
import { legal, applyInPlace, clone, clone as cloneState } from './index.js';
import { determinize } from './hidden.js';

export const K = { card: 0.5, hit: 1, eq: 1.3, deck: 0.25, hand: 2.6, wpn: 0, ars: 2.5, energy: 0 };
/** What a card in hand is worth to heroes that need several cards for one good turn. Too low and the bot blocks with everything. Found by playing test games. */
/** What one more blocking card costs; low for the heroes whose weapon swings on a small hand. */
const MORE = { dorinthea_ironsong: 0.8, dorinthea_quicksilver_prodigy: 0.8, dorinthea: 0.8 };
const HAND = { dash: 5, boltyn: 4.5 };
const KEEP = { boltyn: 2, dash: 3, fai: 1 }; // extra price for defending with a hand card, for heroes that need cards for their own turn
/** On the opponent's turn these heroes think to the end of their own next turn, so a block is weighed against the attack it costs.
 *  For the other heroes it lost games: the simple bot that plays out the turns doesn't play their turns well enough. */
const FAR = new Set(['rhinar', 'dorinthea_quicksilver_prodigy', 'bravo_flattering_showman', 'kayo', 'azalea', 'dash', 'boltyn']);
let seed = 1;

export const setBotSeed = (n) => { seed = n | 0; };
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pickRandom = (a) => a[Math.floor(rnd() * a.length)];
const best = (a, f) => { let b = null, m = -Infinity; for (const x of a) { const y = f(x) + rnd() * 0.01; if (y > m) { m = y; b = x; } } return b; };

/** How much a card in hand is worth keeping, in points (a card is about 3). */
function keepValue(s, i) {
  const c = CARDS[s.o[i].c];
  if (!c.playable) return c.pitch ? 1 : 0.5;
  let v = c.power !== null ? c.power - 0.9 * (c.cost || 0) + 1 : 3;
  if (c.dr) v = 2.5;
  if (scr(c.id).arc) v = scr(c.id).arc(c) + 1.5 - 0.5 * (c.cost || 0); // damage that can't be blocked
  if (c.kw.Boost) v += 2.2; // it can attack and keep the turn going
  return v + (c.pitch === 1 ? 1 : c.pitch === 3 ? -1 : 0);
}

function basic(s, d) {
  const A = d.actions, o = s.o, g = new G(s), me = s.P[d.player], foe = s.P[1 - d.player];
  if (A.length === 1) return A[0];
  const pass = A.find((a) => a.type === 'pass'), done = A.find((a) => a.type === 'done');
  const l = s.chain.length ? s.chain[s.chain.length - 1] : null;
  switch (d.kind) {
    case 'pitch': {
      const need = d.need - d.have;
      return best(A, (a) => { const p = CARDS[o[a.iid].c].pitch; return -keepValue(s, a.iid) * 1.5 + Math.min(p, need) * 2 - Math.max(0, p - need) * 0.3; });
    }
    case 'defend': {
      const pw = g.atkPower(l.A), have = d.picked.reduce((n, i) => n + g.defense(i), 0), left = pw - have;
      if (left <= 0) return done;
      const picks = A.filter((a) => a.type === 'pick');
      if (!picks.length) return done;
      const lethal = left >= me.life, life = me.life > 10 ? 1 : me.life > 5 ? 1.35 : 2;
      const used = d.picked.filter((i) => o[i].z === 'hand').length;
      const val = (a) => {
        const i = a.iid, c = CARDS[o[i].c], df = Math.min(g.defense(i), left);
        const k = d.k || K, hit = df >= left ? k.hit : 0; // stops the hit
        let cost = o[i].z === 'hand' ? Math.max(1, keepValue(s, i) * k.card) + used * (k.more ?? MORE[s.o[me.hero].c] ?? 2) + (k.keep ?? KEEP[o[me.hero].c] ?? 0) : 0.6 + g.defense(i) * (c.kw.Battleworn || c.kw.Temper ? 0.8 : k.eq);
        if (!df && !scr(o[i].c).onDefend) cost = 99;
        return (df + hit) * life - cost;
      };
      const b = best(picks, val);
      if (lethal) { const x = best(picks, (a) => g.defense(a.iid) * 3 - keepValue(s, a.iid)); return g.defense(x.iid) > 0 ? x : done ; }
      return val(b) > 0 ? b : done;
    }
    case 'arsenal': {
      const p = A.filter((a) => a.iid !== null && a.type === 'pick' && (CARDS[o[a.iid].c].playable || CARDS[o[a.iid].c].has('Mentor')));
      return p.length ? best(p, (a) => keepValue(s, a.iid) + (CARDS[o[a.iid].c].dr ? 2 : 0)) : done;
    }
    case 'priority': return priority(s, d, g, me, foe, l, pass);
    default:
      if (/^Boost/.test(d.prompt)) return boostWanted(s, me, foe, s.pend?.d?.n) ? A[0] : A[1];
      if (/^(Crank|Return a Phoenix|Search your deck|Tap your hero)/.test(d.prompt)) return A[0];
      if (/^Which hero takes the damage/.test(d.prompt)) return A.find((a) => a.iid === foe.hero);
      if (/^Spend how much energy/.test(d.prompt)) { const can = me.hand.filter((i) => scr(o[i].c).arc && g.canPay(d.player, g.cost(d.player, i), i)).map((i) => 'x' + scr(o[i].c).arc(CARDS[o[i].c])); return A.find((a) => can.includes(a.key)) || A[0]; } // most energy first
      if (/^Banish which spell/.test(d.prompt)) return best(A, (a) => (a.iid == null ? 0 : scr(o[a.iid].c).arc(CARDS[o[a.iid].c])));
      if (d.kind === 'yesno') return rnd() < 0.6 ? A[0] : A[1];
      if (/^Charge/.test(d.prompt) && A.some((a) => a.iid != null)) { // one card is enough to switch everything on; yellow is best
        if (/^Charge another/.test(d.prompt)) return done;
        if (me.t.charged && done && rnd() < 0.5) return done;
        return best(A.filter((a) => a.iid != null), (a) => (CARDS[o[a.iid].c].pitch === 2 ? 2 : 0) - keepValue(s, a.iid) * 0.5);
      }
      if (/^(Reveal|Prevent damage from|Several of your effects)/.test(d.prompt)) return A[0];
      if (done && rnd() < 0.35) return done;
      if (/discard/i.test(d.prompt) || /bottom/i.test(d.prompt)) { const p = A.filter((a) => a.iid != null); if (p.length) return best(p, (a) => -keepValue(s, a.iid)); }
      return pickRandom(A);
  }
}
/** Could this player make another attack if this one got go again? */
function followUp(s, me, free = 0) {
  const hand = me.hand.reduce((n, i) => n + (CARDS[s.o[i].c].pitch || 0), me.res + free);
  if (me.wpn.some((i) => s.o[i].c === 'plasma_barrel_shot' && s.o[i].n?.steam && !s.o[i].u?.a0)) return true;
  if (me.wpn.some((i) => { const S = scr(s.o[i].c), a = S.abil && S.abil[0], u = s.o[i].u; return a && a.attack && !CARDS[s.o[i].c].has('Gun') && ((u && u.a0) || 0) < (a.many ? 99 : 1 + ((u && u.extra) || 0)) && hand >= (a.cost || 0); })) return true;
  return [...me.hand, ...me.ars].some((i) => { const c = CARDS[s.o[i].c]; return c.playable && c.action && hand - (s.o[i].z === 'hand' ? c.pitch || 0 : 0) >= (c.cost || 0); });
}
/** Boosting costs a card of the deck, so it has to buy something: another attack, or a waiting bonus. */
function boostWanted(s, me, foe, cost = 0) {
  const p = s.P.indexOf(me);
  if (s.fx.some((f) => f.k === 'nextBoost' && f.p === p)) return true;
  if (me.deck.length <= 6 && foe.life > 8) return false;
  return me.ap <= 1 && followUp(s, me, 1 - cost); // the attack itself still has to be paid
}
/** Is there a spell Blaze can both unlock with energy and pay for? */
function blazeCan(s, g, me, p) {
  const e = g.n(me.hero, 'energy');
  return me.hand.some((i) => { const c = CARDS[s.o[i].c], S = scr(c.id); return S.arc && S.arc(c) <= e && g.canPay(p, g.cost(p, i), i); });
}
function priority(s, d, g, me, foe, l, pass) {
  const o = s.o, acts = d.actions.filter((a) => a !== pass);
  const mine = s.tp === d.player;
  if (s.st === 'reaction' && !s.stack.length) {
    const gap = g.atkPower(l.A) - g.linkDef(l);
    const hand0 = me.hand.reduce((n, i) => n + (CARDS[o[i].c].pitch || 0), me.res);
    const R = acts.filter((a) => a.type === 'play' || a.type === 'activate');
    if (l.A.p === d.player && !g.hasGA(l.A) && followUp(s, me)) { // abilities that let the attack go again, when there is something to follow up with
      const y = R.find((a) => CARDS[o[a.iid]?.c]?.hero && /go again/.test(a.label)); if (y) return y;
    }
    if (l.A.p === d.player) { const x = R.filter((a) => CARDS[o[a.iid].c].ar && a.cost <= me.res + 3); if (x.length && (gap > -3 || foe.life <= gap + 3)) {
        const more = !g.hasGA(l.A) && (followUp(s, me) || (l.A.w && !me.t.dori && o[l.A.i].c === 'dawnblade_resplendent' && me.hand.length > 1 && hand0 >= 1)); // is go again worth anything?
        return best(x, (a) => keepValue(s, a.iid) - a.cost + (/go again/.test(CARDS[o[a.iid].c].text) ? (more ? 6 : -3) : 0));
      }
      return pass; }
    const x = R.filter((a) => CARDS[o[a.iid].c].dr || scr(o[a.iid].c).abil);
    if (gap > 0 && x.length && (gap >= 3 || gap >= me.life)) return best(x, (a) => (CARDS[o[a.iid].c].defense || 2) - a.cost * 0.5);
    return pass;
  }
  if (!mine && !s.stack.length && s.st !== 'reaction') { // spells at instant speed, once blocking is over
    const sp = acts.filter((a) => a.type === 'play' && a.inst && scr(CARDS[o[a.iid].c].id).arc);
    if (sp.length) return best(sp, (a) => scr(o[a.iid].c).arc(CARDS[o[a.iid].c]));
    if (s.st === 'main' || s.st === 'resolution') { const y = acts.find((a) => CARDS[o[a.iid].c].id === 'blaze_firemind' && blazeCan(s, g, me, d.player)) || acts.find((a) => a.type === 'play' && a.inst && a.cost === 0); if (y) return y; }
  }
  if (!mine || s.stack.length) { const x = acts.filter((a) => a.type === 'play' && a.cost === 0 && a.from === 'hand' && /Gain \d\{h\}|Prevent/.test(CARDS[o[a.iid].c].text)); return x.length && rnd() < 0.3 ? x[0] : pass; }
  // own turn: cheap set-up first while there is an attack to use it on, then the biggest attack
  const hand = me.hand.reduce((n, i) => n + (CARDS[o[i].c].pitch || 0), me.res);
  const atk = acts.filter((a) => a.attack || (a.type === 'play' && CARDS[o[a.iid].c].aa));
  const wp = me.wpn.length ? 1 : 0;
  const k = d.k || K, lucky = rnd() < 0.3;
  const attackOf = (i, w = false) => { const n = s.an, A = g.newAttack(d.player, i, w); s.an = n; return A; }; // what-if: leaves the state alone
  const bow = me.wpn.some((i) => CARDS[o[i].c].has('Bow') && !o[i].u?.a0) && me.hand.some((i) => CARDS[o[i].c].has('Arrow')); // an arrow can still be loaded
  const charges = (i) => /charge your (hero's )?soul/.test(CARDS[o[i].c].text || '') && me.hand.some((x) => x !== i);
  const keepsGoing = (i, w = false) => { // would this attack have go again once it is a chain link itself (Draconic links count it)?
    const A = attackOf(i, w); if (s.fx.some((f) => f.k === 'drac' && f.p === d.player)) A.drac = 1;
    s.chain.push({ A, tgt: 1 - d.player, def: [], n: s.chain.length + 1, fh: 0 });
    const was = me.t.charged; if (!w && charges(i)) me.t.charged = (was || 0) + 1; // it will charge as it is played
    try { return g.hasGA(A); } finally { s.chain.pop(); if (was === undefined) delete me.t.charged; else me.t.charged = was; }
  };
  const score = (a) => {
    const c = CARDS[o[a.iid].c], self = a.type === 'play' && a.from === 'hand' ? c.pitch || 0 : 0;
    if (a.type === 'play' && scr(c.id).arc) return scr(c.id).arc(c) + 1.5 - a.cost * 0.5 + (a.inst ? 3 : 0); // direct damage
    const spells = me.hand.filter((i) => scr(o[i].c).arc).length;
    if (a.type === 'play' && c.naa) {
      if (bow && a.from === 'arsenal' && /arrow|Ranger/.test(c.text) && hand - a.cost >= 1) return 20; // play the stored pump, then load
      if (!atk.filter((x) => x !== a).length) return c.kw['Go again'] ? 0.5 : 2;
      if (c.base === 'second_swing' && !me.t.wAtk) return atk.some((x) => x.attack) ? 0.2 : 1; // does nothing before a weapon attack
      const cheapest = Math.min(...atk.filter((x) => x.iid !== a.iid).map((x) => x.cost));
      return hand - self - a.cost >= cheapest ? 20 - a.cost : 1;
    }
    if (a.attack) { const pw = g.atkPower(attackOf(a.iid, true)); return pw <= 0 ? 0.2 : pw + (k.wpn ?? K.wpn) + (keepsGoing(a.iid, true) ? 4 : 0) - a.cost * 0.4; }
    if (c.aa) return g.power(a.iid) + (keepsGoing(a.iid) ? 4 : c.kw.Boost ? 2 : 0) + (!me.t.charged && charges(a.iid) ? 2 : 0) - a.cost * 0.8 + (a.from === 'arsenal' ? 1 : 0);
    if (c.id === 'blaze_firemind') return blazeCan(s, g, me, d.player) ? 12 : 0.2;
    if (c.id === 'crucible_of_aetherweave') return spells && hand >= 3 ? 11 : 0.2;
    if (c.hero && c.id === 'fai') return a.cost === 0 ? 12 : 0.2; // gets cheaper with every Draconic link
    if (c.id === 'plasma_barrel_shot') { // load the gun when the pitch for it isn't needed for an attack
      const costs = atk.filter((x) => !x.attack).map((x) => x.cost);
      return !costs.length ? (hand >= 2 ? 2.5 : 0.2) : hand >= 5 + Math.min(...costs) ? 9.5 : 0.2;
    }
    if (c.has('Bow')) return bow && !me.ars.length ? 15 : 0.2;
    if (c.id === 'azalea') return me.ars.length && !(CARDS[o[me.ars[0]].c].has('Arrow') || (CARDS[o[me.ars[0]].c].naa && bow)) ? 14 : 0.3;
    if (a.type === 'activate' && a.cost && atk.length && hand - a.cost < Math.min(...atk.map((x) => x.cost))) return 0.2; // would leave nothing for the attack
    if (a.type === 'activate') return lucky && wp ? 19 : 0.2;
    return 0.2;
  };
  const b = best(acts.length ? acts : [pass], (a) => (a === pass ? 0.45 : score(a)));
  return b !== pass && score(b) > 0.45 ? b : pass;
}

/** Position value for player p, in points. */
function evaluate(s, p, k = K) {
  if (s.over) return s.winner === p ? 200 : s.winner === 'draw' ? -30 : -200;
  const val = (q) => {
    const P = s.P[q]; let v = P.life + (P.life < 6 ? (P.life - 6) * 0.6 : 0);
    for (const i of P.hand) v += (HAND[s.o[P.hero].c] ?? k.hand ?? K.hand) + 0.1 * Math.min(4, keepValue(s, i));
    for (const i of P.ars) v += CARDS[s.o[i].c].playable ? (k.ars ?? K.ars) : CARDS[s.o[i].c].has('Mentor') ? 1.5 : -1;
    for (const i of P.eq) v += 0.3 + Math.max(0, (CARDS[s.o[i].c].defense || 0) + ((s.o[i].n && s.o[i].n.defense) || 0));
    for (const i of P.wpn) v += 2 * ((s.o[i].n && s.o[i].n.power) || 0);
    if (s.o[P.hero].n?.energy) v += (k.energy ?? K.energy) * Math.min(6, s.o[P.hero].n.energy);
    v += P.deck.length * (k.deck ?? K.deck) + P.arena.length * 0.8 + P.soul.length * 0.7;
    return v;
  };
  return val(p) - val(1 - p);
}
function playout(s, p, turns, kn) {
  const stop = s.turn + turns; let k = 0;
  while (!s.over && s.turn < stop && k++ < 400) { const d = legal(s); d.k = kn; applyInPlace(s, basic(s, d)); }
  return evaluate(s, p, kn);
}
function smart(s, d, { playouts = 24, turns = 0, far = FAR.has(s.o[s.P[d.player].hero].c) } = {}) {
  turns ||= s.tp !== d.player && far ? 2 : 1;
  let A = d.actions;
  if (A.length === 1) return A[0];
  if (d.kind === 'pitch' || d.kind === 'order') return basic(s, d);
  const prior = basic(s, d).id; // rules of thumb break near-ties
  // identical cards give identical choices
  const key = new Set(); A = A.filter((a) => { const k = a.iid == null ? a.id : `${a.type}${s.o[a.iid].c}${a.ability ?? ''}${s.o[a.iid].z}${JSON.stringify(s.o[a.iid].n || 0)}`; if (key.has(k)) return false; key.add(k); return true; });
  if (A.length === 1) return A[0];
  const sum = A.map(() => 0), n = A.map(() => 0), lean = A.map((a) => (a.id === prior ? 0.5 : 0)); let alive = A.map((_, i) => i);
  // sequential halving: spend more playouts on the promising actions
  const rounds = Math.max(1, Math.ceil(Math.log2(A.length))), per = Math.max(2, Math.ceil(playouts / rounds));
  for (let r = 0; r < rounds && alive.length > 1; r++) {
    for (let k = 0; k < per * (r + 1); k++) {
      const world = globalThis.CHEAT ? cloneState(s) : determinize(s, d.player, (rnd() * 2 ** 31) | 0); if (globalThis.CHEAT) world.rs = (rnd() * 2 ** 31) | 0; // same guess for every action
      for (const i of alive) { const t = clone(world); try { applyInPlace(t, A[i]); sum[i] += playout(t, d.player, turns, d.k); } catch (e) { if (globalThis.BOTERR) globalThis.BOTERR(e); sum[i] -= 50; } n[i]++; }
    }
    alive.sort((a, b) => sum[b] / n[b] + lean[b] - sum[a] / n[a] - lean[a]); alive = alive.slice(0, Math.ceil(alive.length / 2));
  }
  return A[alive[0]];
}

export function choose(s, player = null, { level = 'basic', ...opt } = {}) {
  const d = legal(s); if (opt.k) d.k = opt.k;
  if (level === 'random') return pickRandom(d.actions);
  return level === 'smart' ? smart(s, d, opt) : basic(s, d);
}
