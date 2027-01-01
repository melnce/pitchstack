# Browser table
- `index.html` page, `table.css` look, `table.js` draws a view and reports clicks (no rules), `game.js` connects it to `../engine/index.js`.
- `cards/<card id>.webp` card images named by the engine's card id. `fetch-cards.mjs` downloads any that are missing.
- `mkscene.mjs` draws the homelands (`land-solana`, `land-savage`, `land-aria`, `land-pits`) and `chain.svg`. `land()` in game.js picks a hero's homeland.
- Design idea: two fighters face to face, the combat chain between them, blood for life. Each use of a card has one colour: play orange, pitch the card's own, block pale blue, store violet.
- To run locally: `node fetch-cards.mjs` once, then serve the repository root over http and open `/table/index.html`.
- Card art belongs to Legend Story Studios and is not in this repository. Do not commit `cards/`.
