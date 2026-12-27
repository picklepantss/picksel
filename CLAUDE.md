# Picksel, for Claude

A pixel art studio and game maker for the iPhone: plain JavaScript, no build step, no dependencies, installed from GitHub Pages. `README.md` says what it does, `NORTH_STAR.md` what it is measured by.

## Two kinds of work

- **A game, a room, a person, a picture made with Picksel, or a `.picksel` file, or a comment from the app:** read `GAMES.md`. You work with `tools/picksel.cjs`, on their project, and hand back only what you changed. Nothing of it is committed here; `work/` is ignored.
- **The app itself:** the rest of this page.

## The app

- All files in `js/` share one scope; `index.html` sets their order. A new file goes there and into the list in `sw.js`. A name may exist only once: `node tests/names.cjs` finds the second one.
- `js/engine.js`, `js/synth.js`, `js/codec.js` and `js/reach.js` go into exported games as they are, so nothing outside may be used in them.
- Pixels are `Uint32Array`, ABGR. Art never passes through a canvas readback: Safari changes colors there.
- Whatever changes a project is one step of undo, also when many things change at once (`together`). Saved projects of every earlier version must open.
- The version stands in `js/core.js`, `sw.js` and `version.json`.
- Made for a thumb: nothing smaller than 44 points, nothing that jumps away, nothing that asks where an undo would do, one way to do a thing. No gimmicks: what does not earn its place goes.
- Every text field and name takes Arabic.

## Tests

`node tests/run.cjs` runs all of them in about two minutes, four at a time. `node tests/run.cjs reach touch` runs those two. Do not change files in `js/` while they run: they read them live. `LIES=1` in front runs them in a browser that falsifies what is read from a canvas. `tests/long/` holds two longer ones.

Look at what you change, as a picture on a phone: `tests/phone.cjs` gives a page with real touches and safe areas.

## The page on claude.ai

`node tools/preview.cjs` writes the app as an artifact into `work/preview`: the same files, with downloads and the shared storage of that page. It declares `downloads`, `ui`, `comments` and `db`, the last with owner-only rules for `projects` and `changes`. Find the page with `list_artifacts`; update it, never make a second one: the projects of the person who uses it live in it.
