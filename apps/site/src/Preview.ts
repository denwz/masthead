import { createServer } from "node:http";
import path from "node:path";

import { fileAt } from "./Pages.ts";
import { buildSite, contentFolder } from "./Site.ts";

const port = Number(process.env.SITE_PORT ?? 8091);
const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".webp": "image/webp",
};

// pnpm runs this in apps/site; a folder is given relative to where pnpm was started.
const drafts = process.argv.slice(2).map((folder) => path.resolve(process.env.INIT_CWD ?? ".", folder));
const { files, faults } = await buildSite([contentFolder, ...drafts]);

createServer((request, response) => {
  const file = fileAt(request.url ?? "/");
  const found = files.has(file);
  const type = found ? types[path.extname(file)] : types[".html"];
  response.writeHead(found ? 200 : 404, { "content-type": type ?? "application/octet-stream" });
  response.end(files.get(found ? file : "404.html"));
}).listen(port, "localhost", () => {
  console.log(`Previewing the site at http://localhost:${port}`);
  if (faults.length > 0) console.log(`Before it can be published:\n${faults.join("\n")}`);
});
