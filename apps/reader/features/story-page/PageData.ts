import { decodeHTML } from "entities/decode";

import { lettersOf } from "./Outline";

const script = /<script\b[^<>]*\bapplication\/ld\+json\b[^<>]*>([^]*?)<\/script/gi;

/** A name to sign in with, such as "jdevries", where the author's own name should stand. */
const accountName = /^[a-z\d_.-]+$/;

type Data = Record<string, unknown>;

function isData(value: unknown): value is Data {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function listOf(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [value];
}

function parsed(source: string): unknown {
  try {
    // Some pages break lines inside a text, which JSON doesn't allow.
    return JSON.parse(source.replace(/[\u0000-\u001f]/g, " "));
  } catch (error) {
    if (error instanceof SyntaxError) {
      return null;
    }
    throw error;
  }
}

/** A desk of the publisher's, such as "Courier News" of the Courier, is no author. */
export function isPublisher(name: string, publisher: string): boolean {
  const [one, other] = [lettersOf(name), lettersOf(publisher)];
  return other !== "" && (one.startsWith(other) || other.startsWith(one));
}

/** What a page tells search engines about its story: who wrote it, and often a copy of all its words. */
export function pageData(html: string): { authors: string[]; copy: string } {
  const things = [...html.matchAll(script)]
    .flatMap(([, source = ""]) => listOf(parsed(source)))
    .filter(isData)
    .flatMap((thing) => [thing, ...listOf(thing["@graph"]).filter(isData)]);
  const story = things.find((thing) => /(?:Article|Posting)$/.test(String(listOf(thing["@type"])[0])));
  const authors = listOf(story?.author).flatMap((author) => listOf(isData(author) ? author.name : author));
  const publisher = listOf(story?.publisher).find(isData)?.name;
  const copy = things.map((thing) => thing.articleBody).find((body) => typeof body === "string") ?? "";
  return {
    authors: authors
      .filter((name) => typeof name === "string")
      .map((name) => decodeHTML(name).trim())
      .filter((name) => name !== "" && !accountName.test(name) && !URL.canParse(name))
      .filter((name) => typeof publisher !== "string" || !isPublisher(name, publisher)),
    copy: decodeHTML(copy).replace(/<[^<>]*>/g, " "),
  };
}
