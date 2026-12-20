import { describe, expect, it } from "@jest/globals";

import { deliveryTimeShortcuts, footLine, shortcutLabel } from "./DeliveryWords";

const at = (deliveryTime: string) => ({ deliveryTime, timezone: "Europe/London" });

describe("the delivery time's words", () => {
  it("say a change starts tomorrow once today's paper is on screen, which stays", () => {
    expect(footLine(at("07:15"), "2026-12-21", Date.UTC(2026, 11, 21, 9, 0))).toBe(
      "From tomorrow, your paper arrives at 07:15. Today’s stays as it is.",
    );
  });

  it("say it starts today while yesterday's is on screen", () => {
    expect(footLine(at("07:15"), "2026-12-20", Date.UTC(2026, 11, 21, 6, 0))).toBe(
      "From today, your paper arrives at 07:15.",
    );
  });

  it("say only the time when no Edition is on screen", () => {
    expect(footLine(at("18:00"), null, 0)).toBe("Your paper arrives at 18:00 every day.");
  });

  it("offer five common times in a fixed order, each named for VoiceOver", () => {
    expect(deliveryTimeShortcuts).toEqual(["05:30", "06:30", "07:30", "08:30", "18:00"]);
    expect(shortcutLabel("07:30")).toBe("Set 07:30");
  });
});
