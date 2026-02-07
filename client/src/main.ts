import './styles.css';
import { CircularPongGame } from './game';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('Missing #app');

app.innerHTML = `
  <canvas id="game"></canvas>
  <div class="ui-layer" id="ui"></div>
`;

const canvas = document.querySelector<HTMLCanvasElement>('#game');
const ui = document.querySelector<HTMLDivElement>('#ui');
if (!canvas || !ui) throw new Error('UI boot failed');

const game = new CircularPongGame(canvas);
const mobile = matchMedia('(max-width: 900px)').matches;

function renderUI() {
  const state = game.getState();
  const [p1, p2] = game.getScore();
  const settings = game.getSettings();
  const pending = game.getPendingCards();
  const online = game.getOnline();
  ui.innerHTML = `
    <div class="hud">
      <div class="score">${p1} : ${p2}</div>
      <div class="hud-actions">
        <button id="pause">⏸</button>
        <button id="restart">↻</button>
      </div>
    </div>
    ${mobile && state === 'playing' ? `
    <div class="touch-controls">
      <div class="touch-group">
        <button class="touch-btn" data-touch="p1l">⟲</button>
        <button class="touch-btn" data-touch="p1r">⟳</button>
      </div>
      <div class="touch-group">
        <button class="touch-btn" data-touch="p2l">⟲</button>
        <button class="touch-btn" data-touch="p2r">⟳</button>
      </div>
    </div>` : ''}
    ${state === 'menu' ? `
      <div class="panel">
        <h1>Circular Pong: Neon Rounds</h1>
        <p>Arc paddles in a circular arena. Score ${settings.targetScore} to win.</p>
        <div class="menu-buttons">
          <button id="play-local">Play Local</button>
          <button id="play-ai">Training vs AI</button>
          <button id="play-online">Play Online</button>
          <div class="settings-row"><label>Ball speed</label><input id="speed" type="range" min="240" max="520" value="${settings.baseBallSpeed}"/></div>
          <div class="settings-row"><label>Target score</label><input id="target" type="number" min="3" max="15" value="${settings.targetScore}"/></div>
          <div class="settings-row"><label><input id="sfx" type="checkbox" ${settings.sfx ? 'checked' : ''}/> SFX</label></div>
        </div>
      </div>` : ''}
    ${state === 'online-lobby' ? `
      <div class="panel">
        <h2>Online Lobby</h2>
        <div class="settings-row"><label>Room code</label><input id="room-code" maxlength="6" value="${online.roomCode || ''}" placeholder="AB12CD"/></div>
        <div class="menu-buttons">
          <button id="host-room">Create Room</button>
          <button id="join-room">Join Room</button>
          <button id="back-menu">Back</button>
        </div>
      </div>` : ''}
    ${state === 'cards' && pending ? `
      <div class="card-screen">
        <div>
          <h2 style="text-align:center">Player ${pending.player + 1} pick an upgrade</h2>
          <div class="card-grid">
            ${pending.cards.map((c, i) => `<button class="card ${c.rarity}" data-card="${i}"><h3>${c.name}</h3><small>${c.rarity.toUpperCase()}</small><p>${c.description}</p></button>`).join('')}
            <button class="card" data-card="skip"><h3>Skip</h3><p>Take no upgrade</p></button>
          </div>
        </div>
      </div>` : ''}
    ${state === 'gameover' ? `
      <div class="panel"><h2>Player ${p1 > p2 ? '1' : '2'} wins!</h2>
        <div class="menu-buttons"><button id="rematch">Rematch</button><button id="back-menu">Back to Menu</button></div>
      </div>` : ''}
    ${state === 'paused' ? `<div class="panel"><h2>Paused</h2><button id="resume">Resume</button></div>` : ''}
  `;

  ui.querySelector('#pause')?.addEventListener('click', () => game.pauseToggle());
  ui.querySelector('#restart')?.addEventListener('click', () => game.restart());
  ui.querySelector('#play-local')?.addEventListener('click', () => game.startLocal(false));
  ui.querySelector('#play-ai')?.addEventListener('click', () => game.startLocal(true));
  ui.querySelector('#play-online')?.addEventListener('click', () => game.openOnlineLobby());
  ui.querySelector('#back-menu')?.addEventListener('click', () => game.backToMenu());
  ui.querySelector('#rematch')?.addEventListener('click', () => game.restart());
  ui.querySelector('#resume')?.addEventListener('click', () => game.pauseToggle());

  ui.querySelector('#speed')?.addEventListener('input', (e) => game.setSettings({ baseBallSpeed: Number((e.target as HTMLInputElement).value) }));
  ui.querySelector('#target')?.addEventListener('change', (e) => game.setSettings({ targetScore: Number((e.target as HTMLInputElement).value) }));
  ui.querySelector('#sfx')?.addEventListener('change', (e) => game.setSettings({ sfx: (e.target as HTMLInputElement).checked }));

  ui.querySelectorAll<HTMLElement>('[data-card]').forEach((el) => {
    el.addEventListener('click', () => {
      if (!pending) return;
      const idx = el.dataset.card;
      if (idx === 'skip') game.pickCard(null);
      else game.pickCard(pending.cards[Number(idx)]);
    });
  });

  const roomInput = ui.querySelector<HTMLInputElement>('#room-code');
  ui.querySelector('#host-room')?.addEventListener('click', () => game.connectOnline('http://localhost:3001', roomInput?.value || '', false));
  ui.querySelector('#join-room')?.addEventListener('click', () => game.connectOnline('http://localhost:3001', roomInput?.value || '', true));

  ui.querySelectorAll<HTMLElement>('[data-touch]').forEach((el) => {
    const key = el.dataset.touch as 'p1l' | 'p1r' | 'p2l' | 'p2r';
    const set = (down: boolean) => game.setTouch(key, down);
    el.addEventListener('pointerdown', () => set(true));
    el.addEventListener('pointerup', () => set(false));
    el.addEventListener('pointerleave', () => set(false));
    el.addEventListener('pointercancel', () => set(false));
  });

  requestAnimationFrame(renderUI);
}

renderUI();
