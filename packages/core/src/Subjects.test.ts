import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseOwnPaper, ownPaperVersion } from "./OwnPaper.ts";
import { sourceNames } from "./SourceNames.ts";
import { paperOfSubjects, subjects, subjectsAtFirst } from "./Subjects.ts";

describe("the subjects a new reader can pick", () => {
  it("each have sources we offer, and no source feeds two of them", () => {
    const sourceIds = subjects.flatMap((subject) => subject.sourceIds);
    assert.deepEqual(
      sourceIds.filter((id) => !(id in sourceNames)),
      [],
    );
    assert.equal(new Set(sourceIds).size, sourceIds.length);
    assert.ok(subjects.every((subject) => subject.sourceIds.length > 0));
  });

  it("have some ticked at first, so that one tap is enough", () => {
    assert.ok(subjectsAtFirst.length > 0);
    assert.ok(subjectsAtFirst.every((id) => subjects.some((subject) => subject.id === id)));
  });
});

describe("the paper made of them", () => {
  it("has a Section for each, in the order of the list and not of the taps, and the phone can keep it", () => {
    const own = paperOfSubjects(["arts", "world"]);
    assert.equal(own.paper.name, "Slowpaper");
    assert.deepEqual(
      own.paper.sections.map((section) => section.name),
      ["World", "Arts"],
    );
    assert.deepEqual(new Set(own.paper.sources.map((source) => source.sectionId)), new Set(["world", "arts"]));
    assert.deepEqual(parseOwnPaper({ version: ownPaperVersion, ...own }), { ok: true, own });
  });

  it("is never one without a subject", () => {
    assert.throws(() => paperOfSubjects([]), /at least one subject/);
    assert.throws(() => paperOfSubjects(["gossip"]), /at least one subject/);
  });
});
