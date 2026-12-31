import { beforeEach, expect, it, jest } from "@jest/globals";

import type * as Words from "./NoAnswerWords.web";

const mockHasButton = jest.fn<() => boolean>();
jest.mock("../feeds/SiteFetcher.web", () => ({ hasButton: mockHasButton }));

function wordsWith(button: boolean): typeof Words.noAnswer {
  mockHasButton.mockReturnValue(button);
  return jest.requireActual<typeof Words>("./NoAnswerWords.web").noAnswer;
}

beforeEach(() => {
  jest.resetModules();
});

it("tells the reader of a browser that the browser couldn't, not that the site didn't", () => {
  const noAnswer = wordsWith(false);
  expect(noAnswer.atTheEnd("NOS and bianet", false)).toBe(
    "This paper went without NOS and bianet: this browser couldn’t read their stories.",
  );
  expect(noAnswer.atTheEnd("NOS", true)).toBe("This paper went without NOS: this browser couldn’t read its stories.");
  expect(noAnswer.looking("nos.nl").title).toBe("This browser couldn’t read nos.nl");
});

it("says that the site didn't answer when the button asked it", () => {
  expect(wordsWith(true).looking("nos.nl").title).toBe("nos.nl didn’t answer");
});
