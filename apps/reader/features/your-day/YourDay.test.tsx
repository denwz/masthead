import { describe, expect, it, jest } from "@jest/globals";
import { type Appointment, type CalendarName, type EditionBundle, parseEditionBundle } from "@slowpaper/core";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AppState, useWindowDimensions } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { fileInMemory } from "../parked/ParkedFixture";
import type { PhoneCalendar } from "./PhoneCalendar";
import { type WeatherDesk, weatherDeskFrom } from "./WeatherDesk";
import { weatherStoreFrom } from "./WeatherStore";
import { YourDayInPaper } from "./YourDayInPaper";
import { YourDayScreen } from "./YourDayScreen";
import { type YourDayStore, yourDayStoreFrom } from "./YourDayStore";
import { appointmentTime, calendarLabel } from "./YourDayWords";

jest.mock("./YourDayFile", () => ({ yourDayFile: {} }));
jest.mock("./WeatherFile", () => ({ weatherFile: {} }));
jest.mock("../parked/ParkedFile", () => ({ parkedFile: {} }));
jest.mock("../own/OwnPaperFile", () => ({ ownPaperFile: { readSync: () => null } }));
jest.mock("../app-shell/Router", () => ({ router: { push: jest.fn(), back: jest.fn() } }));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({ __esModule: true, default: jest.fn() }));

const window = (height: number, fontScale = 1): void => {
  jest.mocked(useWindowDimensions).mockReturnValue({ width: 402, height, scale: 3, fontScale });
};
const at = (title: string, starts: string): Appointment => ({ title, isAllDay: false, starts, ends: null });
const home = { id: "home", title: "Home", account: "iCloud" };
const work = { id: "work", title: "Work", account: "Gmail" };
const seven = ["08", "09", "10", "11", "12", "13", "14"].map((hour) => at(`Meeting at ${hour}`, `${hour}:00`));

const noWeather = (): WeatherDesk => weatherDeskFrom(weatherStoreFrom(fileInMemory()), null);

type Permission = ReturnType<PhoneCalendar["permission"]>;

/** The phone's calendars with these appointments; the reader says yes when they are asked. */
function calendarWith(appointments: Appointment[], permission: Permission = "allowed") {
  const phone = { permission, appointments };
  return {
    phone,
    permission: () => phone.permission,
    askPermission: jest.fn<PhoneCalendar["askPermission"]>(async () => {
      phone.permission = "allowed";
      return phone.permission;
    }),
    calendars: () => [home, work],
    appointments: jest.fn<PhoneCalendar["appointments"]>(() => phone.appointments),
  };
}

function parsedFixture(): EditionBundle {
  const parsed = parseEditionBundle(fixture);
  if (!parsed.ok) {
    throw new Error(parsed.reason);
  }
  return parsed.bundle;
}
const bundle = parsedFixture();
const morning = bundle.edition.cutoff + 3 * 60 * 60 * 1000;

async function storeWith(leftOut: CalendarName[] = []): Promise<YourDayStore> {
  const store = yourDayStoreFrom(fileInMemory());
  await store.change(() => ({ isOn: true, leftOut }));
  return store;
}

async function comeBack(): Promise<void> {
  await act(async () =>
    jest
      .mocked(AppState.addEventListener)
      .mock.calls.forEach(([, handler]) => (handler as (state: string) => void)("active")),
  );
}

describe("the reader's day in the paper (spec 021, step 2)", () => {
  async function print(
    calendar: PhoneCalendar,
    store: YourDayStore,
    now = () => morning,
    timezone = () => "Europe/London",
  ): Promise<void> {
    await render(
      <YourDayInPaper
        bundle={bundle}
        sources={{ store, calendar, weather: noWeather() }}
        settledFor={null}
        now={now}
        timezone={timezone}
      />,
    );
  }

  it("prints five and offers the rest where they stand, two on a low screen", async () => {
    window(874);
    await print(calendarWith(seven), await storeWith());
    expect(screen.getAllByText(/^Meeting at/)).toHaveLength(5);
    await fireEvent.press(screen.getByRole("button", { name: "and 2 more" }));
    expect(screen.getAllByText(/^Meeting at/)).toHaveLength(7);
    expect(screen.queryByText(/ more$/)).toBeNull();
    await screen.unmount();
    window(667);
    await print(calendarWith(seven), await storeWith());
    expect(screen.getAllByText(/^Meeting at/)).toHaveLength(2);
    expect(screen.getByText("and 5 more")).toBeOnTheScreen();
  });

  it("asks for the phone's date without the calendars that are left out", async () => {
    window(874);
    const calendar = calendarWith([]);
    await print(calendar, await storeWith([{ ...work, id: "work, on the old phone" }]));
    expect(calendar.appointments).toHaveBeenCalledWith(bundle.date, ["work"]);
    expect(calendar.appointments).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Nothing in your calendar today.")).toBeOnTheScreen();
  });

  it("names the day in yesterday's paper", async () => {
    window(874);
    await print(calendarWith(seven), await storeWith(), () => morning + 24 * 60 * 60 * 1000);
    expect(screen.getByRole("header", { name: /^Today, \w+, \d+ \w+$/ })).toBeOnTheScreen();
  });

  it("is just your day in a paper printed before the day's own (step 3)", async () => {
    window(874);
    const printed = { ...bundle, date: "2026-12-13", printedOn: bundle.date };
    const store = await storeWith();
    await render(
      <YourDayInPaper
        bundle={printed}
        sources={{ store, calendar: calendarWith(seven), weather: noWeather() }}
        settledFor={null}
        now={() => morning}
        timezone={() => "Europe/London"}
      />,
    );
    expect(screen.getByRole("header", { name: "Your day" })).toBeOnTheScreen();
  });

  it("follows a change in the calendar when the reader comes back", async () => {
    window(874);
    jest.mocked(AppState.addEventListener).mockClear();
    const calendar = calendarWith([at("Dentist", "09:30")]);
    await print(calendar, await storeWith());
    calendar.phone.appointments = [at("Dentist", "11:15")];
    await comeBack();
    expect(screen.getByLabelText("11:15, Dentist")).toBeOnTheScreen();
  });

  it("asks for the day where the phone is after a trip, though the paper is from before it", async () => {
    window(874);
    jest.mocked(AppState.addEventListener).mockClear();
    const calendar = calendarWith([]);
    let phone = { now: morning, timezone: "Europe/London" };
    await print(
      calendar,
      await storeWith(),
      () => phone.now,
      () => phone.timezone,
    );
    phone = { now: Date.parse(`${bundle.date}T00:00:00Z`) + 26 * 60 * 60 * 1000, timezone: "America/New_York" };
    await comeBack();
    expect(calendar.appointments).toHaveBeenLastCalledWith(bundle.date, []);
    expect(screen.getByRole("header", { name: "Your day" })).toBeOnTheScreen();
  });

  it("gives its two lines on a low screen to what is still to come", async () => {
    window(667);
    const noon = Date.parse(`${bundle.date}T12:00:00Z`);
    const day = seven.map((one, index) => ({ ...one, ends: `${String(index + 8).padStart(2, "0")}:30` }));
    await print(calendarWith(day), await storeWith(), () => noon);
    expect(screen.getAllByText(/^Meeting at/).map((line) => line.props.children)).toEqual([
      "Meeting at 12",
      "Meeting at 13",
    ]);
  });

  it("leaves the paper as it was when permission is taken back, and says so when the calendar fails", async () => {
    window(874);
    const store = await storeWith();
    await print(calendarWith(seven, "refused"), store);
    expect(screen.toJSON()).toBeNull();
    await screen.unmount();
    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const broken = calendarWith([]);
    broken.appointments.mockImplementation(() => {
      throw new Error("No calendar today");
    });
    await print(broken, store);
    expect(screen.getByText("Your calendar couldn’t be read.")).toBeOnTheScreen();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});

describe("the Your day page", () => {
  async function show(calendar: PhoneCalendar, store: YourDayStore): Promise<void> {
    window(874);
    await render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 402, height: 874 },
          insets: { top: 0, left: 0, right: 0, bottom: 0 },
        }}
      >
        <YourDayScreen calendar={calendar} store={store} />
      </SafeAreaProvider>,
    );
  }
  const turnOn = async (): Promise<void> => {
    await fireEvent.press(screen.getByRole("switch", { name: "Show my appointments" }));
  };

  it("says what iOS will ask, asks only when it is turned on, and then shows every calendar", async () => {
    const store = yourDayStoreFrom(fileInMemory());
    const calendar = calendarWith([], "notAsked");
    await show(calendar, store);
    expect(screen.getByText(/^iOS will ask for full access/)).toBeOnTheScreen();
    expect(calendar.askPermission).not.toHaveBeenCalled();
    await turnOn();
    expect(store.current()).toEqual({ isOn: true, leftOut: [] });
    expect(screen.getByRole("switch", { name: "Work", checked: true })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("switch", { name: "Work" }));
    expect(store.current().leftOut).toEqual([work]);
    await fireEvent.press(screen.getByRole("switch", { name: "Work" }));
    expect(store.current().leftOut).toEqual([]);
  });

  it("is off on a new phone that was never asked, though the choice came along, and asks once it is turned on", async () => {
    const calendar = calendarWith([], "notAsked");
    await show(calendar, await storeWith());
    expect(screen.getByRole("switch", { name: "Show my appointments", checked: false })).toBeOnTheScreen();
    await turnOn();
    expect(calendar.askPermission).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("switch", { name: "Work", checked: true })).toBeOnTheScreen();
  });

  it("says why it stays empty after a no, and where to change that", async () => {
    const calendar = calendarWith([], "refused");
    calendar.askPermission.mockResolvedValue("refused");
    await show(calendar, yourDayStoreFrom(fileInMemory()));
    await turnOn();
    expect(screen.getByText(/^Slowpaper may not read your calendar/)).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Open Settings" })).toBeOnTheScreen();
    expect(screen.queryByText("From these calendars")).toBeNull();
  });

  it("says so when the phone can't keep a change, or can't ask", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const file = fileInMemory();
    file.write = () => Promise.reject(new Error("The phone is full"));
    const calendar = calendarWith([]);
    await show(
      calendar,
      yourDayStoreFrom(file, () => undefined),
    );
    await turnOn();
    expect(screen.getByText(/couldn’t be saved on this device/)).toBeOnTheScreen();
    calendar.askPermission.mockRejectedValue(new Error("No"));
    await turnOn();
    expect(screen.getByText(/^iOS could not ask/)).toBeOnTheScreen();
    error.mockRestore();
  });
});

describe("the words of the day", () => {
  it.each([
    [{ isAllDay: true, starts: null, ends: null }, "All day"],
    [{ isAllDay: false, starts: null, ends: null }, "All day"],
    [{ isAllDay: false, starts: null, ends: "07:40" }, "Until 07:40"],
    [{ isAllDay: false, starts: "23:00", ends: null }, "23:00"],
  ])("say when %j is", (times, words) => {
    expect(appointmentTime({ title: "", ...times })).toBe(words);
  });

  it("add the account only to calendars that share a name", () => {
    const calendars = [
      { id: "1", title: "Home", account: "iCloud" },
      { id: "2", title: "Home", account: "Gmail" },
      { id: "3", title: "Work", account: "Gmail" },
    ];
    expect(calendars.map((one) => calendarLabel(one, calendars))).toEqual(["Home, iCloud", "Home, Gmail", "Work"]);
  });
});
