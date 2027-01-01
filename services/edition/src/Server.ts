import { createServer, type Server, type ServerResponse } from "node:http";

import { type EditionStorage, latestPath } from "./Storage.ts";

/** Kept from spec 004, so a reader started with that address still gets the Paper's latest Edition. */
export const editionPath = "/edition.json";

const objectPath =
  /^\/(papers\/(?:shelf|site-lists|[a-z0-9-]+\/(?:latest|editions\/\d{4}-\d{2}-\d{2}|hours\/\d{4}-\d{2}-\d{2}T\d{2}Z|\d{4}-\d{2}-\d{2}T\d{2}Z-[a-z0-9-]+))\.json)$/;

function send(response: ServerResponse, status: number, text: string): void {
  response.writeHead(status, { "content-type": "text/plain; charset=utf-8" });
  response.end(text);
}

/**
 * Serves Editions from storage as the CDN will, at /papers/<paper>/latest.json,
 * /papers/<paper>/editions/<date>.json and /papers/<paper>/hours/<hour>Z.json, their full texts at
 * /papers/full-texts/<hour>Z-<paper>.json, the shelf at /papers/shelf.json and the lists of suggested sites at /papers/site-lists.json. Nothing is cached, so a new
 * build shows at once in development.
 */
export function createEditionServer(storage: EditionStorage, defaultPaperId: string): Server {
  return createServer((request, response) => {
    const url = request.url ?? "";
    const path = url === editionPath ? latestPath(defaultPaperId) : objectPath.exec(url)?.[1];
    if (request.method !== "GET" || path === undefined) {
      send(response, 404, `Only GET ${editionPath}, /papers/shelf.json and /papers/<paper>/… Editions are served.\n`);
      return;
    }
    storage.get(path).then(
      (bundle) => {
        if (bundle === null) {
          send(
            response,
            404,
            `Nothing at ${path} yet: run pnpm edition:deliver, or pnpm edition --paper ${defaultPaperId}.\n`,
          );
          return;
        }
        response.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
        response.end(bundle);
      },
      (error: unknown) => {
        console.error(`Could not read ${path}`, error);
        send(response, 500, "The Edition could not be read. See the server's log.\n");
      },
    );
  });
}
