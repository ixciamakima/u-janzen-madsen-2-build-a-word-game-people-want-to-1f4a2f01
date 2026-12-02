// The letter market: prices, the daily random walk and the day's event. Pure numbers, no
// drawing and no browser in it — state.js owns the player's cash, rack and word.
import { BASE_PRICE, DRIFT_BIAS, DRIFT_RANGE, LETTERS, PRICE_MAX, PRICE_MIN } from './config.js';

const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);
const CONSONANTS = new Set(LETTERS.filter((letter) => !VOWELS.has(letter)));

/**
 * One day's market event: a name, a headline for the banner, and the letters it moves with
 * the multiplier it applies to them. Events are drawn from the seeded random, so the same
 * seed always deals the same ten days.
 */
export const EVENTS = [
  { name: 'Vowel Rush', headline: 'VOWEL RUSH — vowels +40%', letters: VOWELS, mult: 1.4 },
  { name: 'E Crash', headline: 'E CRASH — E falls 50%', letters: new Set(['E']), mult: 0.5 },
  { name: 'Q Bubble', headline: 'Q BUBBLE — Q soars +80%', letters: new Set(['Q']), mult: 1.8 },
  { name: 'Consonant Rally', headline: 'CONSONANT RALLY — consonants +25%', letters: CONSONANTS, mult: 1.25 },
  { name: 'Z Gold Rush', headline: 'Z GOLD RUSH — Z doubles', letters: new Set(['Z']), mult: 2.0 },
  { name: 'Market Calm', headline: 'MARKET CALM — everything −10%', letters: new Set(LETTERS), mult: 0.9 },
  { name: 'Scrabble Fever', headline: 'SCRABBLE FEVER — J, X, Q, Z +60%', letters: new Set(['J', 'X', 'Q', 'Z']), mult: 1.6 },
  { name: 'Short Word Boom', headline: 'SHORT WORD BOOM — A, E, T, S +30%', letters: new Set(['A', 'E', 'T', 'S']), mult: 1.3 },
  { name: 'Alphabet Soup', headline: 'ALPHABET SOUP — every letter +15%', letters: new Set(LETTERS), mult: 1.15 },
  { name: 'Bear Market', headline: 'BEAR MARKET — every letter −20%', letters: new Set(LETTERS), mult: 0.8 },
];

/** The opening prices: each letter at its base price, no change yet. */
export function openingPrices() {
  const prices = {};
  const prev = {};
  for (const letter of LETTERS) {
    prices[letter] = BASE_PRICE[letter];
    prev[letter] = BASE_PRICE[letter];
  }
  return { prices, prev };
}

/** Pick the day's event from the seeded random. */
export function drawEvent(random) {
  return EVENTS[Math.floor(random() * EVENTS.length)];
}

/**
 * Roll prices forward one day: each letter walks by a seeded random amount, then the day's
 * event multiplier applies to its letters. Returns the new prices and the previous ones, so
 * the board can show each letter's daily change.
 */
export function nextPrices(prices, event, random) {
  const prev = { ...prices };
  const next = {};
  for (const letter of LETTERS) {
    let price = prices[letter] * (1 + (random() - DRIFT_BIAS) * DRIFT_RANGE);
    if (event.letters.has(letter)) price *= event.mult;
    next[letter] = Math.max(PRICE_MIN, Math.min(PRICE_MAX, Math.round(price * 100) / 100));
  }
  return { prices: next, prev };
}

/** A letter's change since yesterday, as a signed percent, for the ticker arrows. */
export function changePercent(prices, prev, letter) {
  const before = prev[letter] || prices[letter];
  return Math.round(((prices[letter] - before) / before) * 100);
}
