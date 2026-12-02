# Word Market

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/ixciamakima/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/ixciamakima/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A complete, original word game for the make.fun **Build a Word Game People Want to Play** bounty.
It plays offline in a desktop browser from its own static files — no build
step, no network requests.

## The game

You are a trader on the **Letter Exchange**. Ten market days, $100 in hand,
one goal: **$500 net worth** by the closing bell of day 10. The screenshots
show the whole loop at a glance: the 26-letter ticker board with live prices
and daily changes, your rack of bought letters, the word you are building,
the day's market event, and the how-to-play panel that never leaves the screen.

- **Buy low** — click any letter on the market board to buy it at today's
  price. Common letters are cheap, rare ones (J, Q, X, Z) cost real money.
- **Build words** — click rack letters (or just type) to build a 3–8 letter
  English word from a 2,284-word dictionary written for this game.
- **Sell high** — longer words pay more (×1.05 up to ×1.65), rare letters pay
  +$6 each inside a word, and the market buys only 3 words a day — so sell
  your best ones.
- **Ride the events** — every day brings a market event: Vowel Rush, E Crash,
  Q Bubble, Consonant Rally, Z Gold Rush, Bear Market… Prices walk randomly
  and spike with the news, so a letter bought on a crash can double.
- **Close the market** — roll to the next day, watch prices drift, and face a
  new event. Cash plus the value of your rack is your net worth.

Controls: mouse clicks do everything; type letters to build a word,
Enter / S sells, Esc clears the word, N closes the market, M mutes, P pauses.
Sounds are small WebAudio synth blips (buy, sell, bell) with a mute toggle.

## Play it

```sh
node serve.ts        # then open http://localhost:8080
```

Deterministic: `?seed=N` fixes prices and events; `?shot=start|play|end&seed=1`
stages the three screenshot scenes with a real-rules autopilot.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with
`buildDossier` from the vendored `vendor/makefun-game.ts`.

## Layout

- `game/index.html` — the page; `game/src/` holds one file per job:
  `config.js` (prices, multipliers, balance), `random.js` (seeded RNG),
  `words.js` (the dictionary), `market.js` (prices, events, the daily walk),
  `state.js` (cash, rack, word, days, win condition), `render.js` (canvas
  drawing + hit-testing), `input.js` (mouse & keyboard), `audio.js`
  (synthesised blips), `shots.js` (deterministic screenshot scenes),
  `main.js` (boot & loop).
- `screenshots/` — three real renders of the game taken in headless Chrome.
- License: MIT (see `LICENSE`).
