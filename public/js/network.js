import * as THREE from 'three';

// ── Socket.io Connection ────────────────────────────────────────────────────
const socket = io();

// ── Remote Players Map ──────────────────────────────────────────────────────
// Map<id, { group, targetPos, targetRy, leftArm, rightArm, leftLeg, rightLeg, lastPos }>
const remotePlayers = new Map();

// Scene reference (set via init)
let sceneRef = null;

// ── Nametag Helper ────────────────────────────────────────────────────────
/**
 * Create a canvas-based sprite nametag that floats above a player.
 * @param {string} name - Display name (falls back to '???')
 * @returns {THREE.Sprite}
 */
function createNametag(name) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 32px Arial';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name || '???', 128, 32);

  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  const sprite = new THREE.Sprite(material);
  sprite.position.y = 2.0;
  sprite.scale.set(2, 0.5, 1);
  return sprite;
}

/**
 * Update an existing nametag sprite with a new name.
 * @param {THREE.Sprite} sprite
 * @param {string} name
 */
function updateNametag(sprite, name) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 32px Arial';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name || '???', 128, 32);

  sprite.material.map.dispose();
  sprite.material.map = new THREE.CanvasTexture(canvas);
  sprite.material.map.needsUpdate = true;
}

// ── Create Remote Player Mesh ───────────────────────────────────────────────
/**
 * Build the same upgraded blocky model as the local player:
 *   torso 0.6 x 0.7 x 0.4, head 0.5 x 0.5 x 0.5, eyes, 2 arms, 2 legs
 * Group children order: [0] torso, [1] head, [2] leftEye, [3] rightEye,
 *   [4] leftArm, [5] rightArm, [6] leftLeg, [7] rightLeg
 * @param {number} color - Hex color for the player
 * @returns {{ group: THREE.Group, leftArm: THREE.Mesh, rightArm: THREE.Mesh, leftLeg: THREE.Mesh, rightLeg: THREE.Mesh }}
 */
function createRemotePlayer(color) {
  const group = new THREE.Group();
  const limbMaterial = new THREE.MeshLambertMaterial({ color });

  // Torso: 0.6 wide, 0.7 tall, 0.4 deep  — children[0]
  const torsoGeometry = new THREE.BoxGeometry(0.6, 0.7, 0.4);
  const torso = new THREE.Mesh(torsoGeometry, new THREE.MeshLambertMaterial({ color }));
  torso.castShadow = true;
  torso.position.y = 0.55;
  group.add(torso);

  // Head: 0.5 x 0.5 x 0.5  — children[1]
  const headGeometry = new THREE.BoxGeometry(0.5, 0.5, 0.5);
  const head = new THREE.Mesh(headGeometry, new THREE.MeshLambertMaterial({ color }));
  head.castShadow = true;
  head.position.y = 1.25;
  group.add(head);

  // Left Eye: small dark box on front face of head
  const eyeGeometry = new THREE.BoxGeometry(0.08, 0.08, 0.05);
  const eyeMaterial = new THREE.MeshLambertMaterial({ color: 0x222222 });
  const leftEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
  leftEye.position.set(-0.12, 1.3, 0.26);
  group.add(leftEye);

  // Right Eye
  const rightEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
  rightEye.position.set(0.12, 1.3, 0.26);
  group.add(rightEye);

  // Left Arm: 0.2 x 0.6 x 0.2
  const armGeometry = new THREE.BoxGeometry(0.2, 0.6, 0.2);
  const leftArm = new THREE.Mesh(armGeometry, limbMaterial.clone());
  leftArm.castShadow = true;
  leftArm.position.set(-0.4, 0.55, 0);
  group.add(leftArm);

  // Right Arm
  const rightArm = new THREE.Mesh(armGeometry, limbMaterial.clone());
  rightArm.castShadow = true;
  rightArm.position.set(0.4, 0.55, 0);
  group.add(rightArm);

  // Left Leg: 0.2 x 0.5 x 0.2
  const legGeometry = new THREE.BoxGeometry(0.2, 0.5, 0.2);
  const leftLeg = new THREE.Mesh(legGeometry, limbMaterial.clone());
  leftLeg.castShadow = true;
  leftLeg.position.set(-0.15, 0.25, 0);
  group.add(leftLeg);

  // Right Leg
  const rightLeg = new THREE.Mesh(legGeometry, limbMaterial.clone());
  rightLeg.castShadow = true;
  rightLeg.position.set(0.15, 0.25, 0);
  group.add(rightLeg);

  return { group, leftArm, rightArm, leftLeg, rightLeg };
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

    const { group, leftArm, rightArm, leftLeg, rightLeg } = createRemotePlayer(data.color);
    group.position.set(data.x, data.y, data.z);
    group.rotation.y = data.ry;

    // Add nametag sprite above the player
    const nametag = createNametag(data.name);
    group.add(nametag);

    sceneRef.add(group);
    remotePlayers.set(id, {
      group,
      targetPos: new THREE.Vector3(data.x, data.y, data.z),
      targetRy: data.ry,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      lastPos: new THREE.Vector3(data.x, data.y, data.z),
      nametag,
    });
  }
  updatePlayerCount();
});

// A new player joined after us
socket.on('playerJoined', ({ id, color, x, y, z, ry, name }) => {
  const { group, leftArm, rightArm, leftLeg, rightLeg } = createRemotePlayer(color);
  group.position.set(x, y, z);
  group.rotation.y = ry;

  // Add nametag sprite above the player
  const nametag = createNametag(name);
  group.add(nametag);

  sceneRef.add(group);
  remotePlayers.set(id, {
    group,
    targetPos: new THREE.Vector3(x, y, z),
    targetRy: ry,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    lastPos: new THREE.Vector3(x, y, z),
    nametag,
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

// A player updated their name
socket.on('playerNameSet', ({ id, name }) => {
  const remote = remotePlayers.get(id);
  if (remote && remote.nametag) {
    updateNametag(remote.nametag, name);
  }
});

// A player was pushed by a sprinting player
socket.on('playerPushed', ({ id, x, y, z }) => {
  if (id === socket.id) {
    // Local player was pushed — dispatch event for main.js to handle
    window.dispatchEvent(new CustomEvent('playerPushed', { detail: { x, y, z } }));
  } else {
    // Remote player was pushed — snap their position immediately
    const remote = remotePlayers.get(id);
    if (remote) {
      remote.targetPos.set(x, y, z);
      remote.group.position.set(x, y, z); // snap immediately, don't lerp
    }
  }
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
 * Send the local player's position, Y-rotation, and sprint state to the server.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} ry - Y-axis rotation in radians
 * @param {boolean} sprinting - Whether the player is sprinting
 */
function sendPosition(x, y, z, ry, sprinting = false) {
  socket.emit('playerMove', { x, y, z, ry, sprinting });
}

/**
 * Lerp each remote player's group toward their target position and rotation.
 * Animate limbs with walk animation when the player is moving.
 * Call every frame for smooth interpolation.
 * @param {number} delta - Time elapsed since last frame (seconds)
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

    // ── Walk animation for remote players ────────────────────────────────
    const dist = remote.group.position.distanceTo(remote.lastPos);
    const isMoving = dist > 0.01;

    if (isMoving) {
      const swing = Math.sin(Date.now() * 0.008) * 0.5;
      remote.leftArm.rotation.x = swing;
      remote.rightArm.rotation.x = -swing;
      remote.leftLeg.rotation.x = -swing;
      remote.rightLeg.rotation.x = swing;
    } else {
      remote.leftArm.rotation.x *= 0.85;
      remote.rightArm.rotation.x *= 0.85;
      remote.leftLeg.rotation.x *= 0.85;
      remote.rightLeg.rotation.x *= 0.85;
    }

    remote.lastPos.copy(remote.group.position);
  }
}

export { init, sendPosition, updateRemotePlayers, socket, remotePlayers };
