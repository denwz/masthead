import { describe, expect, it } from "@jest/globals";

import { nameplateRoom } from "./Nameplate";
import { typeRoles } from "./TypeRoles";

/** Measured in the font file, as a share of the text size: how far "f" reaches past its own width. */
const besideF = 0.101;
/** How many times larger a wide page sets the name at most (apps/reader, wideMasthead). */
const widestScale = 2.1;

describe("nameplateRoom", () => {
  it.each(["masthead", "mastheadSmall"] as const)("holds the last f of a name set in %s, at its largest", (role) => {
    const { size, maxScale = 1, letterSpacing = 0 } = typeRoles[role];
    const largest = role === "masthead" ? widestScale : maxScale;
    expect(nameplateRoom).toBeGreaterThan((besideF * size - letterSpacing) * largest);
  });
});
