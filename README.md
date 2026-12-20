# 🥒 Picksel

A touch-first pixel art & animation editor for iPhone and iPad (works on desktop too). Built to replace Aseprite on the go.

**Open:** https://picklepantss.github.io/picksel/ → Share → *Add to Home Screen*. Works offline, autosaves on the device.

## Scene builder · 2.1

[Read the North Star](NORTH_STAR.md)

Tap the gamepad and **Build a street**. Your existing work stays in Files. The new project starts with a 320 × 180 skyline.

- Tap Night, Dusk or Dawn to change the background. Tap again for another skyline.
- Pick Terrace, Gable or Shop. Drag from a roof corner to the curb, or tap at roof height for an automatic width. Each building gets a separate pixel layer.
- Pick Lamp and drag from the bulb toward the ground. Move drags an entire layer. Pixels moved beyond the canvas are clipped. Undo reverses the move.
- Choose **Done** to edit individual pixels. To repeat your own pattern, select it and tap **Repeat…**. Drag over the area where copies should go. The two-pixel gap is fixed.
- **Make game** links the first frame as a backdrop. Choose a runner with six pickups or a room for your own sprites. The solid floor begins at 80% of the image height. Buildings are scenery. Use Tiles → Collision for other obstacles.
- On another sprite, open **Game studio → Scene tools**. New skies sit under your drawing. A fully opaque drawing can hide them. Use Layers to manage visibility.

To run the mobile smoke tests with Playwright installed, run `node tests/scene.cjs` and `node tests/studio.cjs`. Set CHROMIUM to the browser executable if needed.

## Game studio · 2.0

Tap the gamepad at the top. **Lantern Lane** makes a new project with an animated hero, six coins, a pickup, layered city art and a collision tileset. Your other projects stay in Files.

1. **Play game** → **Play**. Jump onto the crate and truck, then drop through the one-way ledge with ▼. Rotate for a wider view. **Edit** returns to your art.
2. **Edit linked art** → **Hero**. Hold timeline Play to preview and apply a loop, reverse, repeat or change timing across layers. Name animation tags Idle, Run, Walk or Jump to use them during play.
3. **Objects** → tap a sprite thumbnail to stamp copies, even on top of other objects. Choose Move to reposition them. Enable Move backdrops to reposition background art.
4. **Light** creates an editable layer for a streetlamp, glow or shadow. Drag in the preview to aim. Use a selection to restrict the effect.
5. **Play game** lets you assign a player, collectible and hazard and choose platformer or top-down movement. The first player placement is the spawn. Settings are local to this device. **HTML ↓** exports one self-contained room. Only game roles animate during play. Save a separate **.picksel** file to keep editing the artwork.

Hold two fingers still and choose Precision cursor. Slide to aim, tap DRAW for a dot or drag DRAW to paint one-handed.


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

## Catch-up tools (v1.6)
- **Editable lines & shapes:** after you lift, a line keeps handles — drag the ends, drag the middle to bend it into a curve (pixel-perfect at 1px). Rectangles/ellipses get corner + center handles. Tap away to accept and start the next one. *Chain* continues lines from the last end. Hold-to-snap pencil shapes become editable too.
- **Navigator:** a live mini-map appears when zoomed in. Tap/drag it to move, hold it for a bird's-eye view (slide, lift to land), double-tap it to see everything and again to jump back.
- **Smart snapping (v1.8):** line and shape ends lock onto the ends and corners of what's already drawn; lines lock to clean pixel-art angles (flat, upright, 45°, 2:1, 1:2, 3:1, 1:3) with a label showing which. **Drag straight from a line's end** to start a connected line from that exact pixel; **hold an end** briefly to move it instead. *Snap* chip on line/rect/ellipse, or More → Smart snapping.
- **Stabilizer** (Smooth: Low/Med/High) for steady strokes, and **Pencil pressure** → brush size.
- **Selection:** Rect, **Lasso**, **Polygon** (tap corners), Wand. **Transform…** scales and rotates with RotSprite for crisp pixels.
- **Gradient:** Dither, Palette ramp, or Smooth — fills the selection or the area you start in.
- **Spray**, **Lock transparency** per layer, **blend modes** (multiply, screen, overlay, darken, lighten, add — kept in .aseprite files), **Adjust colors…** (hue, saturation, brightness, contrast).
- **Grouped toolbar:** tools with a dot hide a sibling — tap the active tool again (or long-press) to switch.

## Worlds
- **Rooms:** Project → *Room*. A room is a tile map built from one of your tilesets.
- **Tiles tool** (rooms only): paint, erase, box-fill and pick tiles from the tile strip.
- **Draw through the room:** any pixel tool on a room edits the tileset itself — every copy of that tile, in every room, updates live. Toggle *Drawing on: room layer* for one-off details.
- **Objects (v1.9):** the Objects tool (next to Tiles) places sprites anywhere in a room, off the grid — a truck, a lamp, an AC unit. Every copy is **linked**: edit the sprite once and every copy in every room updates. Flip, *Behind tiles* (shows through empty tile pixels — backdrops and skylines), To front, Duplicate, *Snap to tiles* (sits on the tile line). **Select → Make part** turns anything you've drawn into a linked part.
- **Collision:** Tiles → *Collision*, tap a tile to cycle solid → one-way → none (applies to all copies). Exported to Godot physics.
- **Godot room export:** scene (.tscn) with the TileMap and every object as a Sprite2D + TileSet (.tres, with collision) + tileset PNG. In Godot 4.3+, accept the prompt to convert TileMap to TileMapLayer.

## Drawing that helps you
- **Precision loupe:** a magnifier above your finger while drawing or picking, so you always see the exact pixel.
- **Quick ring:** hold two fingers still (or long-press the color swatch) for your most-used tools and recent colors, right where you are.
- **Smart shapes:** draw a line or a loop and hold still — it snaps to a clean line, rectangle or ellipse; keep dragging to adjust.
- **Find layers by touch:** the eyedropper can select the layer it samples; Layers → *Pick by touch* and *Isolate* (fades other layers).
- **Pixel lint:** flags stair-step corners (pixel-perfect), stray pixels and off-palette colors on the current layer, with one-tap fixes. Rectangle corners are left alone.
- **Custom brushes:** select pixels → *Make brush*. Paint with its own colors or the current color.

## Color that thinks in systems
- **Living palette:** long-press a swatch → *Edit color everywhere*. Every pixel of that color in every asset previews live; *Apply* makes it real (undoable).
- **Ramps:** the palette is grouped into shading ramps. *New ramp…* builds a hue-shifted ramp from your color (cool shadows, warm highlights). The **Shade** tool steps along the pixel's own ramp and stops at its ends.
- **Moods:** Night, Dusk, Overcast, Bright noon, Sepia, Hit flash, or custom. Re-lights the whole project at display time — draw normally inside a mood. Pin exact colors per mood. Export PNG/GIF in any mood; Godot export adds one sheet per mood (palette swaps).
- **Value check:** one-tap grayscale view. Tap the pill at the bottom-left of the canvas to switch moods/values.
- Palette edits are undoable and part of the branching history.

## Projects hold many assets
- Tap the title to open the **Project** panel: sprites and tilesets side by side, all sharing **one palette**.
- Add a sprite, a tileset (set tile size × columns × rows), or import a file straight into the project.
- Undo works across assets: it switches you back to wherever the change happened.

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

## Code layout
`js/core.js` model & compositing · `render.js` canvas · `tools.js` drawing & selection · `history.js` branching history · `color.js` living palette, ramps, moods · `assist.js` loupe, ring, smart shapes, lint, brushes · `worlds.js` rooms, tiles, collision, Godot rooms · `objects.js` objects & linked parts · `extra.js` live shapes, `snap.js` smart snapping, `nav.js` navigator · stabilizer, lasso/polygon, transform, gradient, spray, blend modes · `input.js` touch/Pencil/keyboard · `ui.js` bars & sheets · `panels.js` settings, files, project · `io.js` storage, import, export · `formats.js` file formats · `main.js` startup.
