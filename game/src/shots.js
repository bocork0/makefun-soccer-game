// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules
// forward from a fresh world, steered by the same autopilot the AI uses for the human's
// player, so the frame is what a short game really looks like and the same seed always
// gives the same frame. Nothing is drawn by hand for a screenshot: the goal scene scores
// through the real goal detection, and the end scene plays a whole match to the whistle.

import { PITCH, STEP } from './config.js';
import { EVENT_GOAL, EVENT_OVER, PHASE_OVER } from './world.js';
import { decideControl } from './ai.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 28;
const MATCH_LIMIT_SECONDS = 200;

/** What the autopilot would do as the human's player: the AI's own decision. */
export function autopilot(state, random) {
  return decideControl(state, state.controlled, random);
}

/** Run the world forward with the autopilot until `stop` says so, or the limit is hit. */
function runFor(world, seconds, stop) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const events = world.step(STEP, autopilot(world.state, world.random));
    if (stop && stop(events)) return events;
  }
  return 0;
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is start) and
 * return the screen to draw over it and the best margin to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    runFor(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'goal') {
    // Play for a real goal first; if none comes, stage a set piece and let the real
    // physics carry it over the line — the goal is still detected by the rules.
    let scored = false;
    runFor(world, 60, (events) => {
      if (events & EVENT_GOAL) scored = true;
      return scored;
    });
    if (!scored) {
      const ball = world.state.ball;
      ball.owner = null;
      ball.receiver = null;
      ball.x = PITCH.x + PITCH.width - 200;
      // Aimed at the far corner, off the keeper's line, so the real goal
      // detection carries it over — with the keeper caught at the near post.
      const keeper = world.state.players.find((p) => p.team === 'away' && p.role === 'GK');
      keeper.y = PITCH.y + PITCH.height / 2 - 70;
      ball.y = PITCH.y + PITCH.height / 2 + 60;
      ball.z = 0;
      ball.vx = 620;
      ball.vy = 0;
      ball.vz = 120;
      ball.lastTouch = 'home';
      runFor(world, 2, (events) => Boolean(events & EVENT_GOAL));
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    runFor(world, MATCH_LIMIT_SECONDS, (events) => Boolean(events & EVENT_OVER));
    const margin = Math.max(0, world.state.score.home - world.state.score.away);
    return { screen: world.state.phase === PHASE_OVER ? SCREEN_OVER : SCREEN_PLAY, best: margin };
  }
  runFor(world, START_SECONDS);
  return { screen: SCREEN_TITLE, best: 0 };
}
