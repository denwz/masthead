import { describe, expect, it, jest } from "@jest/globals";
import type { DeliveryClock } from "@slowpaper/core";

import { type MorningNotification, morningNotificationFrom } from "./MorningNotification";
import type { NotificationPermission, PhoneNotifications } from "./PhoneNotifications";

const at0630 = [23, 24, 25, 26, 27, 28, 29].map((day) => `2026-12-${day}T06:30`);

/** A phone whose clock, permission and disk a test sets, and which records what is scheduled on it. */
class TestPhone {
  now = Date.UTC(2026, 11, 22, 8, 0);
  clock: DeliveryClock = { deliveryTime: "06:30", timezone: "Europe/London" };
  shownDate: string | null = "2026-12-22";
  isOpen = true;
  permission: NotificationPermission = "notAsked";
  answer: NotificationPermission = "allowed";
  disk: string | null = null;
  scheduled: string[] = [];
  /** In Notification Center now. */
  delivered = 0;
  /** Ever. */
  came = 0;
  asked = 0;
  failing: Error | null = null;
  log = jest.fn();

  notifications: PhoneNotifications = {
    permission: async () => this.permission,
    askPermission: async () => {
      this.asked += 1;
      this.permission = this.permission === "notAsked" ? this.answer : this.permission;
      return this.permission;
    },
    schedule: async (arrival) => {
      if (this.failing !== null) {
        throw this.failing;
      }
      this.scheduled.push(arrival);
    },
    scheduledDates: async () => this.scheduled.map((arrival) => arrival.slice(0, 10)),
    cancelScheduled: async () => {
      this.scheduled = [];
    },
    clearDelivered: async () => {
      this.delivered = 0;
    },
    clearOlder: async () => {
      this.delivered = Math.min(this.delivered, 1);
    },
    onTap: () => () => undefined,
  };

  /** Starts the app: what it kept on the disk is all it knows. */
  launch(): MorningNotification {
    return morningNotificationFrom({
      phone: this.notifications,
      file: {
        readSync: () => this.disk,
        write: async (text) => {
          this.disk = text;
        },
      },
      now: () => this.now,
      clock: () => this.clock,
      shownDate: () => this.shownDate,
      isOpen: () => this.isOpen,
      log: this.log,
    });
  }

  /** Starts the app and shows the Edition. */
  async open(): Promise<MorningNotification> {
    const notification = this.launch();
    await notification.editionSettled();
    return notification;
  }

  /** What iOS delivers up to an instant, in London, leaving the rest scheduled. */
  passTo(instant: number): void {
    this.now = instant;
    const wall = new Date(instant).toISOString().slice(0, 16);
    const come = this.scheduled.filter((arrival) => arrival <= wall).length;
    this.delivered += come;
    this.came += come;
    this.scheduled = this.scheduled.filter((arrival) => arrival > wall);
  }
}

function december(day: number, hour: number, minute = 0): number {
  return Date.UTC(2026, 11, day, hour, minute);
}

describe("the morning notification", () => {
  it("is off until the reader asks: nothing is asked or scheduled", async () => {
    const phone = new TestPhone();
    const notification = await phone.open();
    expect(notification.current()).toBe("off");
    expect(phone.asked).toBe(0);
    expect(phone.scheduled).toEqual([]);
    expect(phone.disk).toBeNull();
  });

  it("asks when turned on, then sets a week, and both survive a restart", async () => {
    const phone = new TestPhone();
    const notification = await phone.open();
    const listener = jest.fn();
    notification.subscribe(listener);
    await notification.turn(true);
    expect(phone.asked).toBe(1);
    expect(notification.current()).toBe("on");
    expect(listener).toHaveBeenCalled();
    expect(phone.scheduled).toEqual(at0630);

    const restarted = await phone.open();
    expect(restarted.current()).toBe("on");
    expect(phone.scheduled).toEqual(at0630);
    expect(phone.asked).toBe(1);
  });

  it("stays off while iOS is asking", async () => {
    const phone = new TestPhone();
    const notification = await phone.open();
    const turned = notification.turn(true);
    expect(notification.current()).toBe("off");
    await turned;
    expect(notification.current()).toBe("on");
  });

  it("shows the refusal and sets nothing, then turns on by itself once Settings allows it", async () => {
    const phone = new TestPhone();
    phone.answer = "refused";
    const notification = await phone.open();
    await notification.turn(true);
    expect(notification.current()).toBe("refused");
    expect(phone.scheduled).toEqual([]);

    phone.permission = "allowed";
    await notification.refresh();
    expect(notification.current()).toBe("on");
    expect(phone.scheduled).toEqual(at0630);
  });

  it("shows the refusal when notifications are turned off in Settings later", async () => {
    const phone = new TestPhone();
    await (await phone.open()).turn(true);
    phone.permission = "refused";
    const notification = phone.launch();
    expect(notification.current()).toBe("on");
    await notification.editionSettled();
    expect(notification.current()).toBe("refused");
    expect(phone.scheduled).toEqual([]);
  });

  it("does not ask again on a new phone restored from a backup until the reader turns it on", async () => {
    const phone = new TestPhone();
    phone.disk = '{"on":true,"told":null,"week":[]}';
    const notification = await phone.open();
    expect(phone.asked).toBe(0);
    expect(notification.current()).toBe("off");
    await notification.turn(true);
    expect(notification.current()).toBe("on");
  });

  it("sets nothing once turned off", async () => {
    const phone = new TestPhone();
    const notification = await phone.open();
    await notification.turn(true);
    await notification.turn(false);
    expect(notification.current()).toBe("off");
    expect(phone.scheduled).toEqual([]);
    expect((await phone.open()).current()).toBe("off");
  });

  it("starts today when the reader still has yesterday's paper before the delivery", async () => {
    const phone = new TestPhone();
    phone.shownDate = "2026-12-21";
    phone.now = december(22, 5);
    await (await phone.open()).turn(true);
    expect(phone.scheduled[0]).toBe("2026-12-22T06:30");
    expect(phone.scheduled).toHaveLength(7);
  });

  it("moves the week to a new time from tomorrow when today's paper is here", async () => {
    const phone = new TestPhone();
    const notification = await phone.open();
    await notification.turn(true);
    phone.now = december(22, 10);
    phone.clock = { ...phone.clock, deliveryTime: "18:00" };
    await notification.refresh();
    expect(phone.scheduled).toHaveLength(7);
    expect(phone.scheduled[0]).toBe("2026-12-23T18:00");
    expect(phone.scheduled.every((arrival) => arrival.endsWith("T18:00"))).toBe(true);
  });

  it("never speaks twice on one day: after a late paper, a later time starts tomorrow", async () => {
    const phone = new TestPhone();
    await (await phone.open()).turn(true);
    phone.passTo(december(23, 7));
    const notification = await phone.open();
    phone.clock = { ...phone.clock, deliveryTime: "18:00" };
    await notification.refresh();
    expect(phone.scheduled[0]).toBe("2026-12-24T18:00");

    await notification.turn(false);
    await notification.turn(true);
    expect(phone.scheduled[0]).toBe("2026-12-24T18:00");
  });

  it("never speaks twice for one date after flying west", async () => {
    const phone = new TestPhone();
    phone.clock = { deliveryTime: "06:30", timezone: "Australia/Sydney" };
    await (await phone.open()).turn(true);
    expect(phone.scheduled[0]).toBe("2026-12-23T06:30");
    // It comes in Sydney; the reader opens the app at 06:05 on the same date in Los Angeles.
    phone.scheduled.shift();
    phone.clock = { deliveryTime: "06:30", timezone: "America/Los_Angeles" };
    phone.now = december(23, 14, 5);
    await phone.open();
    expect(phone.scheduled[0]).toBe("2026-12-24T06:30");
  });

  it("recovers when the phone's clock was wrong for a while", async () => {
    const phone = new TestPhone();
    await (await phone.open()).turn(true);
    phone.passTo(december(28, 8));
    await phone.open();
    phone.now = december(22, 9);
    await phone.open();
    expect(phone.scheduled).toEqual(at0630);
  });

  it("follows the last of two quick turns", async () => {
    const phone = new TestPhone();
    const notification = await phone.open();
    await Promise.all([notification.turn(true), notification.turn(false)]);
    expect(notification.current()).toBe("off");
    expect(phone.scheduled).toEqual([]);
  });

  it("does not hold up a background download while the phone's question goes unanswered", async () => {
    const phone = new TestPhone();
    const notification = await phone.open();
    phone.notifications.askPermission = () => new Promise(() => undefined);
    notification.turn(true);
    await notification.downloaded("2026-12-23");
    expect(notification.current()).toBe("off");
  });

  it("goes back to off when the question itself fails", async () => {
    const phone = new TestPhone();
    const notification = await phone.open();
    phone.notifications.askPermission = async () => {
      throw new Error("no answer");
    };
    await notification.turn(true);
    expect(notification.current()).toBe("failed");
  });

  it("holds one a day through any order of opening, moving the time and switching", async () => {
    const phone = new TestPhone();
    const notification = await phone.open();
    const times = ["06:30", "18:00", "05:30", "00:00", "23:45"];
    await notification.turn(true);
    for (let turn = 0; turn < 40; turn += 1) {
      phone.passTo(phone.now + ((turn * 7) % 11) * 60 * 60 * 1000);
      phone.clock = { ...phone.clock, deliveryTime: times[(turn * 3) % times.length] as string };
      if (turn % 4 === 0) {
        await Promise.all([notification.turn(false), notification.turn(true)]);
      } else {
        await notification.refresh();
      }
      const dates = phone.scheduled.map((arrival) => arrival.slice(0, 10));
      expect(new Set(dates).size).toBe(7);
      expect((dates[0] as string) > (phone.shownDate as string)).toBe(true);
    }
  });

  it("sets the week once for a run of quick changes", async () => {
    const phone = new TestPhone();
    const notification = await phone.open();
    await notification.turn(true);
    const cancel = jest.spyOn(phone.notifications, "cancelScheduled");
    await Promise.all([notification.refresh(), notification.refresh(), notification.refresh()]);
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it("goes quiet after seven unopened days, whatever is downloaded, and starts again when opened", async () => {
    const phone = new TestPhone();
    await (await phone.open()).turn(true);
    phone.isOpen = false;
    for (let day = 23; day <= 31; day += 1) {
      phone.passTo(december(day, 7));
      await phone.launch().downloaded(`2026-12-${day}`);
      expect(phone.scheduled).toHaveLength(Math.max(0, 29 - day));
      expect(phone.delivered).toBe(1);
    }
    expect(phone.came).toBe(7);

    phone.isOpen = true;
    phone.shownDate = "2026-12-31";
    await phone.open();
    expect(phone.scheduled).toHaveLength(7);
    expect(phone.scheduled[0]).toBe("2027-01-01T06:30");
  });

  it("still sets the week when the older notifications cannot be cleared, and logs it", async () => {
    const phone = new TestPhone();
    await (await phone.open()).turn(true);
    phone.notifications.clearOlder = async () => {
      throw new Error("not now");
    };
    phone.passTo(december(23, 7));
    await phone.launch().downloaded("2026-12-23");
    expect(phone.log).toHaveBeenCalledWith("Older notifications could not be cleared", expect.any(Error));
    expect(phone.scheduled).toEqual(at0630.slice(1));
  });

  it("moves to the new clock on a download after a trip", async () => {
    const phone = new TestPhone();
    await (await phone.open()).turn(true);
    phone.clock = { deliveryTime: "00:15", timezone: "America/Santiago" };
    phone.now = december(23, 12);
    await phone.launch().downloaded("2026-12-23");
    expect(phone.scheduled).toEqual([24, 25, 26, 27, 28, 29].map((day) => `2026-12-${day}T00:15`));
  });

  it("sets nothing on a download while it is off or refused", async () => {
    const phone = new TestPhone();
    await phone.launch().downloaded("2026-12-22");
    expect(phone.scheduled).toEqual([]);
    await (await phone.open()).turn(true);
    phone.permission = "refused";
    await phone.launch().downloaded("2026-12-23");
    expect(phone.scheduled).toEqual([]);
  });

  it("waits for the Edition, and for the reader to be in the app, before it sets anything", async () => {
    const phone = new TestPhone();
    await (await phone.open()).turn(true);
    phone.scheduled = [];
    const notification = phone.launch();
    await notification.refresh();
    expect(phone.scheduled).toEqual([]);
    phone.isOpen = false;
    await notification.editionSettled();
    expect(phone.scheduled).toEqual([]);
    phone.isOpen = true;
    await notification.refresh();
    expect(phone.scheduled).toEqual(at0630);
  });

  it("clears what has come from Notification Center, and logs when it cannot", async () => {
    const phone = new TestPhone();
    phone.delivered = 3;
    const notification = phone.launch();
    await notification.clearDelivered();
    expect(phone.delivered).toBe(0);
    phone.notifications.clearDelivered = async () => {
      throw new Error("not now");
    };
    await notification.clearDelivered();
    expect(phone.log).toHaveBeenCalledWith("Delivered notifications could not be cleared", expect.any(Error));
  });

  it("goes back to off, says so and logs when iOS cannot schedule; the next try can work", async () => {
    const phone = new TestPhone();
    const notification = await phone.open();
    phone.failing = new Error("no room");
    await notification.turn(true);
    expect(notification.current()).toBe("failed");
    expect(phone.log).toHaveBeenCalledWith("The morning notification could not be set", phone.failing);
    expect((await phone.open()).current()).toBe("off");

    phone.failing = null;
    await notification.turn(true);
    expect(notification.current()).toBe("on");
    expect(phone.scheduled).toEqual(at0630);
  });

  it("keeps the choice when a download cannot set the week, for the next open to set it", async () => {
    const phone = new TestPhone();
    await (await phone.open()).turn(true);
    phone.failing = new Error("no room");
    phone.now = december(23, 7);
    await phone.launch().downloaded("2026-12-23");
    expect(phone.log).toHaveBeenCalledWith("The morning notification could not be set", phone.failing);
    phone.failing = null;
    phone.shownDate = "2026-12-23";
    expect((await phone.open()).current()).toBe("on");
    expect(phone.scheduled).toHaveLength(7);
  });

  it("takes back what it had set when the stored choice is lost", async () => {
    const phone = new TestPhone();
    await (await phone.open()).turn(true);
    phone.disk = "{";
    const notification = await phone.open();
    expect(notification.current()).toBe("off");
    expect(phone.scheduled).toEqual([]);
  });

  it("is off when the stored choice cannot be read or used, and says why", () => {
    const phone = new TestPhone();
    for (const disk of ["{", "[]", '{"on":"yes","told":null,"week":[]}', '{"on":true,"told":null,"week":[6]}']) {
      phone.disk = disk;
      expect(phone.launch().current()).toBe("off");
    }
    expect(phone.log.mock.calls.map((call) => call[0])).toEqual([
      "The stored notification choice is not JSON",
      "The stored notification choice is not usable",
      "The stored notification choice is not usable",
      "The stored notification choice is not usable",
    ]);
  });
});
