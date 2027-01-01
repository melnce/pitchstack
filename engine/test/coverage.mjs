// Which deck cards and abilities are never used in N random games?
import { newGame, legal, applyInPlace, bot, DECKS, CARDS } from '../index.js';
const N = +(process.argv[2] || 60), K = Object.keys(DECKS), used = new Set(), ab = new Set();
for (let g = 0; g < N; g++) for (let a = 0; a < K.length; a++) { const s = newGame({ seed: g * 31 + a, decks: [K[a], K[(a + g) % K.length]] }); while (!s.over) for (const e of applyInPlace(s, bot.choose(s, null, { level: 'random' }))) { if (e.e === 'play') used.add(e.id); if (e.e === 'activate') ab.add(e.id + ':' + e.label); } }
const all = new Set(Object.values(DECKS).flatMap((d) => d.cards.map((c) => c[0])).filter((c) => CARDS[c].playable));
console.log('cards played', [...all].filter((c) => used.has(c)).length, '/', all.size, 'missing:', [...all].filter((c) => !used.has(c)).join(' ')); console.log('abilities used', ab.size);
