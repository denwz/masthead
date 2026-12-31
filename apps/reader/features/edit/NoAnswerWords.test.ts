import { expect, it } from "@jest/globals";

import { noAnswer } from "./NoAnswerWords.web";

it("tells the reader of a browser that the browser couldn't, not that the site didn't", () => {
  expect(noAnswer.atTheEnd("NOS and bianet", false)).toBe(
    "This paper went without NOS and bianet: this browser couldn’t read their stories.",
  );
  expect(noAnswer.atTheEnd("NOS", true)).toBe("This paper went without NOS: this browser couldn’t read its stories.");
  expect(noAnswer.looking("nos.nl").title).toBe("This browser couldn’t read nos.nl");
});
