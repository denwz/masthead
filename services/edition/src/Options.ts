import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { type StarterPaper, starterPapers } from "@slowpaper/core";

import { folderStorage } from "./FolderStorage.ts";
import type { EditionStorage } from "./Storage.ts";
import { supabaseStorage } from "./SupabaseStorage.ts";

/** Local runs keep Editions here, inside this package and ignored by git. */
export const editionsDir = fileURLToPath(new URL("../.editions", import.meta.url));

export type EditionOptions = { paper: StarterPaper; cutoff: number };

export type ParsedOptions = { ok: true; options: EditionOptions } | { ok: false; message: string };

/** `--paper <id>` names the Paper; `--at <time>` sets the cutoff, which is otherwise now. */
export function parseEditionOptions(
  args: readonly string[],
  now: number,
  papers: readonly StarterPaper[] = starterPapers,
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

export type ParsedDeliverOptions = { ok: true; now: number; fallback: boolean } | { ok: false; message: string };

/**
 * `--at <time>` runs delivery as if it were that time; otherwise it is now. `--fallback` delivers the hour
 * whose on-time mark passed last, for the fallback run (ADR 0008).
 */
export function parseDeliverOptions(args: readonly string[], now: number): ParsedDeliverOptions {
  const { values } = parseArgs({
    args: [...args],
    options: { at: { type: "string" }, fallback: { type: "boolean", default: false } },
    strict: true,
  });
  const fallback = values.fallback;
  if (values.at === undefined) {
    return { ok: true, now, fallback };
  }
  const at = Date.parse(values.at);
  if (Number.isNaN(at)) {
    return { ok: false, message: `--at "${values.at}" is not a time, such as 2026-12-14T05:30:00Z.` };
  }
  return { ok: true, now: at, fallback };
}

const supabaseVariables = ["SUPABASE_URL", "EDITION_BUCKET", "SUPABASE_SERVICE_ROLE_KEY"] as const;

export type ConfiguredStorage = { ok: true; storage: EditionStorage } | { ok: false; message: string };

/** The Supabase bucket when all its variables are set; the local folder when none are. */
export function configuredStorage(
  environment: NodeJS.ProcessEnv = process.env,
  root: string = editionsDir,
): ConfiguredStorage {
  const missing = supabaseVariables.filter((name) => !environment[name]);
  if (missing.length === supabaseVariables.length) {
    return { ok: true, storage: folderStorage(root) };
  }
  if (missing.length > 0) {
    return { ok: false, message: `Supabase storage needs ${missing.join(", ")} as well.` };
  }
  const storage = supabaseStorage({
    url: environment.SUPABASE_URL as string,
    bucket: environment.EDITION_BUCKET as string,
    key: environment.SUPABASE_SERVICE_ROLE_KEY as string,
  });
  return { ok: true, storage };
}
