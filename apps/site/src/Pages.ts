export type Page = {
  file: string;
  title: string;
  description: string;
  look: "home" | "text" | "notFound";
  end: string;
};

const thatsAll = "That’s all.";

/** The four pages in reading order, then the one a host shows for an address that doesn't exist. */
export const pages: Page[] = [
  {
    file: "index.html",
    title: "Slowpaper: a calm daily newspaper you edit yourself",
    description: "A calm daily newspaper you edit yourself, from front page to last. Coming to iPhone and iPad.",
    look: "home",
    end: "That’s the front page.",
  },
  {
    file: "privacy.html",
    title: "Privacy policy · Slowpaper",
    description: "What Slowpaper sends, to whom, and for how long.",
    look: "text",
    end: thatsAll,
  },
  {
    file: "support.html",
    title: "Support · Slowpaper",
    description: "How to reach Slowpaper, and answers to common questions.",
    look: "text",
    end: thatsAll,
  },
  {
    file: "terms.html",
    title: "Terms of use · Slowpaper",
    description: "The terms for Slowpaper’s stories and service.",
    look: "text",
    end: thatsAll,
  },
  {
    file: "404.html",
    title: "No such page · Slowpaper",
    description: "This address has no page.",
    look: "notFound",
    end: thatsAll,
  },
];

const numbered = pages.filter((page) => page.look !== "notFound");

const footerLinks = [
  { file: "privacy.html", label: "Privacy" },
  { file: "support.html", label: "Support" },
  { file: "terms.html", label: "Terms" },
];

const missing = "[THIS PAGE HAS NO TEXT YET]";
/** What a page without a text shows in a preview. */
export const noText = `${missing}\n<h1>${missing}</h1>\n<p>${missing}</p>`;

/** Text between square brackets is a gap that still has to be filled in. */
const gap = /\[[^\]]*\]/g;

export const gapsIn = (text: string): string[] => text.match(gap) ?? [];

/** The file that answers an address on the site, such as /privacy. */
export function fileAt(address: string): string {
  const path = address.replace(/^\//, "").replace(/[?#].*$/, "");
  if (path === "") return "index.html";
  return path.includes(".") ? path : `${path}.html`;
}

const addressOf = (file: string) => `/${file.replace(/\.html$/, "")}`;

/** A text's first line is the page's date line; the rest is its body. */
export function renderPage(page: Page, text: string): string {
  const marked = text.replace(gap, "<mark>$&</mark>");
  const [dateline = "", ...body] = marked.split("\n");
  const number = numbered.indexOf(page) + 1;
  const nameplate = page.look === "home" ? "Slowpaper" : '<a href="/">Slowpaper</a>';
  const links = footerLinks.map(({ file, label }) => {
    const current = file === page.file ? ' aria-current="page"' : "";
    return `<li><a href="${addressOf(file)}"${current}>${label}</a></li>`;
  });
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${page.title}</title>
<meta name="description" content="${page.description}">
<meta name="color-scheme" content="light dark">
<link rel="stylesheet" href="/site.css">
</head>
<body class="${page.look}">
<header>
<p class="nameplate">${nameplate}</p>
<p class="dateline"><span>${dateline}</span>${number > 0 ? `<span>Page ${number} of ${numbered.length}</span>` : ""}</p>
</header>
<main>
${body.join("\n").trim()}
</main>
<footer>
<p class="nameplate">Slowpaper</p>
<p class="end">${page.end}</p>
<nav aria-label="Pages"><ul>${links.join("")}</ul></nav>
</footer>
</body>
</html>
`;
}
