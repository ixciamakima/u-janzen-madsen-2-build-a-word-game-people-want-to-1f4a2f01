// Drawing only: the market's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Canvas rectangles and text for the ticker board, the rack, the word bar, the
// how-to-play panel, the log and the end-of-run panel — all of it readable at a glance.
import { DAYS, FIELD, FONT, GOAL_CASH, LETTERS, PALETTE, RACK_MAX } from './config.js';
import { changePercent } from './market.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Tile geometry, shared by drawing and hit-testing so a click lands where the eye sees it. */
const MARKET = { x: 7, y: 128, w: 90, h: 88, gap: 8, cols: 13 };
const RACK = { x: 16, y: 348, w: 44, h: 52, gap: 5 };
const WORD = { x: 700, y: 348, slot: 46, gap: 5 };
const SELL = { x: 1120, y: 348, w: 144, h: 52 };
const CLEAR = { x: 1120, y: 408, w: 144, h: 36 };
const CLOSE = { x: 1008, y: 560, w: 256, h: 64 };
const MUTE = { x: 1008, y: 636, w: 256, h: 52 };

function marketTile(index) {
  const col = index % MARKET.cols;
  const row = Math.floor(index / MARKET.cols);
  return { x: MARKET.x + col * (MARKET.w + MARKET.gap), y: MARKET.y + row * (MARKET.h + MARKET.gap), w: MARKET.w, h: MARKET.h };
}

function rackTile(index) {
  return { x: RACK.x + index * (RACK.w + RACK.gap), y: RACK.y, w: RACK.w, h: RACK.h };
}

function wordSlot(index) {
  return { x: WORD.x + index * (WORD.slot + WORD.gap), y: WORD.y, w: WORD.slot, h: WORD.slot };
}

function inside(rect, x, y) {
  return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
}

/**
 * What a click at logical coordinates hits: a market letter to buy, a rack letter to pick,
 * the sell / clear / close-market / mute buttons — or null when it hits nothing clickable.
 */
export function hitTest(x, y, screen, state) {
  if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_PAUSED) return { kind: 'start' };
  if (inside(CLOSE, x, y)) return { kind: 'close' };
  if (inside(MUTE, x, y)) return { kind: 'mute' };
  if (inside(SELL, x, y)) return { kind: 'sell' };
  if (inside(CLEAR, x, y)) return { kind: 'clear' };
  for (let index = 0; index < LETTERS.length; index += 1) {
    if (inside(marketTile(index), x, y)) return { kind: 'buy', letter: LETTERS[index] };
  }
  for (let index = 0; index < state.rack.length; index += 1) {
    if (inside(rackTile(index), x, y)) return { kind: 'rack', index };
  }
  return null;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const particles = [];
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function money(value) {
    return `$${value.toFixed(2)}`;
  }

  /** Shorten a log line with an ellipsis so it stays inside its panel. */
  function fitText(value, maxWidth, size) {
    context.font = `${size}px ${FONT}`;
    if (context.measureText(value).width <= maxWidth) return value;
    let short = value;
    while (short.length > 4 && context.measureText(`${short}…`).width > maxWidth) short = short.slice(0, -1);
    return `${short}…`;
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawHeader(state, muted) {
    context.fillStyle = PALETTE.board;
    context.fillRect(0, 0, FIELD.width, 56);
    text('WORD MARKET', 16, 36, 30, PALETTE.gold, 'left', '700');
    text('THE LETTER EXCHANGE', 250, 36, 15, PALETTE.muted, 'left');
    text(`DAY ${state.day}/${DAYS}`, 560, 36, 22, PALETTE.text, 'left', '700');
    text(`Cash ${money(state.cash)}`, 700, 36, 22, PALETTE.green, 'left', '700');
    text(`Rack ${money(state.portfolio || 0)}`, 880, 36, 18, PALETTE.muted, 'left');
    text(`Net $${state.netWorth.toFixed(0)}`, 1010, 36, 22, PALETTE.text, 'left', '700');
    // Target bar: net worth against the $500 goal.
    const frac = Math.min(1, state.netWorth / GOAL_CASH);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(1130, 20, 118, 14);
    context.fillStyle = frac >= 1 ? PALETTE.green : PALETTE.gold;
    context.fillRect(1130, 20, 118 * frac, 14);
    text(`Goal $${GOAL_CASH}`, 1130, 50, 13, PALETTE.muted, 'left');
    if (muted) text('MUTED', 1240, 36, 13, PALETTE.red, 'right');
  }

  function drawEventBanner(state) {
    context.fillStyle = '#3a2f10';
    context.fillRect(0, 58, FIELD.width, 32);
    text('TODAY', 16, 80, 15, PALETTE.gold, 'left', '700');
    text(state.event.headline, 90, 80, 18, PALETTE.text, 'left', '600');
    text('Prices move with the news — buy the dip, sell the spike.', 700, 80, 15, PALETTE.muted, 'left');
  }

  function drawMarket(state, now) {
    text('LETTER MARKET — click a letter to buy it', 16, 118, 16, PALETTE.muted, 'left', '600');
    for (let index = 0; index < LETTERS.length; index += 1) {
      const letter = LETTERS[index];
      const tile = marketTile(index);
      const price = state.prices[letter];
      const change = changePercent(state.prices, state.prevPrices, letter);
      const affordable = state.cash >= price;
      // Flash the tile green or red for a moment after the day rolls over.
      const fresh = now - state.dayStartedAt < 0.6;
      context.fillStyle = fresh && change !== 0 ? (change > 0 ? '#1d4d33' : '#4d1d24') : PALETTE.tile;
      roundRect(tile.x, tile.y, tile.w, tile.h, 8);
      context.fill();
      context.strokeStyle = affordable ? PALETTE.panelEdge : '#3a2a2e';
      context.lineWidth = 1;
      context.stroke();
      text(letter, tile.x + tile.w / 2, tile.y + 42, 34, affordable ? PALETTE.text : PALETTE.dim, 'center', '700');
      text(money(price), tile.x + tile.w / 2, tile.y + 68, 15, PALETTE.gold, 'center', '600');
      const arrow = change > 0 ? `▲ +${change}%` : change < 0 ? `▼ ${change}%` : '— 0%';
      text(arrow, tile.x + tile.w / 2, tile.y + 84, 12, change > 0 ? PALETTE.green : change < 0 ? PALETTE.red : PALETTE.dim, 'center');
    }
  }

  function drawRackAndWord(market, state) {
    text(`YOUR RACK  (${state.rack.length}/${RACK_MAX})`, 16, 336, 16, PALETTE.muted, 'left', '600');
    for (let index = 0; index < RACK_MAX; index += 1) {
      const tile = rackTile(index);
      const letter = state.rack[index];
      const picked = state.word.includes(index);
      context.fillStyle = letter ? (picked ? '#3a2f10' : PALETTE.rack) : '#141d31';
      roundRect(tile.x, tile.y, tile.w, tile.h, 6);
      context.fill();
      if (letter) {
        text(letter, tile.x + tile.w / 2, tile.y + 35, 22, picked ? PALETTE.gold : PALETTE.text, 'center', '700');
      }
    }
    text('YOUR WORD — click rack letters, or type', 700, 336, 16, PALETTE.muted, 'left', '600');
    const word = market.currentWord();
    for (let index = 0; index < 8; index += 1) {
      const slot = wordSlot(index);
      const letter = word[index];
      context.fillStyle = letter ? PALETTE.word : '#141d31';
      roundRect(slot.x, slot.y, slot.w, slot.h, 6);
      context.fill();
      if (letter) text(letter, slot.x + slot.w / 2, slot.y + 36, 24, PALETTE.gold, 'center', '700');
    }
    const value = market.wordValue();
    const valid = value > 0;
    context.fillStyle = valid ? PALETTE.sell : '#22304d';
    roundRect(SELL.x, SELL.y, SELL.w, SELL.h, 8);
    context.fill();
    context.strokeStyle = valid ? PALETTE.sellEdge : PALETTE.panelEdge;
    context.stroke();
    text('SELL', SELL.x + SELL.w / 2, SELL.y + 36, 22, valid ? '#ffffff' : PALETTE.dim, 'center', '700');
    context.fillStyle = '#22304d';
    roundRect(CLEAR.x, CLEAR.y, CLEAR.w, CLEAR.h, 8);
    context.fill();
    text('CLEAR', CLEAR.x + CLEAR.w / 2, CLEAR.y + 26, 15, PALETTE.muted, 'center', '600');
    if (word.length > 0) {
      const verdict = valid
        ? `Worth ${money(value)} — ${word.length} letters ×${{ 3: 1.05, 4: 1.12, 5: 1.22, 6: 1.35, 7: 1.5, 8: 1.65 }[word.length]}`
        : word.length < 3 ? `"${word}" — too short (min 3 letters)` : `"${word}" — not in the dictionary`;
      text(verdict, 700, 452, 16, valid ? PALETTE.green : PALETTE.red, 'left', '600');
    } else {
      text('Build a 3–8 letter English word, then SELL it. Longer words pay more.', 700, 452, 16, PALETTE.muted, 'left');
    }
  }

  function drawBottom(state, market) {
    // How-to-play panel: the rules, the controls and the twist, on screen every day.
    context.fillStyle = PALETTE.panel;
    roundRect(16, 470, 620, 234, 10);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.stroke();
    text('HOW TO PLAY', 36, 500, 18, PALETTE.gold, 'left', '700');
    const rules = [
      'BUY letters on the market — cheap letters today can spike tomorrow.',
      'BUILD a 3–8 letter English word from your rack, then SELL it.',
      'Longer words pay more: ×1.05 up to ×1.65. Rare J Q X Z pay +$6 each.',
      'The market buys only 3 words a day — sell your best ones.',
      'Each day brings a market event (Vowel Rush, E Crash, Q Bubble…).',
      'CLOSE MARKET to roll to the next day. Reach $500 net worth by day 10.',
    ];
    rules.forEach((line, i) => text(`•  ${line}`, 36, 528 + i * 26, 15, PALETTE.text, 'left'));
    text('Controls: click to buy & pick · type letters · Enter/S = sell · Esc = clear · N = close market · M = mute', 36, 690, 13, PALETTE.muted, 'left');

    // Market log: the last sales and events, newest on top, trimmed to the panel.
    context.fillStyle = PALETTE.panel;
    roundRect(652, 470, 340, 234, 10);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.stroke();
    text('MARKET LOG', 672, 500, 18, PALETTE.gold, 'left', '700');
    state.log.slice(0, 6).forEach((entry, i) => {
      const color = entry.kind === 'good' ? PALETTE.green : entry.kind === 'bad' ? PALETTE.red : entry.kind === 'event' ? PALETTE.gold : PALETTE.muted;
      text(fitText(entry.text, 300, 14), 672, 528 + i * 26, 14, color, 'left');
    });

    // Close market + sound, bottom right.
    context.fillStyle = PALETTE.close;
    roundRect(CLOSE.x, CLOSE.y, CLOSE.w, CLOSE.h, 10);
    context.fill();
    text(state.day >= DAYS ? 'CLOSE — FINAL BELL' : 'CLOSE MARKET  (N)', CLOSE.x + CLOSE.w / 2, CLOSE.y + 40, 20, '#ffffff', 'center', '700');
    context.fillStyle = PALETTE.panel;
    roundRect(MUTE.x, MUTE.y, MUTE.w, MUTE.h, 8);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.stroke();
    text('SOUND: ON/OFF  (M)', MUTE.x + MUTE.w / 2, MUTE.y + 34, 16, PALETTE.muted, 'center', '600');
    text(`Sold: ${state.wordsSold}   Earned: ${money(state.totalEarned)}`, 1008, 512, 13, PALETTE.muted, 'left');
    text(`Spent: ${money(state.totalSpent)}`, 1008, 536, 13, PALETTE.muted, 'left');
  }

  function drawParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
      context.globalAlpha = Math.min(1, p.life / 0.5);
      context.fillStyle = p.color;
      context.fillRect(p.x - 3, p.y - 3, 6, 6);
    }
    context.globalAlpha = 1;
  }

  function drawFloatingSale(state, now) {
    if (!state.lastSale) return;
    const age = now - state.lastSaleAt;
    if (age > 1.6) return;
    const y = 340 - age * 70;
    context.globalAlpha = Math.max(0, 1 - age / 1.6);
    text(`+${money(state.lastSale.value)}  ${state.lastSale.word}`, 1192, y, 30, PALETTE.green, 'center', '700');
    context.globalAlpha = 1;
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 760;
    const height = 150 + lines.length * 34 + 70;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(8, 12, 22, 0.82)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 12);
    context.fill();
    context.strokeStyle = accent || PALETTE.gold;
    context.lineWidth = 2;
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 46, accent || PALETTE.gold, 'center', '700');
    lines.forEach((line, i) => {
      text(line.text, FIELD.width / 2, y + 128 + i * 34, line.size || 20, line.color || PALETTE.text, 'center', line.weight || '400');
    });
    text(prompt, FIELD.width / 2, y + height - 36, 22, PALETTE.gold, 'center', '600');
  }

  const TITLE_LINES = [
    { text: 'You are a trader on the Letter Exchange. $100 in hand, 10 days, one goal: $500.', size: 20 },
    { text: 'BUY letters when they are cheap. BUILD real words. SELL before the price falls.', size: 20 },
    { text: 'Longer words pay up to ×1.65 — and rare J Q X Z pay +$6 each inside a word.', size: 20 },
    { text: 'The market buys only 3 words a day, so sell your best ones.', size: 20 },
    { text: 'Every day a market event moves prices: Vowel Rush, E Crash, Q Bubble…', size: 20 },
    { text: 'Click a market letter to buy · click rack letters or type to build a word', size: 18, color: PALETTE.muted },
    { text: 'Enter / S = sell · Esc = clear · N = close market · M = mute', size: 18, color: PALETTE.muted },
  ];

  /** Paint one frame: the board, then the HUD or a panel for the screen the game is on. */
  function draw(state, market, screen, best, muted, dt) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.textBaseline = 'alphabetic';
    drawHeader(state, muted);
    drawEventBanner(state);
    drawMarket(state, state.now);
    drawRackAndWord(market, state);
    drawBottom(state, market);
    drawParticles(dt);
    drawFloatingSale(state, state.now);
    if (screen === SCREEN_TITLE) {
      drawPanel('WORD MARKET', TITLE_LINES, 'Click or press Space to open the market');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', [{ text: 'The market waits for you.', size: 20 }], 'Press P or Space to resume');
    } else if (screen === SCREEN_OVER) {
      const won = state.won;
      const lines = [
        { text: won ? `You beat the market! Net worth ${money(state.netWorth)} — target $${GOAL_CASH}.` : `The market beat you. Net worth ${money(state.netWorth)} — target $${GOAL_CASH}.`, size: 22, weight: '600', color: won ? PALETTE.green : PALETTE.red },
        { text: `Final cash ${money(state.cash)}  ·  rack worth ${money(state.portfolio)}  ·  ${state.wordsSold} words sold`, size: 20 },
        { text: `Total earned ${money(state.totalEarned)}  ·  total spent ${money(state.totalSpent)}`, size: 20 },
        { text: `Best net worth: ${money(best)}`, size: 18, color: PALETTE.muted },
      ];
      drawPanel(won ? 'MARKET WINNER' : 'CLOSING BELL', lines, 'Click or press Space to trade again', won ? PALETTE.green : PALETTE.red);
    }
  }

  function burst(x, y, big) {
    const colors = [PALETTE.gold, PALETTE.green, PALETTE.blue, '#ff8fb0', '#ffffff'];
    const count = big ? 90 : 40;
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 120 + Math.random() * 260;
      particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 120,
        life: 0.8 + Math.random() * 0.7, color: colors[i % colors.length],
      });
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, burst };
}
