// Public API. See engine-interface.md.
import { CARDS, scr } from './db.js';
import './cards/classic.js';
import './cards/silver.js';
import './cards/silver2.js';
import { G, clone, cloneState, phaseOf, stepOf } from './core.js';
import { DECKS } from './decks.js';
import * as bot from './bot.js';
export { CARDS, DECKS, cloneState as clone, bot };

export function newGame({ seed = 1, decks, first = null, autoPass = true, maxTurns = 200 } = {}) {
  const s = {
    v: 1, seed, rs: (seed * 2654435761) | 0, turn: 0, tp: 0, st: 'start', prio: 0, passes: 0, over: false, winner: null,
    o: [], P: [], stack: [], chain: [], q: null, tasks: [], trig: [], fx: [], pend: null, lid: 1, an: 1, auto: autoPass, maxTurns, init: null,
  };
  const g = new G(s);
  decks.forEach((dk, p) => {
    const D = typeof dk === 'string' ? DECKS[dk] : dk;
    if (!D) throw new Error('unknown deck ' + dk);
    const c = CARDS[D.hero];
    const P = { hero: null, life: c.life, max: c.life, ap: 0, res: 0, hand: [], deck: [], ars: [], pitch: [], gy: [], ban: [], soul: [], arena: [], wpn: [], eq: [], t: {}, bc: 0, mark: 0, deckName: D.name };
    s.P.push(P);
    P.hero = g.make(D.hero, p, 'hero');
    for (const w of D.weapons) P.wpn.push(g.make(w, p, 'weapon'));
    for (const x of D.graveyard || []) P.gy.push(g.make(x, p, 'graveyard')); // cards a hero starts with outside the deck
    for (const x of D.arena || []) { const i = g.make(x, p, 'arena'); P.arena.push(i); if (scr(x).enters) scr(x).enters(g, g.o(i)); }
    for (const e of D.equipment) P.eq.push(g.make(e, p, 'equipment'));
    const L = []; for (const [id, n] of D.cards) { if (!CARDS[id]) throw new Error('unknown card ' + id); for (let k = 0; k < n; k++) L.push(id); }
    g.shuffle(L); // iids must not reveal the card, so shuffle names before making instances
    for (const id of L) P.deck.push(g.make(id, p, 'deck'));
  });
  const coin = g.rnd(2);
  s.tp = first ?? coin;
  g.e('gameStart', { first: s.tp, heroes: decks.map((_, p) => s.o[s.P[p].hero].c) });
  for (const p of [s.tp, 1 - s.tp]) { g.shuffle(s.P[p].deck); g.draw(p, g.intellect(p)); }
  g.goto('start'); g.run();
  s.init = g.ev;  // events of the opening, for the table
  return s;
}
/** Events from the opening hands and first start phase. */
export const openingEvents = (s) => s.init || [];

export function legal(s) {
  const q = s.pend;
  if (!q) return { player: null, kind: null, actions: [], picked: [] };
  const base = { player: q.p, kind: q.kind, prompt: q.prompt, source: q.src ?? null, picked: q.pk ? q.pk.slice() : [], min: q.min ?? 1, max: q.max ?? 1, cancelable: q.kind === 'pitch' || !!q.undo };
  if (q.kind === 'priority') return { ...base, actions: q.acts };
  if (q.kind === 'pitch') { base.need = q.need; base.have = q.have; }
  const opts = q.kind === 'defend' ? new G(s).defendOptions(q.pk) : q.opts.filter((x) => !q.pk.includes(x));
  const name = (x) => (typeof x === 'number' ? CARDS[s.o[x].c].name : x);
  const verb = { pitch: (x) => `Pitch ${name(x)} (${CARDS[s.o[x].c].pitch})`, defend: (x) => `Defend with ${name(x)} (${new G(s).defense(x)})`, arsenal: (x) => `Arsenal ${name(x)}` }[q.kind];
  const actions = [];
  if (!q.pk.length || q.pk.length < q.max) for (const x of opts) actions.push({ id: `pick:${x}`, type: 'pick', iid: typeof x === 'number' ? x : null, key: x, ...(q.cards ? { card: q.cards[x] } : {}), label: (q.lab && q.lab[x]) || (verb ? verb(x) : name(x)) });
  if (q.pk.length >= q.min && (q.kind === 'defend' || q.min < q.max || q.min === 0)) actions.push({ id: 'done', type: 'done', label: q.kind === 'defend' ? (q.pk.length ? 'Confirm blocks' : 'No block') : q.kind === 'arsenal' ? 'Keep nothing' : q.pk.length ? 'Done' : 'None' });
  return { ...base, actions };
}

/** Apply in place; returns the events. Fast path for bots and simulations. */
export function applyInPlace(s, a) {
  const q = s.pend;
  if (!q) throw new Error('game is over or nothing to decide');
  s.init = null;
  const id = typeof a === 'string' ? a : a.id;
  const g = new G(s);
  if (a && a.type === 'set') {
    if (q.kind === 'priority' || q.kind === 'pitch') throw new Error('set is only for multi-pick decisions');
    for (const i of a.iids) { pick(g, String(i)); if (!s.pend || s.pend !== q) break; }
    if (s.pend === q) done(g);
  } else if (q.kind === 'priority') {
    const x = q.acts.find((y) => y.id === id);
    if (!x) throw new Error(`illegal action ${id}; legal: ${q.acts.map((y) => y.id).join(' ')}`);
    s.pend = null;
    if (x.type === 'pass') { g.e('pass', { player: q.p }); g.pass(); } else if (x.type === 'play') g.play(q.p, x.iid, x.from, x.half, x.inst); else g.activate(q.p, x.iid, x.ability);
  } else if (id === 'done') done(g);
  else if (id.startsWith('pick:')) pick(g, id.slice(5));
  else throw new Error('illegal action ' + id);
  g.run();
  return g.ev;
}
function pick(g, key) {
  const s = g.s, q = s.pend;
  const opts = q.kind === 'defend' ? g.defendOptions(q.pk) : q.opts;
  const x = opts.find((y) => String(y) === key);
  if (x === undefined || q.pk.includes(x)) throw new Error(`illegal pick ${key}`);
  if (q.kind === 'pitch') { s.pend = null; g.pitchCard(q.p, x); g.task(q.task); return; }
  q.pk.push(x);
  if (q.kind !== 'defend' && q.pk.length >= q.max) finishPick(g);
}
function done(g) {
  const q = g.s.pend;
  if (q.kind === 'pitch' || q.pk.length < q.min) throw new Error(`pick at least ${q.min}`);
  finishPick(g);
}
function finishPick(g) { const q = g.s.pend; g.s.pend = null; g.task({ t: 'call', i: q.src, c: q.c, f: q.f, picks: q.pk, d: q.d }); }

/** Pure version: s is untouched. */
export function apply(s, a) { const t = cloneState(s); const events = applyInPlace(t, a); return { state: t, events }; }

// ---------- what a player may see ----------
function seen(s, i, me) {
  if (me === 'all') return true;
  const o = s.o[i];
  if (o.z === 'deck') return false;
  if (o.z === 'hand') return o.o === me;
  if (o.z === 'arsenal' || o.z === 'banished') return !o.fd || o.o === me;
  return true;
}
function cardView(g, i, me) {
  const o = g.o(i), c = CARDS[o.c];
  if (!seen(g.s, i, me)) return { iid: i, hidden: true, owner: o.o, zone: o.z };
  const used = !!(o.u && scr(o.c).abil && scr(o.c).abil.some((a, k) => (a.attack || a.once) && !a.many && (o.u['a' + k] || 0) >= 1 + (o.u.extra || 0)));
  return { iid: i, id: o.c, name: c.name, owner: o.o, controller: o.p, pitch: c.pitch, cost: c.cost, power: c.power === null ? null : g.power(i), defense: g.defense(i), basePower: c.power, baseDefense: c.defense, counters: { ...(o.n || {}) }, tapped: !!o.tap, faceUp: !o.fd, used, types: c.types, zone: o.z };
}
export function view(s, me = null) {
  const g = new G(s), cv = (i) => cardView(g, i, me);
  const A = (a) => ({ attacker: a.p, target: { player: a.tgt, iid: s.P[a.tgt].hero }, weapon: !!a.w, power: g.atkPower(a), goAgain: g.hasGA(a), dominate: g.hasDom(a), overpower: g.hasOverpower(a) });
  return {
    turn: s.turn, turnPlayer: s.tp, phase: phaseOf(s), step: stepOf(s), decider: s.pend ? s.pend.p : null, over: s.over, winner: s.winner,
    players: s.P.map((P, p) => {
      const eq = {}; for (const i of P.eq) eq[CARDS[s.o[i].c].slot] = cv(i);
      const known = me === 'all';
      return {
        index: p, heroId: s.o[P.hero].c, heroIid: P.hero, name: CARDS[s.o[P.hero].c].name, deckName: P.deckName, life: P.life, maxLife: P.max, marked: !!P.mark, intellect: g.intellect(p), actionPoints: P.ap, resources: P.res,
        hero: cv(P.hero), hand: P.hand.map(cv), handCount: P.hand.length, deckCount: P.deck.length, deck: known ? P.deck.map(cv) : undefined,
        arsenal: P.ars.map(cv), pitch: P.pitch.map(cv), graveyard: P.gy.map(cv), banished: P.ban.map(cv), soul: P.soul.map(cv),
        equipment: { head: null, chest: null, arms: null, legs: null, 'off-hand': null, quiver: null, ...eq }, weapons: P.wpn.map(cv), arena: P.arena.map(cv),
      };
    }),
    stack: s.stack.map((l) => ({ lid: l.id, kind: l.A ? 'attack' : l.k, iid: l.i, cardId: s.o[l.i].c, player: l.p, label: CARDS[s.o[l.i].c].name + (l.k === 'ability' && !l.A ? ': ' + (scr(s.o[l.i].c).abil[l.a].label || '') : ''), target: l.A ? { player: l.A.tgt, iid: s.P[l.A.tgt].hero } : null, attack: l.A ? A(l.A) : null })),
    chain: s.chain.map((l) => ({ ...A(l.A), card: cv(l.A.i), power: l.pw ?? g.atkPower(l.A), defense: l.df ?? g.linkDef(l), defenders: l.def.map(cv), damage: l.dmg, hit: l.hit, resolved: !!l.res, keywords: [g.hasGA(l.A) && 'Go again', g.hasDom(l.A) && 'Dominate', g.hasOverpower(l.A) && 'Overpower'].filter(Boolean) })),
    incoming: s.q ? { ...A(s.q), iid: s.q.i } : null,
    effects: s.fx.filter((f) => f.label || f.src).map((f) => ({ player: f.p, label: (f.label || CARDS[f.src]?.name) + (f.pow ? ` ${f.pow > 0 ? '+' : ''}${f.pow}` : '') + (f.ga ? ' go again' : '') + (f.dom ? ' dominate' : ''), source: f.src, until: f.until })),
  };
}
const PRIVATE = { draw: 1, arsenal: 1, return: 1, banish: 1, intimidate: 1, look: 1 };
/** Strip what `me` may not see. Deck-bottom ordering is hidden from everyone but its owner. */
export function eventsFor(events, me) {
  return events.map((e) => {
    if (me === 'all' || !PRIVATE[e.e] || e.player === me) return e;
    if ((e.e === 'arsenal' && e.faceUp) || (e.e === 'banish' && !e.faceDown)) return e;
    const { id, ...r } = e; return r;
  });
}

export { determinize } from './hidden.js';
