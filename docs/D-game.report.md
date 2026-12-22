1. `AudioSys(ctx)` — synthesised engines, effects, ambience, positional sirens, limiter and reverb.
2. `audio.radio.next()` / `.off()` — five original stations with 104–197-second arrangements.
3. `HUD(ctx)` — rotating minimap, status displays, subtitles, cinematic overlays and settings.
4. `hud.setWaypoint(x,z)` — directed A* navigation with interactive city map.
5. `Police(ctx)` — five wanted levels, pursuit, roadblocks, search, escape and arrest.
6. `Missions(ctx)` — eight story missions, four side activities, rewards, retry and persistence.
7. `Input(ctx)` — keyboard, mouse, gamepad and touch controls.
8. `showMenu(ctx,{onStart,onLook})` — title screen, character creator and device-local photo cropping.
9. **Tests passed** — syntax checks, 12 jobs, 41 steps, 24 city routes, $4,010 saved rewards and all five radio cycles.
10. **Verification limits** — Node stubs passed using DigiDot’s local fallback. Live audio and camera capture remain unverified under the no-browser contract.