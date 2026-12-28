# FrostRun: Midnight Chase

An original 3D winter runner built in Codex with GPT-6.3 Astra, Three.js and Web Audio. This source snapshot is for release **1.10.0-018**.

[Play the English release](https://frostrun-midnight-chase.richardharris394284.chatgpt.site/) · [Open course 000042](https://frostrun-midnight-chase.richardharris394284.chatgpt.site/?track=000042) · [Selected prompts](PROMPTS.md)

## Build and play

Use Node.js 20 or later and npm. Run these commands from the directory containing `package.json`.

```sh
npm ci
npm run chase:en
```

Open `chase-en.html` in a browser with WebGL 2. The page embeds all of the assets it needs and can also be hosted as a static `index.html`. Use the arrow keys to change lanes and jump, or swipe on a touch screen. Collect glowing snowballs to fire automatically during the boss fights. Open **? → Course code** and enter **000042** to replay the same course. Take the left, centre and right forks in that order to visit the mall, market and tunnels.

For the bilingual installable web package, install Chromium with `npx playwright install chromium`, then run `npm run web` on a system with `zip` and `unzip`. Upload the contents of `dist/FrostRun-1.10.0-018-Web.zip` to an HTTPS static host. The public contest site serves the English edition.

## How it works

| Feature | Source |
| --- | --- |
| Seeded campaign, encounters and boss fights | [chase.js](src/chase.js), [chapters.js](src/chapters.js), [villain.js](src/villain.js) |
| The city twists around the runner while collisions use straight track coordinates | [chase-space.js](src/chase-space.js), [view.js](src/view.js) |
| Lane choices become visible road forks | [split.js](src/split.js), [fork-shops.js](src/fork-shops.js), [fork-canal.js](src/fork-canal.js) |
| Character poses, courier reactions and flying parcels | [actors.js](src/actors.js), [delivery-motion.js](src/delivery-motion.js), [delivery-cargo.js](src/delivery-cargo.js) |
| The Frost City clock, garlands, fireworks and sound | [frost-city.js](src/frost-city.js), [midnight.js](src/midnight.js), [audio.js](src/audio.js) |

Models, streets, effects and game audio are generated in code. The title art, logos and distant skyline are generated images included as WebP files. The game stores progress locally in the browser. Third-party notices for Three.js and Nunito are embedded in the generated HTML.

## Verify the build

```sh
npm test
node test/duels.mjs
node test/forks.mjs
node test/patterns.mjs
```

With Chromium installed, run `node test/frost-city.mjs` to test the English finale at different viewport sizes. To use an existing installation of Google Chrome, set `FROST_NATIVE=1` when running browser checks. Run `npm run web:qa` for the packaged web edition and its browser checks.
