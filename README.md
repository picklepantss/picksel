# 🥒 Picksel

A complete pixel-art game maker for the iPhone: drawing, animation, rooms, behavior, sound and music, playing and sharing. It works on iPad and computers too.

**Open:** https://picklepantss.github.io/picksel/ → Share → *Add to Home Screen*. It works offline. No account: your work stays on your device.

[Read the North Star](NORTH_STAR.md): what Picksel is for, how it is measured and what is still unproven.

## Your first game

1. Tap **☰ → New** and pick a start: *Side-view adventure*, *Top-down quest* or *One-thumb runner*. Each one is a finished small game that is yours to change. **My own room** and **A street scene** begin with less, a blank canvas with nothing.
2. Tap **▶** to play. Tap **pause**, then tap anything you see: a slime, the ground, the hero. Change what it does or how it looks, or drag it somewhere else, then tap **Resume** and go on from the same spot.
3. Tap the title for the project page: every room, thing and tile, **New thing**, **Sound and music**, **Check the game** and **Game settings**.
4. Tap **Share** there. **Send the link** puts the whole game into a link that plays in the browser of whoever gets it.

## Making a game

**Rooms and ground**
- *Ground that finishes its own edges*: drag a finger and grass, rock, sand, snow, brick, wood, metal, water or lava gets its corners and borders by itself. Erase, fill a box or a whole area, and pick from the room.
- A tile is open, solid, a ledge to jump up through, something that hurts, a ladder, or water. Choose it once for a whole kind of ground, or set it by tapping.
- **Water** seen from the side can be swum in: a tap is a stroke, holding rises to the surface. Seen from above it is a shore to walk along.
- The inside of a ground can **move** (like waves, sideways, like a waterfall) while its shore lies still. Hold the ground in the tray → *How it moves*.
- *Draw through the room*: any drawing tool in a room changes the tile itself, in every place it is used.
- Rooms join at their edges, through doors and by rules. Each one can be seen from the side or from above, with its own music and mood.

**Things**
- 36 parts are ready: a hero, coins, keys, gems, hearts, slimes, bats, ghosts, spikes, saws, platforms, crates, gates, levers, springs, doors, signs, people, checkpoints, a trophy and more. Or **draw it yourself**.
- What a thing *is* comes first (player, enemy, something to collect, a door, a person who talks…), then a few dials say how. The hero can double jump, jump off walls, dash, swing a sword, shoot and swim. Enemies walk, fly, chase, hop and shoot.
- Every copy is linked: edit the picture once and it changes everywhere. *Just this one* makes an exception.
- A thing let go near a floor stands on it.

**Rules** say the rest as sentences: *When the player touches it → only if Coins is at least 5 → say “Thank you” → open the red gate, otherwise…* There are 12 triggers and 23 steps, with questions and answers, counters, switches and waiting.

**Animations.** Draw a thing once. The *Animations* page shows what the game would show while it stands, runs, jumps, falls, climbs, swims, gets hurt or is beaten, and makes what is missing from the one picture you have. Then draw over it.

**Houses with doors.** Draw a box around the doorway: only that part is entered, and the rest of the house is wall. *New room* under *Leads to* makes the room behind it, with a door back.

**Sound and music.** Each event has a sound by itself. Change its shape, or let Picksel try something *a little* or *very* different. Tunes are written with one finger on a grid that only holds notes that fit, with chords, bass and drums, or Picksel writes you another one.

**Text.** Line tool → *Text*, then tap where the words go. Three sets of letters, sizes up to 16, outline, shadow or depth, any language. They stay words until you accept them: drag, tap to change, tap a color. In *Game settings* the name becomes a logo on the title screen.

**Playing.** Upright or sideways, with only the buttons the game needs right now. A keyboard works too, and so does a **game controller** (Backbone, Xbox, PlayStation), from the title to the end. The touch buttons leave the picture while it is in use, in the games you share as well.

**See what can be reached.** *Reach* paints where the player can get to, with the same jumps and rules as the game. **Check the game** walks through the whole game and tells you whether it can be won, and what is out of reach, never opened or missing. Each finding leads to its place.

## Made for a thumb on glass

- **What you see is what you tap.** In a paused game and in a room a tap takes what your eye sees there, also when it is tiny, and never the hills behind it. Drag anywhere else to look around. What you chose moves out from under the page.
- **Exact dots.** A magnifier shows the pixel under your finger, the first contact can be nudged into place, and lifting does not smear it.
- **Precision cursor:** drag anywhere to aim, tap or drag DRAW to paint. The finger never covers the pixel.
- **Undo travels.** A tap is one step. Press it and pull your thumb away, and it takes more of them: the farther, the more, while the picture follows. Back at the button everything is as it was. Holding it opens the list of all steps.
- Two fingers move and zoom, and a tap with two is Undo. With one thumb: drag the lens to zoom, tap it for the whole picture, and use the small map to move. Three fingers belong to iOS, which has its own menu there, so Picksel asks for none.
- **Borrow a tool:** hold its button with one thumb, draw with the other hand, let go to return.
- Any palette color is two taps away. Numbers have − and +, so the keyboard is rarely needed, and it never covers what you type.
- Every control answers to a fingertip on every page, on small and large iPhones, upright and sideways. Pages open from below and swipe away.
- Holding the phone does not draw: a touch on the very edge while drawing counts as grip.

## Drawing

- **Tools:** pencil (pixel-perfect), eraser, dither, shade (steps along the color's own ramp), spray, fill (also dithered), gradient, line, rectangle, ellipse, text, eyedropper, select, move. Mirror on every brush and shape. Custom brushes from any selection.
- **Shapes stay editable** after you lift: drag the ends, bend a line into a curve, drag corners. Ends and corners lock onto what is already there, and lines onto clean pixel angles (2:1, 1:2, 3:1…). Tap away to accept.
- **Selection:** box, lasso and wand, added to each other. Copy, cut, flip, rotate, crop. **Transform…** scales and turns with RotSprite.
- **Repeat:** select a window and pull its green corner. Evenly spaced copies follow, in any direction, and the last one lands under your finger.
- **Layers:** opacity, lock, lock transparency, blend modes, merge. *Pick by touch* finds the layer of what you tap.
- **Animation:** timeline, onion skin, time per frame, named tags, reverse, ping-pong, live preview.
- **Pictures that repeat,** like walls and hills: sideways or all around. You see the neighbors, and strokes go on at the other edge.
- **On a whole layer,** or only in the selection: outline, light, other colors, and *Snap to palette* for art that came in with too many of them. In one frame or in all.
- Steady strokes, Pencil pressure and hover, a photo or sketch to draw from.

## Color

- **Living palette:** hold a color → *Edit color everywhere*. Every pixel of it in the whole project follows, live and undoable. Or recolor it in one picture only.
- **Ramps** keep shades together. *New ramp…* builds one with cool shadows and warm lights.
- **Moods:** Night, Dusk, Overcast, Bright noon, Sepia or your own relight the project without changing a pixel. A room can have its own mood in the game.
- **Value check:** one tap to grayscale. Palettes come in as `.gpl`, `.hex` or `.pal`, or from the picture itself, and go out as `.gpl`.

## A street in a few drags

**☰ → New → A street scene.** Pick Night, Dusk or Dawn. Drag from a roof to the curb for a Terrace, a Gable or a Shop, and from a bulb to the ground for a lamp. Move, copy, change or delete one building without touching its neighbors, or paint on it by hand. **Make game** turns it into a room with a floor, a runner and something to collect.

## Nothing gets lost

- Undo covers everything: pixels, rooms, rules, things, sounds, deleted assets. Undo and draw something new, and the old future stays as a **branch**. Hold undo for the whole history. It survives closing the app.
- Picksel saves as you go, and when you leave the app. A save that is interrupted leaves the last good one in place.
- **Back up everything** (☰) puts all projects into one file for iCloud Drive or a computer.
- **Add it to the Home Screen.** Safari deletes the work of sites you have not opened for a while. Picksel tells you while that is a risk.
- It starts from its own copy, with a good network, a bad one or none. A new version is loaded whole and switched on when you say so.

## Sharing

| | |
| --- | --- |
| **A link** | The game is inside the link. The three starters take 2,900 to 5,700 letters. Long games may be cut by some messengers. Picksel shows the length and says when to use the next one. |
| **Zip for itch.io** | A free page with a short link, on phones and computers. The steps are shown in the app. |
| **One file** | An `.html` for computers. An iPhone does not run it from Messages or Files. |
| **.picksel** | The editable project, for another device or a friend who wants to go on with it. |

**Import:** `.aseprite`, PNG, JPG, sprite sheets, palettes, `.picksel`. **Export:** PNG (one frame, all of them side by side, or one file each), GIF, `.aseprite`, and for Godot 4 SpriteFrames, TileSets with collision and whole rooms.

## What an iPhone does not allow here

- **No vibration.** Safari offers it to no website. Picksel answers with sound and movement instead.
- **Storage belongs to Safari** until Picksel is on the Home Screen. Even then a backup is the only copy that is truly yours.
- **Not in the App Store.** A game made here is a web page: it plays in the browser and can be put on a Home Screen.
- **Sound starts with the first tap.** Safari asks for that. Games follow the silent switch, as games on an iPhone do.

## Desktop shortcuts
`B` pencil · `E` eraser · `D` dither · `S` shade · `A` spray · `G` fill · `J` gradient · `L` line · `U` rectangle · `O` ellipse · `W` text · `I` eyedropper · `M` select · `V` move · `T` tiles · `K` things · `X` swap colors · `[` `]` brush size · `,` `.` frames · `P` play the animation · `H` history · `Space` pan · `Ctrl+Z / Shift+Ctrl+Z` · `Ctrl+C/X/V/A/D`

## Tests

`node tests/run.cjs` runs everything in about a minute and a half with [Playwright](https://playwright.dev) and Chromium (set `CHROMIUM` to the browser if needed). `node tests/run.cjs reach touch` runs only those.

The tests use real touch events on emulated iPhones. They build a game from an empty project, play it to its end, fight by thumb, send it through a link, break the network and the storage, undo a hundred edits of every kind, measure every control and read every exported file back pixel for pixel. The engine has no screen and no clock of its own, so the same input always gives the same game: 30 small games and 30 rooms are played without a browser.

Safari may change every color slightly when a page reads its own canvas, as a protection against tracking. Art therefore never passes through a canvas readback: PNG and GIF are read and written by Picksel itself. `LIES=1 node tests/run.cjs` runs all tests in a browser that falsifies what is read.

Two longer checks run on their own, a few minutes each. `node tests/long/press.cjs` presses every kind of control on every page and in every box: nothing may fail, change without a step, or come back different after Undo and Redo. `node tests/long/monkey.cjs` lets random fingers loose on all screens at once and prints the seed of every run, so a fault can be repeated.

## Code

Plain JavaScript without a build step or dependencies. All files share one scope, and `index.html` sets their order. A new file goes there and into the list in `sw.js`. The version is in `js/core.js`, `sw.js` and `version.json`.

- **Document:** `core` model and compositing · `history` branches · `color` palette, ramps, moods · `io` storage and files · `keep` backups and updates · `formats` file formats
- **Drawing:** `tools` · `extra` live shapes, transform, gradient · `text` · `repeat` · `snap` · `assist` loupe, custom brushes · `render` · `nav` map · `animation` · `light`
- **Touch and pages:** `input` · `touch` · `ui` · `panels` · `hub` project page
- **Worlds:** `worlds` rooms and tiles · `terrain` ground · `objects` · `area` doorways and rooms behind them · `street` `house` `skyline` `stage` `scene`
- **Games:** `engine` the game itself, with its letters · `synth` sounds and music · `codec` a game as text · `game` `pack` what goes into it · `parts` `starters` · `behavior` roles and rules · `motion` `moves` animations · `reach` `check` · `audio` editors · `play` · `share`

`engine`, `synth` and `codec` stand alone, because every exported game carries them with it.

## Credits

The default palette is [Endesga 32](https://lospec.com/palette-list/endesga-32) by Endesga. The art, sounds, tunes and letters of the parts and starters were made for Picksel.
