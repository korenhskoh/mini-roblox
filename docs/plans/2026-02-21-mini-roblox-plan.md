# Mini Roblox Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a small 3D multiplayer hub world with a Tag mini-game, running in the browser.

**Architecture:** Node.js server with Express serves static files and runs Socket.io for real-time multiplayer. Browser client uses Three.js (CDN) for 3D rendering, plain JS for controls and game logic. No build tools.

**Tech Stack:** Three.js (CDN), Node.js, Express, Socket.io

---

### Task 1: Project Setup

**Files:**
- Create: `package.json`
- Create: `server.js`
- Create: `public/index.html`

**Step 1: Initialize package.json**

```json
{
  "name": "mini-roblox",
  "version": "1.0.0",
  "description": "Mini Roblox-style 3D multiplayer game",
  "main": "server.js",
  "scripts": {
    "start": "node server.js"
  },
  "dependencies": {
    "express": "^4.18.0",
    "socket.io": "^4.7.0"
  }
}
```

**Step 2: Install dependencies**

Run: `npm install`
Expected: `node_modules/` created, `package-lock.json` generated

**Step 3: Create minimal server**

Create `server.js`:
```javascript
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
```

**Step 4: Create minimal index.html**

Create `public/index.html`:
```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Mini Roblox</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div id="hud">
    <div id="player-count">Players: 0</div>
    <div id="game-status">Lobby</div>
  </div>
  <script type="importmap">
  {
    "imports": {
      "three": "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js"
    }
  }
  </script>
  <script src="/socket.io/socket.io.js"></script>
  <script type="module" src="js/main.js"></script>
</body>
</html>
```

**Step 5: Create placeholder CSS and main.js**

Create `public/style.css`:
```css
* { margin: 0; padding: 0; box-sizing: border-box; }
body { overflow: hidden; background: #000; }
canvas { display: block; }
#hud {
  position: absolute; top: 10px; left: 10px;
  color: white; font-family: Arial, sans-serif; font-size: 14px;
  z-index: 10;
}
#hud div { margin-bottom: 5px; background: rgba(0,0,0,0.5); padding: 5px 10px; border-radius: 4px; }
```

Create `public/js/main.js`:
```javascript
import * as THREE from 'three';
console.log('Three.js loaded', THREE.REVISION);
```

**Step 6: Test server starts**

Run: `node server.js`
Expected: "Server running on http://localhost:3000" — open browser, see blank page, console shows Three.js version

**Step 7: Commit**

```bash
git init
git add package.json server.js public/
git commit -m "feat: project setup with Express, Socket.io, Three.js"
```

---

### Task 2: 3D Scene — Ground and Scenery

**Files:**
- Create: `public/js/main.js` (replace placeholder)

**Step 1: Build the Three.js scene**

Replace `public/js/main.js` with a scene that has:
- Perspective camera
- Directional light + ambient light
- Green ground plane (50x50)
- 6-8 colored boxes scattered as scenery/obstacles
- Render loop
- Window resize handler

Key details:
- Ground: `PlaneGeometry(50, 50)` rotated -90deg on X, green `MeshLambertMaterial`
- Boxes: random sizes (1-3), random positions within ground bounds, random bright colors
- Camera starts at `(0, 10, 15)` looking at origin
- Renderer uses `antialias: true`, full window size

**Step 2: Test visually**

Run: `node server.js`
Expected: Green ground with colorful blocks visible in browser at localhost:3000

**Step 3: Commit**

```bash
git add public/js/main.js
git commit -m "feat: 3D scene with ground plane and scenery blocks"
```

---

### Task 3: Player Model and Controls

**Files:**
- Create: `public/js/player.js`
- Modify: `public/js/main.js` — import and use Player

**Step 1: Create player module**

Create `public/js/player.js` with a `Player` class that:
- Creates a blocky character: box body (0.6 x 1.0 x 0.4) + box head (0.5 x 0.5 x 0.5) on top, a Group
- Constructor takes `(scene, color)` — adds the mesh group to the scene
- `WASD` movement: tracks pressed keys via keydown/keyup
- Pointer lock on canvas click for mouse look (yaw only on the group, pitch not needed for simplicity)
- `update(delta)` method: moves player based on keys at speed ~5 units/sec, applies rotation from mouse
- `getPosition()` returns `{x, y, z}`
- Simple boundary clamping: keep player within -24 to 24 on X and Z

**Step 2: Integrate into main.js**

Import Player, create local player instance, call `player.update(delta)` in render loop using `THREE.Clock`.

**Step 3: Test**

Run: `node server.js`
Expected: See blocky character, click to lock pointer, WASD moves, mouse rotates

**Step 4: Commit**

```bash
git add public/js/player.js public/js/main.js
git commit -m "feat: player model with WASD + mouse look controls"
```

---

### Task 4: Multiplayer — Server State

**Files:**
- Modify: `server.js` — add player tracking and Socket.io events

**Step 1: Add player state management to server**

In `server.js`, add:
- `players` object: `{ socketId: { x, y, z, ry, color, name } }`
- Random color assignment on connect from a preset list
- Socket events:
  - `connection`: add player to `players`, emit `currentPlayers` to new client, broadcast `playerJoined` to others
  - `playerMove`: receive `{x, y, z, ry}`, update `players[id]`, broadcast `playerMoved` to others
  - `disconnect`: remove from `players`, broadcast `playerLeft`

**Step 2: Test with console logs**

Run server, open two browser tabs, check server logs show connections/disconnections

**Step 3: Commit**

```bash
git add server.js
git commit -m "feat: server-side multiplayer state management"
```

---

### Task 5: Multiplayer — Client Networking

**Files:**
- Create: `public/js/network.js`
- Modify: `public/js/main.js` — integrate networking

**Step 1: Create network module**

Create `public/js/network.js` that:
- Connects to Socket.io
- Listens for `currentPlayers` — creates remote player meshes (same blocky model, their color)
- Listens for `playerJoined` — adds new remote player mesh
- Listens for `playerMoved` — updates remote player position/rotation with lerp
- Listens for `playerLeft` — removes remote player mesh from scene
- Exports `sendPosition(x, y, z, ry)` — emits `playerMove` event
- Stores remote players in a `Map<id, {mesh, targetPos, targetRy}>`
- `updateRemotePlayers(delta)` method that lerps remote players toward targets

**Step 2: Integrate into main.js**

- Import network module
- In render loop: call `sendPosition()` with local player pos every frame (throttled to ~15 times/sec)
- Call `updateRemotePlayers(delta)` every frame
- Update HUD player count on join/leave

**Step 3: Test**

Open two browser tabs at localhost:3000. Move in one, see movement in the other.

**Step 4: Commit**

```bash
git add public/js/network.js public/js/main.js
git commit -m "feat: real-time multiplayer with player sync"
```

---

### Task 6: Tag Mini-Game

**Files:**
- Create: `public/js/game.js`
- Modify: `server.js` — add tag game logic
- Modify: `public/js/main.js` — integrate game
- Modify: `public/style.css` — tag UI styling

**Step 1: Add server-side tag logic**

In `server.js`, add:
- Game state: `{ active: false, itPlayerId: null, timer: 60, tagged: Set }`
- `startGame` event: if 2+ players, pick random "it" player, start 60s countdown, broadcast `gameStarted`
- Server-side collision check: every 100ms, check if "it" player is within distance 1.5 of any untagged player. If so, mark tagged, broadcast `playerTagged`
- Timer tick every second, broadcast `timerUpdate`. When timer hits 0, broadcast `gameEnded` with winner (last untagged or "it" if all tagged)
- `requestStart` socket event to trigger game start

**Step 2: Create client game module**

Create `public/js/game.js` that:
- Listens for `gameStarted` — shows "You're IT!" or "Run!" message, highlights "it" player in red
- Listens for `playerTagged` — marks tagged players visually (gray them out)
- Listens for `timerUpdate` — updates HUD timer
- Listens for `gameEnded` — shows winner message, reset visuals after 5s
- Exports `requestStart()` — emits `requestStart` to server

**Step 3: Integrate into main.js**

- Import game module
- Add "Press T to start Tag" instruction in HUD
- Keydown listener for 'T' key to call `requestStart()`

**Step 4: Add tag-specific CSS**

Add to `style.css`:
- Timer display styling
- "IT" indicator styling
- Game result overlay

**Step 5: Test**

Open 2+ tabs, press T in one, verify game starts, "it" player highlighted, tagging works, timer counts down, game ends

**Step 6: Commit**

```bash
git add public/js/game.js server.js public/js/main.js public/style.css
git commit -m "feat: Tag mini-game with timer and scoring"
```

---

### Task 7: Polish and Final Testing

**Files:**
- Modify: `public/js/main.js` — add sky color, camera follow
- Modify: `public/style.css` — final HUD polish
- Modify: `public/index.html` — add instructions overlay

**Step 1: Camera follow**

Update main.js so camera follows behind local player (third-person offset) instead of being static.

**Step 2: Add instructions overlay**

Add a simple "Controls" panel to index.html:
- WASD to move
- Mouse to look
- Click to lock cursor
- T to start Tag

**Step 3: Sky and atmosphere**

Set `renderer.setClearColor` to a sky blue. Add fog to the scene for depth.

**Step 4: Full test**

Run server, open 2-3 tabs, verify:
- Players appear and move smoothly
- Tag game starts and plays correctly
- HUD updates properly
- No console errors

**Step 5: Final commit**

```bash
git add -A
git commit -m "feat: polish — camera follow, sky, instructions, HUD"
```
