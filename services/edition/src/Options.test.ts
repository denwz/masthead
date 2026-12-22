import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { configuredStorage, parseDeliverOptions, parseEditionOptions } from "./Options.ts";
import { findStarterPaper } from "@slowpaper/core";

const now = Date.UTC(2026, 11, 14, 9, 0);

describe("parseEditionOptions", () => {
  it("builds the named Paper with a cutoff of now", () => {
    assert.deepEqual(parseEditionOptions(["--paper", "morning-brief"], now), {
      ok: true,
      options: { paper: findStarterPaper("morning-brief"), cutoff: now },
    });
  });

  it("takes the cutoff from --at", () => {
    const parsed = parseEditionOptions(["--paper", "morning-brief", "--at", "2026-12-14T06:30:00Z"], now);
    assert.equal(parsed.ok && parsed.options.cutoff, Date.UTC(2026, 11, 14, 6, 30));
  });

  it("names the known Papers when the Paper is unknown or missing", () => {
    assert.deepEqual(parseEditionOptions(["--paper", "sunday-supplement"], now), {
      ok: false,
      message:
        'Unknown Paper "sunday-supplement". Known Papers: morning-brief, world-desk, technology-ledger, culture-review.',
    });
    assert.deepEqual(parseEditionOptions([], now), {
      ok: false,
      message: "Name a Paper with --paper. Known Papers: morning-brief, world-desk, technology-ledger, culture-review.",
    });
  });

  it("refuses an --at that is not a time", () => {
    assert.deepEqual(parseEditionOptions(["--paper", "morning-brief", "--at", "teatime"], now), {
      ok: false,
      message: '--at "teatime" is not a time, such as 2026-12-14T06:30:00Z.',
    });
  });

  it("rejects an option it does not know", () => {
    assert.throws(() => parseEditionOptions(["--paper", "morning-brief", "--sponsor", "x"], now), {
      code: "ERR_PARSE_ARGS_UNKNOWN_OPTION",
    });
  });
});

describe("parseDeliverOptions", () => {
  it("runs at now, or at the time --at names", () => {
    assert.deepEqual(parseDeliverOptions([], 1_000), { ok: true, now: 1_000, fallback: false });
    assert.deepEqual(parseDeliverOptions(["--at", "2027-01-10T05:30:00Z"], 1_000), {
      ok: true,
      now: Date.UTC(2027, 0, 10, 5, 30),
      fallback: false,
    });
  });

  it("marks the fallback run", () => {
    assert.deepEqual(parseDeliverOptions(["--fallback"], 1_000), { ok: true, now: 1_000, fallback: true });
  });

  it("refuses an --at that is not a time", () => {
    const parsed = parseDeliverOptions(["--at", "dawn"], 0);
    assert.equal(parsed.ok, false);
    assert.match(parsed.ok ? "" : parsed.message, /"dawn" is not a time/);
  });
});

describe("configuredStorage", () => {
  const supabase = {
    SUPABASE_URL: "https://abcd.supabase.co",
    EDITION_BUCKET: "editions",
    SUPABASE_SERVICE_ROLE_KEY: "service-key",
  };

  it("uses the local folder when no Supabase variable is set", () => {
    const configured = configuredStorage({}, "/editions");
    assert.ok(configured.ok);
    assert.equal(configured.storage.description, "the folder /editions");
  });

  it("uses the bucket when every Supabase variable is set", () => {
    const configured = configuredStorage(supabase, "/editions");
    assert.ok(configured.ok);
    assert.equal(configured.storage.description, "the Supabase bucket editions");
  });

  it("names the variables missing when only some are set", () => {
    const configured = configuredStorage({ SUPABASE_URL: supabase.SUPABASE_URL }, "/editions");
    assert.deepEqual(configured, {
      ok: false,
      message: "Supabase storage needs EDITION_BUCKET, SUPABASE_SERVICE_ROLE_KEY as well.",
    });
  });
});
