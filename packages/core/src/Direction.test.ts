import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { readsFromRight } from "./Direction.ts";

describe("readsFromRight", () => {
  it("goes by most of the letters", () => {
    assert.equal(readsFromRight("السردين المغربي يؤرق مصانع الإسبان"), true);
    assert.equal(readsFromRight("הנמל נפתח מחדש"), true);
    assert.equal(readsFromRight("OpenAI تطلق نموذجا جديدا للشركات"), true);
    assert.equal(readsFromRight("The word سلام means peace"), false);
    assert.equal(readsFromRight("İstanbul’da liman açıldı"), false);
    assert.equal(readsFromRight("12:30"), false);
  });
});
