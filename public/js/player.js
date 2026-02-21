import * as THREE from 'three';

// ── Player Class ─────────────────────────────────────────────────────────────
// Blocky Roblox-style character with WASD movement and mouse-look controls.

export default class Player {
  /**
   * @param {THREE.Scene} scene - The scene to add the player mesh to.
   * @param {number} color - Hex color for the player body and head.
   */
  constructor(scene, color) {
    // ── Build character group ──────────────────────────────────────────────
    this.group = new THREE.Group();

    // Body: 0.6 wide, 1.0 tall, 0.4 deep
    const bodyGeometry = new THREE.BoxGeometry(0.6, 1.0, 0.4);
    const bodyMaterial = new THREE.MeshLambertMaterial({ color });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    body.castShadow = true;
    body.position.y = 0.5; // body center at 0.5 so bottom sits at y=0
    this.group.add(body);

    // Head: 0.5 x 0.5 x 0.5, sits on top of body
    const headGeometry = new THREE.BoxGeometry(0.5, 0.5, 0.5);
    const headMaterial = new THREE.MeshLambertMaterial({ color });
    const head = new THREE.Mesh(headGeometry, headMaterial);
    head.castShadow = true;
    head.position.y = 1.25; // body top at 1.0, head center at 1.25
    this.group.add(head);

    // Place group so character stands on the ground (body bottom at y=0)
    this.group.position.y = 0;

    scene.add(this.group);

    // ── Movement state ─────────────────────────────────────────────────────
    this.speed = 5; // units per second
    this.keys = { w: false, a: false, s: false, d: false };

    // ── Key listeners ──────────────────────────────────────────────────────
    this._onKeyDown = (e) => {
      const key = e.key.toLowerCase();
      if (key in this.keys) this.keys[key] = true;
    };
    this._onKeyUp = (e) => {
      const key = e.key.toLowerCase();
      if (key in this.keys) this.keys[key] = false;
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);

    // ── Pointer lock for mouse look (yaw only) ────────────────────────────
    this._onMouseMove = (e) => {
      if (document.pointerLockElement) {
        // Rotate around Y axis based on horizontal mouse movement
        this.group.rotation.y -= e.movementX * 0.002;
      }
    };
    document.addEventListener('mousemove', this._onMouseMove);

    // Request pointer lock on canvas click
    const canvas = document.querySelector('canvas');
    if (canvas) {
      canvas.addEventListener('click', () => {
        canvas.requestPointerLock();
      });
    }
  }

  /**
   * Update player position based on held keys.
   * Movement is relative to the player's facing direction.
   * @param {number} delta - Time elapsed since last frame (seconds).
   */
  update(delta) {
    const move = new THREE.Vector3(0, 0, 0);

    if (this.keys.w) move.z -= 1; // forward (negative Z in local space)
    if (this.keys.s) move.z += 1; // backward
    if (this.keys.a) move.x -= 1; // strafe left
    if (this.keys.d) move.x += 1; // strafe right

    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(this.speed * delta);

      // Transform movement direction by the player's Y rotation
      move.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.group.rotation.y);

      this.group.position.add(move);
    }

    // ── Boundary clamping: keep within -24 to 24 on X and Z ──────────────
    this.group.position.x = Math.max(-24, Math.min(24, this.group.position.x));
    this.group.position.z = Math.max(-24, Math.min(24, this.group.position.z));
  }

  /**
   * @returns {{ x: number, y: number, z: number }}
   */
  getPosition() {
    return {
      x: this.group.position.x,
      y: this.group.position.y,
      z: this.group.position.z,
    };
  }

  /**
   * @returns {number} The group's Y-axis rotation in radians.
   */
  getRotationY() {
    return this.group.rotation.y;
  }
}
