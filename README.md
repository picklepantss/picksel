# 🥒 Picksel

A touch-first pixel art & animation editor for iPhone and iPad (works on desktop too). Built to replace Aseprite on the go.

**Open:** https://picklepantss.github.io/picksel/ → Share → *Add to Home Screen*. Works offline, autosaves on the device.

## Highlights
- **Tools:** pencil (pixel-perfect), eraser, dither brush (25/50/75%), shade (steps along your palette ramp), fill (contiguous / global / dithered), line, rect, ellipse, eyedropper, rect & magic-wand select, move. Mirror X/Y on every brush and shape.
- **Touch:** pinch zoom, 2-finger pan, **2-finger tap = undo, 3-finger tap = redo**, long-press eyedropper, view **follows your stroke** at the edges, Apple Pencil auto-detect (fingers then only pan), Pencil hover preview.
- **Precision cursor (iPhone):** drag anywhere to aim a crosshair, hold DRAW with your thumb to paint — your finger never covers the pixel.
- **Layers:** visibility, lock, opacity, reorder, duplicate, merge down.
- **Animation:** timeline, onion skin (1–3 frames), per-frame durations, tags (named animations), live preview window.
- **Tile mode:** tile grid, seamless wrap drawing, 3×3 tiled preview, wrap-around offset with Move.
- **Selection:** copy / cut / paste, flip, rotate, crop, delete.
- **Palette:** presets, import `.gpl/.hex/.pal`, export `.gpl`, extract from sprite, sort by hue, snap layer to palette.
- **Effects:** outline, inner outline, replace color. Canvas resize (anchored), scale, flip, rotate.
- **Reference image** overlay (behind or in front, adjustable opacity, never exported).

## History that never loses anything
- Undo, then draw something new: the old future is kept as a **branch**, never deleted.
- **3-finger slide** on the canvas scrubs through history; lift to land.
- **Long-press undo** (or `H`) opens the History panel: timeline, branches, named states, "duplicate as new project".
- History is saved with the project and survives closing the app.

## Files
- **Import:** `.aseprite` / `.ase` (layers, frames, tags, palette), PNG/JPG (new project, new layer, spritesheet → frames, reference).
- **Project file:** `.picksel` (zip of JSON + PNG layers) for full backups and moving between devices.
- **Export:** PNG (scaled, single or all frames), animated GIF, `.aseprite`, **Godot 4 SpriteFrames** (sheet PNG + `.tres` with tags as animations + Aseprite JSON), **Godot 4 TileSet** (atlas + `.tres`).

## Desktop shortcuts
`B E D S G L U O I M V` tools · `X` swap colors · `[` `]` brush size · `,` `.` frames · `P` play · `Space` pan · `Ctrl+Z / Shift+Ctrl+Z` · `Ctrl+C/X/V/A/D`
