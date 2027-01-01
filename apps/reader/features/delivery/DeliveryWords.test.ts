import { describe, expect, it } from "@jest/globals";

import { deliveryDayOptions, deliveryTimeShortcuts, footLine, shortcutLabel } from "./DeliveryWords";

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

  it("name the day of the next paper when it doesn't come every day (spec 021, step 3)", () => {
    const clock = { ...at("07:15"), days: [1, 5] as const };
    const line = (shown: string | null, day: number) => footLine(clock, shown, Date.UTC(2026, 11, day, 6, 0));
    expect(line("2026-12-14", 16)).toBe("Your next paper arrives on Friday at 07:15.");
    expect(line("2026-12-14", 17)).toBe("Your next paper arrives tomorrow at 07:15.");
    expect(line("2026-12-14", 18)).toBe("Your next paper arrives today at 07:15.");
    expect(line("2026-12-14", 19)).toBe("Your next paper is due now.");
    expect(line(null, 18)).toBe("Your paper arrives at 07:15 on the days you chose.");
  });

  it("name the days in short, and whole for VoiceOver", () => {
    expect(deliveryDayOptions.map(({ label }) => label).join(" ")).toBe("Mon Tue Wed Thu Fri Sat Sun");
    expect(deliveryDayOptions.at(-1)).toEqual({ id: "0", label: "Sun", spoken: "Sunday" });
  });

  it("offer five common times in a fixed order, each named for VoiceOver", () => {
    expect(deliveryTimeShortcuts).toEqual(["05:30", "06:30", "07:30", "08:30", "18:00"]);
    expect(shortcutLabel("07:30")).toBe("Set 07:30");
  });
});
