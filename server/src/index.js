import { createServer } from 'node:http';
import { Server } from 'socket.io';

const httpServer = createServer();
const io = new Server(httpServer, { cors: { origin: '*' } });
const PORT = process.env.PORT || 3001;

const rooms = new Map();

function randomCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function createState() {
  return {
    paddles: [-Math.PI / 2, Math.PI / 2],
    dir: [0, 0],
    score: [0, 0],
    ball: { pos: { x: 0, y: 0 }, vel: { x: 360, y: 110 }, r: 10, cooldown: 0 },
    ts: Date.now(),
    lastInputAt: [0, 0],
    waitingRejoin: false
  };
}

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

io.on('connection', (socket) => {
  let roomCode = null;
  let player = -1;

  socket.on('createRoom', (requestedCode) => {
    const code = requestedCode?.trim()?.toUpperCase() || randomCode();
    if (!rooms.has(code)) rooms.set(code, { players: [], state: createState() });
    const room = rooms.get(code);
    if (room.players.length >= 2) return;
    room.players.push(socket.id);
    roomCode = code;
    player = 0;
    socket.join(code);
    socket.emit('roomReady', { player, roomCode: code });
  });

  socket.on('joinRoom', (requestedCode) => {
    const code = requestedCode?.trim()?.toUpperCase();
    if (!code || !rooms.has(code)) return;
    const room = rooms.get(code);
    if (room.players.length >= 2) return;
    room.players.push(socket.id);
    roomCode = code;
    player = 1;
    socket.join(code);
    socket.emit('roomReady', { player, roomCode: code });
  });

  socket.on('input', ({ dir }) => {
    if (!roomCode || player < 0) return;
    const room = rooms.get(roomCode);
    if (!room) return;
    const now = Date.now();
    if (now - room.state.lastInputAt[player] < 8) return;
    room.state.lastInputAt[player] = now;
    room.state.dir[player] = Math.max(-1, Math.min(1, Number(dir) || 0));
  });

  socket.on('disconnect', () => {
    if (!roomCode) return;
    const room = rooms.get(roomCode);
    if (!room) return;
    room.state.waitingRejoin = true;
    setTimeout(() => {
      const current = rooms.get(roomCode);
      if (!current) return;
      if (current.state.waitingRejoin) {
        io.to(roomCode).emit('roomClosed');
        rooms.delete(roomCode);
      }
    }, 12000);
  });
});

setInterval(() => {
  const dt = 1 / 60;
  const arena = 280;
  const paddleSpan = 0.26;
  for (const [code, room] of rooms.entries()) {
    const s = room.state;
    for (let i = 0; i < 2; i++) {
      s.paddles[i] += s.dir[i] * 2.8 * dt;
      const min = i === 0 ? -Math.PI + 0.16 : 0.16;
      const max = i === 0 ? -0.16 : Math.PI - 0.16;
      s.paddles[i] = Math.max(min, Math.min(max, s.paddles[i]));
    }

    s.ball.cooldown = Math.max(0, s.ball.cooldown - dt);
    s.ball.pos.x += s.ball.vel.x * dt;
    s.ball.pos.y += s.ball.vel.y * dt;
    const dist = Math.hypot(s.ball.pos.x, s.ball.pos.y);
    const border = arena - s.ball.r;

    if (dist >= border) {
      const n = { x: s.ball.pos.x / dist, y: s.ball.pos.y / dist };
      const angle = Math.atan2(n.y, n.x);
      const defender = angle < 0 ? 0 : 1;
      const delta = Math.abs(normalizeAngle(angle - s.paddles[defender]));
      if (delta <= paddleSpan && s.ball.cooldown <= 0) {
        const dot = s.ball.vel.x * n.x + s.ball.vel.y * n.y;
        s.ball.vel.x -= 2 * dot * n.x;
        s.ball.vel.y -= 2 * dot * n.y;
        s.ball.pos.x = n.x * (border - 0.6);
        s.ball.pos.y = n.y * (border - 0.6);
        s.ball.cooldown = 0.04;
      } else {
        s.score[defender === 0 ? 1 : 0] += 1;
        s.ball.pos.x = 0;
        s.ball.pos.y = 0;
        s.ball.vel.x = defender === 0 ? -360 : 360;
        s.ball.vel.y = (Math.random() - 0.5) * 240;
      }
    }

    s.ts = Date.now();
    io.to(code).emit('snapshot', {
      ts: s.ts,
      ball: s.ball,
      paddles: s.paddles,
      score: s.score
    });
  }
}, 1000 / 60);

httpServer.listen(PORT, () => console.log(`Circular Pong server on :${PORT}`));
