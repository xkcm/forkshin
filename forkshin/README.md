# Forkshin

Feishin with a Download and a Discover page. They talk to `music-gateway`, a separate project.
Like Feishin, it is licensed under GPL-3.0: anyone who gets the app must be able to get this source.

## Updating Feishin

    forkshin/sync.sh            # newest stable release; or: forkshin/sync.sh v1.18.0
    forkshin/package.sh         # builds the app into dist/forkshin

`sync.sh` merges the release on a separate branch, then runs `check.sh`: types, lint, both
builds, the hooks below, and a click-through of both pages in the real app. The
`forkshin` branch moves only when all of it passes, so a bad update never replaces a working one.

## Rules that keep updates easy

- Own code lives in `src/renderer/features/download`, `src/renderer/features/discover`, `src/renderer/features/gateway-settings` and `forkshin/`. Upstream has none of them.
- The modules import Feishin's internals only through `features/download/host.ts` (plus `i18n`, and
  `gateway.ts`, `gateway-url.ts`, `gateway-field.tsx` and `delete-action.tsx`, which Feishin's own forms and menus load).
  When upstream moves something, fix it there.
- These are the only changes in upstream files. Keep them this small:

| File | Change |
|---|---|
| `src/renderer/router/app-router.tsx` | `{downloadRoute}` and `{discoverRoute}` among the routes |
| `src/renderer/features/sidebar/components/sidebar-icon.tsx` | icons of the two items |
| `src/renderer/features/settings/components/general/sidebar-reorder.tsx` | the items can be hidden and moved |
| `src/renderer/features/servers/components/{add,edit}-server-form.tsx` | `<GatewayField>` with the gateway address |
| `src/renderer/features/context-menu/menus/{folder,song}-context-menu.tsx` | `<DeleteFromLibraryAction>`, visible only in the Folders view |
| `src/renderer/features/player/audio-player/{web,mpv}-player.tsx` | stop cuts the sound at once, only pause fades out |
| `src/renderer/features/player/components/audio-players.tsx` | a tap on a phone wakes the sound |
| `src/renderer/themes/use-app-theme.ts`, `src/renderer/index.html`, `web.vite.config.ts` | the bars of a phone have the color of the theme |
| `src/main/index.ts` | the packaged app starts itself once with `--js-flags=--liftoff-only`: without it the app crashes (V8Worker segfault) when the metadata editor reads tags |
| `src/main/index.ts` | on Linux the mouse's back and forward buttons are left to the page: handling `app-command` too went two steps at once |
| `src/renderer/features/albums/components/album-detail-content.tsx` | Exports its table, tags and links, so that an album outside the library has the same ones |
| `src/renderer/features/albums/components/album-detail-content.tsx` | `AlbumSongs` around the song table, so that what is missing from an album shows in its place |
| `src/renderer/features/albums/components/album-detail-header.tsx` | `<AlbumExtras>`: the rating |
| `src/renderer/features/artists/routes/album-artist-detail-route.tsx` | `<ArtistExtras>`: the most popular music of the artist, and what is not in the library |
| `src/renderer/features/settings/components/settings-content.tsx` | `<GatewayTabs>` and `<GatewayPanels>`: the Discover and Download tabs; the tabs are one scrolling row |
| `src/renderer/features/settings/components/settings-header.tsx` | the search and reset wrap on a narrow screen |
| `src/renderer/lib/react-query.ts` | no raw error popups when music-gateway is down: its pages explain it |
| `src/main/env.ts` | auto-updates always off |
| `settings.js.template`, `Dockerfile`, `src/renderer/global.d.ts` | `MUSIC_GATEWAY_URL` of the web version |

- Never change the version or migrations in `settings.store.ts`: upstream's next migration would
  then be skipped. `register-sidebar-item.ts` adds the sidebar items at startup instead.
- Never add texts to `src/i18n/locales`; they are in `locales.ts` of each module.
- All texts are in English, whatever the language of the app. What a provider is called and how it works comes from the
  gateway (`providerInfo` in `/api/status`); do not name providers in the code.
- Discover knows no music service either. Sections, their titles, sources and the fields of their settings come from the
  gateway, and the app draws them by type. A new service needs a change only there.
- The auto-updater stays off, because it downloads the original Feishin over this app.
- `electron-builder.yml` here gives the app its own name, id and settings folder, so it can be
  installed next to the original.

## Install

`forkshin/package.sh --linux AppImage`, then `forkshin/install.sh`. It installs to
`~/Applications/forkshin`, adds the menu entry (named Feishin) and the `forkshin` command, and needs no root. Run both
again after `forkshin/sync.sh` to update; settings stay.

## Settings

Kept in `~/.config/Forkshin`, separate from Feishin's `~/.config/feishin`. To start with the servers
and settings from Feishin, close both apps and run `forkshin/import-settings.sh`.

## Discover

Music that is not in the library: similar artists, albums, new releases and playlists, with what the gateway knows about
them. A song from the library plays in full, any other as a short sample, outside the play queue.
What is in the library opens on Feishin's own pages, which also show the most popular music of an artist, what is missing in
the library (with a search and a filter by type) and ratings of albums. Anything else has a page that looks the same.

## Settings of both pages

In Feishin's settings, in the tabs Discover and Download; the gear on each page leads there. Which services are used and
in what order, their accounts and addresses, and what is on the page. The gateway says what there is and keeps it, so it is the same
on every device. Changes are saved at once.

## Gateway address

An optional field in the forms for adding and editing a Navidrome server, also in the
settings, tab Download. Saved per server. When empty, it follows the server address
(`navidrome.example.com` becomes `music-gateway.example.com`, others get port 8090), or
`VITE_MUSIC_GATEWAY_URL` from the build. In the Docker image, `MUSIC_GATEWAY_URL` sets it at start, for the server in
`SERVER_URL` (or for any server when that is empty).
