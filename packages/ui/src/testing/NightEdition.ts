import { afterEach, jest } from "@jest/globals";
import type { ColorSchemeName } from "react-native";

let mockColorScheme: ColorSchemeName = "light";

jest.mock("react-native/Libraries/Utilities/useColorScheme", () => ({
  __esModule: true,
  default: (): ColorSchemeName => mockColorScheme,
}));

afterEach(() => {
  mockColorScheme = "light";
});

/** Renders the rest of the test in the night edition, as a phone in dark mode would. */
export function printNightEdition(): void {
  mockColorScheme = "dark";
}
