# tactics-game-entry

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/zefrinr/tactics-game-entry/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/zefrinr/tactics-game-entry/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Tidebound Banner — turn-based tactics on the drowned causeway.** Five lantern-keepers — Mara the Lantern Warden, Ilya the Harpooner, Senn the Tidecaller, Pip the Netter and Odile the Bellkeeper — hold a flooded road against the storm's drowned host: husks, skitters, brine spitters, gale wraiths, hull brutes and, at the end of the road, the Storm Herald.

Units act in an **initiative turn order** (fastest first, shown top-right every round). On a keeper's turn you **move on the blue tiles** (terrain matters: reeds give cover, old stone gives defence, shallows slow you, deep water and wreck rock block you and rock blocks sight) and take **one action** — attack at the unit's range, or one of two class abilities on cooldown: Flare Brand burns, Bulwark Light shields, Piercing Cast ignores cover, Dragline pulls, Mend heals, Crosswave shoves a whole 3×3, Snare Net roots, Hook Volley strikes twice, Deep Toll stuns, War Chime buffs the company. Hover any enemy for a **forecast** (hit %, damage, HP) before you commit. The drowned have their own AI: they pick tiles for cover and range, hunt your weakest keeper, batter the lantern shrine when that is the objective, wade in as reinforcements, and the Herald calls storm splash every third round.

**Six campaign missions** with different objectives — rout the host, hold the lantern for six rounds, survive the tide for seven, defeat the boss — graded S/A/B/C with progress saved, plus a **daily seed** and random **skirmish**. Every map ends: victory or the tide takes the road.

Controls: mouse clicks tiles, enemies and buttons; **arrows/WASD** move the cursor, **Enter** confirms, **1/2/3** pick attack/abilities, **Space** waits, **H** help, **M** mute. All art is drawn in canvas code (rain, moon, lantern glow, cloaked figures) and all sound — bells, hits, the win chime — is synthesised with WebAudio. No assets, no network requests, plays offline from static files.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand-in check (Node 22): `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

---

<sub>Entered on [make.fun](https://make.fun/?ref=zefrinr&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
