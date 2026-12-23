# Open source used in this build

| Project | Licence | File read | What was taken | Where it is |
|---|---|---|---|---|
| yuka, https://github.com/Mugen87/yuka | MIT, Copyright © 2023 Yuka authors | src/steering/behaviors/PursuitBehavior.js | Pursuit prediction: cats aim where the bird will be | src/game/critters-steer.js, `lead()` |
| yuka, https://github.com/Mugen87/yuka | MIT, Copyright © 2023 Yuka authors | src/steering/behaviors/SeparationBehavior.js, AlignmentBehavior.js, CohesionBehavior.js | Flock rules for birds in the air | src/game/critters-steer.js, `flock()` |
