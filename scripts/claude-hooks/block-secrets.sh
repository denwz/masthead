#!/bin/sh
# PreToolUse hook: stops Claude from writing a .env file, or a key, token or database password into any file or
# command. Exit code 2 blocks the call. The message never repeats what was found.
set -u

refuse() {
  echo "$1 Secrets belong in the platform's secret store (docs/SECURITY.md)." >&2
  exit 2
}

input=$(cat)
file=$(printf '%s' "$input" | jq -r '.tool_input | .file_path // .notebook_path // empty') ||
  refuse "The secrets hook could not read this call, so it is blocked."
# Only what is being written: an edit that takes a secret out must stay possible.
written=$(printf '%s' "$input" | jq -r '.tool_input | [.content, .new_string, .new_source, .command] | map(strings) | join("\n")') ||
  refuse "The secrets hook could not read this call, so it is blocked."

case "${file##*/}" in
  .env.example) ;;
  .env | .env.*) refuse "Claude does not write .env files." ;;
esac

keys='-----BEGIN [A-Z ]*PRIVATE KEY'
keys="$keys|sk-ant-[A-Za-z0-9_-]{20}"
keys="$keys|(gh[opsur]_|github_pat_)[A-Za-z0-9_]{20}"
keys="$keys|sb_secret_[A-Za-z0-9_-]{16}"
keys="$keys|eyJ[A-Za-z0-9_-]{16,}\.eyJ[A-Za-z0-9_-]{16,}"
keys="$keys|AKIA[0-9A-Z]{16}"

if printf '%s' "$written" | grep -qE -e "$keys"; then
  refuse "This looks like it contains a key or token."
fi

# A database address with a password in it, unless the database is on this machine or the password is a placeholder.
if printf '%s' "$written" | grep -oE 'postgres(ql)?://[^:@/[:space:]]+:[^@[:space:]]+@[^:/[:space:]]+' |
  grep -vE '@(localhost|127\.0\.0\.1)$' | grep -qvE ':[[<$]'; then
  refuse "This looks like a database address with its password."
fi
