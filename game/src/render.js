// Drawing only: the world's state and the current screen in, pixels out. The 1280x800
// view is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Flat colours and canvas text; the crowd bounces harder the more excited it is.

import { BALL, FONT, GOAL, PALETTE, PITCH, PLAYER, TEAMS, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 32, bottom: 72 };

function clockText(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight ?? ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawCrowd(state, now) {
    for (const fan of state.crowd) {
      const bounce = Math.max(0, Math.sin(now * 5 + fan.phase)) * state.crowdExcite * 7;
      context.fillStyle = fan.colour;
      context.beginPath();
      context.arc(fan.x, fan.y - bounce, 4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawPitch() {
    const stripeCount = 10;
    const stripeWidth = PITCH.width / stripeCount;
    for (let i = 0; i < stripeCount; i += 1) {
      context.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
      context.fillRect(PITCH.x + i * stripeWidth, PITCH.y, stripeWidth, PITCH.height);
    }
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    context.beginPath();
    context.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    context.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    context.stroke();
    context.beginPath();
    context.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 78, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.line;
    context.beginPath();
    context.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
    context.fill();
    // Penalty boxes, six-yard boxes and corner arcs, both ends.
    for (const side of [0, 1]) {
      const left = side === 0;
      const boxW = 150;
      const boxH = 330;
      const sixW = 62;
      const sixH = 200;
      const bx = left ? PITCH.x : PITCH.x + PITCH.width - boxW;
      const by = PITCH.y + (PITCH.height - boxH) / 2;
      context.strokeRect(bx, by, boxW, boxH);
      const sx = left ? PITCH.x : PITCH.x + PITCH.width - sixW;
      const sy = PITCH.y + (PITCH.height - sixH) / 2;
      context.strokeRect(sx, sy, sixW, sixH);
      context.beginPath();
      context.arc(left ? PITCH.x + 108 : PITCH.x + PITCH.width - 108, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
      context.fill();
      // Penalty arc.
      context.beginPath();
      context.arc(left ? PITCH.x + 108 : PITCH.x + PITCH.width - 108, PITCH.y + PITCH.height / 2, 62, left ? -0.9 : Math.PI - 0.9, left ? 0.9 : Math.PI + 0.9);
      context.stroke();
      // Corner arcs.
      for (const cy of [PITCH.y, PITCH.y + PITCH.height]) {
        context.beginPath();
        context.arc(left ? PITCH.x : PITCH.x + PITCH.width, cy, 14, 0, Math.PI * 2);
        context.stroke();
      }
    }
  }

  function drawGoals() {
    const centreY = PITCH.y + PITCH.height / 2;
    for (const side of [0, 1]) {
      const left = side === 0;
      const gx = left ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
      const gy = centreY - GOAL.mouth / 2;
      // Net.
      context.fillStyle = 'rgba(248, 249, 250, 0.16)';
      context.fillRect(gx, gy, GOAL.depth, GOAL.mouth);
      context.strokeStyle = 'rgba(248, 249, 250, 0.5)';
      context.lineWidth = 1;
      for (let i = 1; i < 5; i += 1) {
        context.beginPath();
        context.moveTo(gx + (GOAL.depth / 5) * i, gy);
        context.lineTo(gx + (GOAL.depth / 5) * i, gy + GOAL.mouth);
        context.stroke();
      }
      // Posts and crossbar.
      context.strokeStyle = PALETTE.line;
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(left ? PITCH.x : PITCH.x + PITCH.width, gy);
      context.lineTo(gx, gy);
      context.lineTo(gx, gy + GOAL.mouth);
      context.lineTo(left ? PITCH.x : PITCH.x + PITCH.width, gy + GOAL.mouth);
      context.stroke();
    }
  }

  function drawPlayers(state) {
    for (const player of state.players) {
      const team = TEAMS[player.team];
      const shirt = player.role === 'GK' ? team.trim : team.shirt;
      // Shadow, then the shirt, the number and the facing tick.
      context.fillStyle = PALETTE.shadow;
      context.beginPath();
      context.ellipse(player.x + 2, player.y + PLAYER.radius - 2, PLAYER.radius, 5, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = shirt;
      context.beginPath();
      context.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = player.team === 'home' ? '#7f1d1d' : '#0b2a4a';
      context.lineWidth = 2;
      context.stroke();
      text(String(player.number), player.x, player.y + 4, 12, '#ffffff', 'center', 'bold');
      context.strokeStyle = '#ffffff';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(player.x + player.faceX * PLAYER.radius, player.y + player.faceY * PLAYER.radius);
      context.lineTo(player.x + player.faceX * (PLAYER.radius + 6), player.y + player.faceY * (PLAYER.radius + 6));
      context.stroke();
      if (player.controlled) {
        // The gold ring, the arrow above, and the stamina bar below.
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(player.x, player.y, PLAYER.radius + 5, 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = PALETTE.gold;
        context.beginPath();
        context.moveTo(player.x, player.y - PLAYER.radius - 16);
        context.lineTo(player.x - 6, player.y - PLAYER.radius - 7);
        context.lineTo(player.x + 6, player.y - PLAYER.radius - 7);
        context.closePath();
        context.fill();
        const barW = 34;
        const frac = player.stamina / 100;
        context.fillStyle = 'rgba(0, 0, 0, 0.55)';
        context.fillRect(player.x - barW / 2, player.y + PLAYER.radius + 5, barW, 5);
        context.fillStyle = frac > 0.5 ? '#69db7c' : frac > 0.25 ? '#ffd43b' : '#ff6b6b';
        context.fillRect(player.x - barW / 2, player.y + PLAYER.radius + 5, barW * frac, 5);
      }
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    const speed = Math.hypot(ball.vx, ball.vy);
    // Motion trail when it travels fast, so it still reads at speed.
    if (speed > 260) {
      for (let i = 1; i <= 2; i += 1) {
        context.fillStyle = `rgba(255, 255, 255, ${0.25 - i * 0.08})`;
        context.beginPath();
        context.arc(ball.x - (ball.vx / speed) * i * 14, ball.y - (ball.vy / speed) * i * 14, BALL.radius - i * 2, 0, Math.PI * 2);
        context.fill();
      }
    }
    // Shadow on the grass, then the ball itself, lifted by its height.
    const lift = ball.z * 0.9;
    context.fillStyle = PALETTE.shadow;
    context.beginPath();
    context.ellipse(ball.x, ball.y + 3, BALL.radius, 4, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.ball;
    context.beginPath();
    context.arc(ball.x, ball.y - lift, BALL.radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.ballMark;
    context.lineWidth = 1.5;
    context.stroke();
    context.fillStyle = PALETTE.ballMark;
    context.beginPath();
    context.arc(ball.x, ball.y - lift, 3, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(ball.x - 5, ball.y - lift - 4, 1.6, 0, Math.PI * 2);
    context.arc(ball.x + 5, ball.y - lift - 3, 1.6, 0, Math.PI * 2);
    context.arc(ball.x + 4, ball.y - lift + 5, 1.6, 0, Math.PI * 2);
    context.fill();
  }

  function drawScoreboard(state) {
    const cx = VIEW.width / 2;
    const panelW = 560;
    const panelH = 64;
    const x = cx - panelW / 2;
    const y = 18;
    context.fillStyle = 'rgba(16, 21, 28, 0.92)';
    context.fillRect(x, y, panelW, panelH);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, panelW, panelH);
    text(TEAMS.home.short, x + 24, y + 30, 24, TEAMS.home.shirt, 'left', 'bold');
    text(TEAMS.away.short, x + panelW - 24, y + 30, 24, TEAMS.away.shirt, 'right', 'bold');
    text(`${state.score.home} — ${state.score.away}`, cx, y + 32, 30, PALETTE.text, 'center', 'bold');
    text(clockText(state.timeLeft), cx, y + 56, 18, PALETTE.gold, 'center', 'bold');
    text('DERBY AT DUSK', x - 16, y + 32, 18, PALETTE.muted, 'right', 'bold');
    text(`Shots ${state.shots.home} – ${state.shots.away}`, x + panelW + 16, y + 32, 18, PALETTE.muted, 'left', 'bold');
  }

  function drawGoalBanner(state) {
    const cx = VIEW.width / 2;
    const cy = 300;
    context.fillStyle = 'rgba(16, 21, 28, 0.88)';
    context.fillRect(cx - 330, cy - 64, 660, 128);
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.strokeRect(cx - 330, cy - 64, 660, 128);
    text('GOAL!', cx, cy - 6, 56, PALETTE.gold, 'center', 'bold');
    text(state.message, cx, cy + 36, 22, PALETTE.text, 'center');
    text(`${state.score.home} — ${state.score.away}`, cx, cy + 66, 20, PALETTE.muted, 'center');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (VIEW.width - PANEL.width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = 'rgba(16, 21, 28, 0.94)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    text(title, VIEW.width / 2, y + 78, 48, PALETTE.text, 'center', 'bold');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], VIEW.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, VIEW.width / 2, y + height - 36, 23, PALETTE.gold, 'center', 'bold');
  }

  function drawAim(pointer) {
    context.strokeStyle = 'rgba(255, 212, 59, 0.85)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(pointer.x, pointer.y, 10, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(pointer.x - 15, pointer.y);
    context.lineTo(pointer.x - 5, pointer.y);
    context.moveTo(pointer.x + 5, pointer.y);
    context.lineTo(pointer.x + 15, pointer.y);
    context.moveTo(pointer.x, pointer.y - 15);
    context.lineTo(pointer.x, pointer.y - 5);
    context.moveTo(pointer.x, pointer.y + 5);
    context.lineTo(pointer.x, pointer.y + 15);
    context.stroke();
  }

  /** Paint one frame: the stands, the pitch, the players and ball, then the HUD or a panel. */
  function draw(state, screen, best, pointer) {
    const now = performance.now() / 1000;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawCrowd(state, now);
    drawPitch();
    drawGoals();
    drawPlayers(state);
    drawBall(state);
    if (screen === SCREEN_PLAY && pointer) drawAim(pointer);
    drawScoreboard(state);
    if (state.phase === 'goal' && screen === SCREEN_PLAY) drawGoalBanner(state);
    if (screen === SCREEN_TITLE) {
      drawPanel(
        'Derby at Dusk',
        [
          'Ember Rovers vs Harbour Blues — five a side, two minutes.',
          'You are the gold-ringed Rover. The ring jumps to the Rover',
          'nearest the ball, so you are always in the play.',
          'Move: WASD / arrows · Sprint: Shift · Pass: Space',
          'Shoot: click where you want the ball to go.',
          'First to the final whistle wins. Best margin yet: ' + best,
        ],
        'Press Enter or click to kick off',
      );
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The derby waits for you.'], 'Press P or Enter to resume');
    } else if (screen === SCREEN_OVER) {
      const { home, away } = state.score;
      const result = home === away ? 'Honours even' : home > away ? 'Ember Rovers win the derby!' : 'Harbour Blues take the derby';
      drawPanel(
        'Full Time',
        [
          `${TEAMS.home.name} ${home} — ${away} ${TEAMS.away.name}`,
          result,
          `Shots ${state.shots.home} – ${state.shots.away} · Best margin yet: ${best}`,
        ],
        'Press R or Enter for a rematch',
      );
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
