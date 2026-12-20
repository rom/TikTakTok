# TikTakTok: module contracts (developer reference)

This file defines the interfaces between the browser modules so that they can
be developed independently. Everything in the client is plain ES modules
(no build step, no bundler, no npm at runtime). The only vendored library is
Three.js r170 at `web/vendor/three/three.module.min.js` (import it as
`../../vendor/three/three.module.min.js` relative to the importing file).

Content-Security-Policy is strict: `script-src 'self'`, `style-src 'self'`.
So: no inline scripts, no inline `style="..."` attributes in HTML strings
(setting `element.style.x = ...` from JS is fine), no `eval`/`new Function`,
no external URLs (fonts, images, CDNs). All art is procedural (Canvas 2D /
WebGL) or local files.

## Directory layout (web/)

```
web/index.html               single page
web/css/*.css                styles
web/i18n/en.json, sv.json    UI strings (flat keys "ui.menu.play" etc.)
web/js/main.js               app bootstrap, screen flow
web/js/engine.js             rules for every variant (pure, no DOM)
web/js/ai.js, ai-worker.js   computer players (Web Worker)
web/js/campaign.js           40 levels, opponents, bosses, stats
web/js/board2d.js            2D board view (Canvas 2D)
web/js/board3d.js            3D board view (Three.js)
web/js/audio.js              music + sound effects (Web Audio, procedural)
web/js/cinema.js             film sequences (intro, boss intros, ending)
web/js/art/character.js      Character runtime wrapper (state machine)
web/js/art/characters.js     registry of character art modules
web/js/art/chars/<id>.js     one file per character (art)
web/js/art/scenes.js         registry + Stage (scene renderer with caching)
web/js/art/scenes/<id>.js    one file per scene (art)
web/js/art/kit.js            shared drawing helpers (may be used by art files)
web/dev/*.html               developer preview pages (NOT shipped/embedded)
```

## Localised text inside art modules

Art modules carry their own names/lines as `{ en: '...', sv: '...' }`
objects. The UI resolves them with `tr(obj)` from `i18n.js`.

## Characters

File `web/js/art/chars/<id>.js`:

```js
export default {
  id: 'vinnie',
  name: { en: 'Vinnie Velvet', sv: 'Vinnie Velvet' },
  title: { en: 'The Jazz Club Crooner', sv: 'Jazzklubbens crooner' },
  bio: { en: 'two sentences', sv: 'två meningar' },
  // short speech-bubble lines, 4-6 each, playful, family friendly
  lines: {
    greet:  { en: [...], sv: [...] },
    taunt:  { en: [...], sv: [...] },   // when the character makes a good move / wins a round
    worried:{ en: [...], sv: [...] },   // when the player threatens / wins a round
    lose:   { en: [...], sv: [...] },   // when defeated (level lost by character)
    win:    { en: [...], sv: [...] },   // when the player is out of hearts
  },
  color: '#c2185b',      // signature colour (UI accents, speech bubble border)
  boss: false,           // true for bosses
  height: 400,           // approx. drawn height in local units (regular 380-420, bosses 520-700)
  width: 300,            // approx. drawn width in local units
  head: { x: 0, y: -330, r: 60 }, // head centre & radius in local units (portrait framing)
  draw(ctx, s) { ... },  // see below
};
```

`draw(ctx, s)` draws the character in a **local coordinate system**: centred
horizontally on x = 0, **feet on y = 0**, extending upwards (negative y). The
caller has already translated/scaled the context; the drawing must not rely
on canvas size and must restore any state it changes (use save/restore).
Characters face the viewer (3/4 or front). The caller mirrors with
`scale(-1,1)` when needed, so text must never be drawn by characters.

State `s` (read-only for the art module; all fields always present):

| field | meaning |
|---|---|
| `t` | seconds since creation (continuous, for idle loops: breathing, sway, hair, tails, blinking lights...) |
| `mood` | `'idle' 'think' 'happy' 'sad' 'angry' 'taunt' 'surprised' 'win' 'lose'` |
| `moodT` | seconds since mood changed (for transition/ramp animations) |
| `prevMood` | previous mood (for cross-fades) |
| `blink` | 0..1 eyelid closure (0 open, 1 closed), driven by the wrapper |
| `look` | `{x, y}` gaze direction, each -1..1 (pupils / head tilt follow it) |
| `talk` | 0..1 mouth openness while a speech bubble is shown (lip flap) |
| `breath` | -1..1 breathing phase (chest/shoulder rise) |
| `action` | `null` or `'place'` (reaches/gestures as if drawing a mark), `'hit'` (flinch, takes damage), `'attack'` (boss power move), `'cheer'` (celebration jump), `'enter'` (entrance), `'defeat'` (collapse) |
| `actionT` | 0..1 progress of the action (ease it yourself) |
| `hp` | 0..1 remaining health (bosses show damage: cracks, sparks, ruffled look) |
| `quality` | 0..2 detail level (0 low: skip expensive shadows/filters; 2 high) |

Quality bar: these are the stars of the game. Rich, polished cartoon
illustration: layered gradients for volume, rim light, soft contact shadow
on the floor (ellipse at y = 0), outlines with varying weight, clothing
folds, accessories, expressive faces (eyebrows, eyelids, pupils with
highlights, mouth shapes per mood), secondary motion (hair, ears, tails,
coat tails, jewellery swinging). Every mood must read clearly from across a
room. Performance: one character must draw in < 2 ms at quality 2 on a
laptop (avoid `ctx.filter`, use shadowBlur sparingly, prefer gradients).

Character ids (scene in brackets):

Regular: `vinnie` (club), `rosa` (garden), `pierre` (cafe), `pixel` (gameroom),
`purrkins` (livingroom), `sunny` (beach), `fenn` (woods), `macaw` (jungle),
`lux` (lounge), `conductor` (station).

Bosses: `golem` (level 10, woods at night), `noughtilus` (level 20, beach in a storm),
`baron` (level 30, station at night), `xoxo` (level 40 megaboss, lounge, cosmic mood).

The runtime wrapper `Character` (art/character.js) owns the state above
(timers, blinking, smoothing, bubbles). Art modules are pure drawing.

## Scenes

File `web/js/art/scenes/<id>.js`:

```js
export default {
  id: 'club',
  name: { en: 'Jazz Club', sv: 'Jazzklubb' },
  palette: { bg: '#1a0f1f', accent: '#ffb300', ink: '#fff' }, // UI tinting
  musicStyle: 'jazz',   // hint for audio (see audio)
  drawBack(ctx, w, h, o) { ... },  // static layer, cached by the Stage
  drawAnim(ctx, w, h, t, o) { ... }, // animated layer, every frame, cheap (< 2 ms)
  drawFront(ctx, w, h, t, o) { ... }, // optional foreground (vignette, leaves, rain) over characters+board
};
```

`w, h` are the canvas size in CSS pixels (the context is already scaled for
devicePixelRatio). Any aspect ratio must look good: phone portrait (390×844),
tablet (1024×768), laptop (1440×900), ultra-wide (2560×1080) and 4K TV
(3840×2160). Use "cover" composition: anchor key elements relative to
min(w,h), extend walls/sky/floor procedurally to fill. The floor line where
characters stand is `y = h * 0.88` (characters' feet). The centre area
(board) is covered by the board panel, so put the interest at the sides,
top and in depth; keep the centre calm (not busy behind the board).

`o` options: `{ mood: 'day'|'night'|'storm'|'boss'|'cosmic', seed: int, quality: 0..2 }`.
Every scene must support all moods ('day' default; 'night' = dark with lamps;
'storm' = rain/wind/lightning flashes in drawAnim/drawFront; 'boss' = dramatic
red/violet lighting, smoke; 'cosmic' = stars/nebula bleeding in, floating
X/O glyphs). Use the seed for deterministic randomness (`kit.rng(seed)`),
never `Math.random()` in drawBack.

Scene ids: `club garden cafe gameroom livingroom beach woods jungle lounge station`.

## Board views (2D and 3D share this interface)

```js
const view = new Board2D(canvas2dContext)   // or new Board3D(webglCanvas)
view.setVariant(spec)        // spec from engine.VARIANTS[id] ({id,w,h,layers,gravity,ultimate,...})
view.layout(rect)            // {x,y,w,h} CSS px area for the board (centre of screen)
view.setTheme(theme)         // {id, xColor, oColor, ...} see themes in main.js
view.sync(state)             // board state, see below (call after every move)
view.place(idx, mark)        // start the "drawing" animation of a new mark (1 = X, 2 = O)
view.showWin(cells, mark)    // animate the winning line
view.setCursor(idx)          // keyboard cursor (-1 = hidden)
view.setHover(idx)
view.pick(px, py)            // CSS px -> cell index or -1
view.update(dt)              // advance animations
view.draw(ctx)               // 2D only: draw into the main context
view.render()                // 3D only: render its own canvas
view.dispose()
```

Board state for `sync`: `{ cells: Int8Array (0 empty, 1 X, 2 O), lastMove,
winCells: [] , fadingNext: [idx...] (marks that disappear next, drawn faded),
activeBoards: [0..8] (ultimate: allowed sub-boards), boardWinners: Int8Array(9)
(ultimate), legal: Uint8Array mask }`. Cell index: `z*w*h + y*w + x`
(ultimate uses a 9×9 grid, `row*9+col`).
