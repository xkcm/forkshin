#!/usr/bin/env bash
# Copies servers, login, settings and themes from the original Feishin (Linux). One time, one way:
# the apps must not share a folder, because each locks it and may migrate it to its own version.
set -euo pipefail
config=${XDG_CONFIG_HOME:-$HOME/.config}
from=$config/feishin
to=$config/Forkshin

[ -d "$from/Local Storage" ] || { echo "No Feishin settings in $from"; exit 1; }
for app in "$from" "$to"; do
    # Electron keeps this link (host-pid) while the app runs.
    pid=$(readlink "$app/SingletonLock" 2>/dev/null | sed 's/.*-//') || true
    if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
        echo "Close $(basename "$app") first (also in the tray)."; exit 1
    fi
done

if [ -d "$to" ]; then
    backup=$to.backup-$(date +%Y%m%d-%H%M%S)
    mv "$to" "$backup"
    echo "Previous Forkshin settings: $backup"
fi
mkdir -m 700 "$to"
for item in 'Local Storage' IndexedDB config.json Themes; do
    if [ -e "$from/$item" ]; then cp -a "$from/$item" "$to/"; fi
done
echo 'Done. Start Forkshin.'
