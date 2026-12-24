# Open source used in this build

| Project | Licence | File read | What was taken | Where it is |
|---|---|---|---|---|
| yuka, https://github.com/Mugen87/yuka | MIT, Copyright © 2023 Yuka authors | src/steering/behaviors/PursuitBehavior.js | Pursuit prediction: cats aim where the bird will be | src/game/critters-steer.js, `lead()` |
| yuka, https://github.com/Mugen87/yuka | MIT, Copyright © 2023 Yuka authors | src/steering/behaviors/SeparationBehavior.js, AlignmentBehavior.js, CohesionBehavior.js | Flock rules for birds in the air | src/game/critters-steer.js, `flock()` |
| Kong Royale, https://github.com/MaximilianHansen/kongroyale | MIT, Copyright (c) 2026 Max Blade and the Kong Royale contributors | teams.ts | How a crowd is cut into squads and the order bots fill them. No name, logo, art, radio or interface was taken | shared/royale-squads.js, `squadSizes()` and `dealSquads()` |

Human base meshes: Blender Foundation and Blender community, Human Base Meshes bundle v1.4.1, CC0, blender.org. The bodies, hands and heads of the grown-ups (assets/people/people.bin) are reshaped from them by tools/blend/people.
