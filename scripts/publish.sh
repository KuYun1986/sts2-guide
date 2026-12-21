#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
test "$(git branch --show-current)" = main
if [[ -n "$(git status --porcelain)" ]]; then
  echo '請先提交並測試工作目錄中的變更。' >&2
  exit 1
fi
test "$(git rev-parse HEAD)" = "$(git ls-remote origin refs/heads/main | cut -f1)"
parents=()
if git ls-remote --exit-code origin refs/heads/gh-pages > /dev/null; then
  git fetch origin gh-pages
  parents=(-p "$(git rev-parse FETCH_HEAD)")
fi
release=$(git commit-tree HEAD:site "${parents[@]}" -m "Publish $(git rev-parse --short HEAD)")
git push origin "$release:refs/heads/gh-pages"
