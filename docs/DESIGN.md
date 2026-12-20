# TikTakTok: game design

TikTakTok takes the oldest pencil-and-paper game there is – tic-tac-toe – and
turns it into a full arcade game: nine variants, a 40-level campaign against
ten characters and four bosses, ten animated scenes, a 2D hand-drawn board
and a 3D board, procedural music for every level, a top 10 and a demo mode.

This document describes *what* the game is and why. How it is built is in
[ARCHITECTURE.md](ARCHITECTURE.md); how to play and run it is in
[USAGE.md](USAGE.md) and [INSTALL.md](INSTALL.md).

## 1. Goals

- **The feel of tic-tac-toe.** The 2D board looks drawn by hand: wobbly grid
  lines appear stroke by stroke, and every X and O is drawn with chalk, ink,
  marker, neon, a carving knife or candy, depending on the theme. A winning
  line is struck through with one big stroke.
- **Characters with personality.** Every opponent is a fully animated
  character with moods, gestures, speech bubbles and secondary motion. They
  react to the game: they think, gloat over a threat, panic when you set up a
  fork, cheer, sulk and collapse.
- **Depth without rules overload.** The campaign introduces variants one at a
  time, and the built-in help explains each with a diagram.
- **Plays anywhere.** Mouse, touch, keyboard (fully remappable) and gamepad;
  phone portrait to 4K TV; English and Swedish switchable with a flag on the
  title screen.
- **No assets to download.** All graphics, animation, music and sound are
  generated in the browser. The whole game is one Go binary.

## 2. Variants

| Id | Name | Board | Goal | Notes |
|----|------|-------|------|-------|
| `classic` | Tic-tac-toe | 3×3 | 3 in a row | Draw with perfect play |
| `misere` | Misère | 3×3 | *avoid* 3 in a row | Completing a line loses |
| `fading` | Fading | 3×3 | 3 in a row | At most 3 marks each; the oldest disappears (it pulses first). No full board; 80-move limit |
| `wild` | Wild | 3×3 | 3 of the same | Each move places X **or** O; whoever completes a line wins |
| `big4` | 4×4 | 4×4 | 4 in a row | |
| `connect4` | Four in a row | 7×6 rack | 4 in a row | Gravity: marks fall to the lowest free square |
| `gomoku` | Gomoku | 15×15 | 5 or more | Freestyle rules |
| `qubic` | Qubic 3D | 4×4×4 | 4 in a row | 76 lines through the cube; 2D shows four layers |
| `ultimate` | Ultimate | 9×(3×3) | 3 boards in a row | Your square sends the opponent to the matching board; a finished board frees the choice |

X always moves first. In a match the players alternate who starts each round.

## 3. Modes

- **Campaign** – 40 levels, stats, runs, bosses, top 10 (section 4).
- **Quick game** – any variant, opponent, difficulty and scene; rounds are
  counted until you leave.
- **Two players** – hot seat on one device, each with a character.
- **Demo** – the computer plays itself with random characters, scenes,
  moods and variants; it starts from the menu, after `demoIdle` seconds on
  the title screen, with `-demo` or with `?demo=1`. Any key ends it.

## 4. Campaign

### Levels

Each level is a duel in the opponent's home scene. Three regular opponents
precede each boss, and chapter 4 is a "tournament of champions" with
rematches at night and in storms.

| Levels | Opponent | Scene | Variants |
|---|---|---|---|
| 1–3 | Vinnie Velvet | Jazz club | classic, classic, wild |
| 4–6 | Granny Rosa | Garden | misère, fading, 4×4 |
| 7–9 | Pierre Crème | Café | classic, four in a row, fading |
| **10** | **The Grid Golem** (boss) | Woods at night | classic → 4×4 → four in a row → fading |
| 11–13 | Pixel Pete | Game room | four in a row, ultimate, qubic |
| 14–16 | Professor Purrkins | Living room | wild, misère, gomoku |
| 17–19 | Sunny Sal | Beach | four in a row, fading, ultimate |
| **20** | **Queen Noughtilus** (boss) | Beach in a storm | four in a row → ultimate → gomoku → wild |
| 21–23 | Fenn the Fox | Woods | gomoku, qubic, 4×4 |
| 24–26 | Major Macaw | Jungle | ultimate, wild, four in a row |
| 27–29 | Lady Lux | Lounge | gomoku, fading, qubic |
| **30** | **Baron von Kreuz** (boss) | Station at night | ultimate → qubic → gomoku → fading → four in a row |
| 31–33 | Conductor Clockwork | Railway station | four in a row, ultimate, gomoku |
| 34–39 | Champions' rematches | various, night/storm | qubic, ultimate, four in a row, gomoku, qubic, ultimate |
| **40** | **XOXO the Infinite** (megaboss) | Cosmic lounge | gomoku → qubic → ultimate → four in a row → fading → wild |

The table lives in `web/js/campaign.js` (`LEVELS`).

### Rounds, health and hearts

- The opponent has **health**: `1 + floor(level / 5)` for regular levels,
  4 / 6 / 9 / 14 for the bosses.
- You have **hearts**: `min(6, 3 + floor((stamina − 10) / 20))`.
- A won round deals your **damage** `1 + floor((strength − 10) / 30)`; a draw
  deals half. A lost round costs a heart.
- Health at 0: the level is won. Hearts at 0: the level is lost.
- Per level you also get **hints** `1 + floor(strength / 40)` and **undos**
  `1 + floor(stamina / 40)`.

Draws dealing half damage matter: against a perfect opponent the classic 3×3
game is always drawn, and this keeps every level winnable.

### Stats and ranks

Winning a level raises your stats:

| | Regular level | Boss level |
|---|---|---|
| XP | 50 + 10 × level | 2 × (50 + 10 × level) |
| Stamina | +2 | +5 |
| Strength | +2 | +5 |

XP sets the rank: Novice, Doodler (300), Scribbler (1000), Tactician (2500),
Strategist (5000), Master (9000), Grandmaster (14000), Legend (20000). Stats
are kept in the browser and survive lost runs, so the campaign gets easier
the more you play – but the opponents also get stronger with every level
(section 6).

### Runs and score

A **run** is a score chase at one difficulty, starting at level 1 or at any
unlocked level, with three lives. Only the next level of the run scores;
earlier levels can be replayed as practice (stars only).

```
level score = round(mult × ((100 + 20 × level) × (2 if boss else 1)
                             + 25 × hearts left + (100 if no round was lost)))
mult = 0.5 super easy · 0.75 easy · 1 normal · 1.5 hard · 2 super hard · 3 insane
```

Losing a level costs a life; with no lives left, or after level 40, or when
the player ends the run, the score is submitted to the server's top 10 for
that difficulty. The server re-checks that the score is possible for the
levels claimed (see [SECURITY.md](SECURITY.md)).

### Stars

3 stars for a flawless level, 2 with at least half the hearts left, else 1.

## 5. Characters and bosses

Ten regular opponents, each with a home scene, a signature colour, a bio and
lines for greeting, taunting, worrying, losing and winning, in English and
Swedish. Four bosses are larger, have health-dependent damage looks (cracks,
missing scales) and entrance films.

The player picks a character as an avatar (Settings → General). It stands on
the left; the opponent stands on the right.

Moods: idle, think, happy, sad, angry, taunt, surprised, win, lose. Actions:
place, hit, attack, cheer, enter, defeat. The game drives them:

| Event | Reaction |
|---|---|
| AI thinking | `think`, gaze wanders |
| any move | the mover gestures (`place`); both look at the square |
| a player creates an immediate threat | AI is `surprised`; an AI threat makes it `taunt` with a line |
| round won | winner `happy` + `cheer`, loser `sad`; speech bubbles |
| damage | opponent `hit`, damage number pops |
| level won | opponent `defeat` + `lose` line, player `cheer`, confetti |
| level lost | opponent `cheer` + `win` line |

## 6. Difficulty and AI

Six difficulties map to an AI skill between 0 and 1:

| Difficulty | Skill |
|---|---|
| Super easy | 0.00 |
| Easy | 0.22 |
| Normal | 0.45 |
| Hard | 0.65 |
| Super hard | 0.82 |
| Insane | 1.00 |

In the campaign, skill rises by up to 35 % of the remaining gap over the 40
levels, and bosses add 0.08. Skill sets the search depth (per variant), the
time budget (≈ 0.1–2 s), the number of candidate moves on big boards and the
chance of mistakes (`0.7 × (1 − skill)²`: random moves or a weaker but not
losing move). At skill 1 the AI never blunders and solves the 3×3 variants
completely.

## 7. Scenes

Club, garden, café, game room, living room, beach, woods, jungle, lounge and
railway station, each in five moods: day, night, storm, boss and cosmic.
Each scene has its own music style. The boss arenas use special moods: the
woods at night, the beach in a storm, the station at night and the lounge in
cosmic mood.

## 8. Audio

All music is composed at run time from a seed: every one of the 40 levels
has its own piece (key, mode, tempo, progression, motifs, instruments and
drum pattern chosen from the scene's style), and the music reacts to threats
on the board. Sound effects (chalk scratches, pops, fanfares, hits, roars)
are synthesised as well.

## 9. Films

An intro film, an entrance film for each boss, a victory film after bosses
1–3 and an ending after the megaboss. They are drawn live with the same
characters and scenes, are subtitled in both languages and can be skipped.
Seen films can be replayed from Settings → Data.

## 10. Presentation

- **Board themes:** chalkboard, notebook, neon, whiteboard, carved wood and
  candy; the colours of X, O and the accent can be changed.
- **2D or 3D**, switchable at any time (V, Y on a gamepad, or the HUD button).
- **Responsive:** board and characters are laid out for landscape and
  portrait; the UI scales with the viewport, up to 4K TVs; render quality
  adapts to the frame rate.
- **Accessibility:** full keyboard and gamepad navigation of every menu,
  reduced-motion mode, speech bubbles can be turned off.
