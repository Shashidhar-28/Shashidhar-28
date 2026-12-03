# Tetris (HTML5)

Plain HTML/CSS/JS, no dependencies. Open `tetris/index.html` in a browser to play.

## Controls
- Keyboard: ←/→ move · ↑ or X rotate · Z rotate back · ↓ soft drop · Space hard drop · C hold · P / Esc pause
- Touch: on-screen pad below the board, tap the board to rotate, swipe sideways to move, swipe down to soft drop

## Rules implemented
- 7-bag randomizer, 3-piece preview, hold (once per drop)
- Rotation with simple wall kicks, ghost piece
- Lock delay (0.5 s, capped resets)
- Scoring: 100 / 300 / 500 / 800 × level for 1–4 lines, +1 per soft-drop cell, +2 per hard-drop cell
- Level up every 10 lines, speed increases per level
- Best score kept in localStorage (safely ignored if storage is blocked)
- Auto-pauses when the tab is hidden

Ready to wrap with Capacitor like the 2048 project if you want an Android build.
