#!/usr/bin/env bash
# Ticker build check: frontend (TypeScript build, tests) and Rust (clippy, tests).
# Prints only failures, or "BUILD OK".
set -uo pipefail

root="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$root"

log="$(mktemp)"
trap 'rm -f "$log"' EXIT
failed=0

run() { # run <dir> <command...>
  local dir="$1"; shift
  if ! (cd "$dir" && "$@") >"$log" 2>&1; then
    echo "FAIL [$dir] $*"
    tail -n 40 "$log"
    echo
    failed=1
  fi
}

if [[ -f package.json ]]; then
  run . npm run build
  if node -e "process.exit(require('./package.json').scripts?.test ? 0 : 1)" 2>/dev/null; then
    CI=1 run . npm test
  fi
fi

if [[ -f src-tauri/Cargo.toml ]]; then
  run src-tauri cargo clippy --all-targets -- -D warnings
  run src-tauri cargo test
fi

if [[ $failed -eq 0 ]]; then
  echo "BUILD OK"
else
  exit 1
fi
