# TikTakTok: architecture

TikTakTok is one static Go binary that serves a browser client. The client is
written in plain ES modules – no bundler, no npm dependencies at run time –
and draws everything procedurally with Canvas 2D, WebGL (Three.js) and the
Web Audio API. The server keeps the top-10 lists and the configuration.

```
 ┌──────────────────────────── browser ────────────────────────────┐
 │  main.js (App, Match) ── ui.js (screens, HUD, dialogs)          │
 │     │        │                                                   │
 │     │        ├── board2d.js (Canvas 2D)  board3d.js (Three.js)   │
 │     │        ├── art/ Stage + scenes/*   Character + chars/*     │
 │     │        ├── cinema.js (films)        fx.js (particles)       │
 │     │        ├── audio.js (music + SFX, Web Audio)               │
 │     │        └── input.js (keys, gamepad)  i18n.js  store.js     │
 │     │                                                            │
 │     └── Worker: ai-worker.js → ai.js → engine.js (rules)         │
 └───────────────┬──────────────────────────────────────────────────┘
                 │ GET /  /api/config  /api/scores   POST /api/scores
 ┌───────────────┴─────────────── tiktaktok (Go) ───────────────────┐
 │ cmd/tiktaktok  → config → sandbox (Landlock, seccomp, caps)       │
 │ server: embedded files (gzip, ETag), CSP, TLS + reload, redirect  │
 │ scores: top 10 per difficulty in <data>/scores.json (atomic)      │
 └───────────────────────────────────────────────────────────────────┘
```

## 1. Server (Go)

| Package | Responsibility |
|---|---|
| `cmd/tiktaktok` | flags, config precedence, listeners, sandbox, signals (SIGHUP reloads the certificate, SIGTERM shuts down gracefully) |
| `internal/config` | defaults < JSON file < `TIKTAKTOK_*` environment < flags; strict validation; every option has a flag |
| `internal/server` | routing, static files from `embed.FS` (pre-gzipped, strong ETags), security headers and CSP, client config, score API with origin checks and rate limit, TLS settings, HTTP→HTTPS redirect with ACME webroot |
| `internal/scores` | validation and plausibility check of submissions (`MaxScore`), top lists per difficulty, atomic JSON persistence |
| `internal/sandbox` | user switch, `no_new_privs`, Landlock (file system and TCP bind/connect), a seccomp allow-list filter, capability dropping |
| `web` | `embed.go` embeds the client |

Endpoints:

| Method | Path | |
|---|---|---|
| GET | `/` and static files | the client |
| GET | `/healthz`, `/readyz` | liveness / readiness |
| GET | `/api/config` | gameplay defaults and allowed values |
| GET | `/api/version` | name and version |
| GET | `/api/scores?difficulty=all\|<d>[&tables=1]` | `{"entries":[{name, score, difficulty, level, startLevel, wins, losses, seconds, date}]}` |
| POST | `/api/scores` | `{name, score, difficulty, level, startLevel, seconds, wins, losses}` → `{ok, rank, entry, entries}` |

Hardening is described in [SECURITY.md](SECURITY.md).

## 2. Client modules

| Module | Role |
|---|---|
| `main.js` | `App`: boot, the render loop, layout for landscape/portrait, canvas layers, view switching, films, demo. `Match`: rounds, turns, AI requests, hints, undo, campaign health/hearts, level results |
| `ui.js` | DOM screens (title, campaign map, briefing, quick game, two players, settings, help, top 10), dialogs, HUD, speech bubbles, banners, menu navigation by keyboard and gamepad |
| `engine.js` | the rules of all nine variants: geometry and line windows, legal moves, win detection (lines through the last move in 2D and 3D), fading queues, ultimate sub-boards, Zobrist hashing, undo, serialisation |
| `ai.js` | negamax with alpha-beta, iterative deepening, a transposition table, incremental line-window evaluation, candidate pruning on big boards, a dedicated ultimate evaluator, and skill-dependent mistakes |
| `ai-worker.js` | runs `ai.js` in a module Web Worker so the animation never stutters |
| `campaign.js` | the 40 levels, AI skill per level, stats formulas, ranks, level score, stars, runs |
| `board2d.js` | the hand-drawn board: cached surfaces per theme, stroke-by-stroke grid and marks, drop and erase animations, win stroke, cursor and ghost marks, picking |
| `board3d.js` | the Three.js board: per-variant geometry (table, upright rack, glass layers, nine-board grid), themed materials, instancing, shadows, animations, raycast picking, orbit |
| `art/kit.js` | shared drawing helpers (easing, colours, shapes, shading, eyes, brows, mouths) |
| `art/character.js` | `Character`: animation state (blinking, breathing, gaze, moods with hold timers, actions, lip flap) driving a pure `draw(ctx, state)` art module |
| `art/chars/*.js` | fourteen character art modules |
| `art/scenes.js` | `Stage`: draws a scene with its static layer cached in an offscreen canvas per size/mood, cross-fades between scenes |
| `art/scenes/*.js` | ten scene art modules (static, animated and foreground layers, five moods each) |
| `cinema.js` | timeline-based films with camera moves, cards, subtitles and particles |
| `audio.js` | Web Audio: a seeded generative composer per style and level, look-ahead scheduler, instruments, reverb, compressor, SFX |
| `fx.js` | confetti, sparkles, damage numbers on the foreground canvas |
| `input.js` | remappable keyboard actions, gamepad polling (standard mapping) with key repeat |
| `i18n.js` | flat JSON dictionaries (`web/i18n/en.json`, `sv.json`, generated from `tools/gen_i18n.py`), placeholders, `tr()` for `{en, sv}` objects in art modules |
| `store.js` | settings and progress in `localStorage`, merged over defaults from `/api/config` |
| `themes.js` | the six board themes |
| `arcade.js` | integration with the arcade launcher |

The exact interfaces between the board views, characters and scenes are in
[CONTRACTS.md](CONTRACTS.md).

### Rendering

Three canvases are stacked: `#bg` (scene, characters and the 2D board), `#gl`
(the transparent WebGL board in 3D mode) and `#fg` (the scene foreground,
particles). DOM layers on top hold speech bubbles, banners, the HUD and the
menus; `#film` covers everything during films.

Each frame: the cached scene layer is blitted, the scene's animated layer
drawn, both characters drawn, then the board (2D: a cached image of the
surface, grid and finished marks, plus animated marks and overlays; 3D: its
own render). The device-pixel ratio is capped at 2 and at about 9 megapixels
in total, so a 4K TV renders at native resolution without overload. The
render quality (0–2) adapts to the measured frame rate unless fixed in the
settings; characters and scenes skip fine detail at low quality.

### Game flow

```
title ─┬─ campaign map ─ briefing ─ [boss film] ─ Match(campaign) ─┬─ level complete ─ next briefing
       │                                                           ├─ level lost ─ retry / game over ─ name ─ top 10
       ├─ quick game / two players ─ Match(quick|duo) ─ round over ─ again / menu
       ├─ demo ─ Match(demo) … any key ─ title
       └─ top 10 · settings · help
```

`Match.nextRound()` creates a new `Game`, `turn()` either waits for the
human (pointer, keyboard cursor or gamepad) or asks the worker, `apply()`
plays the move, animates it, lets the characters react and checks for a
threat to drive the music and moods, and `endRound()` scores the round.

### Arcade launcher

When framed by the [arcade launcher](https://github.com/rom/arcadelauncher)
the game shows *Exit to arcade* and posts `{source: 'arcade-bridge', type:
'exit'}` to its parent; see [INSTALL.md](INSTALL.md#in-the-arcade-launcher) and
[USAGE.md](USAGE.md#arcade-launcher).

## 3. Tests

- `go test ./...`: configuration, sandbox (in a child process), scores and
  the score bound, the HTTP server.
- `node --test web/test/*.test.mjs`: rules of every variant, AI tactics and
  self-play of every variant, the music composer.
- `scripts/screenshots.mjs` drives the real game in Chromium and doubles as
  an end-to-end smoke test.
