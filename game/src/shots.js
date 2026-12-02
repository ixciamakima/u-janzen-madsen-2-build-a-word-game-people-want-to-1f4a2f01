// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh market for a fixed number of days, steered by a simple autopilot (find the
// most profitable word it can afford, buy the missing letters, sell it, repeat), so the frame
// is what a real game looks like and the same seed always gives the same frame.
import { RACK_MAX } from './config.js';
import { WORDS } from './words.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** The most profitable word the player can afford right now, or null when none pays. */
function bestWord(market, minLength) {
  const state = market.state;
  let best = null;
  for (const word of WORDS) {
    if (word.length < minLength) continue;
    const rackCount = {};
    for (const letter of state.rack) rackCount[letter] = (rackCount[letter] || 0) + 1;
    let cost = 0;
    let needed = 0;
    for (const letter of word) {
      if (rackCount[letter] > 0) rackCount[letter] -= 1;
      else {
        cost += state.prices[letter];
        needed += 1;
      }
    }
    if (state.rack.length + needed > RACK_MAX) continue;
    if (cost > state.cash) continue;
    const value = market.wordValue(word);
    if (value <= cost) continue;
    const profit = value - cost;
    if (best === null || profit > best.profit) best = { word, cost, value, profit };
  }
  return best;
}

/** Buy the missing letters of `word`, build it in the word bar and sell it. */
function tradeWord(market, word) {
  const state = market.state;
  const rackCount = {};
  for (const letter of state.rack) rackCount[letter] = (rackCount[letter] || 0) + 1;
  for (const letter of word) {
    if (rackCount[letter] > 0) rackCount[letter] -= 1;
    else if (!market.buy(letter)) return false;
  }
  for (const letter of word) market.typeLetter(letter);
  return market.sell() > 0;
}

/** One trading day: sell up to three profitable words, then close the market. */
function tradeDay(market) {
  for (let trade = 0; trade < 3; trade += 1) {
    const found = bestWord(market, 5);
    if (found === null) break;
    if (!tradeWord(market, found.word)) break;
  }
  market.closeDay();
}

/**
 * Set `market` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best net worth to show.
 */
export function stageShot(name, market) {
  market.reset();
  if (name !== 'play' && name !== 'end') {
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    // Three full trading days, then day 4: buy the letters of a long word and leave it
    // built in the word bar, unsold, so the shot shows the sale about to happen.
    for (let day = 0; day < 3; day += 1) tradeDay(market);
    const found = bestWord(market, 6);
    if (found !== null) {
      const state = market.state;
      const rackCount = {};
      for (const letter of state.rack) rackCount[letter] = (rackCount[letter] || 0) + 1;
      for (const letter of found.word) {
        if (rackCount[letter] > 0) rackCount[letter] -= 1;
        else market.buy(letter);
      }
      for (const letter of found.word) market.typeLetter(letter);
    }
    return { screen: SCREEN_PLAY, best: market.netWorth() };
  }
  // End: trade all ten days to the closing bell.
  for (let day = 0; day < 10; day += 1) tradeDay(market);
  return { screen: market.state.over ? SCREEN_OVER : SCREEN_PLAY, best: market.netWorth() };
}
