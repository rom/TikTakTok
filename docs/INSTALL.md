# TikTakTok – installation and configuration

TikTakTok is a single static Go binary that embeds the whole browser
client. It needs no database, no Node and no CDN at run time.

## Requirements

- **Build:** Go 1.24 or newer. No C toolchain: the binary is built with
  `CGO_ENABLED=0` and is fully static.
- **Browsers:** current Chrome/Edge, Firefox and Safari on desktop, iOS and
  Android, and TV browsers. WebGL is used for the 3D view (the 2D view is
  used when it is missing); the AI runs in a Web Worker. The layout adapts
  from phones in portrait to 4K TVs.
- **Server OS:** Linux for the sandbox and the hardening files (Landlock
  needs kernel 5.13+, its network rules 6.7+; older kernels get what they
  support). The server also runs on macOS and Windows, without the sandbox.
- **Optional:** Node 20+ for the JavaScript tests and `make screenshots`
  (with Playwright), `openssl` for self-signed certificates, `certbot`,
  `acme.sh` or `lego` for Let's Encrypt, `selinux-policy-devel` for the
  SELinux module.

## Build

```bash
make build
```

produces `bin/tiktaktok` (version from `git describe`, stripped,
`-trimpath`). Other targets:

| target | what it does |
|---|---|
| `make test` | `go vet`, `go test ./...` and, when `web/test` exists, `node --test web/test/*.test.mjs` |
| `make vet` | `go vet` for Linux amd64/arm64 and macOS |
| `make run` | builds and runs on `PORT` (default 8080) with `-sandbox=false -log-level debug`, data in `./data` |
| `make demo` | like `run`, but starts directly in demo (attract) mode without the intro |
| `make certs` | self-signed CA and certificate in `tls/tiktaktok` |
| `make install` / `make uninstall` | `scripts/install.sh` (systemd service, see below) |
| `make dist` | static binaries for linux/amd64, linux/arm64, darwin/arm64, windows/amd64 plus `SHA256SUMS` in `dist/` |
| `make screenshots` | README screenshots (`node scripts/screenshots.mjs`) |
| `make clean` | removes `bin/` and `dist/` |

`make run PORT=9000` changes the port.

## Run standalone

```bash
./bin/tiktaktok -port 8080 -data-dir ./data
```

and open <http://localhost:8080/>. That is all a home or LAN setup needs.
Started by an ordinary user, the server confines itself (Landlock,
seccomp, no capabilities) after binding the port. Started as root, it
additionally switches to the user `tiktaktok` (create it first, or pass
`-user`/`-group`).

Other useful invocations:

```bash
./bin/tiktaktok -port 9000 -language sv -view 3d -variant gomoku -difficulty hard
```

```bash
./bin/tiktaktok -demo -skip-intro -demo-idle 30
```

```bash
./bin/tiktaktok -unlock-all -start-level 30 -scenario station
```

```bash
./bin/tiktaktok -config configs/tiktaktok.json -check-config
```

```bash
./bin/tiktaktok -print-config > my-config.json
```

`-h` lists every option, `-version` prints the version.

## Configuration

Values are resolved in this order, later sources winning:

```
built-in defaults  <  JSON file (-config)  <  TIKTAKTOK_* environment  <  command line flags
```

Every flag has an environment variable: the flag name upper-cased, `-`
replaced by `_`, prefixed with `TIKTAKTOK_` (`-data-dir` →
`TIKTAKTOK_DATA_DIR`, `-music-volume` → `TIKTAKTOK_MUSIC_VOLUME`). The
configuration file itself can be given as `TIKTAKTOK_CONFIG`. Booleans
accept `true/false/1/0`; lists are comma separated.

The configuration is validated strictly at start-up: unknown keys in the
file, unknown values (variant, theme, …) and out-of-range numbers are
errors, so typos never pass silently. `-check-config` validates and exits;
`-print-config` prints the effective configuration (all sources merged) as
JSON.

### Server options

| flag | config key | default | meaning |
|---|---|---|---|
| `-config` | – | – | JSON configuration file (env `TIKTAKTOK_CONFIG`) |
| `-listen` | `listen` | `0.0.0.0` | address to listen on (`127.0.0.1`, `::`, …) |
| `-port` | `port` | `8080` | TCP port |
| `-data-dir` | `dataDir` | `data` | directory for the top-10 lists (`scores.json`) |
| `-log-level` | `logLevel` | `info` | `debug`, `info`, `warn`, `error` |
| `-log-format` | `logFormat` | `text` | `text` or `json` |
| `-trusted-proxies` | `trustedProxies` | – | networks whose `X-Forwarded-For` is trusted, e.g. `127.0.0.1/32,::1/128` |
| `-trust-proxy-headers` | `trustProxyHeaders` | `false` | trust `X-Forwarded-For` from any peer (only behind a proxy) |
| `-frame-ancestors` | `frameAncestors` | `'self'` | CSP `frame-ancestors`: who may embed the game |
| `-max-body-bytes` | `maxBodyBytes` | `16384` | largest accepted request body (256–1048576) |
| `-scores` | `scores.enabled` | `true` | enable the top-10 lists |
| `-max-scores` | `scores.maxEntries` | `10` | entries kept per difficulty (1–100) |
| `-score-rate` | `scores.submitPerMinute` | `6` | score submissions per minute per client |
| `-tls` | `tls.enabled` | `false` | serve HTTPS |
| `-tls-cert` | `tls.certFile` | – | certificate chain (PEM) |
| `-tls-key` | `tls.keyFile` | – | private key (PEM) |
| `-tls-min-version` | `tls.minVersion` | `1.2` | `1.2` or `1.3` |
| `-http-redirect-port` | `tls.redirectHttpPort` | `0` | plain HTTP port that redirects to HTTPS (0 = off) |
| `-acme-webroot` | `tls.acmeWebroot` | – | directory served at `/.well-known/acme-challenge/` on the redirect port |
| `-hsts-max-age` | `tls.hstsMaxAge` | `0` | `Strict-Transport-Security` max-age in seconds (0 = off) |
| `-read-timeout` | `timeouts.read` | `15s` | HTTP read timeout |
| `-write-timeout` | `timeouts.write` | `30s` | HTTP write timeout |
| `-idle-timeout` | `timeouts.idle` | `2m0s` | keep-alive idle timeout |
| – | `timeouts.readHeader`, `timeouts.shutdown` | `5s`, `10s` | header timeout, graceful shutdown limit |

### Sandbox options

| flag | config key | default | meaning |
|---|---|---|---|
| `-sandbox` | `sandbox.enabled` | `true` | confine the process (all of the below) |
| `-sandbox-strict` | `sandbox.strict` | `false` | refuse to start when a mechanism is unavailable |
| `-user` / `-group` | `sandbox.user` / `sandbox.group` | `tiktaktok` | account to switch to when started as root |
| `-landlock` | `sandbox.landlock` | `true` | Landlock file system and network rules |
| `-seccomp` | `sandbox.seccomp` | `true` | seccomp system call filter |
| `-no-new-privs` | `sandbox.noNewPrivs` | `true` | `no_new_privs` (always set when Landlock or seccomp is on) |
| `-sandbox-drop-caps` | `sandbox.dropCapabilities` | `true` | drop all capabilities after binding |

See [SECURITY.md](SECURITY.md) for what each layer does.

### Game defaults

These are sent to the browser on `GET /api/config` (together with the
lists of allowed values) and used for players who have not changed their
own settings. Players can still change everything in the game's settings;
their choices are kept in the browser.

| flag | config key | default | allowed values |
|---|---|---|---|
| `-difficulty` | `game.defaultDifficulty` | `normal` | `super-easy`, `easy`, `normal`, `hard`, `super-hard`, `insane` |
| `-variant` | `game.variant` | `classic` | `classic`, `misere`, `fading`, `wild`, `big4`, `connect4`, `gomoku`, `qubic`, `ultimate` |
| `-theme` | `game.theme` | `chalk` | `chalk`, `notebook`, `neon`, `marker`, `wood`, `candy` |
| `-scenario` | `game.scenario` | `auto` | `auto` (the opponent's own) or `club`, `garden`, `cafe`, `gameroom`, `livingroom`, `beach`, `woods`, `jungle`, `lounge`, `station` |
| `-view` | `game.view` | `2d` | `2d`, `3d` |
| `-language` | `game.language` | `auto` | `auto` (browser language), `en`, `sv` |
| `-music-volume` | `game.musicVolume` | `0.6` | 0–1 |
| `-sfx-volume` | `game.sfxVolume` | `0.8` | 0–1 |
| `-demo-idle` | `game.demoIdle` | `60` | seconds on the title screen before the demo starts, 0 = never (0–3600) |
| `-demo` | `game.demo` | `false` | start directly in demo mode (kiosk / attract mode) |
| `-skip-intro` | `game.skipIntro` | `false` | skip the opening film |
| `-unlock-all` | `game.unlockAll` | `false` | all 40 campaign levels selectable at once |
| `-start-level` | `game.startLevel` | `1` | campaign level a new run starts at (1–40) |
| `-ai-speed` | `game.aiSpeed` | `1` | multiplies the AI's "thinking" delay (0.25–4; not its strength) |
| `-player-name` | `game.playerName` | `""` | pre-filled name for the top 10 (1–16 letters, digits, spaces, `-_.`) |
| `-exit-url` | `game.exitUrl` | `""` | where *Exit* goes outside the arcade launcher (http(s) URL or absolute path; empty = Exit only returns to the title screen) |

### Configuration file

[`configs/tiktaktok.json`](../configs/tiktaktok.json) is a complete
example with every key at its default value. A smaller file only needs the
keys it changes:

```json
{
  "port": 9000,
  "dataDir": "/var/lib/tiktaktok",
  "game": { "language": "sv", "view": "3d", "variant": "connect4", "demoIdle": 120 }
}
```

### HTTP endpoints

| endpoint | purpose |
|---|---|
| `GET /` | the game |
| `GET /healthz` | liveness: `ok` |
| `GET /readyz` | readiness: `ready`, 503 while shutting down |
| `GET /api/version` | `{"name":"tiktaktok","version":…}` |
| `GET /api/config` | game defaults and allowed values |
| `GET /api/scores?difficulty=all\|<difficulty>[&tables=1]` | `{"entries":[{name, score, difficulty, startLevel, level, wins, losses, seconds, date}]}`; with `tables=1` also every difficulty's table |
| `POST /api/scores` | submit a run (see [SECURITY.md](SECURITY.md#score-plausibility)) |

## Ports

The default port is 8080; change it with `-port`, `TIKTAKTOK_PORT` or
`"port"`. Ports below 1024 need `CAP_NET_BIND_SERVICE` (or root, after
which the server drops to the `tiktaktok` user). With TLS,
`-http-redirect-port 80` adds a plain HTTP listener that only redirects to
HTTPS and serves ACME challenges.

## TLS

### Self-signed (LAN, testing)

```bash
sudo scripts/gen-selfsigned.sh -o /etc/tiktaktok/tls -n tiktaktok.lan -i 192.168.1.20
```

creates a private CA (`ca.pem`, reused on later runs so browsers keep
trusting it) and a server certificate for the given names and addresses
(default: `localhost`, the host name, `127.0.0.1`, `::1`). Options:

| option | meaning |
|---|---|
| `-o DIR` | output directory (default `./tls/tiktaktok`) |
| `-c CN` | subject common name (default: the first DNS name) |
| `-n NAME` | DNS name, repeatable |
| `-i IP` | IP address, repeatable |
| `-s DOMAIN` | adds `DOMAIN` and `*.DOMAIN` |
| `-D DAYS` | validity (default 397, the longest browsers accept) |
| `-k ec\|rsa` | key type (default EC P-256) |

Import `ca.pem` into the browsers' or the OS trust store. Then:

```bash
./bin/tiktaktok -tls -tls-cert /etc/tiktaktok/tls/fullchain.pem -tls-key /etc/tiktaktok/tls/privkey.pem
```

or in the configuration:

```json
"tls": { "enabled": true, "certFile": "/etc/tiktaktok/tls/fullchain.pem",
         "keyFile": "/etc/tiktaktok/tls/privkey.pem" }
```

### Let's Encrypt

With the server already on port 443 and the plain HTTP redirect on 80
serving the ACME webroot, renewals need no downtime:

```json
"port": 443,
"tls": { "enabled": true, "certFile": "/etc/tiktaktok/tls/fullchain.pem",
         "keyFile": "/etc/tiktaktok/tls/privkey.pem",
         "redirectHttpPort": 80, "acmeWebroot": "/var/lib/tiktaktok/acme",
         "hstsMaxAge": 31536000 }
```

```bash
sudo scripts/letsencrypt.sh -d tiktaktok.example.com -m admin@example.com -w /var/lib/tiktaktok/acme
```

Without `-w` the standalone mode is used (port 80 must be free at that
moment). `-p dns-<provider> -P credentials.ini` uses a certbot DNS-01
plugin instead, `-s` the staging environment, `-t DIR` another target
directory, `-r` only installs the renewal hook. The script uses `certbot`,
or `acme.sh`, or `lego`, whichever it finds first. It installs a deploy
hook (`/etc/letsencrypt/renewal-hooks/deploy/tiktaktok.sh`) that copies
renewed certificates into `/etc/tiktaktok/tls` atomically and reloads the
server with `SIGHUP` (`systemctl reload tiktaktok`) – players stay
connected. For `lego` it prints the `renew` command for a timer or cron
job. The path unit `tiktaktok-certs-reload.path` reloads the server
whenever any other tool replaces `fullchain.pem`.

## Install as a hardened systemd service

```bash
make build
```

```bash
sudo scripts/install.sh
```

The installer:

- creates the system user and group `tiktaktok`;
- installs `/usr/local/bin/tiktaktok` (root owned, replaced atomically) and
  the docs to `/usr/local/share/doc/tiktaktok`;
- creates `/etc/tiktaktok` (root:tiktaktok 0750), `/etc/tiktaktok/tls` and
  `/var/lib/tiktaktok` (0700);
- writes `/etc/tiktaktok/config.json` from `configs/tiktaktok.json` with
  `dataDir` `/var/lib/tiktaktok` unless it exists, and validates it as the
  service user;
- installs `tiktaktok.service` and the certificate reload units
  `tiktaktok-certs-reload.path` / `.service` into `/etc/systemd/system`;
- loads the SELinux module when SELinux is enabled and
  `selinux-policy-devel` is installed, otherwise the AppArmor profile when
  AppArmor is enabled;
- enables and starts the service (and the reload path unit when a
  certificate is present).

`sudo scripts/install.sh -p 9090` uses another port (in the new
configuration, the unit's `SocketBindAllow=` and the SELinux port label);
`-b BINARY` installs another binary. `sudo scripts/install.sh --uninstall`
removes everything except the configuration and the scores.

```bash
systemctl status tiktaktok
```

```bash
journalctl -u tiktaktok -f
```

```bash
systemd-analyze security tiktaktok.service
```

### Changing the port later

1. Edit `"port"` in `/etc/tiktaktok/config.json`.
2. `systemctl edit tiktaktok` and add `SocketBindAllow=tcp:<port>`.
3. With SELinux: `sudo deploy/selinux/build.sh <port>`.
4. `systemctl restart tiktaktok`.

### Ports 80 and 443

The unit grants no capabilities. To bind privileged ports directly add, via
`systemctl edit tiktaktok`:

```ini
[Service]
CapabilityBoundingSet=CAP_NET_BIND_SERVICE
AmbientCapabilities=CAP_NET_BIND_SERVICE
PrivateUsers=no
```

The server drops the capability again as soon as its sockets are bound.
Alternatively keep 8080 and put a reverse proxy in front (below).

### Restricting clients

The unit contains commented `IPAddressDeny=any` / `IPAddressAllow=`
lines; uncomment and adapt them (e.g. `IPAddressAllow=localhost
192.168.0.0/16`) to serve only your LAN.

## SELinux

On Fedora, RHEL and derivatives with `selinux-policy-devel` installed:

```bash
sudo deploy/selinux/build.sh 8080
```

compiles and loads the `tiktaktok` module, labels the port as
`tiktaktok_port_t` (ports already owned by another type, like 8080's
`http_cache_port_t` on some policies, are allowed by the module as they
are) and restores the file labels of the binary, `/etc/tiktaktok` and
`/var/lib/tiktaktok`. Check with `semodule -l | grep tiktaktok` and
`ps -eZ | grep tiktaktok_t`. The installer runs it automatically.

## AppArmor

On Debian, Ubuntu and SUSE:

```bash
sudo cp deploy/apparmor/usr.local.bin.tiktaktok /etc/apparmor.d/
```

```bash
sudo apparmor_parser -r /etc/apparmor.d/usr.local.bin.tiktaktok
```

The installer does this automatically when AppArmor is active.

## Behind a reverse proxy

Run on loopback and trust the proxy's `X-Forwarded-For`:

```bash
./bin/tiktaktok -listen 127.0.0.1 -port 8080 -trusted-proxies 127.0.0.1/32,::1/128
```

nginx:

```nginx
location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}
```

Caddy:

```
tiktaktok.example.com {
    reverse_proxy 127.0.0.1:8080
}
```

The `Host` header must be passed through unchanged: score submissions are
accepted only when the browser's `Origin` matches it. To embed the game in
another site's frame, list that origin:
`-frame-ancestors "'self',https://portal.example.com"`.

## In the arcade launcher

TikTakTok runs on its own, but it is also built to be one of the games of
the [arcade launcher](https://github.com/rom/arcadelauncher): the launcher
starts it as a child process, frames it, shows its top 10 in the shared
hall of fame and takes the player back to the menu when they leave.

Add the entry from
[`deploy/arcade/tiktaktok.catalog.json`](../deploy/arcade/tiktaktok.catalog.json)
to the `games` array of the launcher's configuration and copy the cover
`tiktaktok.jpg` (960 × 600) to the launcher's `web/img/covers/`. The
launcher's `scripts/build-games.sh tiktaktok` builds and installs the
binary from the `source` block (`make build`, `bin/tiktaktok`).

| the launcher expects | TikTakTok provides |
|---|---|
| `{address}`, `{port}`, `{data}` arguments | `-listen`, `-port`, `-data-dir` |
| a health check | `GET /healthz` → `ok` |
| supervised start and stop | listens immediately; `SIGTERM` shuts down gracefully within `timeouts.shutdown` |
| the client address behind its gateway | `-trusted-proxies 127.0.0.1/32,::1/128` |
| a high-score list | `GET /api/scores?difficulty=all` → `{"entries":[{"name","score","date","difficulty",…}]}` |
| "a round is over" | the client `POST`s `/api/scores` (the catalog's `submitPath`); the bridge reads `score` from the body |
| framing | the gateway rewrites `frame-ancestors` to its own origin |
| gamepads | `nativeGamepad: true` – the game reads the Gamepad API itself |
| leaving | holding Esc is handled by the bridge; the game's own *Exit* posts `{source: 'arcade-bridge', type: 'exit'}` to the parent |

The catalog's key map sends the arcade buttons as keys the game already
understands: the stick or D-pad moves the board cursor (arrows), **A**
places a mark (Space), **B** undoes (U), **X** asks for a hint (H), **Y**
switches between 2D and 3D (V), **Start** confirms (Enter) and **Select**
opens the pause menu (Escape). Any other option can be appended to `args`,
for example `"-language", "sv"`, `"-view", "3d"` or `"-skip-intro"`.

## Upgrading

`make build && sudo scripts/install.sh` replaces the binary atomically and
restarts the service. The configuration and the scores are kept; browsers
keep their settings and campaign progress.
