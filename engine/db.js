// Card database with a few derived flags. Scripts (card behaviour) are registered by base name in SCR.
import { CARDS } from './cards-data.js';
export { CARDS };
export const SCR = Object.create(null);

const KW = /^(Go again|Dominate|Overpower|Battleworn|Blade Break|Temper|Guardwell|Suspense|Legendary|Boost|Crank|Ephemeral)$/;
const KWN = /^(Arcane Barrier|Spellvoid|Quell|Ward|Heave|Piercing) (\d+)$/;
for (const c of Object.values(CARDS)) {
  const t = new Set(c.types);
  c.has = (x) => t.has(x);
  c.kw = {};
  for (const line of c.text.split('\n')) {
    const l = line.trim();
    if (KW.test(l)) c.kw[l] = 1;
    const m = KWN.exec(l);
    if (m) c.kw[m[1]] = +m[2];
  }
  c.attack = t.has('Attack');
  c.action = t.has('Action') && !t.has('Token');
  c.aa = c.action && c.attack;              // attack action card
  c.naa = c.action && !c.attack;            // non-attack action card
  c.instant = t.has('Instant');
  c.ar = t.has('Attack Reaction');
  c.dr = t.has('Defense Reaction');
  c.weapon = t.has('Weapon');
  c.equipment = t.has('Equipment');
  c.hero = t.has('Hero');
  c.token = t.has('Token');
  c.permanent = t.has('Aura') || t.has('Item') || t.has('Ally');
  c.slot = ['Head', 'Chest', 'Arms', 'Legs', 'Off-Hand', 'Quiver'].find((s) => t.has(s))?.toLowerCase() ?? null;
  c.playable = c.action || c.instant || c.ar || c.dr;
}
/** Register a card script for one or more base names. */
export function def(names, script) {
  for (const n of [].concat(names)) {
    if (SCR[n]) throw new Error('duplicate script ' + n);
    SCR[n] = { ...script, base: n };
  }
}
/** Value by colour: v(c, red, yellow, blue) */
export const v = (c, r, y, b) => (c.pitch === 1 ? r : c.pitch === 2 ? y : b);
const NONE = Object.freeze({});
export const scr = (id) => SCR[CARDS[id].base] || NONE;
