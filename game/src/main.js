// Boot and the one loop: input is read every frame, the market advances in fixed 1/60 s
// steps, and the renderer paints what is there. The game moves between four screens: title,
// play, paused and game over. Clicks are hit-tested against the board the renderer drew.
//
// ?seed=N fixes the prices and events. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createMarket } from './state.js';
import {
  ACTION_CLEAR, ACTION_CLOSE, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_SELL, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, hitTest, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const market = createMarket(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/** The state the renderer reads, with the derived money figures attached each frame. */
function viewState() {
  const state = market.state;
  state.portfolio = market.portfolioValue();
  state.netWorth = market.netWorth();
  state.now = state.elapsed;
  return state;
}

function runShot(name) {
  const scene = stageShot(name, market);
  // Freeze the clock past any price flash or floating "+$X": the shot is a still frame.
  market.state.elapsed = 10;
  let painted = 0;
  function paint() {
    renderer.draw(viewState(), market, scene.screen, scene.best, false, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and sales.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    market.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Day 1. Cash $100. Reach $500 net worth by day 10. ${market.state.event.headline}`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    const worth = market.netWorth();
    if (worth > best) {
      best = worth;
      saveBest(best);
    }
    announce(market.state.won
      ? `You beat the market! Net worth $${worth.toFixed(2)}.`
      : `Closing bell. Net worth $${worth.toFixed(2)} — target $500.`);
  }

  function doSell() {
    const before = market.state.cash;
    const value = market.sell();
    if (value > 0) {
      audio.sell();
      renderer.burst(1192, 374, value >= 100);
      announce(`Sold for $${value}. Cash $${market.state.cash.toFixed(2)}.`);
    } else {
      audio.bad();
    }
    return value > 0;
  }

  function doClose() {
    const wasOver = market.state.over;
    market.closeDay();
    audio.bell();
    if (market.state.over && !wasOver) endGame();
    else announce(`Day ${market.state.day}. ${market.state.event.headline}`);
  }

  function handleClick(click) {
    if (!click) return;
    audio.unlock();
    const hit = hitTest(click.x, click.y, screen, market.state);
    if (!hit) return;
    if (hit.kind === 'start') {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (hit.kind === 'buy') {
      if (market.buy(hit.letter)) audio.buy();
      else audio.bad();
    } else if (hit.kind === 'rack') {
      market.pick(hit.index);
      audio.pick();
    } else if (hit.kind === 'sell') doSell();
    else if (hit.kind === 'clear') market.clearWord();
    else if (hit.kind === 'close') doClose();
    else if (hit.kind === 'mute') audio.toggleMute();
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (click) handleClick(click);
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.unlock();
      startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_CONFIRM | ACTION_PAUSE)) screen = SCREEN_PLAY;
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & ACTION_SELL) doSell();
    if (actions & ACTION_CLOSE) doClose();
    if (actions & ACTION_CLEAR) market.clearWord();
    if (actions & ACTION_MUTE) audio.toggleMute();
    for (const letter of input.takeLetters()) market.typeLetter(letter);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        market.step(STEP);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(viewState(), market, screen, best, audio.muted, STEP);
  }

  // Leaving the tab pauses a running game rather than letting the market move unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Word Market. Press Space or click to open the market.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
