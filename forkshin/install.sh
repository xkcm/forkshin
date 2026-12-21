#!/usr/bin/env bash
# Installs or updates the packaged AppImage for this user (Linux, no root). Run package.sh first.
set -euo pipefail
cd "$(dirname "$0")/.."
name=Forkshin-linux-x86_64.AppImage
source=dist/forkshin/$name
app=$HOME/Applications/forkshin
data=${XDG_DATA_HOME:-$HOME/.local/share}

[ -f "$source" ] || { echo "No $source. Run forkshin/package.sh first."; exit 1; }
mkdir -p "$app" "$HOME/.local/bin" "$data/applications" "$data/icons/hicolor/512x512/apps"
# Rename over the old file, so a running app keeps the one it has open.
install -m 755 "$source" "$app/$name.new"
mv -f "$app/$name.new" "$app/$name"
ln -sfn "$app/$name" "$HOME/.local/bin/forkshin"
install -m 644 assets/icons/512x512.png "$data/icons/hicolor/512x512/apps/forkshin.png"
# Over HTTP/2 the preloaded audio sometimes holds up every other request for 15 seconds,
# because they share one connection.
cat > "$data/applications/forkshin.desktop" <<EOF
[Desktop Entry]
Name=Feishin
Comment=Feishin with album downloads
Exec="$app/$name" --disable-http2 %U
Icon=forkshin
Terminal=false
Type=Application
StartupWMClass=Forkshin
Categories=AudioVideo;Audio;Player;
EOF
update-desktop-database "$data/applications" 2>/dev/null || true
# A cache of the icons that is older than the icon makes GNOME show none; a changed folder is read again.
touch "$data/icons/hicolor"
gtk-update-icon-cache -f -t "$data/icons/hicolor" >/dev/null 2>&1 || true
echo "Installed: $app/$name"
