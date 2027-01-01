import { describe, expect, it, jest } from "@jest/globals";

import { deliveryTimeFrom, readerClock } from "./DeliveryTime";
import type { DeliveryTimeFile } from "./DeliveryTimeFile";

function file(text: string | null, write: DeliveryTimeFile["write"] = async () => undefined) {
  const written: string[] = [];
  const stored: DeliveryTimeFile = {
    readSync: () => text,
    write: async (next) => {
      written.push(next);
      await write(next);
    },
  };
  return { stored, written };
}

describe("the delivery time", () => {
  it("starts at 06:30", () => {
    expect(deliveryTimeFrom(file(null).stored, jest.fn()).current()).toBe("06:30");
  });

  it("keeps the reader's choice at once and on the phone, so it survives a restart", async () => {
    const { stored, written } = file(null);
    const store = deliveryTimeFrom(stored, jest.fn());
    const listener = jest.fn();
    store.subscribe(listener);
    store.choose("07:15");
    expect(store.current()).toBe("07:15");
    expect(listener).toHaveBeenCalledTimes(1);
    expect(written).toEqual(['{"time":"07:15","days":[1,2,3,4,5,6,0]}']);
    expect(deliveryTimeFrom(file(written[0] as string).stored, jest.fn()).current()).toBe("07:15");
  });

  it("steps a quarter hour, past midnight too, and leaves an unchanged time alone", () => {
    const { stored, written } = file('{"time":"23:45"}');
    const store = deliveryTimeFrom(stored, jest.fn());
    store.step(1);
    expect(store.current()).toBe("00:00");
    store.step(-1);
    store.choose("23:45");
    expect(written.map((text) => (JSON.parse(text) as { time: string }).time)).toEqual(["00:00", "23:45"]);
  });

  it("refuses a time that is not a quarter hour", () => {
    expect(() => deliveryTimeFrom(file(null).stored, jest.fn()).choose("07:10")).toThrow(/quarter hour/);
  });

  it("starts at 06:30 when the file cannot be read or holds no usable time, and says why", () => {
    const log = jest.fn();
    const unreadable: DeliveryTimeFile = {
      readSync: () => {
        throw new Error("disk error");
      },
      write: async () => undefined,
    };
    expect(deliveryTimeFrom(unreadable, log).current()).toBe("06:30");
    expect(deliveryTimeFrom(file("{").stored, log).current()).toBe("06:30");
    expect(deliveryTimeFrom(file('{"time":"07:10"}').stored, log).current()).toBe("06:30");
    expect(deliveryTimeFrom(file("[]").stored, log).current()).toBe("06:30");
    expect(log.mock.calls.map((call) => call[0])).toEqual([
      "The delivery time could not be read",
      "The delivery time is not JSON",
      'The delivery time "07:10" is not a quarter hour',
      "The delivery time null is not a quarter hour",
    ]);
  });

  it("logs a choice it could not keep on the phone, and keeps it for this run", async () => {
    const log = jest.fn();
    const { stored } = file(null, async () => {
      throw new Error("disk full");
    });
    const store = deliveryTimeFrom(stored, log);
    store.choose("05:30");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(store.current()).toBe("05:30");
    expect(log).toHaveBeenCalledWith("The delivery time could not be remembered on the phone", expect.any(Error));
  });

  it("stops telling a listener that has gone", () => {
    const store = deliveryTimeFrom(file(null).stored, jest.fn());
    const listener = jest.fn();
    store.subscribe(listener)();
    store.choose("08:30");
    expect(listener).not.toHaveBeenCalled();
  });
});

describe("the days a paper comes on (spec 021, step 3)", () => {
  it("are all seven at first, also for a reader who only chose a time", () => {
    expect(deliveryTimeFrom(file(null).stored, jest.fn()).days()).toEqual([1, 2, 3, 4, 5, 6, 0]);
    const log = jest.fn();
    expect(deliveryTimeFrom(file('{"time":"07:15"}').stored, log).days()).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(log).not.toHaveBeenCalled();
  });

  it("are kept with the time, in the order of the week", () => {
    const { stored, written } = file('{"time":"07:15"}');
    const store = deliveryTimeFrom(stored, jest.fn());
    const listener = jest.fn();
    store.subscribe(listener);
    store.chooseDays([5, 1]);
    expect(store.days()).toEqual([1, 5]);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(written).toEqual(['{"time":"07:15","days":[1,5]}']);
    store.choose("08:30");
    expect(deliveryTimeFrom(file(written[1] as string).stored, jest.fn()).days()).toEqual([1, 5]);
  });

  it("are never none", () => {
    const { stored, written } = file('{"time":"07:15","days":[1]}');
    const store = deliveryTimeFrom(stored, jest.fn());
    store.chooseDays([]);
    expect(store.days()).toEqual([1]);
    expect(written).toEqual([]);
  });

  it("are all seven when the file holds no usable ones, and it says why", () => {
    const log = jest.fn();
    expect(deliveryTimeFrom(file('{"time":"07:15","days":[9]}').stored, log).days()).toHaveLength(7);
    expect(deliveryTimeFrom(file('{"time":"07:15","days":"Monday"}').stored, log).days()).toHaveLength(7);
    expect(log.mock.calls.map((call) => call[0])).toEqual([
      "The delivery days [9] are not days of the week",
      'The delivery days "Monday" are not days of the week',
    ]);
  });
});

describe("readerClock", () => {
  it("is the delivery time and days in the timezone the phone is in", () => {
    const kolkata = { deliveryTime: "07:15", timezone: "Asia/Kolkata", days: [1] };
    expect(readerClock("07:15", [1], "Asia/Kolkata")).toEqual(kolkata);
    expect(readerClock("07:15", [1]).timezone).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
  });
});
