/**
 * Safari runs this in the page that the reader shares, once and only then. It hands over the address, the title and
 * the publisher's one line about the page, and changes nothing. The same words as wordsIn in features/parked/PageTitle.ts.
 */
// Safari looks for this name among the page's own, where only a var ends up.
// eslint-disable-next-line no-var, no-unused-vars
var ExtensionPreprocessingJS = {
  run: function (parameters) {
    function given(name) {
      const tag = document.querySelector('meta[property="' + name + '"], meta[name="' + name + '"]');
      return tag === null ? "" : tag.content.trim();
    }
    parameters.completionFunction({
      url: document.URL,
      title: given("og:title") || document.title,
      summary: given("og:description") || given("description"),
    });
  },
};
