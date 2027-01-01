# Flesh and Blood engine: interface for the table and the bot

Status: working (2027-01-01). The engine in the folder below matches this file. Changes are noted at the bottom.

- Location: `engine/`. Plain JavaScript ES modules, no dependencies, no Node-only APIs, no build step.
- `index.js` exports everything below. `cards-data.js` is the card database as a JS module.
- First matchup: **Classic Battles, Rhinar vs Dorinthea, Quicksilver Prodigy** (young heroes, 40-card decks, 20 life). Also in: Silver Age Dorinthea, Bravo, Kayo, Azalea, Boltyn and Briar. `Object.keys(DECKS)` lists them; each has `name`, `hero`, `format`.

```js
import { newGame, view, legal, apply, applyInPlace, clone, DECKS, CARDS, bot } from '../engine/index.js';

let s = newGame({ seed: 42, decks: ['rhinar_cb', 'dorinthea_cb'], first: 0 });  // first: 0, 1 or omitted (seeded coin flip)
while (!s.over) {
  const d = legal(s);                       // who decides, what about, and every legal action
  const a = bot.choose(s, d.player);        // or the human's pick from d.actions
  const r = apply(s, a);                    // pure: s is untouched
  s = r.state; animate(r.events);
}
```

`apply` is pure, so **undo/cancel is just keeping the previous state**. `d.cancelable` tells you whether going back is fair (only the player's own open choices, such as pitching, have happened since the card was announced).
The state is plain JSON (`JSON.stringify` works for saves and replays). Seed + the list of action ids replays a game exactly.

## Cards
`CARDS[id]`: `{ id, name, pitch: 1|2|3|null, cost, power, defense, life, intellect, types: [...], typeText, text, keywords: [...], image }`.
Numbers are `null` if the card lacks that property (0 is a real value). `id` is the name plus colour: `pack_hunt_red`, `bone_basher`. 1 = red, 2 = yellow, 3 = blue.

Every physical card in a game has an **iid** (number), stable for the whole game. Tokens get new iids.

## view(state, player)
Everything `player` may see. Pass `null` for a spectator who sees no hidden cards, `'all'` to see everything.

```js
{
  turn: 3, turnPlayer: 0, phase: 'start'|'action'|'end',
  step: null|'layer'|'attack'|'defend'|'reaction'|'damage'|'resolution',   // null = combat chain closed
  decider: 1, over: false, winner: null /* 0, 1 or 'draw' */,
  players: [{
    index, heroId, heroIid, name, life, maxLife, intellect, actionPoints, resources,
    hero: Card,
    hand: [Card | Hidden], handCount, deckCount,
    arsenal: [Card | Hidden], pitch: [Card], graveyard: [Card], banished: [Card | Hidden],
    equipment: { head: Card|null, chest, arms, legs },
    weapons: [Card], arena: [Card]            // auras, items, tokens, allies
  }, {...}],
  stack: [{ lid, kind: 'card'|'ability'|'trigger'|'attack', iid, cardId, player, label, target }],   // last = top, resolves first
  chain: [{                                    // one entry per chain link; last = active
    attacker: 0, target: { player: 1, iid }, card: Card, weapon: false,
    power, defense,                            // current totals
    goAgain, dominate, keywords: [...],
    defenders: [Card], damage: null|n, hit: null|bool, resolved: bool
  }],
  effects: [{ player, label, until }]          // lasting effects worth showing, e.g. "Next weapon attack +3"
}
```
`Card`: `{ iid, id, name, owner, controller, pitch, cost, power, defense, basePower, baseDefense, counters: {…}, tapped, faceUp, used, types, zone }`. Look up text and image in `CARDS[id]`.
`counters` may hold `defense` (negative), `power`, `lesson`, and so on. `used` = a once-per-turn weapon or ability has been used up.
`Hidden`: `{ iid, hidden: true, owner, zone }`. The iid stays usable as an animation key; treat it as meaningless to the player.

## legal(state)
```js
{
  player: 1,                      // who must decide now
  kind: 'priority'|'defend'|'pitch'|'arsenal'|'order'|'choose'|'target'|'mode'|'yesno',
  prompt: 'Choose cards to defend with',
  source: iid|null,               // card asking
  min, max, picked: [iid],        // for multi-pick decisions
  need: 2, have: 1,               // 'pitch' only: resources needed / already there
  cancelable: bool,
  actions: [{ id: 'play:17', type: 'play', iid: 17, label: 'Play Pack Hunt (2)', ... }]
}
```
Action `id`s are strings and unique within a decision. `apply` accepts the action object or only its id.

| type | id | meaning |
|---|---|---|
| `play` | `play:IID` | play from hand or arsenal (`from: 'hand'|'arsenal'`) |
| `activate` | `act:IID:N` | weapon attack or activated ability N; `attack: true` for weapon attacks |
| `pass` | `pass` | pass priority. `label` says what it does now: "End turn", "Close combat chain", "No reaction" … |
| `pick` | `pick:IID` or `pick:KEY` | choose one card/option: pitch, defend, arsenal, targets, modes, yes/no |
| `done` | `done` | finish a multi-pick (defend, arsenal "keep nothing", optional choices) |

**Blocking** is a multi-pick: one `pick` per card, then `done`. Nothing is revealed until `done`. To let the player toggle freely, keep the selection in the table and send it at once: `apply(s, { type: 'set', iids: [4, 9] })` (picks each, then done; `iids: []` = no block). `set` works for every multi-pick decision.

**Pitching**: playing a card you can't already pay for leads to a `pitch` decision, one `pick` per pitched card, repeated until the cost is covered. Overpaying leaves resources floating until end of turn. Cards that would leave you unable to finish paying are not offered.

Windows where a player can only pass are skipped automatically, except the turn player's own "End turn". Turn that off with `newGame({ autoPass: false })`.

## Events
`apply(...).events` is an ordered list of `{ e: 'name', ... }`. Use `eventsFor(events, player)` to strip what that player may not see (hidden cards keep `iid`, lose `id`).

`gameStart, turnStart{player,turn}, phase{phase}, step{step}, draw{player,iid,id}, play{player,iid,id,from}, activate{player,iid,id,label,attack}, pitch{player,iid,id,value}, trigger{player,iid,id,label}, resolve{iid,id,player}, attack{player,iid,id,weapon,power,target}, defend{player,iids,ids}, defenseReaction{player,iid,id}, damage{player,amount,kind:'physical'|'arcane'|'generic',source}, hit{player,iid}, blocked{iid}, life{player,life,delta}, goAgain{player}, actionPoint{player,value}, resources{player,value}, discard{player,iid,id,random}, banish{player,iid,id,faceDown}, intimidate{player,iid}, return{player,iid,to}, destroy{player,iid,id}, counter{iid,counter,value}, create{player,iid,id}, reveal{player,iid,id,from}, arsenal{player,iid}, flip{iid,id}, search{player}, shuffle{player}, roll{player,value}, buff{iid,power,defense,keyword}, chainClose, turnEnd{player}, gameOver{winner,reason}`

New event names may appear; ignore unknown ones.

## Bot
`bot.choose(state, player)` → one of `legal(state).actions`. It only uses what that player can see. `bot.choose(state, player, { level: 'random'|'basic' })`.

## Changes
- Draft 1.
- `openingEvents(s)`: events of the opening hands, right after `newGame`. `view().incoming`: an attack between the stack and the chain.
- Bot levels: `random`, `basic` (instant), `smart` (plays ahead, default `{ playouts: 24 }`, about 0.1 to 0.5 s per real choice; fewer playouts = faster).
- Silver Age decks: `equipment` also has the keys `'off-hand'` and `quiver` (null if unused). Heroes can be `tapped`. Players have `soul: [Card]` (Boltyn). `arena` now holds auras and items with `counters.suspense`; arrows in arsenal can have `counters.aim`.
- Meld cards (Briar) give two `play` actions for one card: `play:IID` (both halves) and `play:IID:half` (instant half).
- Some cards in hand have an `activate` action (Agile Windup: discard it for a token).
- New events: `tap, untap {iid}`, `soul {player,iid,id}`, `clash {winner,powers:[p0,p1]}`, `prevent {player,amount}`, `look {player,iid,id}` (private), `opt {player,top,bottom}`, `enter {player,iid,id}`, `pass {player}`.
- Rules fix: equipment with Temper now survives if it still has defense left after the counter (Unity gear).
- Three new decks: `dash_sa` (Mechanologist), `fai_sa` (Draconic Ninja), `blaze_sa` (Wizard). 11 decks in total. What is new for a UI:
  - Cards can be played from the banished zone: `legal().actions` entries with `from: 'banished'`. `inst: 1` on a play means it is played as an instant and costs no action point.
  - Cards can start outside the deck: Dash has a Hyper Driver in `arena`, Fai a Phoenix Flame in `graveyard`.
  - New counters on cards: `steam` (items, Plasma Barrel Shot), `energy` (on the hero Blaze).
  - `view().players[p].marked`: the hero is marked.
  - New events: `boost{player,iid,banished,goAgain}`, `mark{player}`. `create` has `zone: 'banished'` for a Crouching Tiger made by Pouncing Paws.
  - New yes/no prompts start with `Boost ` and `Crank `.
  - Plasma Barrel Shot has `power: null` in `CARDS`; use the power from `view()`. Crouching Tiger is removed from the game instead of going to the graveyard.
- 2027-01-01, 14:00 UTC: rule fixes and a stronger bot. Nothing was removed or renamed. Small additions:
  - Meld cards played with both halves resolve in two steps (right half, then players may respond, then left half), so `resolve` comes twice for the same card.
  - Meld `play` actions can now have a cost above 0 (Cartilage Crush).
  - Oasis Respite asks for a source: kind `target`, prompt `Prevent damage from which source?`. Options are cards on the chain, on the stack or in the arena.
  - New event `fizzle{iid,id}`: a defense reaction failed because the attack has dominate and already has a hand card defending. It goes to the graveyard.
- 2027-01-01, 14:40 UTC: players order their own triggers. When several different effects of one player trigger at once, `legal()` asks that player. About one prompt per game.
  - kind `order`, prompt `Several of your effects happen now. Pick the one that happens first.`
  - Actions look like `{id:'pick:t0', key:'t0', iid:null, card:<iid of the card the effect comes from>, label:'Runechant x2'}`. `iid` is null because these are effects, not cards: show the card from `card`, with `label` as its caption.
  - The player picks all but the last one, one at a time (`min` = `max` = number of effects minus 1). `picked` holds the keys chosen so far.
- 2027-01-01, 14:45 UTC: optional extra costs are chosen before paying. No new kinds or fields.
  - Order for charge (Boltyn), fusion (Briar) and boost (Dash) is now: play, extra-cost prompt, pitch prompts, then the cost happens (`soul`, `reveal`, `boost` events). Before, the prompt came after pitching.
  - These prompts now have `cancelable: true`, like pitch prompts, because nothing has been paid yet. So has Staunch Response's yes/no.
  - A card chosen this way stays in hand until the payment is done, but is not among the pitch options. Only cards that leave enough to pay are offered.
  - V of the Vanguard asks one card at a time: `Charge a card to your soul?`, then `Charge another card to your soul?` until the player picks `done`. The old prompt `Charge any number of cards to your soul?` is gone.
- 2027-01-01, 14:50 UTC: last round of rules shortcuts. No new kinds or fields, but new prompts:
  - Kind `target`, `Which hero takes the damage?`: after playing Aether Quickening, Turn to Mindfire or Open the Flood Gates, before pitching. Options have the `iid` of a hero, the opponent first. `cancelable`.
  - Kind `choose`, `Spend how much energy? ...`: Blaze's ability. Keys `x5`, `x4`..., `iid` null, label `5 energy`. `cancelable`. The energy is spent at once; the ability then waits on the stack, so the opponent can respond. `Banish which spell? ...` only comes when it resolves, and only if several spells fit.
  - Flock of the Feather Walkers asks which card to reveal before the pitch prompts (`cancelable`).
  - Glisten with two or more weapons: kind `choose`, `Put a +1 power counter on which weapon? N left`, one counter at a time, `done` to stop. All current decks have one weapon, so it doesn't show yet.
