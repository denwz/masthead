import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { type Stock, stockFrom, useStock } from "./Stock";

const lines = (text: string): string[] => text.split(",");

function Shown({ stock }: { stock: Stock<string[]> }): React.JSX.Element {
  return <Text>{useStock(stock)?.join(" and ") ?? "nothing"}</Text>;
}

describe("a stock in a file beside the code", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("isn't read before it is asked for, and then once", () => {
    const now = jest.fn(() => "one,two");
    const stock = stockFrom("The lines", { now, later: jest.fn<() => Promise<string>>() }, lines);
    expect(now).not.toHaveBeenCalled();
    expect(stock.current()).toEqual(["one", "two"]);
    expect(stock.current()).toBe(stock.current());
    expect(now).toHaveBeenCalledTimes(1);
  });

  it("is shown as soon as it has come, where it can't be read at once", async () => {
    let come = (_text: string): void => undefined;
    const later = (): Promise<string> => new Promise((resolve) => (come = resolve));
    await render(<Shown stock={stockFrom("The lines", { now: () => null, later }, lines)} />);
    expect(screen.getByText("nothing")).toBeOnTheScreen();
    come("one,two");
    expect(await screen.findByText("one and two")).toBeOnTheScreen();
  });

  it("is tried in the other way when it can't be read at once, and leaves the piece out when both fail", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const now = (): string => {
      throw new Error("no such file");
    };
    const whole = stockFrom("The lines", { now, later: async () => "one" }, lines);
    expect(whole.current()).toBeNull();
    await new Promise(setImmediate);
    expect(whole.current()).toEqual(["one"]);
    const broken = stockFrom("The lines", { now, later: () => Promise.reject(new Error("no network")) }, lines);
    expect(broken.current()).toBeNull();
    await new Promise(setImmediate);
    expect(broken.current()).toBeNull();
    expect(error).toHaveBeenCalledWith("The lines could not be read", expect.any(Error));
  });
});
