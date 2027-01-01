/** The parts of @mozilla/readability that the app uses, which its own types leave out or give a browser's page. */
declare module "@mozilla/readability/JSDOMParser.js" {
  import type { PageNode } from "./ReadPage";

  export default class JSDOMParser {
    parse(html: string, url: string): { readonly childNodes: readonly PageNode[] };
  }
}

declare module "@mozilla/readability/Readability.js" {
  import type { PageNode } from "./ReadPage";

  type Options = { keepClasses: boolean; serializer: (node: PageNode) => PageNode };
  type Found = { content: PageNode; title: string; byline: string | null; siteName: string | null };

  export default class Readability {
    constructor(document: { readonly childNodes: readonly PageNode[] }, options: Options);
    parse(): Found | null;
  }
}
