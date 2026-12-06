#!/bin/sh
# Stop hook: typecheck the workspace before Claude ends a turn. Type errors go back to Claude to fix,
# once: if Claude is already continuing because of this hook, report without blocking again.
set -u

already_continuing=$(jq -r '.stop_hook_active // false')

if command -v fnm >/dev/null 2>&1; then
  eval "$(fnm env)"
fi

cd "$CLAUDE_PROJECT_DIR"
if output=$(pnpm -s turbo run typecheck --output-logs=errors-only 2>&1); then
  exit 0
fi

echo "Typecheck failed:" >&2
echo "$output" >&2
if [ "$already_continuing" = "true" ]; then
  exit 0
fi
exit 2
