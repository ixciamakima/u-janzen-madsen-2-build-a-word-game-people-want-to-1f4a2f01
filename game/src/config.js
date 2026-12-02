// Word Market — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Days in one market run; the goal is a net worth of GOAL_CASH by the end of day 10. */
export const DAYS = 10;
export const START_CASH = 100;
export const GOAL_CASH = 500;

/** Base price of each letter on the opening bell (day 1, before drift and events). */
export const BASE_PRICE = {
  A: 3, B: 7, C: 6, D: 6, E: 2, F: 8, G: 8, H: 6, I: 3, J: 18, K: 12, L: 5, M: 6,
  N: 4, O: 3, P: 6, Q: 22, R: 4, S: 4, T: 4, U: 4, V: 14, W: 8, X: 20, Y: 8, Z: 24,
};

export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/** Rare letters pay a flat bonus when sold inside a word. */
export const RARE = new Set(['J', 'Q', 'X', 'Z']);
export const RARE_BONUS = 6;

/** The market only buys this many words a day — pick your best ones. */
export const SALES_PER_DAY = 3;

/** Sell multiplier by word length: longer words are worth more than their letters. */
export const LENGTH_MULT = { 3: 1.05, 4: 1.12, 5: 1.22, 6: 1.35, 7: 1.5, 8: 1.65 };

export const MIN_WORD = 3;
export const MAX_WORD = 8;

/** Daily price walk: each letter moves by (rand - DRIFT_BIAS) * DRIFT_RANGE. */
export const DRIFT_RANGE = 0.34;
export const DRIFT_BIAS = 0.46; // slightly below 0.5, so prices creep upward over the run
export const PRICE_MIN = 1;
export const PRICE_MAX = 90;

/** How many letters the rack can hold at once. */
export const RACK_MAX = 14;

export const PALETTE = {
  backdrop: '#0d1420',
  board: '#111a2b',
  panel: '#182238',
  panelEdge: '#2b3a5c',
  text: '#f2f5fa',
  muted: '#9aa8c2',
  dim: '#6b7a97',
  green: '#2fd67a',
  red: '#ff5d6c',
  gold: '#ffc94d',
  blue: '#4fc3f7',
  tile: '#22304d',
  tileHot: '#2c3f66',
  rack: '#1d2c49',
  word: '#3a2f10',
  sell: '#1f9d55',
  sellEdge: '#2fd67a',
  close: '#8a5cf6',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best net worth is kept between visits (this browser only). */
export const BEST_KEY = 'word-market.best';
