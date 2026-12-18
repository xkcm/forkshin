#!/usr/bin/env bash
# Updates the fork to an upstream release: forkshin/sync.sh [tag], default the newest stable.
# The forkshin branch moves only after forkshin/check.sh has passed.
set -euo pipefail
cd "$(dirname "$0")/.."

[ -z "$(git status --porcelain)" ] || { echo 'Commit or stash your changes first.'; exit 1; }
[ "$(git branch --show-current)" = forkshin ] || { echo 'Switch to the forkshin branch first.'; exit 1; }
git config rerere.enabled true # remembers how conflicts were resolved

git fetch --quiet upstream --tags
tag=${1:-$(git tag --list 'v*' --sort=-v:refname | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | head -n 1)}
if git merge-base --is-ancestor "$tag" HEAD; then echo "Already contains $tag."; exit 0; fi

branch="sync/$tag"
if git show-ref --quiet "refs/heads/$branch"; then
    echo "Branch $branch is left from an earlier try. Finish it or delete it first."; exit 1
fi
finish="  forkshin/check.sh && git switch forkshin && git merge --ff-only $branch && git branch -d $branch"

echo "Merging $tag on $branch"
git switch --quiet -c "$branch"
if ! git merge --no-ff -m "chore(release): merge upstream $tag" "$tag"; then
    printf '\nConflicts. The forkshin branch is untouched. Resolve them, commit, then run:\n  pnpm install --frozen-lockfile\n%s\nGive up: git merge --abort && git switch forkshin && git branch -D %s\n' "$finish" "$branch"
    exit 1
fi
if ! { pnpm install --frozen-lockfile && forkshin/check.sh; }; then
    printf '\nThe checks failed. The forkshin branch is untouched. Most likely src/renderer/features/download/host.ts\nneeds a fix. Commit it on %s, then run:\n%s\n' "$branch" "$finish"
    exit 1
fi
git switch --quiet forkshin
git merge --quiet --ff-only "$branch"
git branch --quiet -d "$branch"
echo "Updated to $tag. Build the app with: forkshin/package.sh"
