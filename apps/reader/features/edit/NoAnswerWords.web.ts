import { hasButton } from "../feeds/SiteFetcher.web";
import { siteGaveNoAnswer } from "./SiteGaveNoAnswer";

/**
 * A browser doesn't tell a site that is down from one that doesn't let other websites read its stories, which is
 * most of them (docs/specs/025-the-paper-in-a-browser.md).
 */
const browserCouldNot: typeof siteGaveNoAnswer = {
  looking: (site) => ({
    title: `This browser couldn’t read ${site}`,
    body:
      "Most sites don’t let another website read their stories. " +
      "The Slowpaper button for Chrome and Edge can, and so can Slowpaper on iPhone and iPad.",
  }),
  inSection: "The last paper went without it: this browser couldn’t read its stories.",
  atTheEnd: (names, one) =>
    `This paper went without ${names}: this browser couldn’t read ${one ? "its" : "their"} stories.`,
};

export const noAnswer = hasButton() ? siteGaveNoAnswer : browserCouldNot;
