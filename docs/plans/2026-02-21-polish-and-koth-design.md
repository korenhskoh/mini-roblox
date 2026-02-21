# Mini Roblox — Polish & King of the Hill Design

## Goal

Transform the prototype into a professional-feeling multiplayer game with polished visuals, audio, UI, and a second game mode (King of the Hill).

## Phase 1: Professional Polish

### Better Character Model
- Upgrade from 2-box model to full blocky character: torso, head, 2 arms, 2 legs, eyes
- Arms/legs swing during movement (simple sine-wave animation)
- Eyes on the front face of the head (two small dark boxes)

### Name System
- Join screen: text input for player name before entering the world
- Floating nametags above each player (HTML overlay or Three.js sprite)
- Names sent to server, stored in player state, broadcast to all clients

### 3-2-1 Countdown
- When a game is requested, 3-second countdown before it starts
- Large overlay numbers: 3... 2... 1... GO!
- Server broadcasts countdown ticks, game starts after countdown

### Particle Effects
- Tag hit: burst of small colored cubes that scatter outward and fade
- "IT" player: pulsing red glow/aura (emissive material or point light)
- King of Hill zone: floating particles rising from the capture area

### Sound Effects (Web Audio API)
- Procedurally generated sounds (no audio files needed):
  - Tag hit: short noise burst
  - Countdown beep: sine wave tone
  - Win fanfare: ascending chord
  - Lose sound: descending tone
  - Zone capture tick: soft click

### Scoreboard
- Track wins per player (server-side, in-memory)
- Display between rounds: overlay table showing player names + win counts
- Reset on server restart (no persistence needed)

### Better Map
- Central arena: raised platform or walled area for King of the Hill
- Outer zones: scattered obstacles (walls, ramps, pillars) for cover during Tag
- Ramps: angled boxes players can walk up (simple slope collision)
- Themed colors: warm tones for arena, cool tones for outer area

### UI Overhaul
- **Join screen**: centered card with name input + "Enter World" button. Hides game canvas until joined.
- **Game mode selector**: when pressing T, show a small menu to pick Tag or King of the Hill
- **Cleaner HUD**: top-center game status bar, bottom-right scoreboard mini-view, bottom-left controls

## Phase 2: King of the Hill

### Core Mechanics
- A glowing capture zone appears on the map (cylinder or highlighted ground area)
- Standing in the zone earns 1 point per second
- If 2+ players are in the zone simultaneously, it's "contested" and nobody scores
- First player to reach 60 points wins

### Zone Rotation
- Every 30 seconds, the zone moves to a new random location on the map
- Brief warning (3s) before zone moves: "Zone moving!" + flashing effect
- New zone position chosen from preset locations (deterministic set)

### Push Mechanic
- Sprint (hold Shift) to run 2x speed
- Colliding with another player while sprinting pushes them back 3 units
- 2-second cooldown between pushes
- Works in both Tag and King of the Hill modes

### Visual Indicators
- Zone: glowing translucent cylinder, particles rising from ground
- Score display: per-player score bar on HUD during KOTH
- Contested: zone turns yellow/orange when 2+ players inside
- Zone moving: shrink + fade old zone, grow + fade in new zone

### Game Mode Selector
- Press T: opens small centered menu with two buttons (Tag / King of the Hill)
- Server validates 2+ players before starting either mode
- Escape or click outside to close menu

## File Structure Changes

```
public/
├── js/
│   ├── main.js        # Modified: join flow, mode selector
│   ├── player.js      # Modified: upgraded model, animations, push mechanic
│   ├── network.js     # Modified: name support, KOTH events
│   ├── game.js        # Modified: countdown, Tag improvements
│   ├── koth.js        # NEW: King of the Hill client logic
│   ├── audio.js       # NEW: Web Audio API sound effects
│   ├── particles.js   # NEW: Particle system for effects
│   └── ui.js          # NEW: Join screen, mode selector, scoreboard
server.js              # Modified: names, countdown, KOTH, push, scoring
```

## Constraints
- Still no build tools — CDN + plain ES modules
- No audio files — procedural Web Audio API sounds only
- No physics engine — manual collision + push calculations
- Target ~1500-2000 lines total (up from ~760)
