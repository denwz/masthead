import { describe, expect, it, jest } from "@jest/globals";
import { act, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { LicencesScreen } from "./LicencesScreen";

jest.mock("../app-shell/Router", () => ({ router: { back: jest.fn() } }));
jest.mock("./LicencesFile", () => ({ readLicences: jest.fn() }));

const phoneMetrics = {
  frame: { x: 0, y: 0, width: 402, height: 874 },
  insets: { top: 62, left: 0, right: 0, bottom: 34 },
};

async function openLicences(read: () => Promise<string>): Promise<void> {
  await render(
    <SafeAreaProvider initialMetrics={phoneMetrics}>
      <LicencesScreen read={read} />
    </SafeAreaProvider>,
  );
  // FlashList measures and re-renders after the first frame.
  await act(async () => {
    await new Promise<void>((resolve) => {
      setImmediate(resolve);
    });
  });
}

describe("LicencesScreen", () => {
  it("names the projects above the licence that covers them", async () => {
    await openLicences(async () => "# react, react-native\n\nMIT License\n\nPermission is hereby granted.\n");
    expect(await screen.findByRole("header", { name: "react, react-native" })).toBeOnTheScreen();
    expect(screen.getByText("MIT License")).toBeOnTheScreen();
    expect(screen.getByText("Permission is hereby granted.")).toBeOnTheScreen();
  });

  it("says so when the file cannot be read", async () => {
    jest.spyOn(console, "error").mockImplementationOnce(() => undefined);
    await openLicences(async () => Promise.reject(new Error("gone")));
    expect(await screen.findByText("The licences didn’t open. Close this page and try again.")).toBeOnTheScreen();
  });
});
