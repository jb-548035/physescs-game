# PHYSESCS — Interactive Physics 101 Browser Game

**PHYSESCS** is a three-level educational physics game built with plain **HTML, CSS, and ES Modules** (no build step).

## Levels
1. **Enter** — Measurement (pixel ruler, ft/in conversion, balance scale, BMI)
2. **Shift** — Vectors (multi-leg route, displacement vs. distance, components)
3. **Ctrl** — Tension Forces (tightrope balance pole, sag solver, cable tensions)

## Local Development
Serve the project root over any static HTTP server (ES modules require HTTP rather than `file://`):

```bash
npx serve .
```

- Open `http://localhost:3000/` to play.
- Open `http://localhost:3000/?debug=placeholders` to inspect the animated placeholder gallery.

## Automated Checks
```bash
node --test
node tools/contrast-check.js
```
