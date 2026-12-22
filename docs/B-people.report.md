1. Implemented all five requested modules and `tools/smoke-people.mjs`.
2. `createCharacter`, `DEFAULT_LOOK`, `randomLook` — 22-bone skinned humans with customizable clothing and faces.
3. `Animator` — all eight procedural modes passed 28,800 frames without NaNs.
4. `Player` — movement, swimming, combat, vehicle entry/exit and respawning.
5. `FollowCam` — four camera modes, collision avoidance, orbit and speed-dependent FOV.
6. `Peds` — 50 pedestrians, six high-detail slots, dogs and 18 Canada geese.
7. **32,256 appearance combinations tested** at both LODs with normalized bone weights.
8. **LOD0 maximum 9,552 triangles. LOD1 maximum 764.** One draw call each.
9. Walk/jog stance slide below 0.001 mm, maximum tested sole penetration 3.53 mm.
10. All syntax and Node tests passed. Portrait projection was tested synthetically, with browser verification excluded by contract. `dot` used local fallback.