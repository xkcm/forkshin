#!/usr/bin/env bash
# Everything that must hold before an upstream update is accepted.
set -uo pipefail
cd "$(dirname "$0")/.."
logs=$(mktemp -d)
trap 'rm -rf "$logs"' EXIT

hooks() {
    local failed=0
    hook() { grep -qF -- "$2" "$1" || { echo "missing in $1: $2"; failed=1; }; }
    hook src/renderer/router/app-router.tsx '{downloadRoute}'
    hook src/renderer/router/app-router.tsx '{discoverRoute}'
    hook src/renderer/features/sidebar/components/sidebar-icon.tsx 'case DOWNLOAD_ROUTE:'
    hook src/renderer/features/sidebar/components/sidebar-icon.tsx 'case DISCOVER_ROUTE:'
    hook src/renderer/features/settings/components/general/sidebar-reorder.tsx '[DOWNLOAD_SIDEBAR_ID, DOWNLOAD_LABEL_KEY]'
    hook src/renderer/features/settings/components/general/sidebar-reorder.tsx '[DISCOVER_SIDEBAR_ID, DISCOVER_LABEL_KEY]'
    hook src/renderer/features/servers/components/add-server-form.tsx '<GatewayField '
    hook src/renderer/features/servers/components/edit-server-form.tsx '<GatewayField '
    hook src/renderer/features/context-menu/menus/folder-context-menu.tsx '<DeleteFromLibraryAction '
    hook src/renderer/features/context-menu/menus/song-context-menu.tsx '<DeleteFromLibraryAction '
    hook src/renderer/features/player/audio-player/web-player.tsx 'audioFadeOnStatusChange && !isStopped'
    hook src/renderer/features/player/audio-player/mpv-player.tsx 'audioFadeOnStatusChange && !isStopped'
    hook src/renderer/features/player/components/audio-players.tsx "'pointerdown', 'pointerup', 'keydown'"
    hook src/renderer/themes/use-app-theme.ts 'meta[name="theme-color"]'
    hook src/renderer/features/albums/components/album-detail-header.tsx '<AlbumExtras'
    hook src/renderer/features/albums/components/album-detail-content.tsx '{...tableProps}'
    hook src/renderer/features/albums/components/album-detail-content.tsx '<AlbumSongs'
    hook src/main/index.ts '--js-flags=--liftoff-only'
    hook src/main/index.ts "if (process.platform === 'linux') return;"
    hook src/renderer/features/artists/routes/album-artist-detail-route.tsx '<ArtistExtras'
    hook src/renderer/features/settings/components/settings-content.tsx '<GatewayTabs />'
    hook src/renderer/features/settings/components/settings-content.tsx '<GatewayPanels />'
    hook src/renderer/lib/react-query.ts "query.queryKey[0] !== 'forkshin-gateway'"
    hook src/renderer/index.html '<meta name="theme-color"'
    hook web.vite.config.ts "theme_color: '#0c0c0c'"
    hook src/main/env.ts 'return true;'
    hook settings.js.template 'window.MUSIC_GATEWAY_URL'
    hook Dockerfile 'MUSIC_GATEWAY_URL=""'
    # The updater must still be started in one place only, behind the switch we force on.
    hook src/main/index.ts 'if (!disableAutoUpdates() &&'
    [ "$(grep -rF 'new AppUpdater()' src/main | wc -l)" = 1 ] || { echo 'the auto-updater starts in a new place'; failed=1; }
    return $failed
}
lint() {
    pnpm exec eslint --max-warnings=0 src/renderer/features/{discover,download,gateway-settings} src/main/env.ts \
        src/renderer/router/app-router.tsx src/renderer/lib/react-query.ts src/renderer/features/sidebar/components/sidebar-icon.tsx \
        src/renderer/features/settings/components/{general/sidebar-reorder,settings-content}.tsx \
        src/renderer/features/albums/components/album-detail-{content,header}.tsx src/renderer/features/artists/routes/album-artist-detail-route.tsx \
        src/renderer/features/servers/components/{add,edit}-server-form.tsx \
        src/renderer/features/context-menu/menus/{folder,song}-context-menu.tsx \
        src/renderer/features/player/audio-player/{web,mpv}-player.tsx &&
        pnpm exec stylelint 'src/renderer/features/{discover,download,gateway-settings}/**/*.css'
}
desktop() {
    pnpm run build:electron || return 1
    # With the switch forced on, the bundler drops the updater. If its code is back, the app
    # could replace itself with the original Feishin.
    ! grep -rlF --include='*.js' -e checkForUpdates out/main || { echo 'auto-updater code is in the build'; return 1; }
}
smoke() {
    pnpm run build:web || return 1
    local run=()
    command -v xvfb-run >/dev/null && run=(xvfb-run -a)
    "${run[@]}" pnpm exec electron --no-sandbox forkshin/smoke.cjs ${SCREENSHOT:+"$SCREENSHOT"}
}

declare -A pids
for name in hooks lint desktop smoke; do $name >"$logs/$name" 2>&1 & pids[$name]=$!; done
for part in node web; do pnpm run "typecheck:$part" >"$logs/types-$part" 2>&1 & pids[types-$part]=$!; done

status=0
for name in "${!pids[@]}"; do
    if wait "${pids[$name]}"; then echo "ok      $name"
    else echo "FAILED  $name"; tail -n 40 "$logs/$name"; status=1; fi
done
exit $status
