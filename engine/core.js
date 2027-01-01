// Flesh and Blood rules core. All game state is plain JSON; behaviour lives in G (engine) and SCR (card scripts).
// References like [7.5.2] are to the official Comprehensive Rules.
import { CARDS, SCR, scr } from './db.js';

export const other = (p) => 1 - p;

/** Fast deep copy for the plain-JSON state. */
export function clone(x) {
  if (x === null || typeof x !== 'object') return x;
  if (Array.isArray(x)) {
    const n = x.length, a = new Array(n);
    for (let i = 0; i < n; i++) { const y = x[i]; a[i] = y !== null && typeof y === 'object' ? clone(y) : y; }
    return a;
  }
  const o = {};
  for (const k in x) { const y = x[k]; o[k] = y !== null && typeof y === 'object' ? clone(y) : y; }
  return o;
}

const copyObj = (x) => { // card instances: fixed fields first, rare ones only when present
  const q = { i: x.i, c: x.c, o: x.o, p: x.p, z: x.z, fd: x.fd, kb: x.kb, df: x.df, fh: x.fh, tap: x.tap, brk: x.brk, n: undefined, m: undefined, u: undefined, pl: x.pl, less: x.less, inst: x.inst };
  if (x.n) q.n = { ...x.n };
  if (x.m) q.m = clone(x.m);
  if (x.u) q.u = { ...x.u };
  return q;
};
const copyP = (P) => ({ hero: P.hero, life: P.life, max: P.max, ap: P.ap, res: P.res, hand: P.hand.slice(), deck: P.deck.slice(), ars: P.ars.slice(), pitch: P.pitch.slice(), gy: P.gy.slice(), ban: P.ban.slice(), soul: P.soul.slice(), arena: P.arena.slice(), wpn: P.wpn.slice(), eq: P.eq.slice(), t: clone(P.t), bc: P.bc, mark: P.mark, deckName: P.deckName });
/** Copy of a whole game state; several times faster than clone(). */
export function cloneState(s) {
  const n = s.o.length, o = new Array(n);
  for (let i = 0; i < n; i++) o[i] = copyObj(s.o[i]);
  return { ...s, o, P: [copyP(s.P[0]), copyP(s.P[1])], stack: clone(s.stack), chain: clone(s.chain), q: clone(s.q), tasks: clone(s.tasks), trig: clone(s.trig), fx: clone(s.fx), pend: clone(s.pend), init: null };
}

// Which attacks a "your next ... attack" effect applies to. A = attack record, c = card data of its source.
export const MATCH = {
  any: () => true,
  weapon: (A) => A.w,
  sword: (A, c) => c.has('Sword'),
  swordDagger: (A, c) => c.has('Sword') || c.has('Dagger'),
  dawnblade: (A, c) => A.w && c.name.startsWith('Dawnblade'),
  brute: (A, c) => c.has('Brute'),
  bruteAA: (A, c) => !A.w && c.has('Brute'),
  bruteWarrior: (A, c) => c.has('Brute') || c.has('Warrior'),
  aa: (A) => !A.w,
  aaCost1: (A, c) => !A.w && c.cost <= 1,
  aaArs: (A) => !A.w && A.from === 'arsenal',
  arrow: (A, c) => c.has('Arrow'),
  rangerAA: (A, c) => !A.w && c.has('Ranger'),
  low: (A, c) => c.power !== null && c.power <= 3,
  draconic: (A) => A.drac,
  draconicNinjaAA: (A, c) => !A.w && (A.drac || c.has('Ninja')),
  tiger: (A, c) => c.base === 'crouching_tiger',
  lightEle: (A, c) => c.has('Lightning') || c.has('Elemental'),
  lightEleAA: (A, c) => !A.w && (c.has('Lightning') || c.has('Elemental')),
};

const NOPRIO = new Set(['start', 'begin', 'end', 'endArsenal', 'endPitch', 'endDraw', 'close', 'defend', 'damage!']);
// Priority states and the step name shown outside.
const STEP = { main: null, layer: 'layer', attack: 'attack', defend: 'defend', defended: 'defend', reaction: 'reaction', 'damage!': 'damage', damage: 'damage', resolution: 'resolution', close: 'close' };
const PHASE = { start: 'start', begin: 'action', end: 'end', endArsenal: 'end', endPitch: 'end', endDraw: 'end' };
export const phaseOf = (s) => PHASE[s.st] || 'action';
export const stepOf = (s) => STEP[s.st] ?? null;

export class G {
  constructor(s, ev = []) { this.s = s; this.ev = ev; this.buf = []; }

  // ---------- small helpers ----------
  e(e, d) { this.ev.push({ e, ...d }); }
  o(i) { return this.s.o[i]; }
  c(i) { return CARDS[this.s.o[i].c]; }
  P(p) { return this.s.P[p]; }
  rnd(n) { // mulberry32, state in s.rs
    let a = (this.s.rs = (this.s.rs + 0x6d2b79f5) | 0);
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
  }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = this.rnd(i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  task(t) { this.buf.push(t); }
  link() { return this.s.chain[this.s.chain.length - 1]; }
  get turnP() { return this.P(this.s.tp); }
  isTurn(p) { return this.s.tp === p; }

  make(c, owner, zone) {
    const i = this.s.o.length;
    this.s.o.push({ i, c, o: owner, p: owner, z: zone });
    return i;
  }

  // ---------- zones ----------
  arr(p, z) {
    const P = this.P(p);
    return { hand: P.hand, deck: P.deck, arsenal: P.ars, pitch: P.pitch, graveyard: P.gy, banished: P.ban, soul: P.soul, arena: P.arena, weapon: P.wpn, equipment: P.eq }[z];
  }
  leave(i) {
    const o = this.o(i), c = CARDS[o.c];
    if (c.equipment || (c.weapon && !o.cardlike)) { const P = this.P(o.p); for (const a of [P.eq, P.wpn]) { const k = a.indexOf(i); if (k >= 0) a.splice(k, 1); } }
    const a = this.arr(o.z === 'arena' || o.z === 'weapon' || o.z === 'equipment' ? o.p : o.o, o.z);
    if (a) { const k = a.indexOf(i); if (k >= 0) a.splice(k, 1); }
  }
  /** Move a card; it forgets its counters and modifiers unless keep is set [3.0.7]. pos 'bottom' for decks. */
  move(i, z, { bottom = false, fd = false, keep = false, p = null } = {}) {
    this.leave(i);
    const o = this.o(i);
    if (!keep) { delete o.n; delete o.m; delete o.u; delete o.tap; delete o.brk; delete o.pr; delete o.x; }
    delete o.fd; delete o.kb; delete o.pl; delete o.less; delete o.inst;
    if (z === 'graveyard' && CARDS[o.c].kw.Ephemeral) { o.z = 'gone'; return; }
    if (fd) o.fd = 1;
    o.z = z;
    o.p = p ?? o.o;
    if (CARDS[o.c].token && !['arena', 'chain', 'weapon', 'equipment'].includes(z)) { o.z = 'gone'; return; }
    const a = this.arr(z === 'arena' ? o.p : o.o, z);
    if (!a) return;
    if (z === 'deck' && bottom) { a.unshift(i); o.kb = 1; } else a.push(i);
  }
  /** Objects whose listeners and abilities are live. */
  active() {
    const r = [], s = this.s;
    for (const p of [s.tp, 1 - s.tp]) {
      const P = s.P[p];
      r.push(P.hero);
      for (const i of P.wpn) r.push(i);
      for (const i of P.eq) r.push(i);
      for (const i of P.arena) r.push(i);
      for (const i of P.ars) if (!s.o[i].fd) r.push(i);
    }
    return r;
  }

  // ---------- events, triggers ----------
  /** Tell listeners something happened. Each listener usually creates a trigger. */
  emit(name, d) {
    for (const i of this.active()) {
      const o = this.o(i), S = scr(o.c);
      const f = S.on && S.on[name];
      if (f && (o.z !== 'arsenal' || S.arsenalOn)) f(this, o, d);
    }
    for (const f of this.s.fx.slice()) if (f.k === 'on' && f.ev === name) SCR[f.c][f.f](this, this.o(f.i), f, d);
  }
  /** Create a triggered layer. fn is a method name on the card's script. */
  trig(me, fn, d = {}, p = me.p, c = me.c) {
    this.s.trig.push({ k: 'trigger', i: me.i, c: CARDS[c] ? CARDS[c].base : c, p, f: fn, d });
  }
  /** Ask a player to pick. Continues at script[c][fn](g, me, picks, d). */
  ask(me, q, fn, d = {}, c = null) {
    this.task({ t: 'ask', p: q.p ?? me.p, kind: q.kind || 'choose', prompt: q.prompt || '', opts: q.opts, lab: q.labels, min: q.min ?? 1, max: q.max ?? 1, cards: q.cards, undo: q.undo, src: me ? me.i : null, c: c || CARDS[me.c].base, f: fn, d, force: q.force });
  }
  yesno(me, prompt, fn, d = {}, p = me.p, c = null, undo = 0) { this.ask(me, { p, kind: 'yesno', prompt, opts: ['yes', 'no'], labels: { yes: 'Yes', no: 'No' }, force: 1, undo }, fn, d, c); }
  /** Optional "you may pay N". fn is called with true/false in picks[0] as 'yes'/'no'. */
  mayPay(me, n, prompt, fn, d = {}, p = me.p, base = CARDS[me.c].base) {
    if (!this.canPay(p, n)) { this.then(me, fn, ['no'], d, base); return; }
    this.ask(me, { p, kind: 'yesno', prompt, opts: ['yes', 'no'], labels: { yes: `Pay ${n}`, no: 'No' }, force: 1 }, 'maypay', { n, f: fn, d, p, base }, '$');
  }
  /** Choose a hand card for an extra cost (optional unless min is 1) while the card is being announced: only cards that leave enough to pay n. Stored in L.x.res; the script's payAdd carries it out. */
  reserveQ(me, L, n, prompt, fn = 'reserved', pred = null, min = 0) {
    const res = L.x.res || [], opts = this.P(me.p).hand.filter((i) => !res.includes(i) && (!pred || pred(i)) && this.canPay(me.p, n, [...res, i]));
    if (opts.length) this.ask(me, { prompt, opts, min, max: 1, force: !min, undo: 1 }, fn, { lid: L.id, n });
  }
  then(me, fn, picks = [], d = {}, c = null) { this.task({ t: 'call', i: me ? me.i : null, c: c || CARDS[me.c].base, f: fn, picks, d }); }

  // ---------- numbers ----------
  mods(o, k) { let n = 0; if (o.m) for (const m of o.m) if (m[k]) n += m[k]; return n; }
  /** Add a modifier to an object until 'turn' or 'chain' ends. */
  mod(i, m, until = 'turn') { const o = this.o(i); (o.m ||= []).push({ ...m, until }); this.e('buff', { iid: i, power: m.pow || 0, defense: m.def || 0 }); }
  counter(i, k, n) {
    const o = this.o(i); o.n ||= {}; o.n[k] = (o.n[k] || 0) + n; if (!o.n[k]) delete o.n[k];
    this.e('counter', { iid: i, counter: k, value: o.n[k] || 0 });
  }
  n(i, k) { const o = this.o(i); return (o.n && o.n[k]) || 0; }
  /** Power of a card outside an attack (hand, discard, reveal). null if it has none. */
  power(i) {
    const o = this.o(i), c = CARDS[o.c];
    if (c.power === null) return null;
    let n = c.power + this.n(i, 'power') + this.mods(o, 'pow');
    if (c.aa && o.z !== 'chain') { const h = scr(this.o(this.P(o.o).hero).c); if (h.aaPower) n += h.aaPower; }
    return Math.max(0, n);
  }
  big(i) { return (this.power(i) ?? 0) >= 6; }
  /** Current power of an attack record. */
  atkPower(A) {
    const o = this.o(A.i), c = CARDS[o.c], S = scr(o.c);
    const lk = this.linkOf(A);
    let pos = 0, neg = A.neg || 0;
    const add = (x) => { if (x > 0) pos += x; else neg += x; };
    add(this.n(A.i, 'power')); add(this.mods(o, 'pow')); add(A.pow - (A.neg || 0));
    if (S.pow) add(S.pow(this, o, A, lk));
    for (const d of A.dyn) add(this.dyn(d, A, lk));
    for (const f of this.s.fx) if (f.k === 'all' && f.p === A.p && MATCH[f.m](A, c)) add(f.pow || 0);
    for (const i of this.active()) { const h = scr(this.o(i).c).atkMod; if (h) add(h(this, this.o(i), A, lk)); }
    const pierce = (A.pierce || 0) + (c.kw.Piercing || 0) + (S.pierce ? S.pierce(this, o, A) : 0);
    if (pierce && lk && lk.def.some((i) => this.c(i).equipment)) add(pierce);
    if (!A.w && this.s.fx.some((f) => f.k === 'noPow' && f.p === A.p && f.on !== this.s.turn)) pos = 0; // "can't gain power"
    return Math.max(0, c.power + pos + neg);
  }
  dyn(d, A, lk) {
    if (d.k === 'few') return (lk ? lk.def : []).filter((i) => d.any || !this.c(i).equipment).length < d.n ? d.pow : 0;
    return 0;
  }
  linkOf(A) { for (const l of this.s.chain) if (l.A.n === A.n) return l; return null; }
  findA(n) { for (const l of this.s.chain) if (l.A.n === n) return l.A; for (const l of this.s.stack) if (l.A && l.A.n === n) return l.A; return null; }
  hasGA(A) {
    const o = this.o(A.i), c = CARDS[o.c], S = scr(o.c);
    if (A.ga || (c.kw['Go again'] && !A.w) || this.mods(o, 'ga')) return true;
    return !!(S.ga && S.ga(this, o, A, this.linkOf(A)));
  }
  hasDom(A) { const o = this.o(A.i), S = scr(o.c); return !!(A.dom || this.c(A.i).kw.Dominate || this.mods(o, 'dom') || (S.dom && S.dom(this, o, A))); }
  hasOverpower(A) { return !!(A.over || this.c(A.i).kw.Overpower); }
  giveGA(A) { if (!A) return; const had = A.ga; A.ga = 1; this.e('buff', { iid: A.i, keyword: 'Go again', power: 0, defense: 0 }); if (!had) this.emit('getGA', { A }); }
  buffA(A, pow) { if (!A) return; A.pow += pow; if (pow < 0) A.neg = (A.neg || 0) + pow; this.e('buff', { iid: A.i, power: pow, defense: 0 }); }
  defense(i) {
    const o = this.o(i), c = CARDS[o.c], S = scr(o.c);
    if (c.defense === null) return null;
    let n = c.defense + this.n(i, 'defense') + this.mods(o, 'def');
    if (S.def) n += S.def(this, o);
    if (o.z === 'chain' || c.equipment) for (const j of this.active()) { const h = scr(this.o(j).c).defMod; if (h) n += h(this, this.o(j), o); }
    return Math.max(0, n);
  }
  linkDef(l) { let n = 0; for (const i of l.def) n += this.defense(i) ?? 0; return n; }
  cost(p, i, half = 0) {
    const c = this.c(i), S = scr(this.o(i).c);
    let n = c.cost ?? 0;
    for (const f of this.s.fx) if (f.k === 'tax' && f.p === p && f.on !== this.s.turn && c.action && !half) n += f.n;
    if (S.cost) n += S.cost(this, this.o(i));
    n -= this.o(i).less || 0;
    for (const f of this.s.fx) if (f.k === 'cheaper' && f.p === p && f.cls && c.aa && c.has(f.cls)) n -= f.n;
    return Math.max(0, n);
  }

  // ---------- paying ----------
  pitchVal(i) { return this.c(i).pitch || 0; }
  /** Can p pay n resources, optionally not using card `ex` (or a list of cards), leaving at least `keep` hand cards (or one matching `pred`)? */
  canPay(p, n, ex = null, keep = 0, pred = null) {
    const P = this.P(p), hand = P.hand.filter(Array.isArray(ex) ? (i) => !ex.includes(i) : (i) => i !== ex);
    const test = (cards, leaveN) => {
      let need = n - P.res;
      if (cards.length < leaveN) return false;
      if (need <= 0) return true;
      const vals = cards.map((i) => this.pitchVal(i)).sort((a, b) => b - a);
      let room = cards.length - leaveN;
      for (const x of vals) { if (room-- <= 0) return false; need -= x; if (!x) return false; if (need <= 0) return true; }
      return false;
    };
    if (pred) return hand.some((k) => pred(k) && test(hand.filter((i) => i !== k), 0));
    return test(hand, keep);
  }
  pitchCard(p, i) {
    this.move(i, 'pitch');
    const P = this.P(p), x = this.pitchVal(i);
    P.res += x;
    if (this.big(i)) P.t.pitch6 = (P.t.pitch6 || 0) + 1;
    this.e('pitch', { player: p, iid: i, id: this.o(i).c, value: x });
    this.e('resources', { player: p, value: P.res });
  }
  /** Queue payment of n resources. */
  pay(p, n, x = {}) { this.task({ t: 'pay', p, n, ...x }); }

  // ---------- common game actions ----------
  draw(p, n = 1) {
    const P = this.P(p), r = [];
    for (; n > 0 && P.deck.length; n--) {
      const i = P.deck.pop();
      const o = this.o(i); o.z = 'hand'; delete o.kb; P.hand.push(i); r.push(i);
      this.e('draw', { player: p, iid: i, id: o.c });
    }
    return r;
  }
  life(p, d, why = {}) {
    if (!d) return;
    const P = this.P(p); P.life += d;
    this.e('life', { player: p, life: P.life, delta: d, ...why });
  }
  gainRes(p, n) { this.P(p).res += n; this.e('resources', { player: p, value: this.P(p).res }); }
  gainAP(p) { if (this.s.tp !== p || phaseOf(this.s) !== 'action') return; this.P(p).ap++; this.e('actionPoint', { player: p, value: this.P(p).ap }); }
  discard(p, i, random = false) {
    const big = this.big(i);
    this.move(i, 'graveyard');
    this.e('discard', { player: p, iid: i, id: this.o(i).c, random });
    const P = this.P(p);
    if (big) P.t.disc6 = (P.t.disc6 || 0) + 1;
    const S = scr(this.o(i).c);
    if (S.onDiscard) S.onDiscard(this, this.o(i), { random });
    this.emit('discard', { p, i, big, random });
    return { i, big };
  }
  /** Discard a random card. Returns {i, big} or null with an empty hand. */
  discardRandom(p) { const h = this.P(p).hand; return h.length ? this.discard(p, h[this.rnd(h.length)], true) : null; }
  banish(i, fd = false) {
    const from = this.o(i).z, p = this.o(i).o; this.move(i, 'banished', { fd });
    this.e('banish', { player: p, iid: i, id: this.o(i).c, faceDown: fd, from });
  }
  /** p intimidates the opponent [8.5.10]. */
  intimidate(p) {
    const q = other(p), h = this.P(q).hand;
    this.P(p).t.intim = (this.P(p).t.intim || 0) + 1;
    if (!h.length) { this.e('intimidate', { player: q, iid: null }); return; }
    const i = h[this.rnd(h.length)];
    this.move(i, 'banished', { fd: true });
    this.s.fx.push({ k: 'intim', i, p: q, until: 'perm' });
    this.e('intimidate', { player: q, iid: i });
  }
  destroy(i) {
    const o = this.o(i), S = scr(o.c), p = o.p;
    if (o.z === 'gone') return;
    this.e('destroy', { player: p, iid: i, id: o.c });
    for (const l of this.s.chain) { const k = l.def.indexOf(i); if (k >= 0) l.def.splice(k, 1); }
    this.move(i, 'graveyard');
    if (S.onDestroy) S.onDestroy(this, o, p);
    if (S.onLeave) S.onLeave(this, o, p);
    this.emit('destroyed', { i, p });
  }
  create(p, id) {
    const i = this.make(id, p, 'arena'); this.P(p).arena.push(i);
    this.e('create', { player: p, iid: i, id }); this.enters(i); this.emit('enter', { i, p });
    return i;
  }
  reveal(p, i, from) { this.e('reveal', { player: p, iid: i, id: this.o(i).c, from: from || this.o(i).z }); return i; }
  top(p) { const d = this.P(p).deck; return d.length ? d[d.length - 1] : null; }
  toBottom(i) { const o = this.o(i), from = o.z; this.move(i, 'deck', { bottom: true }); this.e('return', { player: o.o, iid: i, to: 'deckBottom', from }); }
  toTop(i) { const o = this.o(i), from = o.z; this.move(i, 'deck'); this.e('return', { player: o.o, iid: i, to: 'deckTop', from }); }
  toHand(i) { const o = this.o(i), from = o.z; this.move(i, 'hand'); this.e('return', { player: o.o, iid: i, to: 'hand', from }); }
  arsenalEmpty(p) { return !this.P(p).ars.length; }
  toArsenal(i, faceUp = false) {
    const o = this.o(i), from = o.z;
    this.move(i, 'arsenal', { fd: !faceUp });
    this.e('arsenal', { player: o.o, iid: i, id: o.c, faceUp, from });
    if (faceUp) this.faceUpArsenal(i, from);
  }
  faceUpArsenal(i, from) {
    const o = this.o(i), S = scr(o.c);
    if (S.onFaceUp) this.trig(o, 'onFaceUp', { from }, o.o);
    this.emit('faceUpArsenal', { i, from, p: o.o });
  }
  /** Lasting effect. until: 'turn' | 'chain' | 'perm'. */
  fx(f) { this.s.fx.push({ until: 'turn', ...f }); }
  /** "Your next <match> attack this turn gets ..." */
  next(me, m, x, p = me.p) { this.fx({ k: 'next', p, m, src: me.c, ...x }); }
  tap(i) { this.o(i).tap = 1; this.e('tap', { iid: i }); }
  hasFx(k, p) { return this.s.fx.some((f) => f.k === k && f.p === p); }
  controls(p, base) { return this.P(p).arena.find((i) => this.c(i).base === base); }

  enters(i) { const o = this.o(i), S = scr(o.c); if (S.enters) S.enters(this, o); if (CARDS[o.c].kw.Crank && this.n(i, 'steam')) this.yesno(o, `Crank ${CARDS[o.c].name}: remove its steam counter for 1 action point?`, 'crank', {}, o.p, '$'); }
  /** Chain links with a Draconic attack that p controls. */
  dracLinks(p) { let n = 0; for (const l of this.s.chain) if (l.A.p === p && l.A.drac) n++; return n; }
  /** Look at top n, then put any on top/bottom in any order [8.5.22]. */
  opt(me, n, p = me.p) {
    const d = this.P(p).deck, cards = d.slice(Math.max(0, d.length - n)).reverse();
    if (!cards.length) return;
    this.emit('opt', { p, n: cards.length });
    this.ask(me, { p, kind: 'choose', prompt: 'Opt: choose cards to put on the bottom', opts: cards, min: 0, max: cards.length, force: 1 }, 'opt1', { p, cards }, '$');
  }
  /** Both heroes reveal their top card; higher power wins. fn(g, me, [winner|null]) */
  clash(me, fn) {
    const r = [0, 1].map((p) => { const i = this.top(p); if (i !== null) this.reveal(p, i, 'deck'); return i === null ? null : this.power(i); });
    const a = r[0] ?? -1, b = r[1] ?? -1;
    const w = a === b ? null : a > b ? 0 : 1;
    this.e('clash', { winner: w, powers: r });
    if (w !== null) { const i = this.top(w), S = scr(this.o(i).c); if (S.onClashWin) this.trig(this.o(i), 'onClashWin', {}, w); }
    this.then(me, fn, [w]);
  }

  /** Deal damage; continues at script[c][fn](g, me, [dealt], d). kind: 'physical' | 'arcane' | 'generic' */
  damage(me, p, n, kind, fn = null, d = {}, c = null, by = null, np = false) {
    this.task({ t: 'dmg', i: me ? me.i : null, by: by ?? (me ? me.p : null), p, n, kind, c: c || (me ? CARDS[me.c].base : '$'), f: fn, d, np });
  }
  /** Put a card into its owner's soul. */
  toSoul(i) {
    const o = this.o(i), p = o.o, from = o.z;
    this.move(i, 'soul'); this.e('soul', { player: p, iid: i, id: o.c, from });
    if (this.c(i).pitch === 2) this.P(p).t.yellowSoul = 1;
  }
  charge(p, i) {
    this.toSoul(i); this.P(p).t.charged = (this.P(p).t.charged || 0) + 1;
    const S = scr(this.o(i).c); if (S.solflare) this.trig(this.o(i), 'solflare', {}, p);
  }

  // ---------- main loop ----------
  flush() { const b = this.buf; if (b.length) { const T = this.s.tasks; for (let k = b.length - 1; k >= 0; k--) T.push(b[k]); this.buf = []; } }
  run() {
    const s = this.s;
    let guard = 0;
    for (;;) {
      this.flush();
      if (s.over || s.pend) return;
      if (++guard > 20000) throw new Error('engine loop at ' + s.st);
      if (this.checkWin()) return;
      if (s.tasks.length) this.exec(s.tasks.pop());
      else this.advance();
    }
  }
  checkWin() {
    const s = this.s, a = s.P[0].life <= 0, b = s.P[1].life <= 0;
    if (!a && !b) return false;
    this.end(a && b ? 'draw' : a ? 1 : 0, 'life'); return true;
  }
  end(w, reason) { const s = this.s; s.over = true; s.winner = w; s.pend = null; this.e('gameOver', { winner: w, reason }); }

  exec(t) {
    const me = t.i != null ? this.o(t.i) : null;
    switch (t.t) {
      case 'call': return void (t.c === '$' ? ENG : SCR[t.c])[t.f](this, me, t.picks, t.d);
      case 'ask': {
        const opts = t.opts.slice();
        const min = Math.min(t.min, opts.length);
        if (!opts.length || (!t.force && opts.length <= min)) { this.task({ t: 'call', i: t.src, c: t.c, f: t.f, picks: opts, d: t.d }); return; }
        this.s.pend = { kind: t.kind, p: t.p, prompt: t.prompt, opts, lab: t.lab, cards: t.cards, ...(t.undo ? { undo: 1 } : {}), min, max: Math.min(t.max, opts.length), pk: [], src: t.src, c: t.c, f: t.f, d: t.d };
        return;
      }
      case 'pay': {
        const P = this.P(t.p);
        if (t.lid) { const L = this.layer(t.lid); t.n += L.x.extra || 0; if (L.x.res) { t.ex = L.x.res; delete t.r; } delete t.lid; }
        if (P.res >= t.n) { if (t.n) { P.res -= t.n; this.e('resources', { player: t.p, value: P.res }); } return; }
        const pred = t.r ? SCR[t.r].reserve : null;
        const hand = t.ex ? P.hand.filter((i) => !t.ex.includes(i)) : P.hand; // cards chosen for an extra cost can't be pitched
        const ok = hand.filter((i) => this.pitchVal(i) > 0 && this.pitchOk(t, i, pred));
        if (!ok.length) throw new Error('cannot pay ' + JSON.stringify(t));
        if (ok.length === 1 && hand.length === 1) { this.pitchCard(t.p, ok[0]); this.task(t); return; }
        this.s.pend = { kind: 'pitch', p: t.p, prompt: `Pitch to pay ${t.n}`, opts: ok, min: 1, max: 1, pk: [], src: t.i ?? null, need: t.n, have: P.res, task: t };
        return;
      }
      case 'played': return this.played(t);
      case 'finish': return this.finish(t.L);
      case 'dmg': return this.doDamage(t);
      case 'enter': return this.enter(this.s.st);
      default: throw new Error('task ' + t.t);
    }
  }
  /** Would pitching i still leave a way to finish paying? */
  pitchOk(t, i, pred) {
    const P = this.P(t.p), res = P.res, hand = P.hand;
    P.hand = hand.filter((k) => k !== i); P.res += this.pitchVal(i);
    const ok = this.canPay(t.p, t.n, t.ex || null, t.keep || 0, pred ? (k) => pred(this, k) : null);
    P.hand = hand; P.res = res;
    return ok;
  }

  goto(st) { this.s.st = st; this.task({ t: 'enter' }); }
  setPrio(p = this.s.tp) { this.s.prio = p; this.s.passes = 0; }

  advance() {
    const s = this.s;
    if (s.trig.length && this.orderTriggers()) return;
    if (s.trig.length) { // turn player's triggers go on first, so they resolve last [1.10.2d]
      const T = s.trig; s.trig = [];
      for (const p of [s.tp, other(s.tp)]) for (const t of T.filter((x) => x.p === p).reverse()) {
        t.id = s.lid++; s.stack.push(t); this.e('trigger', { player: p, iid: t.i, id: this.o(t.i).c, lid: t.id });
      }
      s.passes = 0;
      return;
    }
    if (s.st === 'layer' && !s.stack.length) return this.leaveState(); // [7.1.3]
    if (NOPRIO.has(s.st)) { if (s.stack.length) return this.resolveTop(); return this.leaveState(); }
    const p = s.prio;
    const acts = this.priorityActions(p);
    const endTurn = s.st === 'main' && p === s.tp && !s.stack.length;
    if (acts.length === 1 && s.auto && !endTurn) return this.pass();
    s.pend = { kind: 'priority', p, prompt: this.prioPrompt(p), acts, src: null };
  }
  /** A player whose own triggers differ chooses their order [6.6.6b]. Returns true if it asked. */
  orderTriggers() {
    const s = this.s;
    for (const p of [s.tp, other(s.tp)]) {
      const groups = new Map();
      for (const t of s.trig) if (t.p === p && !t.ord) { const k = `${t.c}:${t.f}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t); }
      const keys = [...groups.keys()].filter((k) => !isCalm(k));
      if (keys.length < 2) continue;
      const lab = {}, cards = {};
      keys.forEach((k, n) => {
        const g = groups.get(k), t = g[0], own = this.c(t.i), given = t.c !== '$' && own.base !== t.c && Object.values(CARDS).find((c) => c.base === t.c);
        lab['t' + n] = (given ? `${given.name} (on ${own.name})` : own.name) + (g.length > 1 ? ` x${g.length}` : ''); cards['t' + n] = t.i;
      });
      this.ask(this.o(s.P[p].hero), { p, kind: 'order', prompt: 'Several of your effects happen now. Pick the one that happens first.', opts: keys.map((_, n) => 't' + n), labels: lab, cards, min: keys.length - 1, max: keys.length - 1, force: 1 }, 'trigOrder', { p, keys }, '$');
      return true;
    }
    return false;
  }
  prioPrompt(p) {
    const s = this.s;
    if (s.stack.length) return 'Respond?';
    if (s.st === 'main') return p === s.tp ? 'Your turn' : 'Respond before the turn ends?';
    if (s.st === 'reaction') return p === this.link().A.p ? 'Attack reactions' : 'Defense reactions';
    if (s.st === 'resolution') return 'Continue the combat chain?';
    return 'Play an instant?';
  }
  pass() {
    const s = this.s;
    if (++s.passes >= 2) { s.passes = 0; s.prio = s.tp; if (s.stack.length) this.resolveTop(); else this.leaveState(); } else s.prio = other(s.prio);
  }

  // ---------- states ----------
  enter(st) {
    const s = this.s, tp = s.tp, P = this.P(tp);
    this.setPrio();
    switch (st) {
      case 'start':
        s.turn++;
        this.e('turnStart', { player: tp, turn: s.turn }); this.e('phase', { phase: 'start' });
        this.emit('startTurn', { p: tp });
        for (const i of P.ars) { const o = this.o(i), S = scr(o.c); if (o.fd && S.faceDownStart) S.faceDownStart(this, o); }
        for (const i of P.arena) if (this.c(i).kw.Suspense) this.trig(this.o(i), 'suspense', {}, tp, '$');
        break;
      case 'begin':
        this.e('phase', { phase: 'action' });
        this.emit('actionPhase', { p: tp });
        break;
      case 'main': break;
      case 'attack': this.e('step', { step: 'attack' }); return this.attackStep();
      case 'defend': this.e('step', { step: 'defend' }); return this.declareDefense();
      case 'defended': break;
      case 'reaction': this.e('step', { step: 'reaction' }); break;
      case 'damage!': { // [7.5.2]
        this.e('step', { step: 'damage' });
        const l = this.link(), pw = this.atkPower(l.A), df = this.linkDef(l);
        l.pw = pw; l.df = df;
        if (pw > df) this.damage(this.o(l.A.i), l.tgt, pw - df, 'physical', 'struck', { n: l.A.n }, '$', l.A.p, scr(this.o(l.A.i).c).noPrevent);
        else this.then(null, 'struck', [0], { n: l.A.n }, '$');
        break;
      }
      case 'damage': break;
      case 'resolution': { // [7.6.2]
        this.e('step', { step: 'resolution' });
        const l = this.link(); l.res = 1; l.gaEnd = this.hasGA(l.A);
        if (l.gaEnd) { this.e('goAgain', { player: l.A.p }); this.gainAP(l.A.p); }
        break;
      }
      case 'close': return this.closeChain();
      case 'end':
        this.e('phase', { phase: 'end' });
        for (const f of s.fx.filter((f) => f.k === 'intim')) {
          const o = this.o(f.i);
          if (o.z === 'banished' && o.fd) { this.move(f.i, 'hand'); this.e('return', { player: f.p, iid: f.i, to: 'hand', from: 'banished' }); }
        }
        s.fx = s.fx.filter((f) => f.k !== 'intim');
        this.emit('endPhase', { p: tp });
        for (const i of P.hand.slice()) { const h = this.c(i).kw.Heave; if (h) this.trig(this.o(i), 'heave', { n: h }, tp, '$'); }
        break;
      case 'endArsenal':
        if (!P.ars.length && P.hand.length) this.ask(this.o(P.hero), { kind: 'arsenal', prompt: 'Put a card in your arsenal?', opts: P.hand.slice(), min: 0, max: 1, force: 1 }, 'arsenal', {}, '$');
        break;
      case 'endPitch':
        for (const p of [tp, other(tp)]) {
          const z = this.P(p).pitch;
          if (!z.length) continue;
          const same = z.every((i) => this.o(i).c === this.o(z[0]).c);
          if (same) this.then(this.o(this.P(p).hero), 'pitchOrder', z.slice(), {}, '$');
          else this.ask(this.o(this.P(p).hero), { kind: 'order', prompt: 'Order your pitched cards for the bottom of your deck. The first one you pick is drawn first.', opts: z.slice(), min: z.length, max: z.length, force: 1 }, 'pitchOrder', {}, '$');
        }
        break;
      case 'endDraw': {
        for (const i of [P.hero, ...P.wpn, ...P.eq, ...P.arena]) { const o = this.o(i); if (o.tap) { delete o.tap; this.e('untap', { iid: i }); } }
        for (const q of [0, 1]) { const Q = this.P(q); if (Q.ap || Q.res) { Q.ap = 0; Q.res = 0; this.e('resources', { player: q, value: 0 }); this.e('actionPoint', { player: q, value: 0 }); } }
        const n = this.intellect(tp) - P.hand.length;
        if (n > 0) this.draw(tp, n);
        if (s.turn === 1) { const q = other(tp), k = this.intellect(q) - this.P(q).hand.length; if (k > 0) this.draw(q, k); }
        break;
      }
    }
  }
  intellect(p) { let n = this.c(this.P(p).hero).intellect; for (const f of this.s.fx) if (f.k === 'int' && f.p === p) n = f.n; return n; }
  leaveState() {
    const s = this.s, tp = s.tp;
    switch (s.st) {
      case 'start': return this.goto('begin');
      case 'begin': this.P(tp).ap = 1; this.e('actionPoint', { player: tp, value: 1 }); return this.goto('main');
      case 'main': return this.goto('end');
      case 'layer': return this.goto(s.q ? 'attack' : 'close');
      case 'attack': return this.goto('defend');
      case 'defend': return this.goto('defended');
      case 'defended': return this.goto('reaction');
      case 'reaction': return this.goto('damage!');
      case 'damage!': return this.goto('damage');
      case 'damage': return this.goto('resolution');
      case 'resolution': return this.goto('close');
      case 'close': return this.chainClosed();
      case 'end': return this.goto('endArsenal');
      case 'endArsenal': return this.goto('endPitch');
      case 'endPitch': return this.goto('endDraw');
      case 'endDraw': return this.endTurn();
    }
  }
  endTurn() {
    const s = this.s;
    this.e('turnEnd', { player: s.tp });
    s.fx = s.fx.filter((f) => { if (f.until === 'turn') return false; if (f.until === 'nextTurn' && f.p === s.tp && f.on !== s.turn) return false; return true; });
    for (const o of s.o) { if (o.m) { o.m = o.m.filter((m) => m.until !== 'turn'); if (!o.m.length) delete o.m; } delete o.u; }
    s.P[0].t = {}; s.P[1].t = {};
    if (s.turn >= s.maxTurns) return this.end('draw', 'turnLimit');
    s.tp = other(s.tp);
    this.goto('start');
  }

  // ---------- combat ----------
  attackStep() {
    const s = this.s, A = s.q; s.q = null;
    const o = this.o(A.i);
    if (!A.w) { this.leave(A.i); o.z = 'chain'; }
    s.chain.push({ A, tgt: A.tgt, def: [], n: s.chain.length + 1, dmg: null, hit: null, fh: 0 });
    const P = this.P(A.p);
    P.t.atk = (P.t.atk || 0) + 1;
    if (A.w) P.t.wAtk = (P.t.wAtk || 0) + 1;
    this.e('attack', { player: A.p, iid: A.i, id: o.c, weapon: !!A.w, power: this.atkPower(A), target: A.tgt });
    const S = scr(o.c);
    if (S.onAttack) this.trig(o, 'onAttack', { n: A.n }, A.p);
    for (const g of A.g) if (g.on === 'attack') this.trig(o, g.f, { n: A.n }, A.p, g.c);
    this.emit('attack', { A });
  }
  /** Hand cards and equipment that could legally join the declared set [7.3.2]. */
  defendOptions(picked = []) {
    const l = this.link(), p = l.tgt, P = this.P(p), A = l.A;
    const dom = this.hasDom(A), over = this.hasOverpower(A);
    const fromHand = picked.some((i) => this.o(i).z === 'hand');
    const act = picked.some((i) => this.c(i).action);
    const ok = (i) => {
      if (picked.includes(i)) return false;
      const c = this.c(i);
      if (c.defense === null || c.dr) return false;
      if (over && act && c.action) return false;
      const S = scr(this.o(i).c);
      if (c.equipment && scr(this.o(A.i).c).noEquip) return false;
      if (S.canDefend && !S.canDefend(this, this.o(i), A)) return false;
      return true;
    };
    const r = [];
    if (!(dom && fromHand)) for (const i of P.hand) if (ok(i)) r.push(i);
    for (const i of P.eq) if (this.o(i).z === 'equipment' && ok(i)) r.push(i);
    return r;
  }
  declareDefense() {
    const l = this.link(), opts = this.defendOptions();
    if (!opts.length) return this.defended([]);
    this.s.pend = { kind: 'defend', p: l.tgt, prompt: 'Choose cards to defend with', opts, min: 0, max: 99, pk: [], src: l.A.i, c: '$', f: 'defended', d: {} };
  }
  defended(picks) {
    const l = this.link(), p = l.tgt;
    if (!picks.length) { this.e('defend', { player: p, iids: [], ids: [] }); return; }
    const hand = picks.filter((i) => this.o(i).z === 'hand');
    for (const i of picks) this.toLink(l, i);
    l.fh += hand.length;
    this.e('defend', { player: p, iids: picks, ids: picks.map((i) => this.o(i).c) });
    for (const i of picks) this.defendTrig(i, { hand, picks });
    this.emit('defend', { p, picks, hand });
  }
  toLink(l, i) {
    const o = this.o(i);
    if (this.c(i).equipment) o.z = 'chain'; // keeps its slot in P.eq
    else { this.leave(i); o.z = 'chain'; }
    l.def.push(i); o.df = 1;
  }
  defendTrig(i, d) {
    const o = this.o(i), S = scr(o.c);
    if (S.onDefend && (!S.onDefendIf || S.onDefendIf(this, o, d))) this.trig(o, 'onDefend', { alone: d.picks.length === 1 });
  }
  closeChain() { // [7.7]
    this.e('step', { step: 'close' });
    for (const l of this.s.chain) for (const i of l.def) {
      const o = this.o(i), c = this.c(i);
      if (!o.df) continue;
      if (c.kw['Blade Break'] || o.brk) this.trig(o, 'break', {}, o.p, '$');
      else if (c.kw.Battleworn) this.trig(o, 'battleworn', {}, o.p, '$');
      else if (c.kw.Temper) this.trig(o, 'temper', {}, o.p, '$');
      else if (c.kw.Guardwell) this.trig(o, 'guardwell', {}, o.p, '$');
    }
    this.emit('chainClose', {});
  }
  chainClosed() {
    const s = this.s, ch = s.chain;
    for (const l of ch) {
      for (const i of l.def) {
        const o = this.o(i); delete o.df; delete o.brk;
        if (this.c(i).equipment) { if (o.z === 'chain') o.z = 'equipment'; } else if (o.z === 'chain') this.move(i, 'graveyard');
      }
      if (!l.A.w && this.o(l.A.i).z === 'chain') this.move(l.A.i, 'graveyard');
    }
    s.chain = []; s.q = null; s.P[0].bc = 0; s.P[1].bc = 0;
    for (const o of s.o) if (o.m) { o.m = o.m.filter((m) => m.until !== 'chain'); if (!o.m.length) delete o.m; }
    s.fx = s.fx.filter((f) => f.until !== 'chain');
    this.e('chainClose', {});
    this.goto('main');
  }

  // ---------- damage ----------
  doDamage(t) {
    const P = this.P(t.p);
    if (!t.asked && t.n > 0 && t.kind === 'arcane' && t.by !== null) { // amp [8.5.47]
      for (const f of this.s.fx.filter((f) => f.k === 'amp' && f.p === t.by)) { t.n += f.n; this.s.fx.splice(this.s.fx.indexOf(f), 1); }
    }
    if (!t.asked && t.n > 0) { // optional prevention: arcane barrier, spellvoid, quell
      t.asked = [];
    }
    if (t.n > 0 && !t.np) {
      const opts = [], lab = {};
      for (const i of P.eq) {
        if (t.asked.includes(i)) continue;
        const k = this.c(i).kw;
        if (t.kind === 'arcane' && k['Arcane Barrier'] && this.canPay(t.p, k['Arcane Barrier'])) { opts.push(i); lab[i] = `Pay ${k['Arcane Barrier']}: prevent ${k['Arcane Barrier']} (${this.c(i).name})`; }
        else if (t.kind === 'arcane' && k.Spellvoid) { opts.push(i); lab[i] = `Destroy ${this.c(i).name}: prevent ${k.Spellvoid}`; }
        else if (k.Quell && this.canPay(t.p, k.Quell)) { opts.push(i); lab[i] = `Pay ${k.Quell}: prevent ${k.Quell} (${this.c(i).name})`; }
      }
      if (opts.length) { this.ask(this.o(P.hero), { p: t.p, kind: 'choose', prompt: `${t.n} ${t.kind} damage incoming. Prevent some?`, opts, labels: lab, min: 0, max: 1, force: 1 }, 'prevent', { t }, '$'); return; }
      for (const f of this.s.fx.slice()) { // shields
        if (f.k !== 'shield' || f.p !== t.p || t.n <= 0 || (f.only != null && f.only !== t.i)) continue;
        const x = Math.min(f.n, t.n); t.n -= x; f.n -= x; this.e('prevent', { player: t.p, amount: x });
        if (f.n <= 0 || f.once) this.s.fx.splice(this.s.fx.indexOf(f), 1);
        if (f.c && x) SCR[f.c][f.f](this, this.o(f.i), f);
      }
    }
    const n = Math.max(0, t.n);
    if (n > 0) {
      this.e('damage', { player: t.p, amount: n, kind: t.kind, source: t.i });
      this.life(t.p, -n);
      if (t.by !== null && t.by !== t.p) { const T = this.P(t.by).t; T.dealt = (T.dealt || 0) + n; if (t.kind === 'arcane') T.arcane = (T.arcane || 0) + n; }
      if (t.kind === 'arcane') P.t.arcTaken = 1;
      this.emit('damaged', { p: t.p, n, kind: t.kind, src: t.i, by: t.by });
    }
    if (t.f) this.then(t.i != null ? this.o(t.i) : null, t.f, [n], t.d, t.c);
  }
  struck(n, d) {
    const l = this.s.chain.find((x) => x.A.n === d.n); if (!l) return;
    l.dmg = n; l.hit = n > 0;
    const A = l.A, o = this.o(A.i), S = scr(o.c);
    if (!l.hit) { this.e('blocked', { iid: A.i }); return; }
    const P = this.P(A.p);
    this.e('hit', { player: l.tgt, iid: A.i });
    P.t.hits = (P.t.hits || 0) + 1;
    this.P(l.tgt).mark = 0;
    if (A.w) o.u = { ...(o.u || {}), hit: ((o.u && o.u.hit) || 0) + 1 };
    if (S.onHit) this.trig(o, 'onHit', { n: A.n, dmg: n }, A.p);
    if (S.crush && n >= 4) this.trig(o, 'crush', { n: A.n, dmg: n }, A.p);
    for (const g of A.g) if (g.on === 'hit') this.trig(o, g.f, { n: A.n, dmg: n }, A.p, g.c);
    this.emit('hit', { A, dmg: n, l });
  }

  // ---------- what can be done ----------
  priorityActions(p) {
    const s = this.s, P = this.P(p), r = [], l = s.chain.length ? this.link() : null;
    const empty = !s.stack.length;
    const mainOpen = p === s.tp && empty && s.st === 'main' && P.ap > 0;
    const atkOpen = p === s.tp && empty && (s.st === 'main' || s.st === 'resolution') && P.ap > 0;
    const arOpen = s.st === 'reaction' && l && l.A.p === p;
    const drOpen = s.st === 'reaction' && l && l.tgt === p;
    const tryCard = (i, from) => {
      const o = this.o(i), c = CARDS[o.c];
      if (!c.playable) return;
      const S = scr(o.c);
      if (S.split) { // meld card: both halves as an action, or only the instant half
        const n = this.cost(p, i), h = this.cost(p, i, 1);
        if (mainOpen && this.canPay(p, n, i)) r.push({ id: `play:${i}`, type: 'play', iid: i, from, cost: n, label: `Play ${c.name} (both halves${n ? `, ${n}` : ''})` });
        if (this.canPay(p, h, i)) r.push({ id: `play:${i}:half`, type: 'play', iid: i, from, cost: h, half: 1, label: `Play ${c.name.split(' // ')[1]} (instant half)` });
        return;
      }
      const inst = c.action && !c.instant && (o.inst || (S.asInstant && S.asInstant(this, o, p)));
      if (!(inst || (c.aa && atkOpen) || (c.naa && mainOpen) || c.instant || (c.ar && arOpen) || (c.dr && drOpen))) return;
      if (c.dr) {
        if (scr(this.o(l.A.i).c).noDR) return;
        if (from === 'hand' && this.hasDom(l.A) && l.fh) return;
        if (s.fx.some((f) => f.k === 'noDR' && f.n === l.A.n && (!f.from || f.from === from))) return;
        if (S.canDefend && !S.canDefend(this, o, l.A)) return;
      }
      if (c.aa && s.fx.some((f) => f.k === 'noLowAA' && f.p === p && f.on !== s.turn && c.power <= 3)) return;
      if (c.has('Arrow') && !(from === 'arsenal' && P.wpn.some((w) => this.c(w).has('Bow')))) return;
      if (S.ok && !S.ok(this, o, p, l, from)) return;
      const n = this.cost(p, i);
      if (!this.canPay(p, n, i, S.keep || 0, S.reserve ? (k) => S.reserve(this, k) : null)) return;
      r.push({ id: `play:${i}`, type: 'play', iid: i, from, cost: n, ...(inst ? { inst: 1 } : {}), label: `Play ${c.name}${n ? ` (${n})` : ''}${from === 'banished' ? ' from banish' : ''}` });
    };
    for (const i of P.hand) tryCard(i, 'hand');
    for (const i of P.ars) tryCard(i, 'arsenal');
    for (const i of P.ban) if (this.o(i).pl === s.turn) tryCard(i, 'banished');
    const tryAb = (i) => {
      const o = this.o(i), S = scr(o.c);
      if (!S.abil || (o.z === 'arsenal' || o.z === 'hand') !== !!S.handAbil) return;
      S.abil.forEach((a, k) => {
        if (a.type === 'action' && !(a.attack ? atkOpen : mainOpen)) return;
        if (a.type === 'ar' && !arOpen) return;
        if (a.type === 'dr' && !drOpen) return;
        if (a.attack || a.once) { const used = (o.u && o.u['a' + k]) || 0, max = a.many ? 99 : 1 + ((o.u && o.u.extra) || 0); if (used >= max) return; }
        if (a.tap && o.tap) return;
        if (a.ok && !a.ok(this, o, p, l)) return;
        let n = typeof a.cost === 'function' ? a.cost(this, o) : a.cost || 0;
        if (a.type === 'action') for (const f of s.fx) if (f.k === 'tax' && f.p === p && f.on !== s.turn) n += f.n;
        if (!this.canPay(p, n, S.handAbil ? i : null, a.keep || 0)) return;
        r.push({ id: `act:${i}:${k}`, type: 'activate', iid: i, ability: k, attack: !!a.attack, cost: n, label: a.attack ? `Attack with ${this.c(i).name}${n ? ` (${n})` : ''}` : `${this.c(i).name}: ${a.label}${n ? ` (${n})` : ''}` });
      });
    };
    tryAb(P.hero);
    for (const i of P.wpn) tryAb(i);
    for (const i of P.eq) tryAb(i);
    for (const i of P.arena) tryAb(i);
    for (const i of P.hand) if (scr(this.o(i).c).handAbil) tryAb(i);
    if (l) { for (const i of l.def) if (!this.c(i).equipment && this.o(i).p === p) tryAb(i); if (!l.A.w && l.A.p === p) tryAb(l.A.i); }
    r.push({ id: 'pass', type: 'pass', label: this.passLabel(p) });
    return r;
  }
  passLabel(p) {
    const s = this.s;
    if (s.stack.length) return 'No response';
    if (s.st === 'main') return p === s.tp ? 'End turn' : 'Pass';
    if (s.st === 'resolution') return p === s.tp ? 'Close combat chain' : 'Pass';
    if (s.st === 'reaction') return 'No reaction';
    return 'Pass';
  }

  // ---------- playing ----------
  newAttack(p, i, w, from) {
    return { n: this.s.an++, i, p, w: w ? 1 : 0, from, pow: 0, dyn: [], g: [], tgt: other(p), ln: this.s.chain.length + 1, drac: this.c(i).has('Draconic') ? 1 : 0 };
  }
  play(p, i, from, half = 0, asInst = 0) { // [5.1]
    const o = this.o(i), c = CARDS[o.c], S = scr(o.c), P = this.P(p), s = this.s;
    const n = this.cost(p, i, half), inst = half || asInst || (c.instant && !c.action);
    const wasFd = o.fd;
    this.leave(i); o.z = 'stack'; o.p = p; delete o.fd; delete o.kb; delete o.pl; delete o.less; delete o.inst;
    const keepN = o.n; // arrows keep aim counters from arsenal to chain
    o.fh = from === 'hand' ? 1 : 0;
    const L = { k: 'card', id: s.lid++, i, c: c.base, p, from, x: {} };
    if (half) L.x.half = 1;
    if (c.aa) { L.A = this.newAttack(p, i, false, from); }
    if (keepN) o.n = keepN;
    s.stack.push(L);
    this.e('play', { player: p, iid: i, id: o.c, from, faceDown: !!wasFd });
    if (S.declare) S.declare(this, o, L, n);            // optional extra costs are chosen first [5.1.3b] ...
    if (c.kw.Boost) this.then(o, 'boostQ', [], { lid: L.id, n }, '$');
    this.pay(p, n, { i, lid: L.id, keep: S.keep || 0, r: S.reserve ? c.base : undefined });
    if (S.payAdd) this.then(o, 'payAdd', [], { lid: L.id }); // ... and carried out after the resources are paid [5.1.9]
    if (c.kw.Boost) this.then(o, 'boost', [], { lid: L.id }, '$');
    this.task({ t: 'played', lid: L.id, ap: c.action && !inst ? 1 : 0 });
  }
  activate(p, i, k) {
    const o = this.o(i), c = CARDS[o.c], S = scr(o.c), a = S.abil[k], s = this.s;
    let n = typeof a.cost === 'function' ? a.cost(this, o) : a.cost || 0;
    if (a.type === 'action') for (const f of s.fx) if (f.k === 'tax' && f.p === p && f.on !== s.turn) n += f.n;
    const L = { k: 'ability', id: s.lid++, i, c: c.base, p, a: k, x: {} };
    if (a.attack) { L.A = this.newAttack(p, i, true, 'weapon'); }
    s.stack.push(L);
    o.u = { ...(o.u || {}), ['a' + k]: ((o.u && o.u['a' + k]) || 0) + 1 };
    this.e('activate', { player: p, iid: i, id: o.c, label: a.label || 'Attack', attack: !!a.attack });
    if (a.declare) a.declare(this, o, L);
    this.pay(p, n, { i, keep: a.keep || 0 });
    if (a.tap) this.tap(i);
    if (a.payAdd) this.then(o, 'abilPay', [], { lid: L.id, k }, '$');
    if (a.destroy) this.then(o, 'destroyMe', [], {}, '$');
    this.task({ t: 'played', lid: L.id, ap: a.type === 'action' ? 1 : 0 });
  }
  layer(lid) { return this.s.stack.find((l) => l.id === lid); }
  played(t) { // the card or ability is now on the stack for real [5.1.10]
    const s = this.s, L = this.layer(t.lid), p = L.p, P = this.P(p), o = this.o(L.i), c = CARDS[o.c], S = scr(o.c);
    if (t.ap) { P.ap--; this.e('actionPoint', { player: p, value: P.ap }); }
    if (L.k === 'card' ? c.action && !L.x.half : S.abil[L.a].type === 'action') { s.fx = s.fx.filter((f) => !(f.k === 'tax' && f.p === p && f.on !== s.turn)); }
    if (L.k === 'card') {
      P.t.played = [...(P.t.played || []), o.c];
      if (c.has('Lightning')) P.t.lightning = 1;
      const dr = s.fx.filter((f) => f.k === 'drac' && f.card && f.p === p); // "the next card you play is Draconic"
      if (dr.length) { s.fx = s.fx.filter((f) => !dr.includes(f)); if (L.A) L.A.drac = 1; }
      if (dr.length || c.has('Draconic')) P.t.drac = 1;
      if (c.pitch === 1) P.t.red = (P.t.red || 0) + 1;
      if (c.naa && c.has('Wizard')) P.t.wiz = (P.t.wiz || 0) + 1;
      if (S.arc) for (const f of s.fx.filter((f) => f.k === 'nextArc' && f.p === p)) { L.x.arc = (L.x.arc || 0) + f.n; s.fx.splice(s.fx.indexOf(f), 1); }
      if (c.aa) { const k = s.fx.findIndex((f) => f.k === 'cheaper' && f.p === p && c.has(f.cls)); if (k >= 0) s.fx = s.fx.filter((f) => !(f.k === 'cheaper' && f.p === p && c.has(f.cls))); }
      if (S.onPlay) this.trig(o, 'onPlay', { lid: L.id, n: L.A && L.A.n, from: L.from }, p);
      this.emit('play', { p, i: L.i, L });
    }
    if (L.A) { if (s.st === 'main' || s.st === 'resolution') { s.st = 'layer'; this.e('step', { step: 'layer' }); } this.applyNext(L.A); if (L.A.drac && !L.A.w) P.t.drac = 1; this.emit('playAttack', { p, A: L.A }); }
    this.setPrio(p);
  }
  /** Attach "your next attack ..." effects to a newly announced attack. */
  applyNext(A) {
    const s = this.s, c = this.c(A.i), P = this.P(A.p);
    for (const f of s.fx.slice()) if (f.k === 'drac' && f.p === A.p && !f.card) { A.drac = 1; if (!f.all) s.fx.splice(s.fx.indexOf(f), 1); }
    P.t.ann = (P.t.ann || 0) + 1; if (P.t.ann === 1) A.first = 1;
    if (MATCH.swordDagger(A, c)) P.t.sd = (P.t.sd || 0) + 1;
    const used = s.fx.filter((f) => (f.k === 'next' && f.p === A.p && f.on !== s.turn && MATCH[f.m](A, c)) || (f.k === 'nth' && f.p === A.p && MATCH[f.m](A, c) && P.t.sd === f.nth));
    if (!used.length) return;
    s.fx = s.fx.filter((f) => !used.includes(f));
    for (const f of used) {
      if (f.pow) this.buffA(A, f.pow);
      if (f.dom) A.dom = 1;
      if (f.dyn) A.dyn.push(f.dyn);
      if (f.g) A.g.push(f.g);
      if (f.noDR) s.fx.push({ k: 'noDR', n: A.n, p: A.p, from: f.noDR, until: 'chain' });
      if (f.ga || (f.gaFused && A.fused)) this.giveGA(A);
    }
  }

  resolveTop() {
    const s = this.s, L = s.stack[s.stack.length - 1], o = this.o(L.i), c = CARDS[o.c];
    if (L.A) { s.stack.pop(); s.q = L.A; return; } // to the combat queue [5.3.1a]
    this.e('resolve', { iid: L.i, id: o.c, player: L.p, kind: L.k });
    if (L.k === 'trigger') { s.stack.pop(); this.setPrio(); return void (L.c === '$' ? ENG : SCR[L.c])[L.f](this, o, L.d, L.d, L); }
    const S = scr(o.c);
    if (L.k === 'ability') { s.stack.pop(); S.abil[L.a].fn && S.abil[L.a].fn(this, o, L); this.task({ t: 'finish', L }); this.setPrio(); return; }
    if (c.dr && !this.canStillDefend(L)) { s.stack.pop(); this.e('fizzle', { iid: L.i, id: o.c }); this.move(L.i, 'graveyard'); this.setPrio(); return; } // [5.3.2b]
    if (S.split && !L.x.half && !L.x.right) { L.x.right = 1; S.right(this, o, L); this.setPrio(); return; } // melded: right half first, then players may respond [5.3.4d]
    L.going = 1;
    if (S.play) S.play(this, o, L);
    this.task({ t: 'finish', L });
  }
  canStillDefend(L) {
    const s = this.s, l = s.chain.length ? this.link() : null;
    return !!l && s.st === 'reaction' && !(L.from === 'hand' && l.fh && this.hasDom(l.A));
  }
  finish(L) {
    const s = this.s, o = this.o(L.i), c = CARDS[o.c], S = scr(o.c);
    if (L.k === 'ability') { if (S.abil[L.a].ga) { this.e('goAgain', { player: L.p }); this.gainAP(L.p); } return; }
    if ((c.kw['Go again'] || L.x.ga) && c.action && !L.x.half) { this.e('goAgain', { player: L.p }); this.gainAP(L.p); }
    s.stack = s.stack.filter((x) => x.id !== L.id);
    this.setPrio();
    if (o.z !== 'stack') return; // an effect already moved it
    if (c.dr) {
      const l = s.chain.length ? this.link() : null;
      if (!l || s.st !== 'reaction') return this.move(L.i, 'graveyard');
      o.z = 'chain'; l.def.push(L.i); o.df = 1;
      if (L.from === 'hand') l.fh++;
      if (L.x.def) this.mod(L.i, { def: L.x.def }, 'chain');
      this.e('defenseReaction', { player: L.p, iid: L.i, id: o.c });
      this.defendTrig(L.i, { hand: L.from === 'hand' ? [L.i] : [], picks: [L.i] });
    } else if (c.permanent) {
      this.move(L.i, 'arena', { p: L.p }); this.e('enter', { player: L.p, iid: L.i, id: o.c });
      if (c.kw.Suspense) this.counter(L.i, 'suspense', 2);
      this.enters(L.i); this.emit('enter', { i: L.i, p: L.p });
    } else this.move(L.i, 'graveyard');
  }
}

// Engine-level continuations and keyword triggers (script name '$').
// Triggers whose order can't matter: wear on equipment, and start-of-turn tokens. Players aren't asked about these.
const CALM = new Set(['break', 'battleworn', 'temper', 'guardwell', 'suspense'].map((f) => '$:' + f).concat(['might', 'agility', 'vigor', 'seismic_surge', 'frailty', 'embodiment_of_earth'].map((c) => c + ':pop')));
const isCalm = (k) => CALM.has(k);
export const ENG = {
  trigOrder(g, me, picks, { p, keys }) {
    const want = [...picks, ...keys.map((_, n) => 't' + n).filter((k) => !picks.includes(k))].map((k) => keys[+k.slice(1)]);
    const rank = (t) => { const n = want.indexOf(`${t.c}:${t.f}`); return n < 0 ? -1 : n; };
    const mine = g.s.trig.filter((t) => t.p === p).sort((a, b) => rank(a) - rank(b)); // stable: equal ones keep their order
    for (const t of mine) t.ord = 1;
    g.s.trig = [...mine, ...g.s.trig.filter((t) => t.p !== p)];
  },
  maypay(g, me, [a], d) { if (a === 'yes') g.pay(d.p, d.n); g.then(me, d.f, [a], d.d, d.base); },
  arsenal(g, me, picks) { if (picks.length) g.toArsenal(picks[0]); },
  pitchOrder(g, me, picks) { for (const i of picks) { const p = g.o(i).o; g.move(i, 'deck', { bottom: true }); g.e('return', { player: p, iid: i, to: 'deckBottom', from: 'pitch' }); } },
  defended(g, me, picks) { g.defended(picks); },
  struck(g, me, [n], d) { g.struck(n, d); },
  destroyMe(g, me) { g.destroy(me.i); },
  abilPay(g, me, _, d) { scr(me.c).abil[d.k].payAdd(g, me, g.layer(d.lid)); },
  prevent(g, me, picks, d) {
    const t = d.t;
    if (!picks.length) { t.np = 0; for (const i of g.P(t.p).eq) if (!t.asked.includes(i)) t.asked.push(i); g.task(t); return; }
    const i = picks[0], k = g.c(i).kw; t.asked.push(i);
    let n = 0;
    if (t.kind === 'arcane' && k['Arcane Barrier']) { n = k['Arcane Barrier']; g.pay(t.p, n); }
    else if (t.kind === 'arcane' && k.Spellvoid) { n = k.Spellvoid; g.destroy(i); }
    else { n = k.Quell; g.pay(t.p, n); g.fx({ k: 'on', ev: 'endPhase', i, c: '$q', f: 'quell', p: t.p }); }
    n = Math.min(n, t.n); t.n -= n; g.e('prevent', { player: t.p, amount: n });
    g.task(t);
  },
  crank(g, me, [a]) { if (a === 'yes' && g.n(me.i, 'steam')) { g.counter(me.i, 'steam', -1); g.gainAP(me.p); } },
  boostQ(g, me, _, d) { if (g.top(me.p) !== null) g.yesno(me, `Boost ${g.c(me.i).name}? Banish the top card of your deck; go again if it is a Mechanologist card.`, 'boostSet', d, me.p, '$', 1); },
  boostSet(g, me, [a], d) { if (a === 'yes') g.layer(d.lid).x.boost = 1; },
  boost(g, me, _, d) {
    const L = g.layer(d.lid); if (!L.x.boost || g.top(me.p) === null) return;
    const P = g.P(me.p), t = g.top(me.p), A = L.A;
    g.banish(t); P.t.boost = (P.t.boost || 0) + 1; P.bc = (P.bc || 0) + 1; A.boosted = 1;
    g.e('boost', { player: me.p, iid: me.i, banished: t, goAgain: g.c(t).has('Mechanologist') });
    if (g.c(t).has('Mechanologist')) g.giveGA(A);
    for (const f of g.s.fx.slice()) if (f.k === 'nextBoost' && f.p === me.p) { g.buffA(A, f.pow); g.s.fx.splice(g.s.fx.indexOf(f), 1); }
    const S = scr(g.o(t).c); if (S.onBoosted) g.trig(g.o(t), 'onBoosted', {}, me.p);
    g.emit('boost', { p: me.p, A });
  },
  break(g, me) { if (me.z !== 'graveyard' && me.z !== 'gone') g.destroy(me.i); },
  battleworn(g, me) { if (me.z !== 'graveyard') g.counter(me.i, 'defense', -1); },
  temper(g, me) { if (me.z === 'graveyard') return; g.counter(me.i, 'defense', -1); if (g.defense(me.i) <= 0) g.destroy(me.i); },
  guardwell(g, me) { if (me.z === 'graveyard') return; const n = g.defense(me.i); if (n) g.counter(me.i, 'defense', -n); },
  opt1(g, me, bottom, d) {
    const keep = d.cards.filter((i) => !bottom.includes(i));
    for (const i of bottom) { g.move(i, 'deck', { bottom: true }); }
    if (bottom.length) g.e('opt', { player: d.p, bottom: bottom.length, top: keep.length });
    if (keep.length > 1) g.ask(me, { p: d.p, kind: 'order', prompt: 'Order the cards on top. The first one you pick is drawn first.', opts: keep, min: keep.length, max: keep.length, force: 1 }, 'opt2', d, '$');
  },
  opt2(g, me, order, d) { const D = g.P(d.p).deck; D.length -= order.length; for (let k = order.length - 1; k >= 0; k--) D.push(order[k]); },
  suspense(g, me) { if (me.z !== 'arena') return; if (g.n(me.i, 'suspense')) g.counter(me.i, 'suspense', -1); if (!g.n(me.i, 'suspense')) g.destroy(me.i); },
  heave(g, me, d) { if (me.z !== 'hand' || !g.arsenalEmpty(me.o)) return; g.mayPay(me, d.n, `Heave ${g.c(me.i).name}: pay ${d.n} to put it face up in your arsenal?`, 'heave2', d, me.o, '$'); },
  heave2(g, me, [a], d) { if (a !== 'yes' || me.z !== 'hand') return; g.toArsenal(me.i, true); for (let k = 0; k < d.n; k++) g.create(me.o, 'seismic_surge'); },
};
SCR.$q = { quell(g, me, f) { if (me.z !== 'graveyard') g.destroy(me.i); } };
