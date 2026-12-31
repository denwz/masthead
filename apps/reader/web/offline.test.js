const { mkdirSync, mkdtempSync, readFileSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");

const { describe, expect, it } = require("@jest/globals");

const makeOffline = require("./offline");

function exportedBuild(script = "paper") {
  const folder = mkdtempSync(join(tmpdir(), "web-build-"));
  mkdirSync(join(folder, "_expo"));
  writeFileSync(join(folder, "index.html"), "<html><body><div></div></body></html>");
  writeFileSync(join(folder, "metadata.json"), "{}");
  writeFileSync(join(folder, "_expo", "[key]-1.js"), script);
  return folder;
}

function workerOf(folder) {
  return readFileSync(join(folder, "worker.js"), "utf8");
}

describe("makeOffline", () => {
  it("keeps every file the app asks for, under the address it asks for", () => {
    const folder = exportedBuild();
    expect(makeOffline(folder)).toEqual(["/_expo/[key]-1.js", "/", "/register.js"]);
    expect(workerOf(folder)).toContain('["/_expo/[key]-1.js","/","/register.js"]');
  });

  it("starts the worker from the page, once", () => {
    const folder = exportedBuild();
    makeOffline(folder);
    makeOffline(folder);
    expect(readFileSync(join(folder, "index.html"), "utf8").match(/register\.js/g)).toHaveLength(1);
  });

  it("names the kept files after what is in them, so that a newer build replaces them", () => {
    const [one, same, newer] = [exportedBuild(), exportedBuild(), exportedBuild("a newer paper")];
    [one, same, newer].forEach((folder) => makeOffline(folder));
    expect(workerOf(same)).toBe(workerOf(one));
    expect(workerOf(newer)).not.toBe(workerOf(one));
  });
});
