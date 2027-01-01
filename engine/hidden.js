// Fair hidden information for bots: everything a player can't see is replaced by a guess.
import { CARDS } from './db.js';
import { G, cloneState } from './core.js';

const CLASSES = ['Warrior', 'Brute', 'Guardian', 'Ranger', 'Ninja', 'Runeblade', 'Wizard', 'Mechanologist', 'Illusionist', 'Assassin', 'Necromancer', 'Pirate', 'Generic', 'Light', 'Shadow', 'Elemental', 'Earth', 'Ice', 'Lightning', 'Draconic', 'Royal', 'Mystic', 'Revered', 'Reviled'];
const cache = {};
/** Cards a hero could plausibly run, from public knowledge only (class, talents, specialization). Never looks at the real deck. */
export function plausible(heroId) {
  if (cache[heroId]) return cache[heroId];
  const h = CARDS[heroId], ok = new Set(['Generic', ...h.types]);
  for (const m of h.text.matchAll(/Essence of ([A-Z]\w+)(?:,? and ([A-Z]\w+))?/g)) { ok.add(m[1]); if (m[2]) ok.add(m[2]); }
  return (cache[heroId] = Object.values(CARDS).filter((c) => {
    if (c.token || c.hero || c.weapon || c.equipment || c.has('Mentor')) return false;
    const spec = /^(.+?) Specialization/m.exec(c.text);
    if (spec && !h.name.startsWith(spec[1])) return false;
    const cls = c.types.filter((t) => CLASSES.includes(t));
    // "Brute / Warrior" cards need only one of their classes; plain multi-type cards need all
    return c.typeText.includes(' / ') ? cls.some((t) => ok.has(t)) : cls.every((t) => ok.has(t));
  }).map((c) => c.id));
}
/** A copy of s in which the order of my deck and all of the opponent's hidden cards are re-guessed. */
export function determinize(s, me, seed) {
  const t = cloneState(s), g = new G(t); t.rs = seed | 0; t.init = null;
  const mine = t.P[me], pool = mine.deck.filter((i) => !t.o[i].kb);
  const ids = g.shuffle(pool.map((i) => t.o[i].c));
  pool.forEach((i, k) => { t.o[i].c = ids[k]; });
  const P = t.P[1 - me], guess = plausible(t.o[P.hero].c);
  for (const i of [...P.deck, ...P.hand, ...[...P.ars, ...P.ban].filter((x) => t.o[x].fd)]) t.o[i].c = guess[g.rnd(guess.length)];
  // a guess may not contradict the choice being offered right now
  return t;
}
