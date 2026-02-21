# Polish & King of the Hill Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Transform the Mini Roblox prototype into a professional multiplayer game with polished visuals, audio, UI, a push/sprint mechanic, and King of the Hill mode.

**Architecture:** Build new modules (audio.js, particles.js, ui.js, koth.js) alongside existing files. The server gains name support, countdown system, KOTH state, push mechanic, and win tracking. Join screen gates entry. Game mode selector replaces raw T key. All new modules are plain ES modules loaded from CDN-powered Three.js.

**Tech Stack:** Three.js (CDN), Node.js, Express, Socket.io, Web Audio API

---

### Task 1: Audio Module

**Files:**
- Create: `public/js/audio.js`

**What to build:**

Create `public/js/audio.js` — a self-contained module using the Web Audio API to generate procedural sounds. No audio files.

Export an `Audio` object with these methods:
- `init()` — create `AudioContext` (lazy, on first user interaction to satisfy browser autoplay policy). Store the context.
- `playTagHit()` — short white noise burst (0.1s), quick volume decay. Use a `BufferSource` with random samples.
- `playCountdownBeep()` — 440Hz sine wave, 0.15s duration.
- `playCountdownGo()` — 880Hz sine wave, 0.3s duration (higher pitch for "GO!").
- `playWin()` — ascending chord: play 523Hz, 659Hz, 784Hz sine waves simultaneously, 0.5s duration.
- `playLose()` — descending tones: 400Hz for 0.2s then 300Hz for 0.3s.
- `playCaptureTick()` — very short click: 1000Hz sine, 0.05s duration.
- `playPush()` — low thump: 100Hz sine, 0.15s, quick decay.

Each sound function should: check that context exists, create oscillator/buffer nodes, connect to destination, start, and auto-stop. Use `gainNode` for volume envelopes.

**Commit:**
```bash
git add public/js/audio.js
git commit -m "feat: procedural audio module with Web Audio API"
```

---

### Task 2: Particle System

**Files:**
- Create: `public/js/particles.js`

**What to build:**

Create `public/js/particles.js` — a lightweight particle system using Three.js meshes (no GPUParticle or external libs).

Export:
- `initParticles(scene)` — store scene reference
- `spawnBurst(position, color, count=12)` — create `count` small box meshes (0.1x0.1x0.1) at `position`, each with a random velocity vector (outward + upward). Store in an internal `particles` array.
- `spawnRisingParticles(position, color, radius=3)` — create 5-8 small boxes at random positions within `radius` of `position` at ground level, moving upward slowly. For KOTH zone effect. These auto-respawn when they reach y=3.
- `clearRisingParticles()` — remove all rising particles from scene.
- `updateParticles(delta)` — for each particle: apply velocity, apply gravity (burst only), reduce opacity via material. Remove particles when opacity <= 0 or lifetime exceeded (1.5s for burst, ongoing for rising).

Particles use `MeshBasicMaterial` with `transparent: true` and `opacity` fading.

**Commit:**
```bash
git add public/js/particles.js
git commit -m "feat: particle system for visual effects"
```

---

### Task 3: Upgraded Player Model

**Files:**
- Modify: `public/js/player.js` — upgraded character model with limbs and eyes, walk animation
- Modify: `public/js/network.js` — update `createRemotePlayer` to match new model

**What to build:**

Upgrade the Player class character model from 2 boxes to a full blocky character.

New model structure (all in a THREE.Group):
- **Head** (0.5 x 0.5 x 0.5) at y=1.25 — same as before
- **Eyes**: two small dark boxes (0.08 x 0.08 x 0.05) on the front face of the head (z = +0.26), positioned left/right of center. Color: 0x222222
- **Torso** (0.6 x 0.7 x 0.4) at y=0.55 — slightly shorter than before to make room for legs
- **Left Arm** (0.2 x 0.6 x 0.2) at x=-0.4, y=0.55 — attached at shoulder level
- **Right Arm** (0.2 x 0.6 x 0.2) at x=+0.4, y=0.55
- **Left Leg** (0.2 x 0.5 x 0.2) at x=-0.15, y=0.25
- **Right Leg** (0.2 x 0.5 x 0.2) at x=+0.15, y=0.25

Arms and legs should be separate meshes in the group so they can be animated.

**Walk animation**: In `update(delta)`, when the player is moving (any key pressed), swing arms and legs using sine wave:
```javascript
const swing = Math.sin(Date.now() * 0.008) * 0.5;
leftArm.rotation.x = swing;
rightArm.rotation.x = -swing;
leftLeg.rotation.x = -swing;
rightLeg.rotation.x = swing;
```
When not moving, lerp rotations back to 0.

Store references to arm/leg meshes as `this.leftArm`, `this.rightArm`, `this.leftLeg`, `this.rightLeg` for animation access.

Also add `this.isMoving` boolean (true when any movement key held).

**Sprint**: Add Shift key tracking. When Shift is held, `this.speed = 10` (2x normal). When released, `this.speed = 5`. Add `this.isSprinting` getter.

**Update `network.js`**: Modify `createRemotePlayer(color)` to build the same upgraded model (torso, head, eyes, arms, legs). Also add a walk animation for remote players: store `remote.isMoving` flag, update in `updateRemotePlayers` based on whether their position changed between frames.

**Commit:**
```bash
git add public/js/player.js public/js/network.js
git commit -m "feat: upgraded player model with limbs, eyes, walk animation, sprint"
```

---

### Task 4: UI Module + Join Screen

**Files:**
- Create: `public/js/ui.js`
- Modify: `public/index.html` — add join screen HTML, game mode selector HTML
- Modify: `public/style.css` — join screen and mode selector styles

**What to build:**

**index.html changes:**
Add before the `#hud` div:
```html
<div id="join-screen">
  <div class="join-card">
    <h1>Mini Roblox</h1>
    <input type="text" id="name-input" placeholder="Enter your name" maxlength="16" autofocus>
    <button id="join-btn">Enter World</button>
  </div>
</div>
<div id="mode-selector" style="display:none">
  <div class="mode-card">
    <h2>Choose Game Mode</h2>
    <button class="mode-btn" data-mode="tag">🏃 Tag</button>
    <button class="mode-btn" data-mode="koth">⚔️ King of the Hill</button>
    <button class="mode-btn mode-cancel">✕ Cancel</button>
  </div>
</div>
```

Update `#controls` text to include: `Shift - Sprint` and `T - Game Modes`.

**style.css additions:**
- `#join-screen`: fullscreen overlay, dark semi-transparent background, centered flexbox, z-index 200
- `.join-card`: white card with padding, rounded corners, centered text, max-width 400px
- `.join-card h1`: large title, dark text
- `#name-input`: large text input, full width, padding, border, rounded
- `#join-btn`: large green button, white text, hover effect, full width
- `#mode-selector`: fullscreen overlay, semi-transparent black, z-index 150, centered flexbox
- `.mode-card`: dark card with padding, rounded corners
- `.mode-btn`: large buttons, margin between them, rounded, hover effects
- `.mode-cancel`: gray/muted button

**ui.js module:**
Export:
- `showJoinScreen(onJoin)` — shows `#join-screen`. When button clicked or Enter pressed in input, calls `onJoin(name)` with the trimmed input value (must be non-empty). Hides join screen after.
- `showModeSelector(onSelect)` — shows `#mode-selector`. Click on mode button calls `onSelect(mode)` where mode is `'tag'` or `'koth'`. Click cancel or press Escape hides it. Hides after selection.
- `hideModeSelector()` — hides the mode selector.
- `updateHUD({ playerCount, status, statusActive })` — update player count and game status elements.
- `showScoreboard(scores)` — show a temporary overlay table with player names + scores. Auto-hides after 5s. (Implement as a dynamically created div.)

**Commit:**
```bash
git add public/js/ui.js public/index.html public/style.css
git commit -m "feat: join screen, game mode selector, UI module"
```

---

### Task 5: Name System + Server Integration

**Files:**
- Modify: `server.js` — add `setName` event, include names in broadcasts, add win tracking
- Modify: `public/js/main.js` — integrate join screen, send name, delay game start until joined
- Modify: `public/js/network.js` — add nametag support (Three.js canvas sprites above players)

**What to build:**

**server.js changes:**
- Add `const scores = {}` object: `{ socketId: { name, wins: 0 } }`
- Add `setName` socket event: receives `{ name }`, stores in `players[socket.id].name` and `scores[socket.id] = { name, wins: 0 }`. Broadcasts `playerNameSet` with `{ id, name }` to all others.
- Modify `connection` handler: don't broadcast `playerJoined` immediately. Instead wait for `setName` event, THEN broadcast `playerJoined` with name included.
- Modify `gameEnded`: increment `scores[winnerId].wins` (if winner is a player id). Broadcast `scoresUpdate` with full scores object.
- On `disconnect`: delete from `scores`.
- In `currentPlayers` emission: include names.

**main.js changes:**
- Import `showJoinScreen`, `showModeSelector` from `./ui.js`
- Import `Audio` from `./audio.js`
- At startup, show join screen. The game canvas should render behind it but player controls should be disabled until joined.
- When user enters name: call `Audio.init()`, emit `setName` to server, enable player controls, hide join screen.
- Replace T key handler: instead of calling `requestStart()` directly, call `showModeSelector(mode => ...)` which then emits `requestStart` with `{ mode }`.
- Add `player.controlsEnabled = false` initially, set to `true` after joining.

**Player.js**: Add `this.controlsEnabled = true` property. In `update()`, return early if `!this.controlsEnabled`.

**network.js nametag support:**
- After creating a remote player group, create a canvas-based sprite for the nametag:
  - Create a small `<canvas>`, draw the player name centered with white text on transparent background
  - Create `THREE.CanvasTexture`, then `THREE.SpriteMaterial`, then `THREE.Sprite`
  - Position sprite above head (y = 2.0), scale to (2, 0.5, 1)
  - Add sprite to the player group
- Listen for `playerNameSet` event: update the sprite texture for that player
- Also create nametag for local player (exported so main.js can set it)

**Commit:**
```bash
git add server.js public/js/main.js public/js/player.js public/js/network.js
git commit -m "feat: name system with join screen and nametags"
```

---

### Task 6: 3-2-1 Countdown

**Files:**
- Modify: `server.js` — add countdown phase before game start
- Modify: `public/js/game.js` — handle countdown events, play audio
- Modify: `public/js/ui.js` — countdown overlay display

**What to build:**

**server.js changes:**
Modify the `requestStart` handler. Instead of starting the game immediately:
1. Validate 2+ players and game not active
2. Set `gameState.active = true` (prevent duplicate starts)
3. Emit `countdown` with `{ count: 3, mode }` to all clients
4. After 1s, emit `countdown` with `{ count: 2, mode }`
5. After 2s, emit `countdown` with `{ count: 1, mode }`
6. After 3s, emit `countdown` with `{ count: 0, mode }` (means "GO!")
7. Then actually start the game (pick IT for tag, or start KOTH zone)

Use `setTimeout` chain for the countdown. The `requestStart` event now receives `{ mode }` ('tag' or 'koth').

**game.js changes:**
- Listen for `countdown` event: show large overlay number (3, 2, 1, "GO!")
- Import and call `Audio.playCountdownBeep()` for 3, 2, 1 and `Audio.playCountdownGo()` for GO
- On `playerTagged`: call `Audio.playTagHit()`
- On `gameEnded`: call `Audio.playWin()` if local player won, `Audio.playLose()` otherwise

**requestStart changes:**
- `requestStart(mode)` now emits `{ mode }` to server
- main.js mode selector calls `requestStart(mode)` with chosen mode

**Commit:**
```bash
git add server.js public/js/game.js
git commit -m "feat: 3-2-1 countdown with audio cues"
```

---

### Task 7: Better Map

**Files:**
- Modify: `public/js/main.js` — replace scenery with themed map layout

**What to build:**

Replace the 8 random scattered boxes with a designed map:

**Central Arena** (for KOTH):
- Raised circular platform: use a `CylinderGeometry(6, 6, 0.3, 32)` at center (0, 0.15, 0), warm sandy color (0xd4a574)
- 4 low walls around it: thin boxes (0.3 x 1.0 x 4) at the cardinal edges, warm gray (0x888888)

**Outer Obstacles** (for Tag cover):
- 4 tall pillars at corners: (1 x 3 x 1) at positions (±15, 1.5, ±15), cool blue-gray (0x667788)
- 4 L-shaped walls: two boxes per L, placed at (±10, 0.5, 0) and (0, 0.5, ±10), cool teal (0x448888)
- 2 ramps: use BoxGeometry(3, 0.3, 6) rotated slightly on X to create a slope, placed near center for getting onto arena platform. Color: warm brown (0x8B6914)

**Ground**: Keep green but use a slightly darker tone (0x3d8b37). Add a subtle grid pattern by placing very thin lines (BoxGeometry(50, 0.01, 0.05)) every 5 units.

Store all map meshes in an array `mapObjects` for potential collision checking later.

**Commit:**
```bash
git add public/js/main.js
git commit -m "feat: redesigned map with central arena and themed zones"
```

---

### Task 8: Push Mechanic

**Files:**
- Modify: `server.js` — add push collision detection and broadcast
- Modify: `public/js/player.js` — send sprint state
- Modify: `public/js/network.js` — send sprint state, handle push events
- Modify: `public/js/main.js` — send sprint in position updates

**What to build:**

**server.js changes:**
- `playerMove` event now receives `{ x, y, z, ry, sprinting }`. Store `sprinting` in player state.
- Add push tracking: `players[id].lastPushTime = 0`
- In the collision check interval (runs every 100ms), also check for push collisions:
  - For each player that is sprinting, check distance to all other players
  - If distance < 1.2 and the sprinting player's `lastPushTime` was > 2000ms ago:
    - Calculate push direction (from sprinter to target)
    - Push target 3 units in that direction (clamp to bounds)
    - Broadcast `playerPushed` with `{ id: targetId, x, y, z }` (new position after push)
    - Update `lastPushTime` for the sprinting player
    - Update target's position in server state

**network.js changes:**
- `sendPosition` now accepts `sprinting` boolean and includes it in the emit
- Listen for `playerPushed` event: if it's the local player, snap position to the pushed coordinates. If remote, update their target position.

**main.js changes:**
- Pass `player.isSprinting` to `sendPosition()`

**player.js changes:**
- Add `setPushedPosition(x, y, z)` method that directly sets the group position (for when local player gets pushed)

**Audio**: Call `Audio.playPush()` when a push happens.

**Commit:**
```bash
git add server.js public/js/player.js public/js/network.js public/js/main.js
git commit -m "feat: sprint + push mechanic with server authority"
```

---

### Task 9: King of the Hill — Server

**Files:**
- Modify: `server.js` — add KOTH game state, zone logic, scoring

**What to build:**

Add KOTH state alongside existing tag state:
```javascript
const kothState = {
  active: false,
  zonePos: { x: 0, z: 0 },
  zoneRadius: 4,
  scores: {},        // { socketId: points }
  zoneTimer: 30,     // seconds until zone moves
  winScore: 60
};
```

Preset zone locations (6 positions scattered around the map):
```javascript
const ZONE_POSITIONS = [
  { x: 0, z: 0 }, { x: 12, z: 8 }, { x: -12, z: 8 },
  { x: 12, z: -8 }, { x: -12, z: -8 }, { x: 0, z: -14 }
];
```

When `requestStart` receives `{ mode: 'koth' }`:
1. After countdown, pick random zone position, init scores for all players at 0
2. Broadcast `kothStarted` with `{ zonePos, zoneRadius, scores }`
3. Start scoring interval (every 1000ms):
   - Count players inside zone (distance from zonePos < zoneRadius)
   - If exactly 1 player in zone: increment their score by 1, broadcast `kothScoreUpdate` with `{ scores, contested: false }`
   - If 2+ players in zone: broadcast `kothScoreUpdate` with `{ scores, contested: true }`
   - If any player reaches `winScore`: end game, broadcast `kothEnded` with `{ winner }`
4. Start zone rotation timer (every 1000ms decrement `zoneTimer`):
   - At zoneTimer = 3: broadcast `zoneMoving` warning
   - At zoneTimer = 0: pick new random zone position (different from current), reset to 30, broadcast `zoneChanged` with `{ zonePos }`
5. On disconnect during KOTH: remove player from scores. If only 1 player left, they win.

Modify `endGame` to handle both modes. Add `gameState.mode` to track current mode ('tag' or 'koth').

**Commit:**
```bash
git add server.js
git commit -m "feat: King of the Hill server logic with zone rotation"
```

---

### Task 10: King of the Hill — Client

**Files:**
- Create: `public/js/koth.js`
- Modify: `public/js/main.js` — integrate KOTH, zone mesh
- Modify: `public/style.css` — KOTH score display

**What to build:**

**koth.js module:**
Import THREE, socket from network, particles module, Audio.

Export `initKoth(scene)`:
- Create zone mesh: `CylinderGeometry(4, 4, 0.1, 32)` with `MeshBasicMaterial({ color: 0x44ff44, transparent: true, opacity: 0.3 })`. Add to scene. Initially hidden.
- Create zone border ring: `RingGeometry(3.8, 4, 32)` flat on ground, brighter green, opacity 0.6.
- Listen for `kothStarted`: show zone at `zonePos`, start rising particles at zone, create/show score display HUD
- Listen for `kothScoreUpdate`: update score bars in HUD. If contested, change zone color to orange (0xffaa00). If not contested, change back to green.
- Listen for `zoneMoving`: flash zone (toggle visibility rapidly), show "Zone Moving!" overlay
- Listen for `zoneChanged`: animate zone to new position (lerp over 0.5s), update rising particles position
- Listen for `kothEnded`: show winner, hide zone, clear particles, call Audio
- Export `updateKoth(delta)`: update zone visual effects (gentle pulse/rotation), update rising particles

**Score display HUD**: Create a `#koth-scores` div dynamically (or add to HTML), positioned top-right. Show each player's name + score bar (a colored div whose width represents score/60). Update in real-time.

**CSS**: Style `#koth-scores` with dark background, rounded corners, fixed top-right. Score bars use colored backgrounds with transition for smooth width changes.

**main.js integration:**
- Import and call `initKoth(scene)` after network init
- Call `updateKoth(delta)` in render loop

**Commit:**
```bash
git add public/js/koth.js public/js/main.js public/style.css
git commit -m "feat: King of the Hill client with zone visuals and scoring"
```

---

### Task 11: Visual Polish — IT Glow, Tag Particles, Scoreboard

**Files:**
- Modify: `public/js/game.js` — add IT glow effect, tag particles, integrate audio
- Modify: `public/js/main.js` — integrate particle updates
- Modify: `public/js/ui.js` — scoreboard overlay

**What to build:**

**game.js changes:**
- On `gameStarted` (tag mode): if a remote player is IT, add a `THREE.PointLight(0xff0000, 1, 5)` to their group as a pulsing red glow. Store the light reference.
- On `playerTagged`: call `particles.spawnBurst(taggedPlayerPosition, 0xff4444)` for a visual burst at the tagged location. Call `Audio.playTagHit()`.
- On `gameEnded`: remove IT point light. Call `Audio.playWin()` or `Audio.playLose()`.
- Pulse the IT light: export a `updateGameEffects(delta)` function that oscillates the IT player's point light intensity using sine wave.

**main.js changes:**
- Import `initParticles, updateParticles` from particles.js
- Call `initParticles(scene)` at startup
- Call `updateParticles(delta)` and `updateGameEffects(delta)` in render loop

**ui.js scoreboard:**
- `showScoreboard(scores)`: create an overlay div with a table. Each row shows player name, wins. Sort by wins descending. Auto-remove after 8 seconds. Style: dark card, centered, z-index 120.

**game.js end handler:** After tag/koth game ends, call `showScoreboard(scores)` with the scores data from server's `scoresUpdate` event.

**Commit:**
```bash
git add public/js/game.js public/js/main.js public/js/ui.js public/js/particles.js
git commit -m "feat: IT glow, tag particles, audio integration, scoreboard"
```

---

### Task 12: Final Integration and HUD Overhaul

**Files:**
- Modify: `public/style.css` — final HUD layout cleanup
- Modify: `public/index.html` — clean up HUD structure
- Modify: `public/js/game.js` — use player names instead of socket IDs in messages

**What to build:**

**HUD overhaul:**
- Move `#game-status` to top-center (absolute, centered horizontally)
- Move `#player-count` to top-right
- Keep `#controls` at bottom-left
- Add `#koth-scores` styling at right side

**index.html**: Restructure HUD divs for the new layout. Add `#game-status` as its own positioned element outside `#hud` for easier centering.

**game.js**: Replace socket ID references with player names. Use server-provided name in `gameEnded` winner display instead of `winner.slice(0,6)`.

**Final CSS polish**: Ensure no overlapping elements. Add subtle transitions. Make sure join screen looks clean on mobile viewports.

**Commit:**
```bash
git add public/style.css public/index.html public/js/game.js
git commit -m "feat: HUD overhaul with clean layout and player names"
```
