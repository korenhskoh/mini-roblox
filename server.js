const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

// Multiplayer state
const players = {};
const scores = {};
const COLORS = [0xff4444, 0x44ff44, 0x4444ff, 0xffaa00, 0xff44ff, 0x44ffff, 0xffff44, 0xaa44ff];

// Tag mini-game state
const gameState = { active: false, itPlayerId: null, timer: 60, tagged: new Set(), mode: null };
let timerInterval = null;
let collisionInterval = null;

// King of the Hill state
const kothState = {
  active: false,
  zonePos: { x: 0, z: 0 },
  zoneRadius: 4,
  scores: {},        // { socketId: points }
  zoneTimer: 30,     // seconds until zone moves
  winScore: 60
};

const ZONE_POSITIONS = [
  { x: 0, z: 0 }, { x: 12, z: 8 }, { x: -12, z: 8 },
  { x: 12, z: -8 }, { x: -12, z: -8 }, { x: 0, z: -14 }
];

let kothScoringInterval = null;
let kothZoneInterval = null;

function endGame(winner) {
  gameState.active = false;
  clearInterval(timerInterval);
  clearInterval(collisionInterval);
  timerInterval = null;
  collisionInterval = null;

  // Track winner score
  if (winner && scores[winner]) {
    scores[winner].wins++;
  }

  io.emit('gameEnded', { winner });
  io.emit('scoresUpdate', scores);
  gameState.mode = null;
  console.log(`Game ended. Winner: ${winner}`);
}

function startCollisionChecking() {
  collisionInterval = setInterval(() => {
    if (!gameState.active) return;
    const itPlayer = players[gameState.itPlayerId];
    if (!itPlayer) return;

    const playerIds = Object.keys(players).filter(
      (id) => id !== gameState.itPlayerId && !gameState.tagged.has(id)
    );

    for (const id of playerIds) {
      const other = players[id];
      if (!other) continue;
      const dx = itPlayer.x - other.x;
      const dz = itPlayer.z - other.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < 1.5) {
        gameState.tagged.add(id);
        io.emit('playerTagged', { id });
        console.log(`Player ${id} was tagged!`);

        // Check if all non-it players are tagged
        const allOthers = Object.keys(players).filter((pid) => pid !== gameState.itPlayerId);
        if (allOthers.length > 0 && allOthers.every((pid) => gameState.tagged.has(pid))) {
          endGame(gameState.itPlayerId);
        }
      }
    }
  }, 100);
}

function startTimer() {
  timerInterval = setInterval(() => {
    if (!gameState.active) return;
    gameState.timer--;
    io.emit('timerUpdate', { timer: gameState.timer });

    if (gameState.timer <= 0) {
      // Determine winner
      const untagged = Object.keys(players).filter(
        (id) => id !== gameState.itPlayerId && !gameState.tagged.has(id)
      );
      let winner;
      if (untagged.length === 0) {
        winner = gameState.itPlayerId;
      } else if (untagged.length === 1) {
        winner = untagged[0];
      } else {
        winner = 'survivors';
      }
      endGame(winner);
    }
  }, 1000);
}

function startTagGame() {
  const playerIds = Object.keys(players);
  const itPlayerId = playerIds[Math.floor(Math.random() * playerIds.length)];
  gameState.itPlayerId = itPlayerId;
  gameState.timer = 60;
  gameState.tagged.clear();

  io.emit('gameStarted', { itPlayerId, timer: gameState.timer, mode: gameState.mode, scores });
  console.log(`Tag game started! Player ${itPlayerId} is IT.`);

  startCollisionChecking();
  startTimer();
}

function startKothGame() {
  kothState.active = true;

  // Pick random zone position
  kothState.zonePos = ZONE_POSITIONS[Math.floor(Math.random() * ZONE_POSITIONS.length)];
  kothState.zoneTimer = 30;

  // Init scores for all connected players
  kothState.scores = {};
  for (const id of Object.keys(players)) {
    kothState.scores[id] = 0;
  }

  // Broadcast game started
  io.emit('kothStarted', {
    zonePos: kothState.zonePos,
    zoneRadius: kothState.zoneRadius,
    scores: kothState.scores
  });

  // Scoring interval - every 1 second
  kothScoringInterval = setInterval(() => {
    if (!kothState.active) return;

    // Count players in zone
    const playersInZone = [];
    for (const [id, p] of Object.entries(players)) {
      const dx = p.x - kothState.zonePos.x;
      const dz = p.z - kothState.zonePos.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < kothState.zoneRadius) {
        playersInZone.push(id);
      }
    }

    const contested = playersInZone.length > 1;

    // If exactly 1 player in zone, they score
    if (playersInZone.length === 1) {
      const scorerId = playersInZone[0];
      kothState.scores[scorerId] = (kothState.scores[scorerId] || 0) + 1;

      // Check win condition
      if (kothState.scores[scorerId] >= kothState.winScore) {
        endKothGame(scorerId);
        return;
      }
    }

    io.emit('kothScoreUpdate', { scores: kothState.scores, contested });
  }, 1000);

  // Zone rotation interval - every 1 second, decrement timer
  kothZoneInterval = setInterval(() => {
    if (!kothState.active) return;

    kothState.zoneTimer--;

    if (kothState.zoneTimer === 3) {
      io.emit('zoneMoving');
    }

    if (kothState.zoneTimer <= 0) {
      // Pick new position (different from current)
      let newPos;
      do {
        newPos = ZONE_POSITIONS[Math.floor(Math.random() * ZONE_POSITIONS.length)];
      } while (newPos.x === kothState.zonePos.x && newPos.z === kothState.zonePos.z);

      kothState.zonePos = newPos;
      kothState.zoneTimer = 30;
      io.emit('zoneChanged', { zonePos: kothState.zonePos });
    }
  }, 1000);

  console.log('KOTH game started!');
}

function endKothGame(winner) {
  kothState.active = false;
  clearInterval(kothScoringInterval);
  clearInterval(kothZoneInterval);
  kothScoringInterval = null;
  kothZoneInterval = null;

  // Use the shared gameState to mark game as over
  gameState.active = false;
  gameState.mode = null;

  // Update win scores
  if (winner && scores[winner]) {
    scores[winner].wins++;
  }

  io.emit('kothEnded', { winner });
  io.emit('scoresUpdate', scores);
  console.log(`KOTH ended. Winner: ${winner}`);
}

io.on('connection', (socket) => {
  // Assign a random color from the preset list
  const color = COLORS[Math.floor(Math.random() * COLORS.length)];

  // Add new player with default position
  players[socket.id] = { x: 0, y: 0, z: 0, ry: 0, color, name: '', sprinting: false, lastPushTime: 0 };

  // Send all current players to the newly connected client
  socket.emit('currentPlayers', players);

  console.log(`Player connected: ${socket.id} (color: 0x${color.toString(16)})`);

  // Player sets their display name after joining
  socket.on('setName', ({ name }) => {
    players[socket.id].name = name;
    scores[socket.id] = { name, wins: 0 };
    socket.broadcast.emit('playerJoined', { id: socket.id, ...players[socket.id] });
  });

  // Handle player movement updates
  socket.on('playerMove', ({ x, y, z, ry, sprinting }) => {
    if (players[socket.id]) {
      players[socket.id].x = x;
      players[socket.id].y = y;
      players[socket.id].z = z;
      players[socket.id].ry = ry;
      players[socket.id].sprinting = sprinting;
      socket.broadcast.emit('playerMoved', { id: socket.id, x, y, z, ry });
    }
  });

  // Handle game start request (mode-aware)
  socket.on('requestStart', ({ mode }) => {
    const playerIds = Object.keys(players);
    if (gameState.active || playerIds.length < 2) return;

    // Lock the game immediately to prevent duplicate starts
    gameState.active = true;
    gameState.mode = mode || 'tag';

    // 3-2-1 countdown before the game actually begins
    io.emit('countdown', { count: 3, mode: gameState.mode });
    setTimeout(() => io.emit('countdown', { count: 2, mode: gameState.mode }), 1000);
    setTimeout(() => io.emit('countdown', { count: 1, mode: gameState.mode }), 2000);
    setTimeout(() => io.emit('countdown', { count: 0, mode: gameState.mode }), 3000);

    setTimeout(() => {
      if (gameState.mode === 'tag') {
        startTagGame();
      } else if (gameState.mode === 'koth') {
        startKothGame();
      }
    }, 3000);
  });

  // Handle player disconnect
  socket.on('disconnect', () => {
    console.log(`Player disconnected: ${socket.id}`);

    // Handle disconnect during active Tag game
    if (gameState.active && gameState.mode === 'tag') {
      if (socket.id === gameState.itPlayerId) {
        // "It" player disconnected — end the game
        endGame('survivors');
      } else {
        // Regular player disconnected — remove from tagged if present
        gameState.tagged.delete(socket.id);
      }
    }

    // Handle disconnect during active KOTH game
    if (kothState.active) {
      delete kothState.scores[socket.id];
      // If only 1 player left, they win
      const remaining = Object.keys(kothState.scores);
      if (remaining.length <= 1) {
        endKothGame(remaining[0] || null);
      }
    }

    delete players[socket.id];
    delete scores[socket.id];
    socket.broadcast.emit('playerLeft', { id: socket.id });
  });
});

// ── Global Push Checking (runs always, not tied to game state) ─────────────
setInterval(() => {
  const now = Date.now();
  const allPlayerIds = Object.keys(players);
  for (const id of allPlayerIds) {
    const p = players[id];
    if (!p || !p.sprinting) continue;
    if (now - p.lastPushTime < 2000) continue; // 2s cooldown

    for (const otherId of allPlayerIds) {
      if (otherId === id) continue;
      const other = players[otherId];
      if (!other) continue;

      const dx = other.x - p.x;
      const dz = other.z - p.z;
      const dist = Math.sqrt(dx * dx + dz * dz);

      if (dist < 1.2 && dist > 0) {
        // Push the other player 3 units away
        const pushDirX = dx / dist;
        const pushDirZ = dz / dist;
        other.x = Math.max(-24, Math.min(24, other.x + pushDirX * 3));
        other.z = Math.max(-24, Math.min(24, other.z + pushDirZ * 3));
        p.lastPushTime = now;

        io.emit('playerPushed', { id: otherId, x: other.x, y: other.y, z: other.z, pusherId: id });
        break; // Only push one player per check
      }
    }
  }
}, 100);

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
