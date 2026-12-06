#!/bin/sh
# PostToolUse hook: format and lint-fix the file Claude just wrote. Problems ESLint can't fix go back to Claude.
set -eu

file=$(jq -r '.tool_input.file_path // empty')
root=$CLAUDE_PROJECT_DIR

case "$file" in
  "$root"/spikes/* | "$root"/docs/* | */node_modules/*) exit 0 ;;
  "$root"/*.ts | "$root"/*.tsx | "$root"/*.js | "$root"/*.mjs) ;;
  *) exit 0 ;;
esac

if command -v fnm >/dev/null 2>&1; then
  eval "$(fnm env)"
fi

cd "$root"
pnpm exec prettier --write --log-level warn "$file"

# ESLint runs from the package that owns the file, where its eslint.config.js is.
dir=$(dirname "$file")
while [ "$dir" != "$root" ] && [ ! -f "$dir/eslint.config.js" ]; do
  dir=$(dirname "$dir")
done
if [ ! -f "$dir/eslint.config.js" ]; then
  exit 0
fi

cd "$dir"
if ! pnpm exec eslint --fix "$file" >&2; then
  echo "ESLint found problems in $file that it could not fix." >&2
  exit 2
fi
