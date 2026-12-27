# Picksel North Star

**A person with an iPhone, a thumb and an idea can finish a beautiful, original, playable pixel game and share it without reaching for a computer.**

The benchmark is a street you remember. Start with a blank canvas. Build a house, repeat its windows, light the shop, put a character under a lamp and walk down the block. Reopen it on the bus tomorrow, change one window, and send a friend a playable copy.

## What we design for

- A finger describes intent. A sweep can set the height and width of a building. Picksel handles alignment, spacing and repetition. Every pixel remains available for hand editing.
- Protect the view. Keep the artwork visible while making choices. No control should cover another control. Preserve a path back to the whole composition.
- Make experiments cheap. Preview variations on the actual scene, keep depth planes separate and make mistakes reversible.
- Art becomes game space. A street should already suggest where to walk. Keep the artwork linked while testing movement.
- Respect a five-minute session. Save locally, recover from interruption, and let the creator leave with an editable file and a playable build.
- Fewer things, and each of them earns its place. One way to do a thing. No switch for what should simply work. Nothing that pops up by itself over the drawing, and nothing offered that can only be refused.

## Release tests

| From a cold start | Target | Measured on 2.2 |
| --- | --- | --- |
| Compose a skyline and three distinct houses | Under one minute, no numeric entry | 7 touches, nothing typed |
| Turn that art into a walkable room | At most three taps after leaving the art tool | 2 taps |
| Repeat a hand-drawn motif | One continuous drag after choosing the motif | One drag, in every direction, the last copy under the finger |
| Change one building without damaging its neighbors | No repaint of adjacent art | Not one pixel of the others changes |
| Rotate, pinch, draw and undo on a small phone | No occluded targets, no lost work | Every control on every page answers to a fingertip on an iPhone SE, upright and sideways |
| Finish a game with an objective, a challenge and an ending | A friend plays the exported file offline | 27 touches from an empty project, played to the end, then again on a second phone from a link |
| Draw a house by hand, with a door that opens and a room behind it | No coordinates, no code | 36 touches for the house, 5 for the door and the room |

`node tests/run.cjs` repeats all of this with real touch events on emulated iPhones. A release has to pass it.

## What was hard on glass, and what answers it

| Friction | Answer | How it is held |
| --- | --- | --- |
| The finger hides the pixel, and lifting it smears the dot | Loupe, a first contact that settles, a lift that does not count | 40 of 40 dots land exactly. It was 19 of 40 |
| Buttons made for a mouse | Everything answers within 44 points. Pages open where the thumb is | A test presses every control on every page and measures it |
| Fast strokes lose their beginning or their corners | Every point the screen reports is used, also from late events | Whole strokes from 80 to 500 ms |
| A second finger or a palm ruins the drawing | Gestures never leave a mark, and holding the phone is recognized | Pinch, tap and grip in the middle of a stroke |
| Going back twenty steps is twenty taps, and iOS keeps three-finger gestures for itself | Pull the thumb away from Undo: the farther, the more steps, while the picture follows | 40 steps of every kind, there and back, each one exact |
| Testing means leaving the work | Play, pause, tap a thing, change it, go on from the same spot | One test does exactly that |
| A tap takes what lies behind, or the page covers what was tapped | What the eye sees under the finger is what the tap takes. What was chosen moves out from under the page | Hero, coin, tree, hills, ground and sky, tapped upright and sideways |
| After a quick flick the next tap is swallowed | Surfaces that take the finger take it whole | 11 surfaces, flicked and tapped right after |
| Not knowing whether a jump can be made | *Reach* paints it while building, *Check* walks the whole game | The same engine as the game, 540,000 steps compared |
| Safari deletes the work of a site that is not opened | Home Screen, one backup for everything, a warning while it matters | Broken storage, broken network and an update from 2.0 |
| An exported file does not open on an iPhone | The game travels inside a link | Sent, opened and played on a second phone |

## What only a real phone and a real person can tell

The tests run in Chromium with an iPhone's screen and touch, and the engine, the sounds and the pages also in WebKitGTK, which belongs to the same family as Safari. In both the games come out identical to the last step. They do not tell:

- how it feels in the hand after half an hour, and whether a new person finds things without being told
- battery, heat, and frame rate on older iPhones
- the keyboard, the Home indicator and the back swipe of real Safari, and what happens when iOS closes the app
- how the sounds sound through a phone's speaker. They were judged by numbers
- from which length on a messenger cuts a link
- game controllers in the hand. The test uses an emulated one

**The next field test:** three people who have never seen Picksel, their own iPhones, and one sentence: *make a small game and send it to me*. Write down wrong taps, detours, lost work and the time until something can be played.
