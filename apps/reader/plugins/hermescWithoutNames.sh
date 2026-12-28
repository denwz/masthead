#!/bin/bash
# Hermes' compiler with one switch added: function names stay out of the app, where they take about 0.4 MiB.
# Xcode's release builds (withoutFunctionNames.js) and `pnpm budget` run this in its place.
set -euo pipefail

plugins="$(dirname "$(realpath "$0")")"
hermesc="$("${NODE_BINARY:-node}" -p '
  const path = require("node:path");
  const packageDir = (name, from) => path.dirname(require.resolve(`${name}/package.json`, { paths: [from] }));
  const compiler = process.platform === "darwin" ? "osx-bin" : "linux64-bin";
  path.join(packageDir("hermes-compiler", packageDir("react-native", process.argv[1])), "hermesc", compiler, "hermesc");
' "$plugins")"

exec "$hermesc" -fstrip-function-names "$@"
