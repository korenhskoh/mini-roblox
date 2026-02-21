const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

// Multiplayer state
const players = {};
const COLORS = [0xff4444, 0x44ff44, 0x4444ff, 0xffaa00, 0xff44ff, 0x44ffff, 0xffff44, 0xaa44ff];

io.on('connection', (socket) => {
  // Assign a random color from the preset list
  const color = COLORS[Math.floor(Math.random() * COLORS.length)];

  // Add new player with default position
  players[socket.id] = { x: 0, y: 0, z: 0, ry: 0, color, name: '' };

  // Send all current players to the newly connected client
  socket.emit('currentPlayers', players);

  // Notify all other clients about the new player
  socket.broadcast.emit('playerJoined', { id: socket.id, ...players[socket.id] });

  console.log(`Player connected: ${socket.id} (color: 0x${color.toString(16)})`);

  // Handle player movement updates
  socket.on('playerMove', ({ x, y, z, ry }) => {
    if (players[socket.id]) {
      players[socket.id].x = x;
      players[socket.id].y = y;
      players[socket.id].z = z;
      players[socket.id].ry = ry;
      socket.broadcast.emit('playerMoved', { id: socket.id, x, y, z, ry });
    }
  });

  // Handle player disconnect
  socket.on('disconnect', () => {
    console.log(`Player disconnected: ${socket.id}`);
    delete players[socket.id];
    socket.broadcast.emit('playerLeft', { id: socket.id });
  });
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
