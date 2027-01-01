# Browser table
- `index.html` page, `table.css` look, `table.js` draws a view and reports clicks (no rules), `game.js` connects it to `../engine/index.js`.
- Design (2027-01-01): two playmats with the real zones, full cards, an iron combat chain between them, card reader and log on the right when the window is wide. Layout ideas come from Talishar; no code was taken from it (it is GPL).
- `zones()` in table.js holds the whole layout in units of `u`: one branch for wide windows, one for upright ones. Cards get their real pixel size (sharp text) and `fly()` animates only `transform`.
- Each use of a card has one colour: play orange, pitch the card's own, block pale blue, store violet.
- `cards/<card id>.webp` card images; `fetch-cards.mjs` downloads missing ones. `mat-<place>.webp`: official world art of Rathe, darkened; `land()` in game.js picks a hero's place.
- Bot pace: the `beat(...)` and `wait(...)` numbers in game.js.
- To run locally: `node fetch-cards.mjs` once, then serve the repository root over http and open `/table/index.html`.
- The first design (two fighters, painted homelands) is in the first commit of this repository.
- Card art and mat art belong to Legend Story Studios and are not in this repository. Do not commit `cards/` or `mat-*.webp`. There is no download script for the mats yet; without them the playmats have a plain background.
