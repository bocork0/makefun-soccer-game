// Derby at Dusk — the brains of the nine players the human does not control, and of the
// human's own player when the autopilot drives it (screenshots, play-tests). One job:
// given the world, decide where a player runs, and when they pass or shoot.

import { GOAL, PITCH, PLAYER } from './config.js';
import { goalCentre } from './world.js';

/** A slot's spot on the pitch; the away team mirrors it (they attack the other way). */
export function formationSpot(team, slot) {
  const fx = team === 'home' ? slot.fx : 1 - slot.fx;
  return {
    x: PITCH.x + fx * PITCH.width,
    y: PITCH.y + slot.fy * PITCH.height,
  };
}

/** A direction from `from` toward `to`, normalised; zero when already there. */
function dirTo(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 10) return { x: 0, y: 0, dist };
  return { x: dx / dist, y: dy / dist, dist };
}

/** Where a player stands when the ball is elsewhere: their spot, pulled toward the ball. */
function supportSpot(state, player) {
  const anchor = formationSpot(player.team, { fx: playerAnchorFx(player), fy: playerAnchorFy(player) });
  const ball = state.ball;
  return {
    x: Math.max(PITCH.x + PLAYER.radius, Math.min(PITCH.x + PITCH.width - PLAYER.radius, anchor.x + (ball.x - anchor.x) * 0.28)),
    y: Math.max(PITCH.y + PLAYER.radius, Math.min(PITCH.y + PITCH.height - PLAYER.radius, anchor.y + (ball.y - anchor.y) * 0.28)),
  };
}

/** A player's formation anchor, from their role and number (stable per player). */
function playerAnchorFx(player) {
  if (player.role === 'GK') return 0.05;
  if (player.role === 'DF') return 0.24;
  if (player.role === 'MF') return player.number === 8 ? 0.45 : 0.45;
  return 0.68;
}
function playerAnchorFy(player) {
  if (player.role === 'GK') return 0.5;
  if (player.role === 'DF') return 0.5;
  if (player.role === 'MF') return player.number === 8 ? 0.28 : 0.72;
  return 0.5;
}

/** Where the keeper stands: on the line, halfway between the ball and the centre of the
 * goal — so a corner is open — and diving at a fast ball already heading for the goal.
 * The dive reads the ball's line, but a keeper guesses: the read is off by a little
 * either way, so a well-placed shot sometimes beats them and sometimes does not.
 * While an opponent carries the ball close in, the keeper comes off the line to cut
 * the angle — the ball reaches them sooner and the corners narrow. */
function keeperSpot(state, player, random) {
  const own = goalCentre(player.team === 'home' ? 'away' : 'home');
  const centreY = PITCH.y + PITCH.height / 2;
  const attack = player.team === 'home' ? 1 : -1;
  let y = (state.ball.y + centreY) / 2;
  const ball = state.ball;
  const carrier = ball.owner;
  const ballToGoal = Math.hypot(ball.x - own.x, ball.y - own.y);
  const offLine = carrier && carrier.team !== player.team && ballToGoal < 320 ? 64 : 26;
  const towardOwnGoal = (player.team === 'home' && ball.vx < -200) || (player.team === 'away' && ball.vx > 200);
  if (!ball.owner && towardOwnGoal) {
    const timeToLine = Math.abs((own.x - ball.x) / Math.max(1, Math.abs(ball.vx)));
    y = ball.y + ball.vy * timeToLine + (random() - 0.5) * 90;
  }
  return {
    x: own.x - attack * offLine,
    y: Math.max(centreY - GOAL.mouth / 2 + 24, Math.min(centreY + GOAL.mouth / 2 - 24, y)),
  };
}

function chase(state, player, point, sprint) {
  const d = dirTo(player, point);
  const wantSprint = sprint === true || (sprint === 'far' && d.dist > 180);
  return { dir: { x: d.x, y: d.y }, sprint: wantSprint, pass: false, shoot: null };
}

/**
 * One decision for one player: where to run, whether to sprint, pass or shoot.
 * The carrier dribbles at goal, shoots in range, and passes when pressed; everyone else
 * chases the ball, marks, or holds a shifted formation spot.
 */
export function decideControl(state, player, random) {
  const ball = state.ball;
  const goal = goalCentre(player.team);
  const carrier = ball.owner;

  if (carrier === player) {
    const d = dirTo(player, goal);
    // Defenders and keepers clear the ball upfield instead of carrying it at goal.
    if (player.role === 'DF' || player.role === 'GK') {
      return { dir: { x: d.x, y: d.y }, sprint: false, pass: true, shoot: null };
    }
    if (d.dist < 140) {
      // Shoot at a corner: usually the far one from the keeper, sometimes the near
      // one — a keeper shading to the far post leaves the near post open.
      const keeper = state.players.find((p) => p.team !== player.team && p.role === 'GK');
      const farCorner = keeper && keeper.y < goal.y ? goal.y + GOAL.mouth / 2 - 26 : goal.y - GOAL.mouth / 2 + 26;
      const nearCorner = 2 * goal.y - farCorner;
      const corner = random() < 0.7 ? farCorner : nearCorner;
      const wobble = (random() - 0.5) * 60;
      return { dir: { x: 0, y: 0 }, sprint: false, pass: false, shoot: { x: goal.x, y: corner + wobble } };
    }
    // The nearest opponent pressing the carrier.
    let closestOpp = Infinity;
    let closest = null;
    for (const opp of state.players) {
      if (opp.team === player.team) continue;
      const dist = Math.hypot(opp.x - player.x, opp.y - player.y);
      if (dist < closestOpp) {
        closestOpp = dist;
        closest = opp;
      }
    }
    if (closestOpp < 32) {
      // A teammate ahead of the ball is worth the pass; otherwise dodge around the
      // presser instead of giving the ball away — a carrier who always passes under
      // pressure never reaches the final third.
      let bestAhead = -Infinity;
      for (const mate of state.players) {
        if (mate.team !== player.team || mate === player) continue;
        const dx = mate.x - player.x;
        const dy = mate.y - player.y;
        const dist = Math.hypot(dx, dy);
        const ahead = (dx * player.faceX + dy * player.faceY) / Math.max(1, dist);
        bestAhead = Math.max(bestAhead, ahead * 2 - dist / 400);
      }
      if (bestAhead > 0.2 && random() < 0.55) {
        return { dir: { x: d.x, y: d.y }, sprint: false, pass: true, shoot: null };
      }
      const awayX = player.x - closest.x;
      const awayY = player.y - closest.y;
      const awayLen = Math.hypot(awayX, awayY) || 1;
      const dir = { x: d.x + (awayX / awayLen) * 0.9, y: d.y + (awayY / awayLen) * 0.9 };
      const len = Math.hypot(dir.x, dir.y) || 1;
      return { dir: { x: dir.x / len, y: dir.y / len }, sprint: true, pass: false, shoot: null };
    }
    // Dribble at goal, weaving a little so the run reads on screen.
    const weave = Math.sin((player.x + player.number * 97) / 90) * 0.35;
    const dir = { x: d.x - d.y * weave, y: d.y + d.x * weave };
    const len = Math.hypot(dir.x, dir.y) || 1;
    return { dir: { x: dir.x / len, y: dir.y / len }, sprint: d.dist > 200, pass: false, shoot: null };
  }

  if (player.role === 'GK') {
    // A keeper rushes a loose ball close to goal; otherwise holds the line, and
    // sprints across it when a fast ball is already heading for the goal.
    if (!carrier && Math.hypot(ball.x - player.x, ball.y - player.y) < 150) {
      return chase(state, player, { x: ball.x, y: ball.y }, false);
    }
    const diving = !carrier && ((player.team === 'home' && ball.vx < -200) || (player.team === 'away' && ball.vx > 200));
    return chase(state, player, keeperSpot(state, player, random), diving);
  }

  if (carrier && carrier.team !== player.team) {
    // Defending: the closest man presses the carrier, the rest hold shape.
    let nearestDist = Infinity;
    let nearest = null;
    for (const mate of state.players) {
      if (mate.team !== player.team || mate.role === 'GK') continue;
      const dist = Math.hypot(mate.x - carrier.x, mate.y - carrier.y);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = mate;
      }
    }
    if (nearest === player) return chase(state, player, { x: carrier.x + carrier.vx * 0.2, y: carrier.y + carrier.vy * 0.2 }, true);
    return chase(state, player, supportSpot(state, player), false);
  }

  if (!carrier) {
    // Loose ball: the intended receiver and the closest man go for it.
    if (ball.receiver === player) return chase(state, player, { x: ball.x + ball.vx * 0.3, y: ball.y + ball.vy * 0.3 }, true);
    let nearestDist = Infinity;
    let nearest = null;
    for (const mate of state.players) {
      if (mate.team !== player.team || mate.role === 'GK') continue;
      const dist = Math.hypot(mate.x - ball.x, mate.y - ball.y);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = mate;
      }
    }
    if (nearest === player) return chase(state, player, { x: ball.x, y: ball.y }, true);
    return chase(state, player, supportSpot(state, player), false);
  }

  // Our team has the ball: push up into the shifted shape.
  return chase(state, player, supportSpot(state, player), false);
}
