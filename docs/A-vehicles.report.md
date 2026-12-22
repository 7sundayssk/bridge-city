1. `createCarMesh(type, colorHex, opts)` supports all 11 vehicle types, with animated wheels, lights, sirens and damage.
2. Hero models use 7,182–8,510 triangles and 8 draw calls each.
3. `createCarLOD(type, color)` uses 656–772 triangles and 2 draw calls.
4. `Vehicle.step(dt, input)` runs 120 Hz physics with terrain contact, suspension, tyre slip and collision impulses.
5. `SkidFX(ctx)` provides pooled smoke, skid ribbons and sparks.
6. `Traffic(ctx)` manages 45 moving and 60 parked vehicles, including theft, driver ejection and collision activation.
7. Pickup reached 100 km/h in 6.85 s, sport in 3.50 s. Fleet top speeds ranged from 112–292 km/h.
8. Braking measured 11.21–11.25 m. The 180 km/h wall test passed without tunnelling.
9. Five-minute grid simulation averaged 4.60 m/s, with 2.23 m maximum lane deviation and zero overlaps.
10. All Node checks passed. Three city simulations averaged 5.59–7.07 m/s with zero overlaps. `dot` used local fallback. Browser testing was excluded by contract.