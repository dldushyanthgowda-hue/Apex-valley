# Apex Valley

An arcade driving game built with React, Three.js and Vite.

## Play

Run `npm install`, then `npm run dev` and open the local address shown in the terminal.

- **Career** — race across 100 sessions of 10 levels each. Finish first to unlock the next race. Every fifth level features a faster rival duel. Barriers and car contact cause damage, sparks, and speed penalties. Gold and silver finishes can earn prize boxes.
- **Time trial** — clear five gates against the clock. Your best time is saved locally.
- **Free roam** — explore the valley, collect orbs and practice driving.

Buy and select cars in the garage. Progress and settings are saved in your browser.

## Controls

| Action | Keyboard |
| --- | --- |
| Accelerate / brake or reverse | W / S or up / down |
| Steer | A / D or left / right |
| Drift | Space |
| Nitro | Shift |
| Enter or exit car | E |
| Change camera | C |
| Rescue to road | R |
| Pause or resume | P or Escape |

Touch controls appear on smaller and touch screens. Camera and Rescue are also available on screen.

## Checks

`npm run typecheck` checks the TypeScript project. To run the gameplay regression tests, use `node --experimental-strip-types --test src/game/*.test.ts` with Node 22 or newer.
