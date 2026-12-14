import { readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";

export const editionPath = "/edition.json";

function isMissingFile(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

/** Serves the latest bundle at /edition.json, read fresh on every request so a new build shows at once. */
export function createEditionServer(latestPath: string): Server {
  return createServer((request, response) => {
    if (request.method !== "GET" || request.url !== editionPath) {
      response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      response.end(`Only GET ${editionPath} is served.\n`);
      return;
    }
    readFile(latestPath, { encoding: "utf8" }).then(
      (bundle) => {
        response.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
        response.end(bundle);
      },
      (error: unknown) => {
        if (isMissingFile(error)) {
          response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
          response.end("No Edition built yet: run pnpm edition --paper masthead-daily.\n");
          return;
        }
        console.error(`Could not read ${latestPath}`, error);
        response.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
        response.end("The latest Edition could not be read. See the server's log.\n");
      },
    );
  });
}
