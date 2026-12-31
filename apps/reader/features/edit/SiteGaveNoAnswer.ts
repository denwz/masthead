/** What the app says of a site that gave no answer it could use (docs/specs/017-add-your-own-sources.md). */
export const siteGaveNoAnswer = {
  looking: (site: string) => ({
    title: `${site} didn’t answer`,
    body: "Check the address, or try again in a moment.",
  }),
  inSection: "The last paper went without it: it gave no stories we could read in time.",
  atTheEnd: (names: string, one: boolean): string =>
    `This paper went without ${names}: ${one ? "it" : "they"} gave no stories we could read in time.`,
};
