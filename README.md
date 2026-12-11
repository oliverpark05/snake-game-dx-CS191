# Snake

A retro, 16-bit-style snake game that runs entirely in your browser. No install, no accounts, no server: it is a single `index.html` file.

**Play it:** `https://YOUR-USERNAME.github.io/YOUR-REPO/`  (replace with your own link once GitHub Pages is on)

## Modes

- **1 player:** classic snake with walls that wrap around. Your best score is saved.
- **2 to 4 players** on one keyboard, in any mix of humans and CPU players. Players 2 to 4 can each be switched to a computer player, with a difficulty from 1 (easy) to 5 (hard).
- Multiplayer rounds end when **one snake is left standing**, or after a **5:00 timer**, when the most points wins. Bumping into another snake earns that snake 10 points.

## Controls

| Player | Keys |
| --- | --- |
| 1 (blue) | W A S D |
| 2 (red) | Arrow keys |
| 3 (green) | I J K L |
| 4 (yellow) | T F G H |

In single player, W A S D and the arrow keys both steer. Space pauses.

## Items (turn them off with the Powerups button)

| Item | What it does |
| --- | --- |
| Snowflake | Freezes nearby snakes for 6 seconds |
| Robot | Summons a robot snake that blocks the score leader and never hurts you |
| Wing | 1.5x speed for 6 seconds |
| Portal | Swaps places with a random other snake |
| Fireballs | Rain fire in your color that burns other snakes for about 10 seconds |
| Treat | +3 points and 3 extra segments |

## Saved in your browser

Your menu choices (player count, CPU seats and level, powerups, sound) and your records (best score, wins, and more, see the **Stats** button) are saved in your browser's local storage. They stay on your device and are never uploaded. Clearing your browser data clears them.

## Run it locally

Open `index.html` in any modern browser. Sound starts after your first click or key press, because browsers require that.

## Notes

- The pixel font (Press Start 2P) loads from Google Fonts. Offline, the game falls back to a plain monospace font and works the same.
- Sound effects are generated in the browser with the Web Audio API, so there are no audio files.
