import * as THREE from 'three';
import Player from './player.js';
import { init as networkInit, sendPosition, updateRemotePlayers, socket } from './network.js';
import { initGame, requestStart, updateGameEffects } from './game.js';
import Audio from './audio.js';
import { showJoinScreen, showModeSelector } from './ui.js';
import { initKoth, updateKoth } from './koth.js';
import { initParticles, updateParticles } from './particles.js';

// ── Renderer ────────────────────────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setClearColor(0x87CEEB);
document.body.appendChild(renderer.domElement);

// ── Camera ──────────────────────────────────────────────────────────────────
const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);

// ── Scene ───────────────────────────────────────────────────────────────────
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb); // light sky blue
scene.fog = new THREE.Fog(0x87CEEB, 20, 50);

// ── Lights ──────────────────────────────────────────────────────────────────
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
directionalLight.position.set(10, 20, 10);
directionalLight.castShadow = true;
scene.add(directionalLight);

// ── Ground Plane ────────────────────────────────────────────────────────────
const groundGeometry = new THREE.PlaneGeometry(50, 50);
const groundMaterial = new THREE.MeshLambertMaterial({ color: 0x3d8b37 });
const ground = new THREE.Mesh(groundGeometry, groundMaterial);
ground.rotation.x = -Math.PI / 2; // rotate -90 degrees on X
ground.receiveShadow = true;
scene.add(ground);

// ── Grid Lines on Ground ────────────────────────────────────────────────────
// Subtle grid every 5 units across the 50×50 ground
const gridColor = 0x2d7a2d;
for (let i = -25; i <= 25; i += 5) {
  // X-axis lines (run along X, spaced on Z)
  const gx = new THREE.Mesh(
    new THREE.BoxGeometry(50, 0.01, 0.05),
    new THREE.MeshLambertMaterial({ color: gridColor })
  );
  gx.position.set(0, 0.005, i);
  gx.castShadow = true;
  gx.receiveShadow = true;
  scene.add(gx);

  // Z-axis lines (run along Z, spaced on X)
  const gz = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.01, 50),
    new THREE.MeshLambertMaterial({ color: gridColor })
  );
  gz.position.set(i, 0.005, 0);
  gz.castShadow = true;
  gz.receiveShadow = true;
  scene.add(gz);
}

// ── Central Arena (King of the Hill) ────────────────────────────────────────
// Raised circular platform
const arenaPlatform = new THREE.Mesh(
  new THREE.CylinderGeometry(6, 6, 0.3, 32),
  new THREE.MeshLambertMaterial({ color: 0xd4a574 })
);
arenaPlatform.position.set(0, 0.15, 0);
arenaPlatform.castShadow = true;
arenaPlatform.receiveShadow = true;
scene.add(arenaPlatform);

// 4 low walls at cardinal edges of the arena
const wallColor = 0x888888;
const wallPositions = [
  { pos: [6, 0.5, 0], size: [0.3, 1.0, 4] },   // +X
  { pos: [-6, 0.5, 0], size: [0.3, 1.0, 4] },   // -X
  { pos: [0, 0.5, 6], size: [4, 1.0, 0.3] },    // +Z
  { pos: [0, 0.5, -6], size: [4, 1.0, 0.3] },   // -Z
];
for (const w of wallPositions) {
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(...w.size),
    new THREE.MeshLambertMaterial({ color: wallColor })
  );
  wall.position.set(...w.pos);
  wall.castShadow = true;
  wall.receiveShadow = true;
  scene.add(wall);
}

// ── Outer Obstacles (Tag cover) ─────────────────────────────────────────────
// 4 tall pillars at map corners
const pillarColor = 0x667788;
const pillarPositions = [[15, 1.5, 15], [-15, 1.5, 15], [15, 1.5, -15], [-15, 1.5, -15]];
for (const p of pillarPositions) {
  const pillar = new THREE.Mesh(
    new THREE.BoxGeometry(1, 3, 1),
    new THREE.MeshLambertMaterial({ color: pillarColor })
  );
  pillar.position.set(...p);
  pillar.castShadow = true;
  pillar.receiveShadow = true;
  scene.add(pillar);
}

// 4 L-shaped walls — each made of 2 perpendicular boxes
const lWallColor = 0x448888;
const lWallSets = [
  { center: [10, 0.75, 0] },
  { center: [-10, 0.75, 0] },
  { center: [0, 0.75, 10] },
  { center: [0, 0.75, -10] },
];
for (const lw of lWallSets) {
  const [cx, cy, cz] = lw.center;
  // Horizontal part of L
  const h = new THREE.Mesh(
    new THREE.BoxGeometry(3, 1.5, 0.3),
    new THREE.MeshLambertMaterial({ color: lWallColor })
  );
  h.position.set(cx, cy, cz);
  h.castShadow = true;
  h.receiveShadow = true;
  scene.add(h);

  // Vertical part of L (perpendicular)
  const v = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 1.5, 3),
    new THREE.MeshLambertMaterial({ color: lWallColor })
  );
  v.position.set(cx, cy, cz);
  v.castShadow = true;
  v.receiveShadow = true;
  scene.add(v);
}

// 2 ramps near center
const rampColor = 0x8B6914;
const rampData = [
  { pos: [4, 0.3, -5], rotX: 0.15 },
  { pos: [-4, 0.3, 5], rotX: -0.15 },
];
for (const r of rampData) {
  const ramp = new THREE.Mesh(
    new THREE.BoxGeometry(3, 0.3, 6),
    new THREE.MeshLambertMaterial({ color: rampColor })
  );
  ramp.position.set(...r.pos);
  ramp.rotation.x = r.rotX;
  ramp.castShadow = true;
  ramp.receiveShadow = true;
  scene.add(ramp);
}

// ── Window Resize Handler ───────────────────────────────────────────────────
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ── Player ───────────────────────────────────────────────────────────────────
const clock = new THREE.Clock();
const player = new Player(scene, 0x00aaff); // blue local player
player.controlsEnabled = false; // disabled until joined

// ── Networking ───────────────────────────────────────────────────────────────
networkInit(scene);
initGame();
initParticles(scene);
initKoth(scene);
let lastSendTime = 0;
const SEND_INTERVAL = 1000 / 15; // ~66ms, throttle to ~15 sends per second

// ── Join Flow ────────────────────────────────────────────────────────────────
showJoinScreen((name) => {
  Audio.init();
  socket.emit('setName', { name });
  player.controlsEnabled = true;
  document.querySelector('canvas').requestPointerLock();
});

// ── Mode Selector (press T) ─────────────────────────────────────────────────
window.addEventListener('keydown', (e) => {
  if ((e.key === 'T' || e.key === 't') && player.controlsEnabled) {
    showModeSelector((mode) => {
      requestStart(mode);
    });
  }
});

// ── Push Event Handler ──────────────────────────────────────────────────────
window.addEventListener('playerPushed', (e) => {
  const { x, y, z } = e.detail;
  player.setPushedPosition(x, y, z);
  Audio.playPush();
});

// ── Render Loop ─────────────────────────────────────────────────────────────
function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();

  player.update(delta);

  // Camera follow: third-person behind the player
  const pos = player.getPosition();
  const ry = player.getRotationY();
  camera.position.x = pos.x - Math.sin(ry) * 8;
  camera.position.y = pos.y + 5;
  camera.position.z = pos.z - Math.cos(ry) * 8;
  camera.lookAt(pos.x, pos.y + 1, pos.z);

  // Send local player position to server, throttled to ~15 times/sec
  lastSendTime += delta * 1000;
  if (lastSendTime >= SEND_INTERVAL) {
    sendPosition(pos.x, pos.y, pos.z, player.getRotationY(), player.isSprinting);
    lastSendTime = 0;
  }

  // Smoothly interpolate remote players every frame
  updateRemotePlayers(delta);

  updateParticles(delta);
  updateKoth(delta);
  updateGameEffects(delta);

  renderer.render(scene, camera);
}
animate();

// ── Exports ─────────────────────────────────────────────────────────────────
export { scene, camera, renderer, player };
