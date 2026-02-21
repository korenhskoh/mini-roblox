import * as THREE from 'three';

// ── Internal State ──────────────────────────────────────────────────────────
let sceneRef = null;
const burstParticles = [];
const risingParticles = [];

// Shared geometry for all particles (small 0.1 cube)
const particleGeometry = new THREE.BoxGeometry(0.1, 0.1, 0.1);

// ── initParticles ───────────────────────────────────────────────────────────
/**
 * Store the scene reference so particles can be added/removed.
 * @param {THREE.Scene} scene
 */
export function initParticles(scene) {
  sceneRef = scene;
}

// ── spawnBurst ──────────────────────────────────────────────────────────────
/**
 * Create a burst of small box particles at a position (e.g. tag hit effect).
 * Each particle flies outward with a random velocity and fades out.
 * @param {{ x: number, y: number, z: number }} position
 * @param {number} color - hex color
 * @param {number} [count=12]
 */
export function spawnBurst(position, color, count = 12) {
  if (!sceneRef) return;

  for (let i = 0; i < count; i++) {
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
    });
    const mesh = new THREE.Mesh(particleGeometry, material);
    mesh.position.set(position.x, position.y, position.z);
    sceneRef.add(mesh);

    // Random outward direction + upward component
    const angle = Math.random() * Math.PI * 2;
    const elevation = Math.random() * Math.PI * 0.5; // 0 to 90 degrees up
    const magnitude = 2 + Math.random() * 3; // 2-5

    const velocity = new THREE.Vector3(
      Math.cos(angle) * Math.cos(elevation) * magnitude,
      Math.sin(elevation) * magnitude + Math.random() * 2, // random upward component
      Math.sin(angle) * Math.cos(elevation) * magnitude
    );

    burstParticles.push({ mesh, velocity, lifetime: 0 });
  }
}

// ── spawnRisingParticles ────────────────────────────────────────────────────
/**
 * Create slowly rising particles within a radius of a position (e.g. zone aura).
 * These loop: when they reach y >= 3 they reset to the bottom.
 * @param {{ x: number, y: number, z: number }} position
 * @param {number} color - hex color
 * @param {number} [radius=3]
 */
export function spawnRisingParticles(position, color, radius = 3) {
  if (!sceneRef) return;

  for (let i = 0; i < 6; i++) {
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0,
    });
    const mesh = new THREE.Mesh(particleGeometry, material);

    // Random XZ position within radius
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * radius;
    mesh.position.set(
      position.x + Math.cos(angle) * dist,
      0.1,
      position.z + Math.sin(angle) * dist
    );

    sceneRef.add(mesh);

    // Slow upward velocity (y: 1-2)
    const velocity = new THREE.Vector3(0, 1 + Math.random(), 0);

    risingParticles.push({
      mesh,
      velocity,
      origin: { x: position.x, z: position.z },
      radius,
    });
  }
}

// ── clearRisingParticles ────────────────────────────────────────────────────
/**
 * Remove all rising particle meshes from the scene and clear the array.
 */
export function clearRisingParticles() {
  for (const p of risingParticles) {
    if (sceneRef) sceneRef.remove(p.mesh);
    p.mesh.geometry !== particleGeometry && p.mesh.geometry.dispose();
    p.mesh.material.dispose();
  }
  risingParticles.length = 0;
}

// ── updateParticles ─────────────────────────────────────────────────────────
/**
 * Advance all particles by delta seconds. Call once per frame.
 * @param {number} delta - time step in seconds
 */
export function updateParticles(delta) {
  // ── Burst particles ─────────────────────────────────────────────────────
  for (let i = burstParticles.length - 1; i >= 0; i--) {
    const p = burstParticles[i];

    // Move by velocity
    p.mesh.position.x += p.velocity.x * delta;
    p.mesh.position.y += p.velocity.y * delta;
    p.mesh.position.z += p.velocity.z * delta;

    // Gravity
    p.velocity.y -= 9.8 * delta;

    // Fade out
    p.mesh.material.opacity -= delta * 1.5;

    // Increment lifetime
    p.lifetime += delta;

    // Remove when fully faded or expired
    if (p.mesh.material.opacity <= 0 || p.lifetime > 1.5) {
      if (sceneRef) sceneRef.remove(p.mesh);
      p.mesh.material.dispose();
      burstParticles.splice(i, 1);
    }
  }

  // ── Rising particles ────────────────────────────────────────────────────
  for (const p of risingParticles) {
    // Move upward
    p.mesh.position.y += p.velocity.y * delta;

    const y = p.mesh.position.y;

    // Fade in from 0 to 0.7 over the first 0.5 units (y: 0.1 to 0.6)
    if (y < 0.6) {
      p.mesh.material.opacity = Math.min(0.7, ((y - 0.1) / 0.5) * 0.7);
    }
    // Fade out above y=2.5 (from 0.7 down to 0 at y=3)
    else if (y > 2.5) {
      p.mesh.material.opacity = Math.max(0, 0.7 * (1 - (y - 2.5) / 0.5));
    }
    // Full brightness in between
    else {
      p.mesh.material.opacity = 0.7;
    }

    // Reset when reached top
    if (y >= 3) {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.random() * p.radius;
      p.mesh.position.x = p.origin.x + Math.cos(angle) * dist;
      p.mesh.position.z = p.origin.z + Math.sin(angle) * dist;
      p.mesh.position.y = 0.1;
      p.mesh.material.opacity = 0;
    }
  }
}
