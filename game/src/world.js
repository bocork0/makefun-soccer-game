// Derby at Dusk — the match itself: players, the ball, goals, the clock and stamina.
// Everything here is pure rules: no drawing, no input. A step advances the world by dt
// seconds and returns EVENT_* flags for what happened in that step.

import { BALL, FORMATION, GOAL, GOAL_CELEBRATION, MATCH_SECONDS, PITCH, PLAYER, TEAMS } from './config.js';
import { decideControl, formationSpot } from './ai.js';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;

export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_OVER = 'over';

const CROWD_COLOURS = ['#e599f7', '#ffa94d', '#74c0fc', '#ff8787', '#ffe066', '#b2f2bb'];

/** The centre of a team's goal mouth (where shots aim and keepers stand). */
export function goalCentre(team) {
  const x = team === 'home' ? PITCH.x + PITCH.width : PITCH.x;
  return { x, y: PITCH.y + PITCH.height / 2 };
}

function makePlayers() {
  const players = [];
  for (const team of ['home', 'away']) {
    for (const slot of FORMATION) {
      const spot = formationSpot(team, slot);
      players.push({
        team,
        role: slot.role,
        name: slot.name,
        number: slot.number,
        x: spot.x,
        y: spot.y,
        vx: 0,
        vy: 0,
        stamina: PLAYER.staminaMax,
        faceX: TEAMS[team].attack,
        faceY: 0,
        controlled: false,
      });
    }
  }
  return players;
}

function makeCrowd(random) {
  const crowd = [];
  const strips = [
    { x0: PITCH.x - 70, x1: PITCH.x + PITCH.width + 70, y0: PITCH.y - 78, y1: PITCH.y - 18 },
    { x0: PITCH.x - 70, x1: PITCH.x + PITCH.width + 70, y0: PITCH.y + PITCH.height + 18, y1: PITCH.y + PITCH.height + 78 },
    { x0: PITCH.x - 70, x1: PITCH.x - 14, y0: PITCH.y, y1: PITCH.y + PITCH.height },
    { x0: PITCH.x + PITCH.width + 14, x1: PITCH.x + PITCH.width + 70, y0: PITCH.y, y1: PITCH.y + PITCH.height },
  ];
  for (const strip of strips) {
    const count = Math.floor(((strip.x1 - strip.x0) * (strip.y1 - strip.y0)) / 260);
    for (let i = 0; i < count; i += 1) {
      crowd.push({
        x: strip.x0 + random() * (strip.x1 - strip.x0),
        y: strip.y0 + random() * (strip.y1 - strip.y0),
        colour: CROWD_COLOURS[Math.floor(random() * CROWD_COLOURS.length)],
        phase: random() * Math.PI * 2,
      });
    }
  }
  return crowd;
}

export function createWorld(random) {
  const world = {
    random,
    state: null,
  };
  world.reset = function reset() {
    const players = makePlayers();
    const crowd = makeCrowd(random);
    world.state = {
      timeLeft: MATCH_SECONDS,
      score: { home: 0, away: 0 },
      shots: { home: 0, away: 0 },
      phase: PHASE_KICKOFF,
      phaseTimer: 1.0,
      kickoffTeam: 'home',
      players,
      crowd,
      crowdExcite: 0.25,
      ball: { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, receiver: null, lastTouch: 'home', lastPlayer: null, kicker: null, kickerGrace: 0, kickShield: 0 },
      goalScorer: null,
      message: '',
      endReason: '',
      controlled: null,
    };
    placeKickoff(world.state);
    return world.state;
  };
  world.step = function step(dt, human) {
    return stepWorld(world.state, dt, human, random);
  };
  world.reset();
  return world;
}

/** Put both teams on their formation spots; the kickoff team's striker takes the ball. */
function placeKickoff(state) {
  for (const player of state.players) {
    const slot = FORMATION.find((s) => s.role === player.role && s.name === player.name);
    const spot = formationSpot(player.team, slot);
    player.x = spot.x;
    player.y = spot.y;
    player.vx = 0;
    player.vy = 0;
    player.stamina = PLAYER.staminaMax;
    player.faceX = TEAMS[player.team].attack;
    player.faceY = 0;
    player.controlled = false;
  }
  const striker = state.players.find((p) => p.team === state.kickoffTeam && p.role === 'FW');
  striker.x = PITCH.x + PITCH.width / 2;
  striker.y = PITCH.y + PITCH.height / 2;
  const ball = state.ball;
  ball.x = striker.x;
  ball.y = striker.y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = striker;
  ball.receiver = null;
  ball.lastTouch = state.kickoffTeam;
  ball.lastPlayer = striker;
  ball.kicker = null;
  ball.kickerGrace = 0;
  state.controlled = striker;
  striker.controlled = true;
  state.message = state.kickoffTeam === 'home' ? 'Kick-off — Ember Rovers' : 'Kick-off — Harbour Blues';
}

function speedFactor(player) {
  return PLAYER.tiredFloor + (1 - PLAYER.tiredFloor) * (player.stamina / PLAYER.staminaMax);
}

function movePlayer(player, dir, sprint, dt) {
  const topSpeed = sprint && player.stamina > 1
    ? (player.role === 'GK' ? PLAYER.keeperDiveSpeed : PLAYER.sprintSpeed)
    : PLAYER.speed;
  const wantSpeed = topSpeed * speedFactor(player);
  const tx = dir.x * wantSpeed;
  const ty = dir.y * wantSpeed;
  const ease = Math.min(1, (PLAYER.accel / Math.max(1, wantSpeed)) * dt);
  player.vx += (tx - player.vx) * ease;
  player.vy += (ty - player.vy) * ease;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = Math.max(PITCH.x + PLAYER.radius, Math.min(PITCH.x + PITCH.width - PLAYER.radius, player.x));
  player.y = Math.max(PITCH.y + PLAYER.radius, Math.min(PITCH.y + PITCH.height - PLAYER.radius, player.y));
  if (Math.abs(player.vx) + Math.abs(player.vy) > 20) {
    const len = Math.hypot(player.vx, player.vy);
    player.faceX = player.vx / len;
    player.faceY = player.vy / len;
  }
  if (sprint && (dir.x !== 0 || dir.y !== 0)) player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
  else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.regen * dt);
}

/** The teammate a pass should find: ahead of the passer first, nearest otherwise. */
function pickPassTarget(state, passer) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.team !== passer.team || mate === passer) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const dist = Math.hypot(dx, dy);
    const ahead = (dx * passer.faceX + dy * passer.faceY) / Math.max(1, dist);
    const score = ahead * 2 - dist / 400;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function passBall(state, passer) {
  const target = pickPassTarget(state, passer);
  if (!target) return;
  const ball = state.ball;
  const leadX = target.x + target.vx * 0.25;
  const leadY = target.y + target.vy * 0.25;
  const dx = leadX - ball.x;
  const dy = leadY - ball.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  ball.vx = (dx / dist) * BALL.passSpeed;
  ball.vy = (dy / dist) * BALL.passSpeed;
  ball.vz = 0;
  ball.owner = null;
  ball.receiver = target;
  ball.lastTouch = passer.team;
  ball.lastPlayer = passer;
  // The passer cannot swallow their own pass back for a moment, and for the first
  // instants the ball leaves the foot cleanly — no one standing at the passer's
  // heels can smother it before it is on its way.
  ball.kicker = passer;
  ball.kickerGrace = 0.4;
  ball.kickShield = 0.15;
}

function shootBall(state, shooter, target) {
  const ball = state.ball;
  const dx = target.x - ball.x;
  const dy = target.y - ball.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  ball.vx = (dx / dist) * BALL.shotSpeed;
  ball.vy = (dy / dist) * BALL.shotSpeed;
  ball.vz = BALL.riseSpeed;
  ball.owner = null;
  ball.receiver = null;
  ball.lastTouch = shooter.team;
  ball.lastPlayer = shooter;
  // The shooter cannot swallow their own shot back for a moment. Unlike a pass,
  // a shot gets no clean-leave shield: a keeper or defender in its path may stop it.
  ball.kicker = shooter;
  ball.kickerGrace = 0.4;
  state.shots[shooter.team] += 1;
  // A shot on goal lifts the crowd a little even before it lands.
  const goal = goalCentre(shooter.team);
  if (Math.abs(target.x - goal.x) < 120 && Math.abs(target.y - goal.y) < GOAL.mouth) {
    state.crowdExcite = Math.min(1, state.crowdExcite + 0.25);
  }
}

/** A loose ball near a player: trapped when slow, deflected when fast or high — except
 * the intended receiver, who is expecting the pass and traps it at any pace, and except
 * the kicker, who cannot swallow their own pass or shot back while the grace lasts. */
function trapOrDeflect(state, player, random) {
  const ball = state.ball;
  if (ball.owner || ball.z > 45) return;
  if (ball.kickShield > 0) return;
  if (ball.kicker === player && ball.kickerGrace > 0) return;
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist > PLAYER.radius + BALL.radius + 3) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  // A keeper catches most shots cleanly — only the fastest close rockets are parried
  // back into play. Everyone else traps a slow ball and deflects a fast one.
  const catchSpeed = player.role === 'GK' ? 450 : BALL.trapSpeed;
  if (speed < catchSpeed || ball.receiver === player) {
    ball.owner = player;
    ball.receiver = null;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.z = 0;
    ball.lastTouch = player.team;
    ball.lastPlayer = player;
  } else {
    const nx = dx / Math.max(1, dist);
    const ny = dy / Math.max(1, dist);
    ball.vx = nx * speed * 0.5 + player.vx * 0.4 + (random() - 0.5) * 60;
    ball.vy = ny * speed * 0.5 + player.vy * 0.4 + (random() - 0.5) * 60;
  }
}

/** A defender close to the carrier can poke the ball loose. */
function tryTackle(state, carrier, random, dt) {
  for (const opp of state.players) {
    if (opp.team === carrier.team) continue;
    const dist = Math.hypot(opp.x - carrier.x, opp.y - carrier.y);
    if (dist < PLAYER.radius + 14 && random() < dt * 0.6) {
      const angle = random() * Math.PI * 2;
      const ball = state.ball;
      ball.vx = Math.cos(angle) * 230;
      ball.vy = Math.sin(angle) * 230;
      ball.owner = null;
      ball.receiver = null;
      ball.lastTouch = opp.team;
      ball.lastPlayer = opp;
      // The tackled carrier cannot win the loose ball straight back.
      ball.kicker = carrier;
      ball.kickerGrace = 0.35;
      return true;
    }
  }
  return false;
}

function stepBall(state, dt) {
  const ball = state.ball;
  if (ball.kickerGrace > 0) ball.kickerGrace = Math.max(0, ball.kickerGrace - dt);
  if (ball.kickShield > 0) ball.kickShield = Math.max(0, ball.kickShield - dt);
  if (ball.owner) {
    const carrier = ball.owner;
    ball.x = carrier.x + carrier.faceX * (PLAYER.radius + BALL.radius + 1);
    ball.y = carrier.y + carrier.faceY * (PLAYER.radius + BALL.radius + 1);
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    return null;
  }
  const drag = Math.max(0, 1 - BALL.friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= BALL.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 60 ? -ball.vz * 0.35 : 0;
    }
  }
  const top = PITCH.y + BALL.radius;
  const bottom = PITCH.y + PITCH.height - BALL.radius;
  if (ball.y < top) {
    ball.y = top;
    ball.vy = Math.abs(ball.vy) * 0.55;
  } else if (ball.y > bottom) {
    ball.y = bottom;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  const centreY = PITCH.y + PITCH.height / 2;
  const inMouth = Math.abs(ball.y - centreY) < GOAL.mouth / 2 && ball.z < 70;
  const left = PITCH.x + BALL.radius;
  const right = PITCH.x + PITCH.width - BALL.radius;
  if (ball.x < left) {
    if (inMouth && ball.vx < 0) return 'away';
    ball.x = left;
    ball.vx = Math.abs(ball.vx) * 0.55;
  } else if (ball.x > right) {
    if (inMouth && ball.vx > 0) return 'home';
    ball.x = right;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  return null;
}

function scoreGoal(state, team) {
  state.score[team] += 1;
  state.phase = PHASE_GOAL;
  state.phaseTimer = GOAL_CELEBRATION;
  const last = state.ball.lastPlayer;
  const scorer = last && last.team === team ? last : state.players.find((p) => p.team === team && p.role === 'FW');
  state.goalScorer = { team, name: scorer.name, number: scorer.number };
  state.message = `${scorer.name} scores for ${TEAMS[team].name}`;
  state.crowdExcite = 1;
  state.kickoffTeam = team === 'home' ? 'away' : 'home';
}

/** Who the human controls: the carrier when we have it, else the closest to the ball. */
function autoSwitch(state) {
  const ball = state.ball;
  let next = null;
  if (ball.owner && ball.owner.team === 'home') next = ball.owner;
  else {
    let best = Infinity;
    for (const player of state.players) {
      if (player.team !== 'home') continue;
      const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
      if (dist < best) {
        best = dist;
        next = player;
      }
    }
  }
  if (next && next !== state.controlled) {
    if (state.controlled) state.controlled.controlled = false;
    state.controlled = next;
    next.controlled = true;
  }
}

function stepWorld(state, dt, human, random) {
  let events = 0;
  state.crowdExcite = Math.max(0.12, state.crowdExcite - 0.12 * dt);

  if (state.phase === PHASE_OVER) return events;
  if (state.phase === PHASE_KICKOFF) {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) {
      state.phase = PHASE_PLAY;
      state.message = '';
    }
    return events;
  }
  if (state.phase === PHASE_GOAL) {
    state.phaseTimer -= dt;
    stepBall(state, dt);
    if (state.phaseTimer <= 0) {
      placeKickoff(state);
      state.phase = PHASE_KICKOFF;
      state.phaseTimer = 0.9;
    }
    return events;
  }

  // PHASE_PLAY
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.phase = PHASE_OVER;
    state.endReason = 'fulltime';
    const { home, away } = state.score;
    state.message = home === away ? 'Full time — honours even' : home > away ? 'Full time — Ember Rovers win!' : 'Full time — Harbour Blues win!';
    return EVENT_OVER;
  }

  const ball = state.ball;

  // The human's player moves, passes and shoots; everyone else takes AI orders.
  for (const player of state.players) {
    const control = player === state.controlled ? human : decideControl(state, player, random);
    const speedScale = ball.owner === player ? PLAYER.dribbleFactor : 1;
    const dir = { x: control.dir.x * speedScale, y: control.dir.y * speedScale };
    movePlayer(player, dir, control.sprint, dt);
    if (ball.owner === player) {
      if (control.pass) passBall(state, player);
      else if (control.shoot) shootBall(state, player, control.shoot);
    }
  }

  // A tackle can still free the ball after the carrier moved.
  if (ball.owner) tryTackle(state, ball.owner, random, dt);

  // Loose ball: traps, deflections, walls, and the goal line.
  for (const player of state.players) trapOrDeflect(state, player, random);
  const goal = stepBall(state, dt);
  if (goal) {
    scoreGoal(state, goal);
    events |= EVENT_GOAL;
  }

  autoSwitch(state);
  return events;
}
