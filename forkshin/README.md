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
- The module imports Feishin's internals only through `features/download/host.ts` (plus `i18n`).
  When upstream moves something, fix it there.
- These are the only changes in upstream files. Keep them this small:

| File | Change |
|---|---|
| `src/renderer/router/app-router.tsx` | `{downloadRoute}` among the routes |
| `src/renderer/features/sidebar/components/sidebar-icon.tsx` | icon of the item |
| `src/renderer/features/settings/components/general/sidebar-reorder.tsx` | item can be hidden and moved |
| `src/main/env.ts` | auto-updates always off |

- Never change the version or migrations in `settings.store.ts`: upstream's next migration would
  then be skipped. `register-sidebar-item.ts` adds the sidebar item at startup instead.
- Never add texts to `src/i18n/locales`; they are in `features/download/locales.ts`.
- The auto-updater stays off, because it downloads the original Feishin over this app.
- `electron-builder.yml` here gives the app its own name, id and settings folder, so it can be
  installed next to the original.

## Install

`forkshin/package.sh --linux AppImage`, then `forkshin/install.sh`. It installs to
`~/Applications/forkshin`, adds the menu entry and the `forkshin` command, and needs no root. Run both
again after `forkshin/sync.sh` to update; settings stay.

## Settings

Kept in `~/.config/Forkshin`, separate from Feishin's `~/.config/feishin`. To start with the servers
and settings from Feishin, close both apps and run `forkshin/import-settings.sh`.

## Gateway address

Derived from the server address (`navidrome.example.com` becomes `music-gateway.example.com`).
It can be changed on the page, or set for a build with `VITE_MUSIC_GATEWAY_URL`.
