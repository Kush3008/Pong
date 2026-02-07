# Bounce + Scoring Verification

## What was tested

1. **Normal reflection correctness**
   - On paddle impact, reflection uses `v' = v - 2(v·n)n` where `n` is radial normal at hit point.
2. **Separation to prevent sticking**
   - After reflection the ball is repositioned to `border - epsilon` to avoid immediate overlap on next substep.
3. **Collision guard**
   - Per-ball cooldown (`HIT_COOLDOWN=0.04s`) prevents multiple reflections from one contact.
4. **High-speed robustness**
   - Substepped simulation (3 substeps at 120 Hz fixed) reduces tunneling and edge skips.
5. **Goal logic**
   - If boundary contact is outside paddle arc (and no shield), point awarded to opponent and serve reset.

## Repro steps

1. Run client: `npm install && npm run dev` in `/client`.
2. Start local game.
3. Hold paddle against border and intentionally force shallow-angle impacts.
4. Increase ball speed in settings and repeat high-angle hits.
5. Confirm ball always leaves boundary after impact and never jitters/sticks in place.
6. Move paddle away and confirm clean goal + score increment + ball reset.

## Expected outcomes

- No frame-to-frame re-collision lock at the arena edge.
- Reflection angle changes with paddle movement (curve effect if card selected).
- Score increments only when paddle misses.
