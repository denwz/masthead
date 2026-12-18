import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { DiagnosticsScreen } from "./DiagnosticsScreen";
import payload from "./fixtures/MetricPayload.json";

jest.mock("../../modules/masthead-metrics", () => ({ readPayloads: jest.fn(async () => []) }));

const phone = {
  frame: { x: 0, y: 0, width: 402, height: 874 },
  insets: { top: 62, left: 0, right: 0, bottom: 34 },
};

async function show(read: () => Promise<string[]>): Promise<void> {
  await render(
    <SafeAreaProvider initialMetrics={phone}>
      <DiagnosticsScreen read={read} />
    </SafeAreaProvider>,
  );
}

describe("DiagnosticsScreen", () => {
  it("shows only its title while the readings load", async () => {
    await show(() => new Promise<string[]>(() => undefined));
    expect(screen.getByRole("header", { name: "Diagnostics" })).toBeOnTheScreen();
    expect(screen.queryByText(/MetricKit/)).toBeNull();
  });

  it("says when to expect readings when there are none yet", async () => {
    await show(async () => []);
    expect(await screen.findByText("No readings yet.")).toBeOnTheScreen();
  });

  it("prints each reading with its label, and reads each one with the days it covers", async () => {
    await show(async () => [JSON.stringify(payload)]);
    expect(await screen.findByText("Readings for Thursday, 17\u00a0December")).toBeOnTheScreen();
    expect(screen.getByText("4.2 ms per second, 0.42%")).toBeOnTheScreen();
    expect(screen.getByText("415 ms")).toBeOnTheScreen();
    expect(screen.getByText("Version 0.1.0, build 12, on iPhone14,5 with iPhone OS 26.2 (23C55).")).toBeOnTheScreen();
    expect(
      screen.getByLabelText("Scroll hitches: 4.2 ms per second, 0.42%. Readings for Thursday, 17\u00a0December."),
    ).toBeOnTheScreen();
  });

  it("says the readings could not be read, logs why, and tries again", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const read = jest
      .fn<() => Promise<string[]>>()
      .mockRejectedValueOnce(new Error("no module"))
      .mockResolvedValueOnce([]);
    await show(read);
    expect(await screen.findByText("The readings could not be read.")).toBeOnTheScreen();
    expect(error).toHaveBeenCalledWith("The MetricKit readings could not be read", expect.any(Error));
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No readings yet.")).toBeOnTheScreen();
    await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
    error.mockRestore();
  });
});
