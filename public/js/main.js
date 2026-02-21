import * as THREE from 'three';
import Player from './player.js';
import { init as networkInit, sendPosition, updateRemotePlayers, socket } from './network.js';
import { initGame, requestStart } from './game.js';
import Audio from './audio.js';
import { showJoinScreen, showModeSelector } from './ui.js';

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
const groundMaterial = new THREE.MeshLambertMaterial({ color: 0x4caf50 });
const ground = new THREE.Mesh(groundGeometry, groundMaterial);
ground.rotation.x = -Math.PI / 2; // rotate -90 degrees on X
ground.receiveShadow = true;
scene.add(ground);

// ── Scenery Boxes (deterministic) ───────────────────────────────────────────
// Fixed positions, sizes, and colors so every player sees the same world.
const sceneryData = [
  { pos: [-12, 1.0, -8],  size: [2, 2, 2],     color: 0xff4444 }, // red
  { pos: [7, 0.75, -14],  size: [1.5, 1.5, 1.5], color: 0x44aaff }, // blue
  { pos: [-5, 1.25, 10],  size: [2.5, 2.5, 2.5], color: 0xffaa00 }, // orange
  { pos: [15, 0.5, 3],    size: [1, 1, 1],       color: 0xaa44ff }, // purple
  { pos: [-18, 1.5, -16], size: [3, 3, 3],       color: 0xff44aa }, // pink
  { pos: [10, 1.0, 12],   size: [2, 2, 2],       color: 0x44ffaa }, // teal
  { pos: [-3, 0.75, -18], size: [1.5, 1.5, 1.5], color: 0xffff44 }, // yellow
  { pos: [17, 1.25, -10], size: [2.5, 2.5, 2.5], color: 0x44ff44 }, // green
];

for (const block of sceneryData) {
  const geometry = new THREE.BoxGeometry(...block.size);
  const material = new THREE.MeshLambertMaterial({ color: block.color });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(block.pos[0], block.pos[1], block.pos[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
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
    sendPosition(pos.x, pos.y, pos.z, player.getRotationY());
    lastSendTime = 0;
  }

  // Smoothly interpolate remote players every frame
  updateRemotePlayers(delta);

  renderer.render(scene, camera);
}
animate();

// ── Exports ─────────────────────────────────────────────────────────────────
export { scene, camera, renderer, player };
