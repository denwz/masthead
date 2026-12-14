import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { type ProvisionalPaper, provisionalPapers } from "./Paper.ts";

/** Bundles are written here, inside this package and ignored by git. */
export const editionsDir = fileURLToPath(new URL("../.editions", import.meta.url));
export const latestBundlePath = `${editionsDir}/latest.json`;

export type EditionOptions = { paper: ProvisionalPaper; cutoff: number };

export type ParsedOptions = { ok: true; options: EditionOptions } | { ok: false; message: string };

/** `--paper <id>` names the Paper; `--at <time>` sets the cutoff, which is otherwise now. */
export function parseEditionOptions(
  args: readonly string[],
  now: number,
  papers: readonly ProvisionalPaper[] = provisionalPapers,
): ParsedOptions {
  const { values } = parseArgs({
    args: [...args],
    options: { paper: { type: "string" }, at: { type: "string" } },
    strict: true,
  });
  const known = `Known Papers: ${papers.map((paper) => paper.id).join(", ")}.`;
  if (values.paper === undefined) {
    return { ok: false, message: `Name a Paper with --paper. ${known}` };
  }
  const paper = papers.find((candidate) => candidate.id === values.paper);
  if (paper === undefined) {
    return { ok: false, message: `Unknown Paper "${values.paper}". ${known}` };
  }
  if (values.at === undefined) {
    return { ok: true, options: { paper, cutoff: now } };
  }
  const cutoff = Date.parse(values.at);
  if (Number.isNaN(cutoff)) {
    return { ok: false, message: `--at "${values.at}" is not a time, such as 2026-12-14T06:30:00Z.` };
  }
  return { ok: true, options: { paper, cutoff } };
}

/** Where a bundle is kept: one file per Paper and date, and the latest one, which pnpm edition:serve serves. */
export function bundlePaths(
  paperId: string,
  date: string,
  dir: string = editionsDir,
): { dated: string; latest: string } {
  return { dated: `${dir}/${paperId}-${date}.json`, latest: `${dir}/latest.json` };
}
