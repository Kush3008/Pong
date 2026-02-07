import { AudioBus } from './audio';
import { drawCards, initialModifiers, type CardDefinition, type ModifierRuntime } from './cards';
import type { PlayerId, Settings, Vec2 } from './types';

const TAU = Math.PI * 2;
const EPS = 0.6;
const HIT_COOLDOWN = 0.04;

type Ball = {
  pos: Vec2;
  vel: Vec2;
  r: number;
  cooldown: number;
  trail: Vec2[];
};

type Paddle = {
  angle: number;
  halfSpan: number;
  min: number;
  max: number;
  speed: number;
  moveDir: number;
  side: PlayerId;
};

type GameState = 'menu' | 'playing' | 'paused' | 'gameover' | 'cards' | 'online-lobby';

type Snapshot = {
  ts: number;
  ball: Ball;
  paddles: [number, number];
  score: [number, number];
};

export class CircularPongGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 720;
  private center: Vec2 = { x: 640, y: 360 };
  private arenaRadius = 280;
  private state: GameState = 'menu';
  private shake = 0;
  private accumulator = 0;
  private readonly fixed = 1 / 120;
  private lastTime = 0;
  private settings: Settings = { baseBallSpeed: 360, targetScore: 7, sfx: true, music: false };
  private score: [number, number] = [0, 0];
  private paddles: [Paddle, Paddle];
  private balls: Ball[] = [];
  private audio = new AudioBus();
  private modifiers: ModifierRuntime = initialModifiers();
  private pendingCards: { player: PlayerId; cards: CardDefinition[] } | null = null;
  private cardsQueuedFor: PlayerId = 0;
  private keys = new Set<string>();
  private touch = { p1l: false, p1r: false, p2l: false, p2r: false };
  private versusAI = false;
  private online = { socket: null as import('socket.io-client').Socket | null, roomCode: '', localPlayer: 0 as PlayerId, snapshots: [] as Snapshot[] };

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.canvas = canvas;
    this.ctx = ctx;
    this.paddles = [
      { angle: -Math.PI / 2, halfSpan: 0.26, min: -Math.PI + 0.16, max: -0.16, speed: 2.8, moveDir: 0, side: 0 },
      { angle: Math.PI / 2, halfSpan: 0.26, min: 0.16, max: Math.PI - 0.16, speed: 2.8, moveDir: 0, side: 1 }
    ];
    this.resetBalls(1);
    this.bindEvents();
    this.resize();
    requestAnimationFrame(this.loop);
  }

  setSettings(next: Partial<Settings>) {
    this.settings = { ...this.settings, ...next };
    this.audio.setEnabled(this.settings.sfx);
  }

  getSettings() { return this.settings; }
  getState() { return this.state; }
  getScore() { return this.score; }
  getPendingCards() { return this.pendingCards; }
  getOnline() { return this.online; }

  startLocal(vsAI = false) {
    this.versusAI = vsAI;
    this.modifiers = initialModifiers();
    this.score = [0, 0];
    this.cardsQueuedFor = 0;
    this.pendingCards = null;
    this.resetPaddles();
    this.resetBalls(1, 1);
    this.state = 'playing';
  }

  setTouch(btn: keyof CircularPongGame['touch'], down: boolean) {
    this.touch[btn] = down;
  }

  openOnlineLobby() {
    this.state = 'online-lobby';
  }

  async connectOnline(serverUrl: string, roomCode: string, join = false) {
    const { io } = await import('socket.io-client');
    if (this.online.socket) this.online.socket.disconnect();
    const socket = io(serverUrl, { transports: ['websocket'] });
    this.online.socket = socket;
    this.online.roomCode = roomCode.toUpperCase();
    socket.emit(join ? 'joinRoom' : 'createRoom', this.online.roomCode);
    socket.on('roomReady', (payload: { player: PlayerId; roomCode: string }) => {
      this.online.localPlayer = payload.player;
      this.online.roomCode = payload.roomCode;
      this.state = 'playing';
      this.resetPaddles();
      this.score = [0, 0];
    });
    socket.on('snapshot', (payload: Snapshot) => {
      this.online.snapshots.push(payload);
      if (this.online.snapshots.length > 5) this.online.snapshots.shift();
    });
    socket.on('roomClosed', () => {
      this.state = 'menu';
      socket.disconnect();
    });
  }

  pickCard(card: CardDefinition | null) {
    if (!this.pendingCards) return;
    if (card) {
      card.apply(this.modifiers, this.pendingCards.player);
      this.audio.select();
    }
    this.pendingCards = null;
    this.state = 'playing';
  }

  pauseToggle() {
    if (this.state === 'playing') this.state = 'paused';
    else if (this.state === 'paused') this.state = 'playing';
  }

  backToMenu() {
    this.state = 'menu';
  }

  restart() {
    this.startLocal(this.versusAI);
  }

  private bindEvents() {
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.key.toLowerCase());
      if (e.key === 'Escape') this.pauseToggle();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
  }

  private resize = () => {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    this.canvas.width = this.width * dpr;
    this.canvas.height = this.height * dpr;
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.center = { x: this.width / 2, y: this.height / 2 };
    this.arenaRadius = Math.max(140, Math.min(this.width, this.height) * 0.36);
  };

  private loop = (t: number) => {
    const dt = Math.min(0.05, (t - this.lastTime) / 1000 || 0.016);
    this.lastTime = t;
    if (this.state === 'playing') {
      this.accumulator += dt;
      while (this.accumulator >= this.fixed) {
        this.step(this.fixed);
        this.accumulator -= this.fixed;
      }
    }
    this.render();
    requestAnimationFrame(this.loop);
  };

  private resetPaddles() {
    this.paddles[0].angle = -Math.PI / 2;
    this.paddles[1].angle = Math.PI / 2;
  }

  private resetBalls(count = 1, serveDir: 1 | -1 = 1) {
    this.balls = [];
    for (let i = 0; i < count; i++) {
      const a = (Math.random() * 0.5 - 0.25) + (serveDir === 1 ? 0 : Math.PI);
      const speed = this.settings.baseBallSpeed * this.modifiers.globalBallScale * (1 + i * 0.06);
      this.balls.push({
        pos: { x: this.center.x, y: this.center.y },
        vel: { x: Math.cos(a) * speed, y: Math.sin(a) * speed },
        r: 10,
        cooldown: 0,
        trail: []
      });
    }
  }

  private step(dt: number) {
    this.updateInputs();
    if (this.versusAI) this.updateAi(dt);
    for (const paddle of this.paddles) {
      const moveSpeed = paddle.speed * this.modifiers.paddleSpeedScale[paddle.side];
      paddle.angle += paddle.moveDir * moveSpeed * dt;
      paddle.angle = Math.max(paddle.min, Math.min(paddle.max, paddle.angle));
    }
    if (this.modifiers.splitBallTimer > 0) {
      this.modifiers.splitBallTimer -= dt;
      if (this.balls.length < 2 && this.modifiers.splitBallTimer > 0) this.resetBalls(2, 1);
      if (this.modifiers.splitBallTimer <= 0 && this.balls.length > 1) this.balls = [this.balls[0]];
    }

    const substeps = 3;
    const stepDt = dt / substeps;
    for (let s = 0; s < substeps; s++) {
      for (const ball of this.balls) this.integrateBall(ball, stepDt);
    }
  }

  private updateInputs() {
    this.paddles[0].moveDir = (this.keys.has('d') || this.touch.p1r ? 1 : 0) + (this.keys.has('a') || this.touch.p1l ? -1 : 0);
    this.paddles[1].moveDir = (this.keys.has('arrowright') || this.touch.p2r ? 1 : 0) + (this.keys.has('arrowleft') || this.touch.p2l ? -1 : 0);
    if (this.online.socket && this.state === 'playing') {
      this.online.socket.emit('input', { dir: this.online.localPlayer === 0 ? this.paddles[0].moveDir : this.paddles[1].moveDir });
    }
  }

  private updateAi(_dt: number) {
    const ball = this.balls[0];
    const p = this.paddles[1];
    const ballAngle = Math.atan2(ball.pos.y - this.center.y, ball.pos.x - this.center.x);
    const diff = normalizeAngle(ballAngle - p.angle);
    p.moveDir = Math.abs(diff) < 0.02 ? 0 : diff > 0 ? 1 : -1;
  }

  private integrateBall(ball: Ball, dt: number) {
    ball.cooldown = Math.max(0, ball.cooldown - dt);
    ball.pos.x += ball.vel.x * dt;
    ball.pos.y += ball.vel.y * dt;

    const dx = ball.pos.x - this.center.x;
    const dy = ball.pos.y - this.center.y;
    const dist = Math.hypot(dx, dy);
    const border = this.arenaRadius - ball.r;

    if (dist >= border) {
      const normal = dist === 0 ? { x: 1, y: 0 } : { x: dx / dist, y: dy / dist };
      const angle = Math.atan2(normal.y, normal.x);
      const defender = angle < 0 ? 0 : 1;
      const paddle = this.paddles[defender];
      const span = paddle.halfSpan * this.modifiers.paddleScale[defender];
      const delta = Math.abs(normalizeAngle(angle - paddle.angle));
      const insidePaddle = delta <= span;
      if (insidePaddle || this.modifiers.shieldCharges[defender] > 0) {
        if (ball.cooldown <= 0) {
          if (!insidePaddle && this.modifiers.shieldCharges[defender] > 0) this.modifiers.shieldCharges[defender] -= 1;
          if (this.modifiers.ghostCharges[1 - defender] > 0) {
            this.modifiers.ghostCharges[1 - defender] -= 1;
            this.scorePoint(defender === 0 ? 1 : 0);
            return;
          }
          const vDotN = ball.vel.x * normal.x + ball.vel.y * normal.y;
          ball.vel.x -= 2 * vDotN * normal.x;
          ball.vel.y -= 2 * vDotN * normal.y;
          const tangent = { x: -normal.y, y: normal.x };
          const english = paddle.moveDir * (120 + 140 * this.modifiers.extraCurve[defender]);
          ball.vel.x += tangent.x * english;
          ball.vel.y += tangent.y * english;
          const speed = Math.hypot(ball.vel.x, ball.vel.y);
          const goalSpeed = this.settings.baseBallSpeed * this.modifiers.globalBallScale * 1.03;
          if (speed < goalSpeed) {
            ball.vel.x = (ball.vel.x / speed) * goalSpeed;
            ball.vel.y = (ball.vel.y / speed) * goalSpeed;
          }
          ball.pos.x = this.center.x + normal.x * (border - EPS);
          ball.pos.y = this.center.y + normal.y * (border - EPS);
          this.shake = 5;
          ball.cooldown = HIT_COOLDOWN;
          this.audio.hit();
        }
      } else {
        this.scorePoint(defender === 0 ? 1 : 0);
        return;
      }
    }

    for (const p of this.paddles) {
      const n = angleToVec(p.angle);
      const pull = this.modifiers.magnet[p.side];
      if (pull > 0) {
        ball.vel.x += n.x * pull * 16;
        ball.vel.y += n.y * pull * 16;
      }
    }

    ball.trail.push({ ...ball.pos });
    if (ball.trail.length > 14) ball.trail.shift();
  }

  private scorePoint(player: PlayerId) {
    this.score[player] += 1;
    this.audio.score();
    if (this.score[player] >= this.settings.targetScore) {
      this.state = 'gameover';
      return;
    }
    this.pendingCards = { player: this.cardsQueuedFor, cards: drawCards(3) };
    this.cardsQueuedFor = this.cardsQueuedFor === 0 ? 1 : 0;
    this.state = 'cards';
    const serveDir = player === 0 ? -1 : 1;
    this.resetBalls(1, serveDir);
  }

  private render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    const sx = (Math.random() - 0.5) * this.shake;
    const sy = (Math.random() - 0.5) * this.shake;
    this.shake *= 0.85;
    ctx.save();
    ctx.translate(sx, sy);

    ctx.strokeStyle = 'rgba(73,246,255,.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(this.center.x, this.center.y, this.arenaRadius, 0, TAU);
    ctx.stroke();

    for (const paddle of this.paddles) {
      const span = paddle.halfSpan * this.modifiers.paddleScale[paddle.side];
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.strokeStyle = paddle.side === 0 ? '#49f6ff' : '#ff4fd8';
      ctx.shadowBlur = 18;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.beginPath();
      ctx.arc(this.center.x, this.center.y, this.arenaRadius, paddle.angle - span, paddle.angle + span);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;

    for (const ball of this.balls) {
      ball.trail.forEach((p, i) => {
        ctx.fillStyle = `rgba(255,255,255,${i / ball.trail.length / 3})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, ball.r * (i / ball.trail.length), 0, TAU);
        ctx.fill();
      });
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ball.pos.x, ball.pos.y, ball.r, 0, TAU);
      ctx.fill();
    }

    ctx.restore();
  }
}

function normalizeAngle(a: number) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

function angleToVec(a: number): Vec2 {
  return { x: Math.cos(a), y: Math.sin(a) };
}
