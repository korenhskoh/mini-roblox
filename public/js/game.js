import * as THREE from 'three';
import { socket, remotePlayers } from './network.js';
import Audio from './audio.js';
import { spawnBurst } from './particles.js';
import { showScoreboard } from './ui.js';

// ── IT Glow State ────────────────────────────────────────────────────────────
let itLight = null;
let itPlayerId = null;

// ── Overlay Message Helper ──────────────────────────────────────────────────
/**
 * Show a temporary centered overlay message that fades out after 2 seconds.
 * @param {string} text
 */
function showOverlayMessage(text) {
  const el = document.createElement('div');
  el.className = 'game-message';
  el.textContent = text;
  document.body.appendChild(el);
  // Remove from DOM after the fade-out animation completes
  setTimeout(() => el.remove(), 2500);
}

// ── Color Helpers ───────────────────────────────────────────────────────────
// Store original colors so we can restore them after a game ends
const originalColors = new Map();

/**
 * Change the body and head material color of a remote player.
 * @param {string} id - remote player socket id
 * @param {number} color - hex color value
 */
function setRemotePlayerColor(id, color) {
  const remote = remotePlayers.get(id);
  if (!remote) return;
  const group = remote.group;
  // children[0] = body, children[1] = head
  if (group.children[0]) group.children[0].material.color.setHex(color);
  if (group.children[1]) group.children[1].material.color.setHex(color);
}

/**
 * Save the original colors of a remote player for later restoration.
 * @param {string} id
 */
function saveOriginalColor(id) {
  const remote = remotePlayers.get(id);
  if (!remote || originalColors.has(id)) return;
  const body = remote.group.children[0];
  if (body) {
    originalColors.set(id, body.material.color.getHex());
  }
}

/**
 * Restore all remote players to their original colors.
 */
function restoreAllColors() {
  for (const [id, color] of originalColors) {
    setRemotePlayerColor(id, color);
  }
  originalColors.clear();
}

// ── Game Status Helper ──────────────────────────────────────────────────────
function setStatus(text, active = false) {
  const el = document.getElementById('game-status');
  if (!el) return;
  el.textContent = text;
  if (active) {
    el.classList.add('active');
  } else {
    el.classList.remove('active');
  }
}

// ── Game Effects Update ─────────────────────────────────────────────────────
/**
 * Update per-frame game effects (e.g. pulsing IT glow light).
 * Call once per frame from the render loop.
 * @param {number} delta - time step in seconds
 */
export function updateGameEffects(delta) {
  if (itLight) {
    itLight.intensity = 1.5 + Math.sin(Date.now() * 0.005) * 1.0;
  }
}

// ── Init ────────────────────────────────────────────────────────────────────
/**
 * Set up all game-related socket listeners.
 * Call once after network init.
 */
function initGame() {
  socket.on('countdown', ({ count, mode }) => {
    if (count > 0) {
      showOverlayMessage(String(count));
      Audio.playCountdownBeep();
    } else {
      showOverlayMessage('GO!');
      Audio.playCountdownGo();
    }
  });

  socket.on('gameStarted', ({ itPlayerId: itId, timer, mode }) => {
    if (mode && mode !== 'tag') return; // Only handle tag mode

    itPlayerId = itId;

    // Save original colors for all current remote players
    for (const [id] of remotePlayers) {
      saveOriginalColor(id);
    }

    if (socket.id === itId) {
      showOverlayMessage("YOU'RE IT!");
    } else {
      showOverlayMessage('RUN!');
      // Highlight the "it" player in red if they are remote
      setRemotePlayerColor(itId, 0xff0000);

      // Add glow light to IT player
      const remote = remotePlayers.get(itId);
      if (remote) {
        itLight = new THREE.PointLight(0xff0000, 2, 5);
        itLight.position.y = 1.0;
        remote.group.add(itLight);
      }
    }

    setStatus(`Tag! Time: ${timer}s`, true);
  });

  socket.on('playerTagged', ({ id }) => {
    // Particle burst at tagged player position
    const remote = remotePlayers.get(id);
    if (remote) {
      const pos = remote.group.position;
      spawnBurst({ x: pos.x, y: 1, z: pos.z }, 0xff4444, 15);
    }

    Audio.playTagHit();

    if (id === socket.id) {
      showOverlayMessage('You were tagged!');
    } else {
      // Gray out the tagged remote player
      setRemotePlayerColor(id, 0x888888);
    }
    setStatus(`Tagged: ${id === socket.id ? 'YOU' : id.slice(0, 6)}`, true);
  });

  socket.on('timerUpdate', ({ timer }) => {
    setStatus(`Tag! Time: ${timer}s`, true);
  });

  socket.on('gameEnded', ({ winner }) => {
    // Clean up IT glow
    if (itLight) {
      const remote = remotePlayers.get(itPlayerId);
      if (remote) {
        remote.group.remove(itLight);
      }
      itLight = null;
      itPlayerId = null;
    }

    if (winner === socket.id) {
      Audio.playWin();
    } else {
      Audio.playLose();
    }

    let msg;
    if (winner === 'survivors') {
      msg = 'Survivors win!';
    } else if (winner === socket.id) {
      msg = 'You win!';
    } else {
      msg = `Player ${winner.slice(0, 6)} wins!`;
    }
    showOverlayMessage(msg);
    setStatus(`Game Over — ${msg}`, true);

    // After 5 seconds, reset colors and return to lobby
    setTimeout(() => {
      restoreAllColors();
      setStatus('Lobby');
    }, 5000);
  });

  // Scoreboard
  socket.on('scoresUpdate', (scoresData) => {
    showScoreboard(scoresData);
  });
}

// ── Request Start ───────────────────────────────────────────────────────────
/**
 * Ask the server to start a game with the given mode.
 * @param {string} mode - 'tag' or 'koth'
 */
function requestStart(mode) {
  socket.emit('requestStart', { mode: mode || 'tag' });
}

export { initGame, requestStart };
