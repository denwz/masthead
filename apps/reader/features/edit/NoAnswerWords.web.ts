import type { noAnswer as onPhone } from "./NoAnswerWords";

/**
 * A browser doesn't tell a site that is down from one that doesn't let other websites read its stories, which is
 * most of them (docs/specs/025-the-paper-in-a-browser.md).
 */
export const noAnswer: typeof onPhone = {
  looking: (site) => ({
    title: `This browser couldn’t read ${site}`,
    body: "Most sites don’t let another website read their stories. Slowpaper on iPhone and iPad can.",
  }),
  inSection: "The last paper went without it: this browser couldn’t read its stories.",
  atTheEnd: (names, one) =>
    `This paper went without ${names}: this browser couldn’t read ${one ? "its" : "their"} stories.`,
};
