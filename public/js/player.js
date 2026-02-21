import * as THREE from 'three';

// ── Player Class ─────────────────────────────────────────────────────────────
// Blocky Roblox-style character with limbs, walk animation, sprint,
// WASD movement and mouse-look controls.

export default class Player {
  /**
   * @param {THREE.Scene} scene - The scene to add the player mesh to.
   * @param {number} color - Hex color for the player body and head.
   */
  constructor(scene, color) {
    // ── Build character group ──────────────────────────────────────────────
    this.group = new THREE.Group();

    const limbMaterial = new THREE.MeshLambertMaterial({ color });

    // Torso: 0.6 wide, 0.7 tall, 0.4 deep  — children[0]
    const torsoGeometry = new THREE.BoxGeometry(0.6, 0.7, 0.4);
    const torso = new THREE.Mesh(torsoGeometry, new THREE.MeshLambertMaterial({ color }));
    torso.castShadow = true;
    torso.position.y = 0.55;
    this.group.add(torso);

    // Head: 0.5 x 0.5 x 0.5  — children[1]
    const headGeometry = new THREE.BoxGeometry(0.5, 0.5, 0.5);
    const head = new THREE.Mesh(headGeometry, new THREE.MeshLambertMaterial({ color }));
    head.castShadow = true;
    head.position.y = 1.25;
    this.group.add(head);

    // Left Eye: small dark box on front face of head
    const eyeGeometry = new THREE.BoxGeometry(0.08, 0.08, 0.05);
    const eyeMaterial = new THREE.MeshLambertMaterial({ color: 0x222222 });
    const leftEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    leftEye.position.set(-0.12, 1.3, 0.26);
    this.group.add(leftEye);

    // Right Eye
    const rightEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    rightEye.position.set(0.12, 1.3, 0.26);
    this.group.add(rightEye);

    // Left Arm: 0.2 x 0.6 x 0.2, pivot from shoulder
    const armGeometry = new THREE.BoxGeometry(0.2, 0.6, 0.2);
    this.leftArm = new THREE.Mesh(armGeometry, limbMaterial.clone());
    this.leftArm.castShadow = true;
    this.leftArm.position.set(-0.4, 0.55, 0);
    this.group.add(this.leftArm);

    // Right Arm
    this.rightArm = new THREE.Mesh(armGeometry, limbMaterial.clone());
    this.rightArm.castShadow = true;
    this.rightArm.position.set(0.4, 0.55, 0);
    this.group.add(this.rightArm);

    // Left Leg: 0.2 x 0.5 x 0.2
    const legGeometry = new THREE.BoxGeometry(0.2, 0.5, 0.2);
    this.leftLeg = new THREE.Mesh(legGeometry, limbMaterial.clone());
    this.leftLeg.castShadow = true;
    this.leftLeg.position.set(-0.15, 0.25, 0);
    this.group.add(this.leftLeg);

    // Right Leg
    this.rightLeg = new THREE.Mesh(legGeometry, limbMaterial.clone());
    this.rightLeg.castShadow = true;
    this.rightLeg.position.set(0.15, 0.25, 0);
    this.group.add(this.rightLeg);

    // Place group so character stands on the ground (body bottom at y=0)
    this.group.position.y = 0;

    scene.add(this.group);

    // ── Movement state ─────────────────────────────────────────────────────
    this.speed = 5; // units per second
    this.keys = { w: false, a: false, s: false, d: false };
    this.isMoving = false;
    this._shiftHeld = false;
    this.controlsEnabled = true;

    // ── Key listeners ──────────────────────────────────────────────────────
    this._onKeyDown = (e) => {
      const key = e.key.toLowerCase();
      if (key in this.keys) this.keys[key] = true;
      if (e.key === 'Shift') {
        this._shiftHeld = true;
        this.speed = 10;
      }
    };
    this._onKeyUp = (e) => {
      const key = e.key.toLowerCase();
      if (key in this.keys) this.keys[key] = false;
      if (e.key === 'Shift') {
        this._shiftHeld = false;
        this.speed = 5;
      }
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
   * @returns {boolean} Whether the player is sprinting (Shift held).
   */
  get isSprinting() {
    return this._shiftHeld;
  }

  /**
   * Directly set the player position (e.g. when pushed by game logic).
   * @param {number} x
   * @param {number} y
   * @param {number} z
   */
  setPushedPosition(x, y, z) {
    this.group.position.set(x, y, z);
  }

  /**
   * Update player position based on held keys.
   * Movement is relative to the player's facing direction.
   * @param {number} delta - Time elapsed since last frame (seconds).
   */
  update(delta) {
    // ── Controls disabled — lerp limbs to rest and bail ──────────────────
    if (!this.controlsEnabled) {
      this.isMoving = false;
      this.leftArm.rotation.x *= 0.85;
      this.rightArm.rotation.x *= 0.85;
      this.leftLeg.rotation.x *= 0.85;
      this.rightLeg.rotation.x *= 0.85;
      return;
    }

    const move = new THREE.Vector3(0, 0, 0);

    if (this.keys.w) move.z -= 1; // forward (negative Z in local space)
    if (this.keys.s) move.z += 1; // backward
    if (this.keys.a) move.x -= 1; // strafe left
    if (this.keys.d) move.x += 1; // strafe right

    this.isMoving = move.lengthSq() > 0;

    if (this.isMoving) {
      move.normalize().multiplyScalar(this.speed * delta);

      // Transform movement direction by the player's Y rotation
      move.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.group.rotation.y);

      this.group.position.add(move);
    }

    // ── Walk animation ───────────────────────────────────────────────────
    if (this.isMoving) {
      const swing = Math.sin(Date.now() * 0.008) * 0.5;
      this.leftArm.rotation.x = swing;
      this.rightArm.rotation.x = -swing;
      this.leftLeg.rotation.x = -swing;
      this.rightLeg.rotation.x = swing;
    } else {
      this.leftArm.rotation.x *= 0.85;
      this.rightArm.rotation.x *= 0.85;
      this.leftLeg.rotation.x *= 0.85;
      this.rightLeg.rotation.x *= 0.85;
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
