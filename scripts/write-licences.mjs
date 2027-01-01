// Writes the licences of everything the iOS app ships to apps/reader/assets/licences.txt (docs/specs/012-launch-essentials.md, item 2).
// Run it after a dependency changes: node scripts/write-licences.mjs
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const appDir = path.join(repoRoot, "apps", "reader");
const licencesFile = path.join(appDir, "assets", "licences.txt");

/** Native code that CocoaPods brings and npm doesn't: React Native's third-party-podspecs, and ExpoImage.podspec. */
const pods = {
  "Boost C++ Libraries": "boostorg/boost/boost-1.84.0/LICENSE_1_0.txt",
  dav1d: "videolan/dav1d/1.2.1/COPYING",
  "double-conversion": "google/double-conversion/v1.1.6/COPYING",
  fast_float: "fastfloat/fast_float/v8.0.0/LICENSE-MIT",
  fmt: "fmtlib/fmt/12.1.0/LICENSE",
  Folly: "facebook/folly/v2024.11.18.00/LICENSE",
  glog: "google/glog/v0.3.5/COPYING",
  Hermes: "facebook/hermes/main/LICENSE",
  libavif: "AOMediaCodec/libavif/v0.11.1/LICENSE",
  libwebp: "webmproject/libwebp/v1.3.2/COPYING",
  SDWebImage: "SDWebImage/SDWebImage/5.21.0/LICENSE",
  SDWebImageAVIFCoder: "SDWebImage/SDWebImageAVIFCoder/0.11.0/LICENSE",
  SDWebImageSVGCoder: "SDWebImage/SDWebImageSVGCoder/1.7.0/LICENSE",
  SDWebImageWebPCoder: "SDWebImage/SDWebImageWebPCoder/0.14.6/LICENSE",
  SocketRocket: "facebookincubator/SocketRocket/0.7.1/LICENSE",
};

/** Code that a package carries a copy of under someone else's copyright, which its own licence file leaves out. */
const copiedCode = {
  // expo-router/build/react-navigation
  "React Navigation": "react-navigation/react-navigation/main/packages/native/LICENSE",
  // react-native: AbortController
  "abort-controller": "mysticatea/abort-controller/v3.0.0/LICENSE",
  // react-native: Animated's bezier
  "bezier-easing": "gre/bezier-easing/master/LICENSE",
  // @expo/metro-runtime: Location
  Deno: "denoland/deno/main/LICENSE.md",
  // @mozilla/readability: JSDOMParser.js, unchanged. The licence asks to say where its source is.
  "JSDOMParser (github.com/mozilla/readability)": "mozilla/geckodriver/release/LICENSE",
  // expo-file-system: path, and @react-native/js-polyfills: console
  "Node.js": "nodejs/readable-stream/v4.5.2/LICENSE",
  // expo: streams
  "web-streams-polyfill": "MattiasBuelens/web-streams-polyfill/v4.0.0/LICENSE",
};

/** Packages published without their licence file, and the package from the same project that carries it. */
const licenceKeptIn = [
  [/^@react-native\//, "react-native"],
  [/^expo-router$/, "expo"],
];

/** Published with "MIT" in its package.json and no licence file anywhere. */
const licenceWritten = { "standard-navigation": ["react-native-screens", "Copyright (c) Satyajit Sahoo"] };

function runInApp(...args) {
  return execFileSync("pnpm", ["exec", ...args], { cwd: appDir, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

function packageFolder(file) {
  const [, folder] = /^(.*node_modules\/(?:@[^/]+\/)?[^/]+)/.exec(file) ?? [];
  return folder;
}

/** The packages whose code is in the JavaScript bundle, from its source map. */
function bundledFolders() {
  const output = mkdtempSync(path.join(tmpdir(), "licences-"));
  try {
    runInApp("expo", "export", "--platform", "ios", "--source-maps", "--output-dir", output);
    const maps = readdirSync(output, { recursive: true }).filter((file) => file.endsWith(".map"));
    const sources = maps.flatMap((file) => JSON.parse(readFileSync(path.join(output, file), "utf8")).sources);
    const folders = sources.map(packageFolder).filter((folder) => folder !== undefined);
    return folders.map((folder) => path.join(repoRoot, folder));
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
}

/** The packages whose native code is linked into the app. */
function linkedFolders() {
  const expo = JSON.parse(runInApp("expo-modules-autolinking", "resolve", "-p", "ios", "--json"));
  const community = JSON.parse(runInApp("expo-modules-autolinking", "react-native-config", "-p", "ios", "--json"));
  return [
    ...expo.modules.flatMap((module) => module.pods.map((pod) => packageFolder(pod.podspecDir))),
    ...Object.values(community.dependencies).map((dependency) => dependency.root),
  ].filter((folder) => folder !== undefined);
}

function licenceIn(folder) {
  const files = readdirSync(folder).filter((file) => /^licen[cs]e(\.md|\.txt)?$|^LICENSE_FONT$/i.test(file));
  return files.length === 0 ? null : files.map((file) => readFileSync(path.join(folder, file), "utf8")).join("\n\n");
}

/** One line for each paragraph, so the text wraps to the phone. Rows of dashes only divided the plain text. */
function unwrapped(text) {
  const paragraphs = text.replace(/\r/g, "").split(/\n\s*\n|\n\s*[-=*_]{4,}\s*(?=\n|$)/);
  return paragraphs
    .map((paragraph) =>
      paragraph
        .split("\n")
        .map((line) => line.trim().replace(/\s+/g, " "))
        .filter((line) => line !== "" && !/^[-=*_]{4,}$/.test(line))
        .reduce((lines, line) => {
          const before = lines.at(-1);
          const startsItsOwn = /^([*\-•]|\(?[a-z0-9]{1,2}[.)])\s|^copyright/i.test(line);
          return before === undefined || startsItsOwn || before.length < 45
            ? [...lines, line]
            : [...lines.slice(0, -1), `${before} ${line}`];
        }, [])
        .join("\n"),
    )
    .filter((paragraph) => paragraph !== "")
    .join("\n\n");
}

const folders = new Map();
for (const folder of [...bundledFolders(), ...linkedFolders()]) {
  const { name } = JSON.parse(readFileSync(path.join(folder, "package.json"), "utf8"));
  folders.set(name, folder);
}

const texts = new Map();
for (const [name, folder] of folders) {
  const written = licenceWritten[name];
  const keptIn = written?.[0] ?? licenceKeptIn.find(([pattern]) => pattern.test(name))?.[1];
  const text = licenceIn(folder) ?? (keptIn === undefined ? null : licenceIn(folders.get(keptIn)));
  if (text === null) {
    throw new Error(`${name} has no licence file: add it to licenceKeptIn or licenceWritten.`);
  }
  texts.set(name, written === undefined ? text : text.replace(/^Copyright .*$/m, written[1]));
}
for (const [name, file] of Object.entries({ ...pods, ...copiedCode })) {
  const response = await fetch(`https://raw.githubusercontent.com/${file}`);
  if (!response.ok) {
    throw new Error(`The licence of ${name} answered ${response.status}: ${file}`);
  }
  texts.set(name, await response.text());
}

const namesByText = new Map();
for (const name of [...texts.keys()].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }))) {
  const text = unwrapped(texts.get(name));
  if (/^# /m.test(text)) {
    throw new Error(`The licence of ${name} has a line that starts with "# ", which marks the next licence.`);
  }
  namesByText.set(text, [...(namesByText.get(text) ?? []), name]);
}
const licences = [...namesByText].map(([text, names]) => `# ${names.join(", ")}\n\n${text}\n`);
writeFileSync(licencesFile, licences.join("\n"));
console.log(
  `${texts.size} packages under ${licences.length} licence texts in ${path.relative(repoRoot, licencesFile)}.`,
);
