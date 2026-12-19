import { afterEach, jest } from "@jest/globals";

const phone = { width: 390, height: 844, scale: 3 };
let mockFontScale = 1;

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: (): typeof phone & { fontScale: number } => ({ ...phone, fontScale: mockFontScale }),
}));

afterEach(() => {
  mockFontScale = 1;
});

/** The test window's width, a phone's, in points. */
export const testWindowWidth = phone.width;

/** Renders the rest of the test at the largest accessibility text size. */
export function setLargestText(): void {
  mockFontScale = 3.1;
}
