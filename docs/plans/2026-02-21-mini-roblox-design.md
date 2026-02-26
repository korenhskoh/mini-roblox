# Mini Roblox — Design

## Core Concept

A small 3D multiplayer hub world. Players spawn in, walk around with blocky Roblox-style characters, and can play Tag — one player is "it" and chases others.

## Tech Stack

- **Client:** Three.js (CDN), plain HTML/CSS/JS
- **Server:** Node.js + Express + Socket.io
- **No build tools** — script tags and ES modules only

## Architecture

```
Client (Browser)              Server (Node.js)
┌─────────────────┐          ┌─────────────────┐
│ Three.js scene   │◄──ws──►│ Express + Socket │
│ Player controls  │         │ Game state sync  │
│ HUD/UI (HTML)    │         │ Room/match logic │
└─────────────────┘          └─────────────────┘
```

## Features

- **Hub world:** Flat ground plane with colored blocks/walls as scenery
- **Player:** Blocky character (box body + box head). WASD + mouse to move/look
- **Multiplayer:** Real-time player sync via WebSockets
- **Mini-game — Tag:** One player is "it", touches another to tag them. Timer counts down, last untagged wins
- **HUD:** Player count, game status

## File Structure

```
roblox/
├── server.js          # Express + Socket.io server
├── package.json
├── public/
│   ├── index.html     # Entry point
│   ├── style.css      # HUD styling
│   ├── js/
│   │   ├── main.js    # Three.js scene setup
│   │   ├── player.js  # Player model + controls
│   │   ├── network.js # Socket.io client
│   │   └── game.js    # Tag mini-game logic
```

## Constraints

- No physics engine — simple bounding box collision
- One flat map, no level editor
- ~500-800 lines total
- Three.js from CDN, no bundler
