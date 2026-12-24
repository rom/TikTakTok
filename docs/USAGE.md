# TikTakTok: playing

How to play TikTakTok. Building, running and configuring the server is in
[INSTALL.md](INSTALL.md); the game design (formulas, levels, AI) is in
[DESIGN.md](DESIGN.md). Everything here is also in the game's own help
(F1 or *Help* in the menu).

## Starting

Open the server's address in a browser (for example `http://localhost:8080/`).
The first time, *Press start* plays the intro film (it can be skipped with a
click, Space or Esc). Change the language at any time with the **flags** in
the top right corner of any menu, also when the game is paused, or under
*Settings → General*.

## The title screen

| Entry | |
|---|---|
| Campaign / Continue | the 40-level campaign; *Continue* goes straight to the next level of the current run |
| Quick game | pick a variant, your character, an opponent, a difficulty and a scene |
| Two players | two people on one device |
| Demo | the computer plays against itself; any key returns |
| Top 10 | the best runs, per difficulty |
| Settings | language, name, difficulty, view, theme and colours, sound, keys, data |
| Help | rules, variants, campaign, controls |
| Exit / Exit to arcade | shown when the game runs in the arcade launcher or an `exitUrl` is set |

## Playing a round

X always moves first; the players take turns starting a round. The HUD shows
both players at the top (the glowing card is the one to move), the variant
and round in the middle, and the buttons at the bottom: hint 💡, undo ↶, the
X/O choice in *Wild*, 2D/3D and the menu ☰.

- **Mouse / touch:** click or tap a square. In *Four in a row*, any square of
  a column drops the mark into it.
- **Keyboard:** move the dashed cursor with the arrows (or WASD) and press
  Space or Enter. In *Qubic* change the layer with PgUp/PgDn (or E/Q).
- **Gamepad:** D-pad or left stick, A to place.

### Default keys

| Action | Keys |
|---|---|
| Move cursor | ← → ↑ ↓ or A D W S |
| Place / confirm | Space, Enter |
| Next / previous layer (Qubic) | PgUp / PgDn, E / Q |
| Hint | H |
| Undo | U, Backspace |
| 2D / 3D | V |
| Switch X/O (Wild) | Tab, T |
| Pause / back | Esc, P |
| Sound on/off | M |
| Full screen | F |
| Help | F1 |

Every key can be changed under *Settings → Controls* (two keys per action).
Menus are navigated with the same keys.

### Gamepad (standard mapping)

D-pad / left stick: cursor and menus · A: place / confirm · B: undo · X: hint ·
Y: 2D/3D · LB/RB: layer · LT/RT: X or O in Wild · Start or Back: pause.

### 3D

Press V (or the 2D/3D button). Drag with the right mouse button – or two
fingers – to turn the board, scroll to zoom. *Qubic* is easiest in 3D.

## The campaign

1. Choose *Campaign* and start a **new run** at a difficulty (or continue
   from the highest level you have unlocked).
2. The **briefing** shows the opponent, the scene, the games that will be
   played, the opponent's health and your hearts and damage.
3. Win rounds until the opponent's health is gone. A draw does half damage,
   a lost round costs a heart.
4. Each won level gives points, stars, XP, stamina and strength. More stamina
   means more hearts and undos; more strength means more damage and hints.
5. Bosses wait at levels 10, 20 and 30, and the megaboss at 40.
6. A lost level costs one of the run's three lives. When the run ends – no
   lives left, the campaign completed, or *End run* – you enter your name and
   the score goes to the top 10.

Levels you have already beaten can be replayed as practice from the campaign
map (for stars; no points).

## Settings

| Tab | |
|---|---|
| General | language flags, player name, default difficulty, computer thinking time, speech bubbles, your character |
| Display | 2D/3D, theme (chalkboard, notebook, neon, whiteboard, carved wood, candy), colours of X, O and the accent, quick-game scene, graphics quality, reduced motion, frame rate, full screen |
| Sound | master, music and effect volume, mute, listen to each scene's music |
| Controls | key remapping, gamepad layout |
| Data | replay the intro and films you have seen, reset progress or settings |

Settings and progress are stored in the browser (`localStorage`). The server
provides the defaults (see the `game` section of the configuration).

## Demo mode

Starts from the menu, by itself after `demoIdle` seconds (default 90) on the
title screen, with `-demo` on the command line (kiosk / attract mode) or with
`?demo=1` in the URL. Any key, click or tap returns to the title screen.

## URL parameters

| Parameter | |
|---|---|
| `?lang=sv` | language for this visit |
| `?demo=1` | start the demo |
| `?skipintro=1` | skip the intro film |
| `?view=3d` | start with the 3D board |
| `?film=intro` | play a film (`intro`, `boss-10`, `boss-20`, `boss-30`, `boss-40`, `victory-10`, `victory-20`, `victory-30`, `ending`) |
| `?screen=help` | open a screen directly (`campaign`, `quick`, `duo`, `settings`, `help`, `scores`) |

## Arcade launcher

Inside the [arcade launcher](https://github.com/rom/arcadelauncher) the
launcher maps its buttons to the game's keys, shows the top 10 in its hall of
fame and takes over again when you hold Esc or choose *Exit to arcade*. See
[INSTALL.md](INSTALL.md#in-the-arcade-launcher).

## Troubleshooting

- **No sound:** browsers only start audio after a click or key press; check
  M (mute) and the volumes under *Settings → Sound*.
- **3D does not appear:** the browser has no WebGL; the game stays in 2D.
- **Slow on an old device:** set *Graphics quality* to *Low*, turn on
  *Reduced motion*, use 2D.
- **The top 10 shows "on this device":** the server's list could not be
  reached or scores are disabled (`-scores=false`); scores are kept locally.
