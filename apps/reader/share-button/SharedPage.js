/**
 * Safari runs this in the page that the reader shares, once and only then. It hands over the address, the title and
 * the publisher's one line about the page, and changes nothing. The words are those that wordsIn in
 * features/parked/PageTitle.ts takes, as long as they are about this page.
 */
// Safari looks for this name among the page's own, where only a var ends up.
// eslint-disable-next-line no-var, no-unused-vars
var ExtensionPreprocessingJS = {
  run: function (parameters) {
    function given(name) {
      const tag = document.querySelector('meta[property="' + name + '"], meta[name="' + name + '"]');
      return tag === null ? "" : tag.content.trim();
    }
    /** Whether an address is this page's: the same path, and nothing in its query that this page's doesn't have. */
    function isThisPage(address) {
      try {
        const [there, here] = [new URL(address, document.URL), new URL(document.URL)];
        const path = (url) => url.pathname.replace(/\/$/, "");
        return path(there) === path(here) && [...there.searchParams].every(([k, v]) => here.searchParams.get(k) === v);
      } catch {
        return false;
      }
    }
    // A site that turns to its next page without loading it often leaves the tags of the one before.
    const canonical = document.querySelector('link[rel="canonical"]');
    const named = [given("og:url"), canonical === null ? "" : canonical.href].filter((address) => address !== "");
    const isAboutThisPage = named.length > 0 && named.every(isThisPage);
    parameters.completionFunction({
      url: document.URL,
      title: (isAboutThisPage && given("og:title")) || document.title,
      summary: isAboutThisPage ? given("og:description") || given("description") : "",
    });
  },
};
