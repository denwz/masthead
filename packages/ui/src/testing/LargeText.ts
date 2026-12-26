import { afterEach, jest } from "@jest/globals";

const phone = { width: 390, height: 844, scale: 3 };
let mockWindow = phone;
let mockFontScale = 1;

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: (): typeof phone & { fontScale: number } => ({ ...mockWindow, fontScale: mockFontScale }),
}));

afterEach(() => {
  mockWindow = phone;
  mockFontScale = 1;
});

/** The test window's width, a phone's, in points. */
export const testWindowWidth = phone.width;

/** Renders the rest of the test in a window of this size, such as an iPad's. */
export function setWindow(width: number, height: number): void {
  mockWindow = { ...phone, width, height };
}

/** Renders the rest of the test at the largest accessibility text size. */
export function setLargestText(): void {
  mockFontScale = 3.1;
}
