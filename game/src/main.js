// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and full time. Behind
// the title the match plays itself, so the panel sits over a living pitch.
//
// ?seed=N fixes the random pattern. ?shot=start|play|goal|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { EVENT_GOAL, EVENT_OVER, PHASE_OVER, createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { autopilot, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best margin then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, null);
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
  // One-shot orders, taken by the next world step and then cleared.
  let pendingPass = false;
  let pendingShoot = null;

  // Screen readers (and anyone watching the page's text) hear the screen changes and goals.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    pendingPass = false;
    pendingShoot = null;
    screen = SCREEN_PLAY;
    announce('Playing. Ember Rovers kick off. Two minutes on the clock.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const margin = world.state.score.home - world.state.score.away;
    if (margin > best) {
      best = margin;
      saveBest(best);
    }
    announce(`Full time. Ember Rovers ${world.state.score.home}, Harbour Blues ${world.state.score.away}. Best margin ${best}.`);
  }

  function humanControl() {
    const control = {
      dir: input.direction(),
      sprint: input.sprinting(),
      pass: pendingPass,
      shoot: pendingShoot,
    };
    pendingPass = false;
    pendingShoot = null;
    return control;
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClickShot();
    if (screen === SCREEN_PLAY && click) pendingShoot = click;
    if (actions & ACTION_PASS && screen === SCREEN_PLAY) pendingPass = true;
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_RESTART && screen === SCREEN_OVER) startGame();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // Attract mode: the match plays itself behind the panel; a finished one restarts.
      world.step(STEP, autopilot(world.state, world.random));
      if (world.state.phase === PHASE_OVER) world.reset();
      return;
    }
    const events = world.step(STEP, humanControl());
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_GOAL) announce(world.state.message);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, screen === SCREEN_PLAY ? input.pointer() : null);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // The play-test driver reads the live state and steers through this hook.
  window.__derby = {
    get state() {
      return world.state;
    },
    get screen() {
      return screen;
    },
    autopilot: () => autopilot(world.state, world.random),
  };

  announce('Derby at Dusk. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
