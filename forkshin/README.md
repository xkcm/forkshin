# Forkshin

Feishin with a Download page. The page talks to `music-gateway`, a separate project.
Like Feishin, it is licensed under GPL-3.0: anyone who gets the app must be able to get this source.

## Updating Feishin

    forkshin/sync.sh            # newest stable release; or: forkshin/sync.sh v1.18.0
    forkshin/package.sh         # builds the app into dist/forkshin

`sync.sh` merges the release on a separate branch, then runs `check.sh`: types, lint, both
builds, the hooks below, and a click-through of the Download page in the real app. The
`forkshin` branch moves only when all of it passes, so a bad update never replaces a working one.

## Rules that keep updates easy

- Own code lives in `src/renderer/features/download` and `forkshin/`. Upstream has neither.
- The module imports Feishin's internals only through `features/download/host.ts` (plus `i18n`, and
  `gateway.ts`, `gateway-url.ts`, `gateway-field.tsx` and `delete-action.tsx`, which Feishin's own forms and menus load).
  When upstream moves something, fix it there.
- These are the only changes in upstream files. Keep them this small:

| File | Change |
|---|---|
| `src/renderer/router/app-router.tsx` | `{downloadRoute}` among the routes |
| `src/renderer/features/sidebar/components/sidebar-icon.tsx` | icon of the item |
| `src/renderer/features/settings/components/general/sidebar-reorder.tsx` | item can be hidden and moved |
| `src/renderer/features/servers/components/{add,edit}-server-form.tsx` | `<GatewayField>` with the gateway address |
| `src/renderer/features/context-menu/menus/{folder,song}-context-menu.tsx` | `<DeleteFromLibraryAction>`, visible only in the Folders view |
| `src/renderer/features/player/audio-player/{web,mpv}-player.tsx` | stop cuts the sound at once, only pause fades out |
| `src/renderer/features/player/components/audio-players.tsx` | a tap on a phone wakes the sound |
| `src/renderer/themes/use-app-theme.ts`, `src/renderer/index.html`, `web.vite.config.ts` | the bars of a phone have the color of the theme |
| `src/main/env.ts` | auto-updates always off |
| `settings.js.template`, `Dockerfile`, `src/renderer/global.d.ts` | `MUSIC_GATEWAY_URL` of the web version |

- Never change the version or migrations in `settings.store.ts`: upstream's next migration would
  then be skipped. `register-sidebar-item.ts` adds the sidebar item at startup instead.
- Never add texts to `src/i18n/locales`; they are in `features/download/locales.ts`.
- All texts are in English, whatever the language of the app. What a provider is called and how it works comes from the
  gateway (`providerInfo` in `/api/status`); do not name providers in the code.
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

## Gateway address

An optional field in the forms for adding and editing a Navidrome server, also behind the gear on
the Download page. Saved per server. When empty, it follows the server address
(`navidrome.example.com` becomes `music-gateway.example.com`, others get port 8090), or
`VITE_MUSIC_GATEWAY_URL` from the build. In the Docker image, `MUSIC_GATEWAY_URL` sets it at start, for the server in
`SERVER_URL` (or for any server when that is empty).
