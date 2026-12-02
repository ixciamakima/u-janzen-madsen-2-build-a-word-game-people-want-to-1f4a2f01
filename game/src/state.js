// The game's rules and state, with no drawing and no browser in it: the player's cash, the
// rack of bought letters, the word being built, the day and its event, the log, and the win
// condition. step() advances one fixed step and returns what happened as bit flags, so the
// caller can react (sounds, floating "+$X") without the state knowing about screens.
import {
  DAYS, GOAL_CASH, LENGTH_MULT, MAX_WORD, MIN_WORD, RACK_MAX, RARE, RARE_BONUS, SALES_PER_DAY, START_CASH,
} from './config.js';
import { drawEvent, nextPrices, openingPrices } from './market.js';
import { isWord } from './words.js';

export const EVENT_BUY = 1;
export const EVENT_SELL = 2;
export const EVENT_BAD_WORD = 4;
export const EVENT_DAY = 8;
export const EVENT_OVER = 16;

export function createMarket(random) {
  const state = {
    cash: START_CASH,
    day: 1,
    prices: {},
    prevPrices: {},
    event: null,
    rack: [], // letters owned, in buy order
    word: [], // indices into rack, in the order they were picked
    log: [], // newest first, { text, kind }
    sales: 0,
    salesToday: 0,
    wordsSold: 0,
    totalEarned: 0,
    totalSpent: 0,
    lastSale: null, // { word, value } for the floating "+$X"
    lastSaleAt: 0,
    dayStartedAt: 0, // elapsed time when the current day began (price-flash timing)
    over: false,
    won: false,
    elapsed: 0,
  };

  function log(text, kind) {
    state.log.unshift({ text, kind: kind || 'info' });
    if (state.log.length > 6) state.log.length = 6;
  }

  function reset() {
    const open = openingPrices();
    state.cash = START_CASH;
    state.day = 1;
    state.prices = open.prices;
    state.prevPrices = open.prev;
    state.event = drawEvent(random);
    state.rack = [];
    state.word = [];
    state.log = [];
    state.sales = 0;
    state.salesToday = 0;
    state.wordsSold = 0;
    state.totalEarned = 0;
    state.totalSpent = 0;
    state.lastSale = null;
    state.lastSaleAt = 0;
    state.dayStartedAt = 0;
    state.over = false;
    state.won = false;
    state.elapsed = 0;
    log(`Day 1 — ${state.event.headline}`, 'event');
    log('Buy letters low. Sell words high. Reach $500 by day 10.', 'info');
  }

  /** What the rack is worth at today's prices. */
  function portfolioValue() {
    let value = 0;
    for (const letter of state.rack) value += state.prices[letter];
    return Math.round(value * 100) / 100;
  }

  /** Cash plus rack value: the score the game is won and lost on. */
  function netWorth() {
    return Math.round((state.cash + portfolioValue()) * 100) / 100;
  }

  /** The word the player is building, as a string. */
  function currentWord() {
    return state.word.map((index) => state.rack[index]).join('');
  }

  /** What the current word would sell for right now, or 0 when it is not a word yet. */
  function wordValue(word) {
    const w = (word || currentWord()).toUpperCase();
    if (!isWord(w)) return 0;
    let sum = 0;
    let rare = 0;
    for (const letter of w) {
      sum += state.prices[letter];
      if (RARE.has(letter)) rare += 1;
    }
    return Math.round(sum * LENGTH_MULT[w.length]) + rare * RARE_BONUS;
  }

  /** Buy one letter at today's price. Returns false when the player cannot afford it. */
  function buy(letter) {
    if (state.over) return false;
    if (state.rack.length >= RACK_MAX) {
      log(`Rack full (${RACK_MAX} letters) — sell a word first.`, 'bad');
      return false;
    }
    const price = state.prices[letter];
    if (state.cash < price) {
      log(`Not enough cash for ${letter} ($${price.toFixed(2)}).`, 'bad');
      return false;
    }
    state.cash = Math.round((state.cash - price) * 100) / 100;
    state.totalSpent = Math.round((state.totalSpent + price) * 100) / 100;
    state.rack.push(letter);
    return true;
  }

  /** Pick a rack letter into the word (or unpick it when it is already in). */
  function pick(index) {
    if (state.over) return;
    const at = state.word.indexOf(index);
    if (at >= 0) state.word.splice(at, 1);
    else if (state.word.length < MAX_WORD) state.word.push(index);
  }

  /** Type a letter from the keyboard: picks the first matching rack letter not yet used. */
  function typeLetter(letter) {
    if (state.over) return;
    if (state.word.length >= MAX_WORD) return;
    for (let index = 0; index < state.rack.length; index += 1) {
      if (state.rack[index] === letter && !state.word.includes(index)) {
        state.word.push(index);
        return;
      }
    }
  }

  function clearWord() {
    state.word = [];
  }

  /**
   * Sell the built word. A real word pays its value and the letters leave the rack; a
   * non-word is rejected with a message and the letters stay. Returns the value paid, or 0.
   */
  function sell() {
    if (state.over) return 0;
    const word = currentWord();
    if (state.salesToday >= SALES_PER_DAY) {
      log(`The market bought its ${SALES_PER_DAY} words today — close the market for tomorrow.`, 'bad');
      return 0;
    }
    if (word.length < MIN_WORD) {
      log(`"${word || '—'}" is too short — words sell at ${MIN_WORD} letters or more.`, 'bad');
      return 0;
    }
    const value = wordValue(word);
    if (value === 0) {
      log(`"${word}" is not in the dictionary — no buyer today.`, 'bad');
      return 0;
    }
    // Remove the sold letters from the rack, highest index first so the rest stay put.
    const used = [...state.word].sort((a, b) => b - a);
    for (const index of used) state.rack.splice(index, 1);
    state.word = [];
    state.cash = Math.round((state.cash + value) * 100) / 100;
    state.sales += 1;
    state.salesToday += 1;
    state.wordsSold += 1;
    state.totalEarned = Math.round((state.totalEarned + value) * 100) / 100;
    state.lastSale = { word, value };
    state.lastSaleAt = state.elapsed;
    const rare = [...word].some((letter) => RARE.has(letter));
    log(`Sold ${word} for $${value}${rare ? ' — rare letters paid +$6 each!' : ''}`, 'good');
    return value;
  }

  /** Close the market: prices roll, a new event lands, and day 10's close ends the run. */
  function closeDay() {
    if (state.over) return;
    state.word = [];
    if (state.day >= DAYS) {
      state.over = true;
      state.won = netWorth() >= GOAL_CASH;
      log(state.won
        ? `Closing bell! Net worth $${netWorth().toFixed(2)} — target beaten.`
        : `Closing bell! Net worth $${netWorth().toFixed(2)} — short of $${GOAL_CASH}.`, state.won ? 'good' : 'bad');
      return;
    }
    state.day += 1;
    state.dayStartedAt = state.elapsed;
    state.salesToday = 0;
    state.event = drawEvent(random);
    const rolled = nextPrices(state.prices, state.event, random);
    state.prices = rolled.prices;
    state.prevPrices = rolled.prev;
    log(`Day ${state.day} — ${state.event.headline}`, 'event');
  }

  function step(dt) {
    state.elapsed += dt;
    return 0;
  }

  reset();
  return {
    state, reset, buy, pick, typeLetter, clearWord, sell, closeDay, step,
    portfolioValue, netWorth, currentWord, wordValue, log,
  };
}
