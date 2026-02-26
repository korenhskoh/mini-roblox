// showJoinScreen(onJoin) — shows join screen, calls onJoin(name) when submitted
export function showJoinScreen(onJoin) {
  const screen = document.getElementById('join-screen');
  const input = document.getElementById('name-input');
  const btn = document.getElementById('join-btn');

  const submit = () => {
    const name = input.value.trim();
    if (!name) { input.focus(); return; }
    screen.style.display = 'none';
    onJoin(name);
  };

  btn.addEventListener('click', submit);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submit();
  });
}

// showModeSelector(onSelect) — shows mode picker, calls onSelect(mode)
export function showModeSelector(onSelect) {
  const selector = document.getElementById('mode-selector');
  selector.style.display = 'flex';

  const handler = (e) => {
    const btn = e.target.closest('.mode-btn');
    if (!btn) return;

    if (btn.classList.contains('mode-cancel')) {
      selector.style.display = 'none';
      return;
    }

    const mode = btn.dataset.mode;
    if (mode) {
      selector.style.display = 'none';
      onSelect(mode);
    }
  };

  // Escape to close
  const escHandler = (e) => {
    if (e.key === 'Escape') {
      selector.style.display = 'none';
      document.removeEventListener('keydown', escHandler);
    }
  };

  selector.addEventListener('click', handler, { once: false });
  document.addEventListener('keydown', escHandler);
}

// hideModeSelector() — hide mode selector
export function hideModeSelector() {
  const selector = document.getElementById('mode-selector');
  if (selector) selector.style.display = 'none';
}

// showScoreboard(scores) — show overlay scoreboard, auto-hide after 8s
// scores = { socketId: { name, wins } }
export function showScoreboard(scores) {
  // Remove existing scoreboard if present
  const existing = document.getElementById('scoreboard-overlay');
  if (existing) existing.remove();

  const div = document.createElement('div');
  div.id = 'scoreboard-overlay';
  div.innerHTML = '<h3>Scoreboard</h3>';

  // Sort by wins descending
  const sorted = Object.values(scores).sort((a, b) => b.wins - a.wins);
  for (const { name, wins } of sorted) {
    const row = document.createElement('div');
    row.className = 'score-row';
    row.innerHTML = `<span class="score-name">${name || 'Unknown'}</span><span class="score-wins">${wins} wins</span>`;
    div.appendChild(row);
  }

  document.body.appendChild(div);
  setTimeout(() => div.remove(), 8000);
}
