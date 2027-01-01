import { newGame, legal, applyInPlace, view, CARDS } from '../index.js';
import { G } from '../core.js';
import { check } from './invariants.mjs';
/** Start a game at player `tp`'s main phase with the given hands and deck tops. */
export class T {
  constructor({ decks = ['rhinar_cb', 'dorinthea_cb'], tp = 0, hands = [[], []], tops = [null, null], ars = [null, null], turn = 2, life = [20, 20] } = {}) {
    const s = (this.s = newGame({ seed: 7, decks, first: tp })); s.turn = turn; this.log = [];
    for (const p of [0, 1]) {
      const P = s.P[p]; P.life = life[p];
      while (P.hand.length > hands[p].length) { const i = P.hand.pop(); s.o[i].z = 'deck'; P.deck.unshift(i); }
      while (P.hand.length < hands[p].length) { const i = P.deck.shift(); s.o[i].z = 'hand'; P.hand.push(i); }
      hands[p].forEach((id, k) => { if (!CARDS[id]) throw new Error('no card ' + id); s.o[P.hand[k]].c = id; });
      if (ars[p]) { const i = P.deck.shift(); s.o[i] = { ...s.o[i], c: ars[p], z: 'arsenal', fd: 1 }; P.ars.push(i); }
      if (tops[p]) tops[p].forEach((id, k) => { s.o[P.deck[P.deck.length - 1 - k]].c = id; });
    }
    this.refresh();
  }
  refresh() { this.s.pend = null; new G(this.s).run(); return this; }
  get d() { return legal(this.s); }
  ids() { return this.d.actions.map((a) => a.id); }
  find(p, id, zones = ['hand', 'arsenal']) { const o = this.s.o.find((o) => o.o === p && (o.c === id || CARDS[o.c].base === id) && zones.includes(o.z)); return o && o.i; }
  any(p, id) { return this.s.o.find((o) => o.o === p && (o.c === id || CARDS[o.c].base === id)); }
  /** do('play', id) etc; id is a card id of the deciding player */
  has(type, id, k = 0) { const a = this.act(type, id, k); return !!a; }
  act(type, id, k) { return this.d.actions.find((a) => a.type === type && (id === undefined || a.key === id || (a.iid != null && (this.s.o[a.iid].c === id || CARDS[this.s.o[a.iid].c].base === id))) && (a.ability === undefined || k === undefined || a.ability === k || type !== 'activate')); }
  do(type, id, k) { const a = this.act(type, id, k); if (!a) throw new Error(`no ${type} ${id}; kind ${this.d.kind} p${this.d.player}: ${this.d.actions.map((x) => x.label).join(' | ')}`); this.log.push(...applyInPlace(this.s, a)); check(this.s); return this; }
  play(id) { return this.do('play', id); }
  pitch(...ids) { for (const id of ids) { if (this.d.kind !== 'pitch') break; /* the last card in hand is pitched automatically */ this.do('pick', id); } return this; }
  act_(id) { return this.do('activate', id); }
  block(...ids) { if (this.d.kind !== 'defend') throw new Error('not defending but ' + this.d.kind + ' ' + this.d.prompt); const q = this.d.actions, used = []; for (const id of ids) { const a = q.find((x) => x.iid != null && !used.includes(x.iid) && (this.s.o[x.iid].c === id || CARDS[this.s.o[x.iid].c].base === id)); if (!a) throw new Error('cannot block with ' + id); used.push(a.iid); } this.log.push(...applyInPlace(this.s, { type: 'set', iids: used })); check(this.s); return this; }
  pass(n = 1) { for (; n > 0; n--) this.do('pass'); return this; }
  pick(x) { return this.do('pick', x); }
  done() { return this.do('done'); }
  /** pass/decline until the chain is closed or something else needs deciding */
  until(f, max = 60) { while (!f(this.s) && !this.s.over) { if (--max < 0) throw new Error('until: stuck at ' + this.d.kind + ' ' + this.d.prompt); const a = this.d.actions; const x = a.find((y) => y.type === 'pass') || a.find((y) => y.type === 'done') || a[0]; this.log.push(...applyInPlace(this.s, x)); check(this.s); } return this; }
  close() { return this.until((s) => s.st === 'main'); }
  endTurn() { const t = this.s.turn; return this.until((s) => s.turn !== t); }
  n(e) { return this.log.filter((x) => x.e === e).length; }
  life(p) { return this.s.P[p].life; }
  get P() { return this.s.P; }
  view(p = 'all') { return view(this.s, p); }
  power() { const v = this.view(); return v.chain.at(-1)?.power; }
}
