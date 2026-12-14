import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { bundlePaths, parseEditionOptions } from "./Options.ts";
import { mastheadDaily } from "./Paper.ts";

const now = Date.UTC(2026, 11, 14, 9, 0);

describe("parseEditionOptions", () => {
  it("builds the named Paper with a cutoff of now", () => {
    assert.deepEqual(parseEditionOptions(["--paper", "masthead-daily"], now), {
      ok: true,
      options: { paper: mastheadDaily, cutoff: now },
    });
  });

  it("takes the cutoff from --at", () => {
    const parsed = parseEditionOptions(["--paper", "masthead-daily", "--at", "2026-12-14T06:30:00Z"], now);
    assert.equal(parsed.ok && parsed.options.cutoff, Date.UTC(2026, 11, 14, 6, 30));
  });

  it("names the known Papers when the Paper is unknown or missing", () => {
    assert.deepEqual(parseEditionOptions(["--paper", "sunday-supplement"], now), {
      ok: false,
      message: 'Unknown Paper "sunday-supplement". Known Papers: masthead-daily.',
    });
    assert.deepEqual(parseEditionOptions([], now), {
      ok: false,
      message: "Name a Paper with --paper. Known Papers: masthead-daily.",
    });
  });

  it("refuses an --at that is not a time", () => {
    assert.deepEqual(parseEditionOptions(["--paper", "masthead-daily", "--at", "teatime"], now), {
      ok: false,
      message: '--at "teatime" is not a time, such as 2026-12-14T06:30:00Z.',
    });
  });

  it("rejects an option it does not know", () => {
    assert.throws(() => parseEditionOptions(["--paper", "masthead-daily", "--sponsor", "x"], now), {
      code: "ERR_PARSE_ARGS_UNKNOWN_OPTION",
    });
  });
});

describe("bundlePaths", () => {
  it("keeps one file per Paper and date, and the latest", () => {
    assert.deepEqual(bundlePaths("masthead-daily", "2026-12-14", "/editions"), {
      dated: "/editions/masthead-daily-2026-12-14.json",
      latest: "/editions/latest.json",
    });
  });
});
