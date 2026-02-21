import * as THREE from 'three';

// ── Socket.io Connection ────────────────────────────────────────────────────
const socket = io();

// ── Remote Players Map ──────────────────────────────────────────────────────
// Map<id, { group: THREE.Group, targetPos: THREE.Vector3, targetRy: number }>
const remotePlayers = new Map();

// Scene reference (set via init)
let sceneRef = null;

// ── Create Remote Player Mesh ───────────────────────────────────────────────
/**
 * Build the same blocky model as the local player:
 *   body 0.6 x 1.0 x 0.4, head 0.5 x 0.5 x 0.5
 * @param {number} color - Hex color for the player
 * @returns {THREE.Group}
 */
function createRemotePlayer(color) {
  const group = new THREE.Group();

  // Body: 0.6 wide, 1.0 tall, 0.4 deep
  const bodyGeometry = new THREE.BoxGeometry(0.6, 1.0, 0.4);
  const bodyMaterial = new THREE.MeshLambertMaterial({ color });
  const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
  body.castShadow = true;
  body.position.y = 0.5; // body center at 0.5 so bottom sits at y=0
  group.add(body);

  // Head: 0.5 x 0.5 x 0.5, sits on top of body
  const headGeometry = new THREE.BoxGeometry(0.5, 0.5, 0.5);
  const headMaterial = new THREE.MeshLambertMaterial({ color });
  const head = new THREE.Mesh(headGeometry, headMaterial);
  head.castShadow = true;
  head.position.y = 1.25; // body top at 1.0, head center at 1.25
  group.add(head);

  return group;
}

// ── Update HUD Player Count ─────────────────────────────────────────────────
function updatePlayerCount() {
  const el = document.getElementById('player-count');
  if (el) {
    // +1 for the local player
    el.textContent = `Players: ${remotePlayers.size + 1}`;
  }
}

// ── Socket Event Listeners ──────────────────────────────────────────────────

// Receive all current players when first connecting
socket.on('currentPlayers', (players) => {
  for (const [id, data] of Object.entries(players)) {
    // Skip self
    if (id === socket.id) continue;

    const group = createRemotePlayer(data.color);
    group.position.set(data.x, data.y, data.z);
    group.rotation.y = data.ry;

    sceneRef.add(group);
    remotePlayers.set(id, {
      group,
      targetPos: new THREE.Vector3(data.x, data.y, data.z),
      targetRy: data.ry,
    });
  }
  updatePlayerCount();
});

// A new player joined after us
socket.on('playerJoined', ({ id, color, x, y, z, ry }) => {
  const group = createRemotePlayer(color);
  group.position.set(x, y, z);
  group.rotation.y = ry;

  sceneRef.add(group);
  remotePlayers.set(id, {
    group,
    targetPos: new THREE.Vector3(x, y, z),
    targetRy: ry,
  });
  updatePlayerCount();
});

// A remote player moved
socket.on('playerMoved', ({ id, x, y, z, ry }) => {
  const remote = remotePlayers.get(id);
  if (remote) {
    remote.targetPos.set(x, y, z);
    remote.targetRy = ry;
  }
});

// A player left
socket.on('playerLeft', ({ id }) => {
  const remote = remotePlayers.get(id);
  if (remote) {
    sceneRef.remove(remote.group);
    remotePlayers.delete(id);
  }
  updatePlayerCount();
});

// ── Exported Functions ──────────────────────────────────────────────────────

/**
 * Initialize the network module with the scene reference.
 * Must be called before any socket events that add meshes.
 * @param {THREE.Scene} scene
 */
function init(scene) {
  sceneRef = scene;
}

/**
 * Send the local player's position and Y-rotation to the server.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} ry - Y-axis rotation in radians
 */
function sendPosition(x, y, z, ry) {
  socket.emit('playerMove', { x, y, z, ry });
}

/**
 * Lerp each remote player's group toward their target position and rotation.
 * Call every frame for smooth interpolation.
 * @param {number} delta - Time elapsed since last frame (seconds), unused but kept for API consistency
 */
function updateRemotePlayers(delta) {
  const lerpFactor = 0.15;

  for (const [id, remote] of remotePlayers) {
    // Lerp position
    remote.group.position.lerp(remote.targetPos, lerpFactor);

    // Lerp rotation Y (handle wrapping manually for smooth rotation)
    let currentRy = remote.group.rotation.y;
    let targetRy = remote.targetRy;

    // Normalize the difference to [-PI, PI] for shortest-path rotation
    let diff = targetRy - currentRy;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    remote.group.rotation.y = currentRy + diff * lerpFactor;
  }
}

export { init, sendPosition, updateRemotePlayers, socket, remotePlayers };
