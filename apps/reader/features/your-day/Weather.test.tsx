import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { type Forecast, type Town, type EditionBundle, parseEditionBundle } from "@slowpaper/core";
import fixture from "@slowpaper/core/fixtures/EditionBundle.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AppState } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { visitPage } from "../article/PublisherPage";
import { fileInMemory } from "../parked/ParkedFixture";
import type { PhoneCalendar } from "./PhoneCalendar";
import type { PhoneWeather, WeatherAnswer } from "./PhoneWeather";
import { type WeatherDesk, weatherDeskFrom } from "./WeatherDesk";
import { weatherStoreFrom } from "./WeatherStore";
import { weatherLine } from "./WeatherWords";
import { useSettledFor, YourDayInPaper } from "./YourDayInPaper";
import { YourDayScreen } from "./YourDayScreen";
import { yourDayStoreFrom } from "./YourDayStore";

jest.mock("./YourDayFile", () => ({ yourDayFile: {} }));
jest.mock("./WeatherFile", () => ({ weatherFile: {} }));
jest.mock("../parked/ParkedFile", () => ({ parkedFile: {} }));
jest.mock("../own/OwnPaperFile", () => ({ ownPaperFile: { readSync: () => null } }));
jest.mock("../app-shell/Router", () => ({ router: { push: jest.fn(), back: jest.fn() } }));
jest.mock("../article/PublisherPage", () => ({ visitPage: jest.fn() }));

const utrecht: Town = { name: "Utrecht, Netherlands", latitude: 52.09, longitude: 5.12 };
const sources = "https://sources.example";

function parsedFixture(): EditionBundle {
  const parsed = parseEditionBundle(fixture);
  if (!parsed.ok) {
    throw new Error(parsed.reason);
  }
  return parsed.bundle;
}
const bundle = parsedFixture();
const morning = bundle.edition.cutoff + 3 * 60 * 60 * 1000;
const dayAfter = new Date(Date.parse(bundle.date) + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const on = (date: string, low: number): Forecast => ({ date, low, high: low + 5, chance: 0.7, falls: "rain" });
const answer = (low = 4): WeatherAnswer => ({ days: [on(bundle.date, low), on(dayAfter, low + 10)], sources });

type Asked = { resolve: (answer: WeatherAnswer) => void; reject: (cause: Error) => void };

type Permission = ReturnType<PhoneWeather["permission"]>;

/** What the reader says to iOS's question, from now on. */
function saying(permission: Permission, phone: ReturnType<typeof phoneWith>["phone"]): void {
  phone.askPermission.mockImplementation(async () => {
    phone.permission.mockReturnValue(permission);
    return permission;
  });
}

/** A phone whose questions to Apple the test answers itself. */
function phoneWith(permission: Permission = "allowed") {
  const asked: Asked[] = [];
  const phone = {
    permission: jest.fn<PhoneWeather["permission"]>(() => permission),
    askPermission: jest.fn<PhoneWeather["askPermission"]>(async () => permission),
    forecast: jest.fn<PhoneWeather["forecast"]>(
      () => new Promise<WeatherAnswer>((resolve, reject) => asked.push({ resolve, reject })),
    ),
    findTown: jest.fn<PhoneWeather["findTown"]>(async () => utrecht),
  };
  return { phone, asked };
}

async function deskOn(phone: PhoneWeather, town: Town | null = null, now?: () => number): Promise<WeatherDesk> {
  const store = weatherStoreFrom(fileInMemory());
  await store.change(() => ({ isOn: true, town }));
  return weatherDeskFrom(store, phone, now);
}

let error: jest.SpiedFunction<typeof console.error>;
beforeEach(() => {
  error = jest.spyOn(console, "error").mockImplementation(() => undefined);
  AppState.currentState = "active";
});
afterEach(() => {
  error.mockRestore();
  jest.useRealTimers();
});

describe("asking for the weather (spec 021, step 4)", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  it("asks nothing and nobody while it is off, or without a place", async () => {
    const { phone } = phoneWith("refused");
    await weatherDeskFrom(weatherStoreFrom(fileInMemory()), phone).ask();
    await (await deskOn(phone)).ask();
    expect(phone.forecast).not.toHaveBeenCalled();
    expect(phone.askPermission).not.toHaveBeenCalled();
  });

  it("asks once at a time, and again only after an hour", async () => {
    const { phone, asked } = phoneWith();
    let now = morning;
    const desk = await deskOn(phone, null, () => now);
    const both = [desk.ask(), desk.ask()];
    asked[0]?.resolve(answer());
    await Promise.all(both);
    now += 59 * 60 * 1000;
    await desk.ask();
    expect(phone.forecast).toHaveBeenCalledTimes(1);
    now += 60 * 1000;
    void desk.ask();
    expect(phone.forecast).toHaveBeenCalledTimes(2);
    expect(desk.current()).toBeNull();
  });

  it("asks for the town as soon as the reader chooses it, and forgets where the phone was", async () => {
    const { phone, asked } = phoneWith();
    const desk = await deskOn(phone);
    const here = desk.ask();
    await desk.store.change(() => ({ isOn: true, town: utrecht }));
    expect(phone.forecast.mock.calls).toEqual([[null], [utrecht]]);
    asked[0]?.resolve(answer());
    await here;
    expect(desk.current()).toBeNull();
    asked[1]?.resolve(answer(12));
    await desk.ask();
    expect(desk.current()).toEqual(answer(12));
  });

  it("goes without when there is no answer, and asks again the next time", async () => {
    const { phone, asked } = phoneWith();
    const desk = await deskOn(phone);
    const first = desk.ask();
    asked[0]?.reject(new Error("No network"));
    await first;
    expect(desk.current()).toBeNull();
    void desk.ask();
    expect(phone.forecast).toHaveBeenCalledTimes(2);
  });

  it("gives up after half a minute of silence, and can then ask again", async () => {
    const { phone } = phoneWith();
    const desk = await deskOn(phone);
    const first = desk.ask();
    jest.advanceTimersByTime(30 * 1000);
    await first;
    void desk.ask();
    expect(phone.forecast).toHaveBeenCalledTimes(2);
  });
});

describe("the weather in the paper", () => {
  const dentist = { title: "Dentist", isAllDay: false, starts: "09:30", ends: null };
  const calendar: PhoneCalendar = {
    permission: () => "allowed",
    askPermission: async () => "allowed",
    calendars: () => [],
    appointments: () => [dentist],
  };

  async function print(weather: WeatherDesk, { withDay = false, now = morning } = {}): Promise<void> {
    const store = yourDayStoreFrom(fileInMemory());
    await store.change((current) => ({ ...current, isOn: withDay }));
    function Paper(): React.JSX.Element {
      return (
        <YourDayInPaper
          bundle={bundle}
          sources={{ store, calendar, weather }}
          settledFor={useSettledFor(weather)}
          now={() => now}
          timezone={() => "Europe/London"}
        />
      );
    }
    await render(<Paper />);
  }
  const after = (ms: number): Promise<void> => act(async () => jest.advanceTimersByTime(ms));
  const comeBack = (): Promise<void> =>
    act(async () =>
      ["background", "active"].forEach((state) =>
        jest
          .mocked(AppState.addEventListener)
          .mock.calls.forEach(([, handler]) => (handler as (state: string) => void)(state)),
      ),
    );
  const room = { includeHiddenElements: true };

  it("stands above the appointments, and its mark opens Apple's sources", async () => {
    const { phone, asked } = phoneWith();
    const desk = await deskOn(phone);
    void desk.ask();
    asked[0]?.resolve(answer());
    await print(desk, { withDay: true });
    const texts = screen.getAllByText(/./).map(({ props }) => props.children);
    expect(texts).toEqual(["Your day", "\uF8FF Weather", "4° to 9°. Rain is likely, 70%.", "09:30", "Dentist"]);
    jest.mocked(visitPage).mockResolvedValue("offline");
    await fireEvent.press(screen.getByRole("link", { name: /^Apple Weather/ }));
    expect(jest.mocked(visitPage).mock.calls[0]?.[0]).toBe(sources);
    expect(screen.getByText(/^You’re offline/)).toBeOnTheScreen();
  });

  it("takes the place of one appointment, and gives it back when no forecast comes", async () => {
    jest.useFakeTimers();
    const many = ["08", "09", "10", "11", "12", "13"].map((hour) => ({
      ...dentist,
      title: hour,
      starts: `${hour}:00`,
    }));
    const day = jest.spyOn(calendar, "appointments").mockReturnValue(many);
    const desk = await deskOn(phoneWith().phone);
    await print(desk, { withDay: true });
    const shown = (): string[] => screen.getAllByText(/^(0|1)\d$/).map(({ props }) => props.children);
    const most = shown().length;
    await after(1000);
    expect(shown()).toHaveLength(most + 1);
    day.mockRestore();
  });

  it("is tomorrow's from midnight on, in the same paper", async () => {
    const { phone, asked } = phoneWith();
    const desk = await deskOn(phone);
    void desk.ask();
    asked[0]?.resolve(answer());
    await print(desk, { now: Date.parse(`${dayAfter}T00:30:00Z`) });
    expect(screen.getByText("14° to 19°. Rain is likely, 70%.")).toBeOnTheScreen();
    expect(screen.queryByText(/calendar/)).toBeNull();
  });

  it("keeps its line free for a second, and then the paper stands without it", async () => {
    jest.useFakeTimers();
    jest.mocked(AppState.addEventListener).mockClear();
    const { phone, asked } = phoneWith();
    const desk = await deskOn(phone);
    void desk.ask();
    await print(desk);
    await after(900);
    expect(screen.getByText("\uF8FF Weather", room)).toBeOnTheScreen();
    await after(100);
    expect(screen.toJSON()).toBeNull();
    await act(async () => asked[0]?.resolve(answer()));
    expect(screen.toJSON()).toBeNull();
    await comeBack();
    expect(screen.getByText("4° to 9°. Rain is likely, 70%.")).toBeOnTheScreen();
  });

  it("asks for a new one when the reader comes back after an hour, and never shows the old one again", async () => {
    jest.useFakeTimers();
    jest.mocked(AppState.addEventListener).mockClear();
    const { phone, asked } = phoneWith();
    let now = morning;
    const desk = await deskOn(phone, null, () => now);
    void desk.ask();
    asked[0]?.resolve(answer());
    await print(desk);
    await after(1000);
    now += 2 * 60 * 60 * 1000;
    void desk.ask();
    await comeBack();
    expect(screen.queryByText(/^4° to 9°/)).toBeNull();
    await act(async () => asked[1]?.resolve(answer(6)));
    expect(screen.getByText("6° to 11°. Rain is likely, 70%.")).toBeOnTheScreen();
    now += 2 * 60 * 60 * 1000;
    void desk.ask();
    await comeBack();
    await after(1000);
    expect(screen.toJSON()).toBeNull();
  });

  it("fills its line when the answer comes in time", async () => {
    jest.useFakeTimers();
    const { phone, asked } = phoneWith();
    const desk = await deskOn(phone);
    void desk.ask();
    await print(desk);
    await after(500);
    await act(async () => asked[0]?.resolve(answer()));
    await after(1000);
    expect(screen.getByText("4° to 9°. Rain is likely, 70%.")).toBeOnTheScreen();
  });

  it("stands as soon as it is there when the reader turned it on in this paper", async () => {
    jest.useFakeTimers();
    const { phone, asked } = phoneWith();
    const desk = weatherDeskFrom(weatherStoreFrom(fileInMemory()), phone);
    await print(desk);
    await after(5000);
    await act(async () => desk.store.change(() => ({ isOn: true, town: null })));
    expect(screen.toJSON()).toBeNull();
    await after(3000);
    await act(async () => asked[0]?.resolve(answer()));
    expect(screen.getByText("4° to 9°. Rain is likely, 70%.")).toBeOnTheScreen();
  });

  it("comes in time or not at all once the reader has left the paper they turned it on in", async () => {
    jest.useFakeTimers();
    jest.mocked(AppState.addEventListener).mockClear();
    const { phone, asked } = phoneWith();
    let now = morning;
    const desk = weatherDeskFrom(weatherStoreFrom(fileInMemory()), phone, () => now);
    await print(desk, { withDay: true });
    await act(async () => desk.store.change(() => ({ isOn: true, town: null })));
    await act(async () => asked[0]?.resolve(answer()));
    now += 2 * 60 * 60 * 1000;
    void desk.ask();
    await comeBack();
    expect(screen.getByText("\uF8FF Weather", room)).toBeOnTheScreen();
    await after(3000);
    await act(async () => asked[1]?.resolve(answer()));
    expect(screen.queryByText("\uF8FF Weather", room)).toBeNull();
  });
});

describe("the weather on the Your day page", () => {
  async function show(phone: PhoneWeather, store = weatherStoreFrom(fileInMemory())): Promise<WeatherDesk["store"]> {
    await render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 402, height: 874 },
          insets: { top: 0, left: 0, right: 0, bottom: 0 },
        }}
      >
        <YourDayScreen calendar={null} store={yourDayStoreFrom(fileInMemory())} weather={{ phone, store }} />
      </SafeAreaProvider>,
    );
    return store;
  }
  const theSwitch = (): ReturnType<typeof screen.getByRole> => screen.getByRole("switch", { name: "Show the weather" });
  const typeTown = async (words: string): Promise<void> => {
    await fireEvent.press(screen.getByText("Choose a town"));
    await fireEvent.changeText(screen.getByLabelText("Town"), words);
    await fireEvent.press(screen.getByRole("button", { name: "Find this town" }));
  };

  it("says what iOS will ask, asks only when it is turned on, and is then for where the phone is", async () => {
    const { phone } = phoneWith("notAsked");
    const store = await show(phone);
    expect(screen.getByText(/^iOS will ask for your location/)).toBeOnTheScreen();
    expect(phone.askPermission).not.toHaveBeenCalled();
    saying("allowed", phone);
    await fireEvent.press(theSwitch());
    expect(store.current()).toEqual({ isOn: true, town: null });
    expect(screen.getByText("For where you are.")).toBeOnTheScreen();
  });

  it("says after a no why there is none, and takes a town instead, which stays when it is turned off", async () => {
    const { phone } = phoneWith("notAsked");
    const store = await show(phone);
    saying("refused", phone);
    await fireEvent.press(theSwitch());
    expect(screen.getByText(/^Slowpaper may not see where you are/)).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Open Settings" })).toBeOnTheScreen();
    await typeTown(" utrecht ");
    expect(phone.findTown).toHaveBeenCalledWith("utrecht");
    expect(screen.getByText("For Utrecht, Netherlands.")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Town")).toBeNull();
    await fireEvent.press(theSwitch());
    expect(store.current()).toEqual({ isOn: false, town: utrecht });
  });

  it("takes a town without iOS's question, and goes back to where the phone is", async () => {
    const { phone } = phoneWith("notAsked");
    const store = await show(phone);
    await typeTown("Utrecht");
    expect(store.current()).toEqual({ isOn: true, town: utrecht });
    expect(phone.askPermission).not.toHaveBeenCalled();
    saying("allowed", phone);
    await fireEvent.press(screen.getByRole("button", { name: "Use my location" }));
    expect(store.current()).toEqual({ isOn: true, town: null });
  });

  it("keeps the town when iOS says no to the location, and stops saying so once Settings allow it", async () => {
    jest.mocked(AppState.addEventListener).mockClear();
    const { phone } = phoneWith("refused");
    const store = await show(phone);
    await typeTown("Utrecht");
    await fireEvent.press(screen.getByRole("button", { name: "Use my location" }));
    expect(store.current()).toEqual({ isOn: true, town: utrecht });
    expect(screen.getByText(/^Slowpaper may not see where you are. You can/)).toBeOnTheScreen();
    const comeBack = (): Promise<void> =>
      act(async () =>
        jest.mocked(AppState.addEventListener).mock.calls.forEach(([, listener]) => listener("active")),
      );
    await comeBack();
    expect(screen.getByText(/^Slowpaper may not see where you are/)).toBeOnTheScreen();
    phone.permission.mockReturnValue("allowed");
    await comeBack();
    expect(screen.queryByText(/^Slowpaper may not see where you are/)).toBeNull();
    expect(store.current()).toEqual({ isOn: true, town: utrecht });
  });

  it("says so when a town isn't found or can't be looked up, and keeps what was typed", async () => {
    const { phone } = phoneWith("allowed");
    await show(phone);
    phone.findTown.mockResolvedValueOnce(null);
    await typeTown("Atlantis");
    expect(screen.getByText("No place was found by that name.")).toBeOnTheScreen();
    phone.findTown.mockRejectedValueOnce(new Error("No network"));
    await fireEvent.press(screen.getByRole("button", { name: "Find this town" }));
    expect(screen.getByText(/^The town couldn’t be looked up/)).toBeOnTheScreen();
    expect(screen.getByLabelText("Town").props.value).toBe("Atlantis");
  });

  it("says so when iOS can't ask or the phone can't keep the change", async () => {
    const { phone } = phoneWith("allowed");
    const file = fileInMemory();
    file.write = () => Promise.reject(new Error("The phone is full"));
    await show(
      phone,
      weatherStoreFrom(file, () => undefined),
    );
    await fireEvent.press(theSwitch());
    expect(screen.getByText(/couldn’t be saved on this device/)).toBeOnTheScreen();
    phone.askPermission.mockRejectedValue(new Error("No"));
    await fireEvent.press(theSwitch());
    expect(screen.getByText(/^iOS could not ask/)).toBeOnTheScreen();
  });

  it("is off on a new phone that was never asked, though the choice came along", async () => {
    const store = weatherStoreFrom(fileInMemory());
    await store.change(() => ({ isOn: true, town: null }));
    await show(phoneWith("notAsked").phone, store);
    expect(screen.getByRole("switch", { name: "Show the weather", checked: false })).toBeOnTheScreen();
    expect(screen.getByText(/Turn this on and it asks again/)).toBeOnTheScreen();
  });
});

describe("the words of the weather", () => {
  it.each([
    [4.4, 9.2, 0.04, "rain", "4° to 9°. No rain expected."],
    [-4.6, -0.3, 0.2, "snow", "−5° to 0°. Snow is unlikely, 20%."],
    [9, 9.4, 0.5, "rainOrSnow", "9°. Rain or snow is possible, 50%."],
    [41, 50, 1, "rain", "41° to 50°. Rain is likely, 100%."],
  ] as const)("say %d to %d with %d of %s", (low, high, chance, falls, words) => {
    expect(weatherLine({ date: "2027-01-02", low, high, chance, falls })).toBe(words);
  });
});
