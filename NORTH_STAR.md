# Picksel North Star

**A person with an iPhone, a thumb and an idea can finish a beautiful, original, playable pixel game and share it without reaching for a computer.**

The benchmark is a street you remember. Start with a blank canvas. Build a house, repeat its windows, light the shop, put a character under a lamp and walk down the block. Reopen it on the bus tomorrow, change one window, and send a friend a playable copy.

## What we design for

- A finger describes intent. A sweep can set the height and width of a building. Picksel handles alignment, spacing and repetition. Every pixel remains available for hand editing.
- Protect the view. Keep the artwork visible while making choices. No control should cover another control. Preserve a path back to the whole composition.
- Make experiments cheap. Preview variations on the actual scene, keep depth planes separate and make mistakes reversible.
- Art becomes game space. A street should already suggest where to walk. Keep the artwork linked while testing movement.
- Respect a five-minute session. Save locally, recover from interruption, and let the creator leave with an editable file and a playable build.

## Release tests to work toward

| From a cold start | Target |
| --- | --- |
| Compose a skyline and three distinct houses | Under one minute, no numeric entry |
| Turn that art into a walkable room | At most three taps after leaving the art tool |
| Repeat a hand-drawn motif | One continuous drag after choosing the motif |
| Change one building without damaging its neighbors | No repaint of adjacent art |
| Rotate, pinch, draw and undo on a small phone | No occluded targets, no lost work |
| Finish a game with an objective, a challenge and an ending | A friend plays the exported file offline |

Measure on physical iPhones in Safari and installed mode. Run the same tasks with a new creator. Record wrong taps, detours, lost work and time to first playable result. Automated touch tests cover regressions. They cannot measure thumb comfort or discovery.

## First field test in Chromium touch emulation

On 2.0, four attempts at aligned windows produced a single band at 1× zoom. With a smaller snapping radius the same gestures produced four distinct windows. A 2.1 scene test used five drags for four buildings and a lamp. Three taps from Scene opened the game with a runner and six coins. The downloaded game reached Clear offline and the project reopened with the room intact.

These tests establish a repeatable baseline. They leave physical thumb reach, discoverability, Home Screen recovery and the one-minute goal unverified. The next hard case is a custom facade with hand-drawn parts, an enterable door and a second room.
