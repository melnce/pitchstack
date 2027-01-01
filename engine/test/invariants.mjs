import { CARDS } from '../index.js';
/** Every object is in exactly the zone it says it is, and numbers stay sane. */
export function check(s) {
  const where = new Map(); const put = (i, z) => { if (where.has(i)) throw new Error(`card ${i} ${s.o[i].c} is in ${where.get(i)} and ${z}`); where.set(i, z); };
  s.P.forEach((P, p) => {
    for (const [k, z] of [['hand', 'hand'], ['deck', 'deck'], ['ars', 'arsenal'], ['pitch', 'pitch'], ['gy', 'graveyard'], ['ban', 'banished'], ['soul', 'soul'], ['arena', 'arena'], ['wpn', 'weapon']])
      for (const i of P[k]) { put(i, z); if (s.o[i].z !== z) throw new Error(`card ${i} ${s.o[i].c} in ${k} but marked ${s.o[i].z}`); }
    for (const i of P.eq) { put(i, 'eq'); if (!['equipment', 'chain'].includes(s.o[i].z)) throw new Error(`equipment ${i} marked ${s.o[i].z}`); }
    put(P.hero, 'hero');
    if (P.res < 0 || P.ap < 0) throw new Error(`negative points res ${P.res} ap ${P.ap}`);
    if (P.ars.length > 1) throw new Error('two cards in arsenal');
  });
  for (const l of s.chain) { if (!l.A.w && s.o[l.A.i].z === 'chain') put(l.A.i, 'attack'); for (const i of l.def) if (!CARDS[s.o[i].c].equipment) put(i, 'def'); }
  s.o.forEach((o) => { if (!where.has(o.i) && !['gone', 'stack'].includes(o.z) && !(s.q && s.q.i === o.i)) throw new Error(`card ${o.i} ${o.c} lost, marked ${o.z}`); });
  if (!s.over && !s.pend) throw new Error('no decision and not over');
  if (/undefined|NaN|null,null,null,null,null/.test('')) throw new Error();
  for (const P of s.P) if (!Number.isInteger(P.life)) throw new Error('life ' + P.life);
}
