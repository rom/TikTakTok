# TikTakTok

**Tic-tac-toe and its whole family, with a cast.** Classic 3×3, misère, fading marks,
wild X-or-O, 4×4, four in a row, gomoku, 3D qubic and ultimate tic-tac-toe, played
against ten hand-drawn characters and four bosses across a 40-level campaign, in
ten animated places from a jazz club to a railway station at midnight.

One static Go binary serves the whole game. It runs on its own in any browser,
from phones to 4K TVs, and slots into
[arcadelauncher](https://github.com/rom/arcadelauncher) as a catalog game.

![Title screen](docs/images/title.jpg)

| | |
|---|---|
| ![Classic game in the jazz club](docs/images/game-classic.jpg) | ![Ultimate tic-tac-toe](docs/images/game-ultimate.jpg) |
| ![Qubic, 4×4×4 in 3D](docs/images/game-qubic-3d.jpg) | ![Four in a row in 3D](docs/images/game-connect4-3d.jpg) |
| ![Gomoku](docs/images/game-gomoku.jpg) | ![Four in a row, 2D](docs/images/game-connect4.jpg) |

## Features

- **Nine rule sets**, chosen on the setup screen and mixed through the campaign:
  tic-tac-toe, misère, fading (only three marks each), wild (place X or O), 4×4,
  four in a row (gravity, 7×6), gomoku (five on 15×15), qubic (4×4×4 cube) and
  ultimate tic-tac-toe (nine boards in one).
- **Characters with real personality.** Fourteen procedurally drawn, fully animated
  characters: breathing, blinking, gaze that follows the play, lip-sync while they
  talk, moods (happy, smug, worried, angry, shocked…) and actions (place, attack,
  hit, cheer, enter, defeat). Every one speaks English and Swedish.
- **Ten scenes**: club, garden, café, game room, living room, beach, woods,
  jungle, lounge and railway station, each animated, each with day, night, storm,
  boss and cosmic moods.
- **Campaign of 40 levels** with XP, stamina and strength that grow with every
  level won (more hearts, harder hits, extra hints and undos). A boss every ten
  levels and the megaboss **XOXO** at level 40.
- **Film sequences**: an intro, an entrance film for every boss and an ending.
- **Six difficulties**: super easy, easy, normal, hard, super hard and insane
  (a search-based AI with iterative deepening; on insane it never loses classic).
- **2D and 3D boards**: six hand-drawn 2D board styles (chalk, notebook, neon,
  marker, wood, candy) and a Three.js 3D view with an orbiting camera.
- **Music and sound**: a generated music track for every level and scene, intensity
  that rises with the tension on the board, and sound effects for everything.
- **Top 10 lists** per difficulty, kept by the server.
- **Demo mode** (AI against AI, also starts by itself when idle) and **built-in help**
  that explains every rule set, the campaign and the controls.
- **Languages**: English and Swedish, one click on a flag in the top right corner or in
  the settings.
- **Settings**: remap every key (two keys per action), gamepad, colours of X and O,
  board theme, scene, view, volumes, quality, reduced motion, AI speed.
- **Responsive**: portrait phones, tablets, desktops and 4K TVs, mouse, touch,
  keyboard and gamepad.
- **Hardened server**: Landlock, seccomp, dropped capabilities, `no_new_privs`, a
  locked-down systemd unit, SELinux and AppArmor policies, strict CSP; TLS with
  self-signed or Let's Encrypt certificates.

| | |
|---|---|
| ![The campaign map](docs/images/campaign.jpg) | ![A boss briefing](docs/images/briefing-boss.jpg) |
| ![The regular characters](docs/images/characters.jpg) | ![The bosses](docs/images/bosses.jpg) |
| ![The ten scenes](docs/images/scenes.jpg) | ![Settings](docs/images/settings.jpg) |
| ![Help](docs/images/help.jpg) | ![Top 10](docs/images/top10.jpg) |
| ![Intro film](docs/images/film-intro.jpg) | ![The megaboss](docs/images/film-boss-40.jpg) |
| ![Svenska](docs/images/title-sv.jpg) | ![Demo mode](docs/images/demo.jpg) |

<p>
<img src="docs/images/phone-title.jpg" alt="Title on a phone" width="24%">
<img src="docs/images/phone-game.jpg" alt="A game on a phone" width="24%">
</p>

## Quick start

Needs Go 1.24 or newer. Nothing else: the web client is plain JavaScript and is
embedded into the binary.

```bash
make build
```

```bash
bin/tiktaktok -port 8080 -sandbox=false
```

Open <http://localhost:8080>. `make run` does the same with the sample config in
`configs/tiktaktok.json`, and `make demo` starts straight into demo mode.

Some useful options (every flag also works as a `TIKTAKTOK_*` environment variable
and as a key in a JSON config file given with `-config`):

| Flag | Meaning |
|---|---|
| `-port 9000` / `-listen 127.0.0.1` | where to listen |
| `-tls-cert` / `-tls-key` | serve HTTPS |
| `-difficulty insane` | default difficulty |
| `-language sv` | default language (`auto` follows the browser) |
| `-scenario beach` | default scene for quick games |
| `-view 3d` | default board view |
| `-demo` / `-demo-idle 30` | start in demo mode / idle seconds before the demo |
| `-data-dir /var/lib/tiktaktok` | where the top 10 lists are kept |
| `-print-config` | print the effective configuration |

`bin/tiktaktok -h` lists them all.

## In the arcade launcher

TikTakTok follows the launcher's game contract: `-listen`, `-port`, `-data-dir` and
`-trusted-proxies`, a `/healthz` endpoint, and a top 10 list at
`/api/scores?difficulty=all`. In the launcher's frame, **Exit** (or holding Esc on
the title screen) hands control back to the launcher. The catalog entry and cover
are in [`deploy/arcade/`](deploy/arcade).

## Documentation

- [docs/USAGE.md](docs/USAGE.md): how to play, controls, game modes and settings.
- [docs/INSTALL.md](docs/INSTALL.md): building, installing as a service, TLS
  certificates, reverse proxies and the arcade launcher.
- [docs/DESIGN.md](docs/DESIGN.md): rule sets, campaign, characters, scoring and art.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): server, client, AI and rendering.
- [docs/SECURITY.md](docs/SECURITY.md): the sandbox, systemd, SELinux and AppArmor.

## Development

```bash
make test
```

runs `go vet`, the Go tests and the JavaScript tests (rules engine and AI,
`node --test`). `make screenshots` rebuilds the images in `docs/images` with
Playwright.

## License

GPL-3.0, see [LICENSE](LICENSE). The bundled fonts (Fredoka, Patrick Hand) are
under the SIL Open Font License and Three.js is under the MIT license; see
`web/fonts/LICENSES.txt` and `web/vendor/three/`.
