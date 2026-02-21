import * as THREE from 'three';
import { socket } from './network.js';
import { spawnRisingParticles, clearRisingParticles } from './particles.js';
import Audio from './audio.js';

let sceneRef = null;
let zoneMesh = null;
let zoneBorder = null;
let scoreDiv = null;

export function initKoth(scene) {
  sceneRef = scene;

  // Create zone mesh (initially hidden)
  const zoneGeo = new THREE.CylinderGeometry(4, 4, 0.1, 32);
  const zoneMat = new THREE.MeshBasicMaterial({
    color: 0x44ff44,
    transparent: true,
    opacity: 0.3
  });
  zoneMesh = new THREE.Mesh(zoneGeo, zoneMat);
  zoneMesh.position.y = 0.05;
  zoneMesh.visible = false;
  scene.add(zoneMesh);

  // Create zone border ring
  const ringGeo = new THREE.RingGeometry(3.8, 4, 32);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x44ff44,
    transparent: true,
    opacity: 0.6,
    side: THREE.DoubleSide
  });
  zoneBorder = new THREE.Mesh(ringGeo, ringMat);
  zoneBorder.rotation.x = -Math.PI / 2;
  zoneBorder.position.y = 0.06;
  zoneBorder.visible = false;
  scene.add(zoneBorder);

  // Create score display div
  scoreDiv = document.createElement('div');
  scoreDiv.id = 'koth-scores';
  scoreDiv.style.display = 'none';
  document.body.appendChild(scoreDiv);

  // Socket listeners
  socket.on('kothStarted', ({ zonePos, zoneRadius, scores }) => {
    // Show and position zone
    zoneMesh.visible = true;
    zoneBorder.visible = true;
    zoneMesh.position.x = zonePos.x;
    zoneMesh.position.z = zonePos.z;
    zoneBorder.position.x = zonePos.x;
    zoneBorder.position.z = zonePos.z;

    // Start rising particles at zone
    spawnRisingParticles({ x: zonePos.x, y: 0, z: zonePos.z }, 0x44ff44, zoneRadius);

    // Show score display
    scoreDiv.style.display = 'block';
    updateScoreDisplay(scores, false);

    // Update game status
    const statusEl = document.getElementById('game-status');
    if (statusEl) {
      statusEl.textContent = 'King of the Hill!';
      statusEl.classList.add('active');
    }
  });

  socket.on('kothScoreUpdate', ({ scores, contested }) => {
    updateScoreDisplay(scores, contested);

    // Change zone color based on contested state
    if (contested) {
      zoneMesh.material.color.setHex(0xffaa00);
      zoneBorder.material.color.setHex(0xffaa00);
    } else {
      zoneMesh.material.color.setHex(0x44ff44);
      zoneBorder.material.color.setHex(0x44ff44);
    }

    // Play capture tick if local player is scoring (check if their score increased)
    // We'll simplify: just play tick when not contested and someone is scoring
    if (!contested) {
      Audio.playCaptureTick();
    }
  });

  socket.on('zoneMoving', () => {
    // Flash the zone to warn players
    let flashes = 0;
    const flashInterval = setInterval(() => {
      zoneMesh.visible = !zoneMesh.visible;
      zoneBorder.visible = !zoneBorder.visible;
      flashes++;
      if (flashes >= 6) {
        clearInterval(flashInterval);
        zoneMesh.visible = true;
        zoneBorder.visible = true;
      }
    }, 250);

    // Show overlay message
    showKothMessage('Zone Moving!');
  });

  socket.on('zoneChanged', ({ zonePos }) => {
    // Move zone to new position
    zoneMesh.position.x = zonePos.x;
    zoneMesh.position.z = zonePos.z;
    zoneBorder.position.x = zonePos.x;
    zoneBorder.position.z = zonePos.z;

    // Update particles
    clearRisingParticles();
    spawnRisingParticles({ x: zonePos.x, y: 0, z: zonePos.z }, 0x44ff44, 4);
  });

  socket.on('kothEnded', ({ winner }) => {
    // Hide zone
    zoneMesh.visible = false;
    zoneBorder.visible = false;
    clearRisingParticles();

    // Show winner
    if (winner === socket.id) {
      showKothMessage('You Win!');
      Audio.playWin();
    } else {
      showKothMessage('Game Over!');
      Audio.playLose();
    }

    // Hide scores after 5 seconds
    setTimeout(() => {
      scoreDiv.style.display = 'none';
      scoreDiv.innerHTML = '';
      const statusEl = document.getElementById('game-status');
      if (statusEl) {
        statusEl.textContent = 'Lobby';
        statusEl.classList.remove('active');
      }
    }, 5000);
  });
}

function updateScoreDisplay(scores, contested) {
  if (!scoreDiv) return;

  // Build score bars HTML
  let html = '<div class="koth-header">⚔️ King of the Hill</div>';
  if (contested) {
    html += '<div class="koth-contested">CONTESTED!</div>';
  }

  // Sort by score descending
  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  for (const [id, points] of sorted) {
    const pct = Math.min(100, (points / 60) * 100);
    const isLocal = id === socket.id;
    html += `<div class="koth-row${isLocal ? ' koth-local' : ''}">
      <span class="koth-name">${id.slice(0, 6)}</span>
      <div class="koth-bar-bg">
        <div class="koth-bar-fill" style="width:${pct}%"></div>
      </div>
      <span class="koth-points">${points}</span>
    </div>`;
  }

  scoreDiv.innerHTML = html;
}

function showKothMessage(text) {
  const el = document.createElement('div');
  el.className = 'game-message';
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2500);
}

export function updateKoth(delta) {
  // Gentle pulse on zone
  if (zoneMesh && zoneMesh.visible) {
    const pulse = 0.25 + Math.sin(Date.now() * 0.003) * 0.1;
    zoneMesh.material.opacity = pulse;
    zoneBorder.rotation.z += delta * 0.2; // slow rotation
  }
}
