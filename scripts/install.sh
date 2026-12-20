#!/usr/bin/env bash
# Installs TikTakTok as a hardened systemd service.
#
# Usage: sudo scripts/install.sh [-b BINARY] [-p PORT]
#        sudo scripts/install.sh --uninstall
#   -b BINARY  server binary          (default: ./bin/tiktaktok, see 'make build')
#   -p PORT    port for a new config  (default: 8080)
#
# What it does:
#   * creates the system user "tiktaktok"
#   * installs the binary to /usr/local/bin/tiktaktok (root owned)
#   * creates /etc/tiktaktok/config.json (if absent) with
#     dataDir=/var/lib/tiktaktok
#   * installs deploy/systemd/* (service + certificate reload path unit)
#   * loads the SELinux module (SELinux enabled and devel files present) or
#     the AppArmor profile (AppArmor enabled)
#   * enables and starts tiktaktok.service
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
[ "$(id -u)" -eq 0 ] || { echo "run as root (sudo)" >&2; exit 1; }
units=(tiktaktok.service tiktaktok-certs-reload.path tiktaktok-certs-reload.service)

if [ "${1:-}" = "--uninstall" ]; then
  systemctl disable --now tiktaktok.service tiktaktok-certs-reload.path 2>/dev/null || true
  for u in "${units[@]}"; do rm -f "/etc/systemd/system/$u"; done
  systemctl daemon-reload
  rm -f /usr/local/bin/tiktaktok
  if [ -d /usr/local/share/doc/tiktaktok ]; then rm -r /usr/local/share/doc/tiktaktok; fi
  command -v semodule >/dev/null && semodule -r tiktaktok 2>/dev/null || true
  if [ -f /etc/apparmor.d/usr.local.bin.tiktaktok ]; then
    apparmor_parser -R /etc/apparmor.d/usr.local.bin.tiktaktok 2>/dev/null || true
    rm -f /etc/apparmor.d/usr.local.bin.tiktaktok
  fi
  echo "Uninstalled. Configuration (/etc/tiktaktok) and scores (/var/lib/tiktaktok) were kept."
  exit 0
fi

bin=$root/bin/tiktaktok port=8080
while getopts "b:p:h" o; do
  case "$o" in
    b) bin=$OPTARG ;;
    p) port=$OPTARG ;;
    *) sed -n '2,17p' "$0"; exit 1 ;;
  esac
done
[ -x "$bin" ] || { echo "binary $bin not found; run 'make build' first" >&2; exit 1; }
[[ "$port" =~ ^[0-9]+$ ]] && [ "$port" -ge 1 ] && [ "$port" -le 65535 ] || { echo "invalid port" >&2; exit 1; }

if ! id tiktaktok >/dev/null 2>&1; then
  useradd --system --user-group --no-create-home --home-dir /var/lib/tiktaktok \
    --shell "$(command -v nologin || echo /bin/false)" --comment "TikTakTok server" tiktaktok
  echo "created system user tiktaktok"
fi

install -o root -g root -m 0755 "$bin" /usr/local/bin/tiktaktok.new
mv -f /usr/local/bin/tiktaktok.new /usr/local/bin/tiktaktok

install -d -o root -g root -m 0755 /usr/local/share/doc/tiktaktok
install -m 0644 "$root"/docs/*.md /usr/local/share/doc/tiktaktok/

install -d -o root -g tiktaktok -m 0750 /etc/tiktaktok
install -d -o root -g tiktaktok -m 0750 /etc/tiktaktok/tls
install -d -o tiktaktok -g tiktaktok -m 0700 /var/lib/tiktaktok
for f in /etc/tiktaktok/tls/*.pem; do [ -e "$f" ] && chown root:tiktaktok "$f" && chmod 0640 "$f"; done
if [ ! -f /etc/tiktaktok/config.json ]; then
  sed -e 's#"dataDir": "data",#"dataDir": "/var/lib/tiktaktok",#' \
      -e "s#\"port\": 8080,#\"port\": $port,#" \
      "$root/configs/tiktaktok.json" > /etc/tiktaktok/config.json
  chown root:tiktaktok /etc/tiktaktok/config.json
  chmod 0640 /etc/tiktaktok/config.json
  echo "created /etc/tiktaktok/config.json"
fi
setpriv=()
command -v setpriv >/dev/null && setpriv=(setpriv --reuid=tiktaktok --regid=tiktaktok --init-groups --)
"${setpriv[@]}" /usr/local/bin/tiktaktok -config /etc/tiktaktok/config.json -check-config

for u in "${units[@]}"; do install -m 0644 "$root/deploy/systemd/$u" "/etc/systemd/system/$u"; done
if [ "$port" != 8080 ]; then
  sed -i "s/^SocketBindAllow=tcp:8080$/SocketBindAllow=tcp:$port/" /etc/systemd/system/tiktaktok.service
fi

if command -v selinuxenabled >/dev/null && selinuxenabled; then
  if [ -f /usr/share/selinux/devel/Makefile ]; then
    "$root/deploy/selinux/build.sh" "$port"
  else
    echo "SELinux is enabled but selinux-policy-devel is missing; TikTakTok runs unconfined by SELinux." >&2
  fi
elif [ -d /sys/kernel/security/apparmor ] && command -v apparmor_parser >/dev/null; then
  install -m 0644 "$root/deploy/apparmor/usr.local.bin.tiktaktok" /etc/apparmor.d/usr.local.bin.tiktaktok
  apparmor_parser -r /etc/apparmor.d/usr.local.bin.tiktaktok
  echo "AppArmor profile loaded (tiktaktok)"
fi

systemctl daemon-reload
systemctl enable tiktaktok.service
systemctl restart tiktaktok.service
[ -f /etc/tiktaktok/tls/fullchain.pem ] && systemctl enable --now tiktaktok-certs-reload.path || true
systemctl --no-pager status tiktaktok.service | head -5 || true
cat <<MSG

Installed. Next steps:
  * edit /etc/tiktaktok/config.json (port, TLS, defaults) and: systemctl restart tiktaktok
  * security exposure report: systemd-analyze security tiktaktok.service
  * logs: journalctl -u tiktaktok -f
MSG
