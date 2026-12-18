#!/usr/bin/env bash
# Builds the desktop app into dist/forkshin. Extra arguments go to electron-builder, e.g. --dir.
set -euo pipefail
cd "$(dirname "$0")/.."
pnpm run build
pnpm exec electron-builder --config forkshin/electron-builder.yml --publish never "$@"
