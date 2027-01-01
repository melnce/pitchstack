# pitchstack

A fan-made rules engine, bots and browser table for the card game Flesh and Blood. Plain JavaScript with no dependencies and no build step.

- [`engine/`](engine/README.md): the rules, eleven decks and the bots
- [`table/`](table/README.md): the browser table, where you play against a bot
- [`docs/engine-interface.md`](docs/engine-interface.md): how the table and the bots talk to the engine

## Play

You need Node.js, curl and Python 3.

```sh
node table/fetch-cards.mjs      # downloads the card images once (a few minutes), for your own use
python3 -m http.server 8000     # from the repository root
```

Then open <http://localhost:8000/table/index.html>.

## Test

```sh
cd engine && sh run-tests.sh
```

## Credits

Card data comes from [the-fab-cube/flesh-and-blood-cards](https://github.com/the-fab-cube/flesh-and-blood-cards).

Flesh and Blood, its card names, card text and card art belong to Legend Story Studios. This is not an official product, and the card and playmat art is not part of this repository. The script above downloads the card images; there is no download script for the playmat pictures yet, so the mats show a plain background.
