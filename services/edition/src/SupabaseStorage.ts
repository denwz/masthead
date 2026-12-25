import type { EditionStorage } from "./Storage.ts";

export type SupabaseStorageConfig = {
  /** The project's URL, such as https://abcd.supabase.co. */
  url: string;
  bucket: string;
  /** The service role key, which may write to the bucket. Never logged. */
  key: string;
};

/** How many objects one delete request names; Supabase takes up to 1,000. */
const removeBatch = 500;

/** How many names one list request asks for. */
const listPage = 1000;

export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

/** Supabase answers some errors with HTTP 400 and the real status in the body. */
async function statusOf(response: Response): Promise<{ status: number; text: string }> {
  const text = await response.text();
  try {
    const body: unknown = JSON.parse(text);
    if (typeof body === "object" && body !== null && "statusCode" in body) {
      return { status: Number(body.statusCode), text };
    }
  } catch {
    // Not JSON: the HTTP status stands, and the text goes into the error below.
  }
  return { status: response.status, text };
}

/**
 * Editions in a Supabase Storage bucket (spec 005, decision 2), through its REST API. The bucket is
 * public, so readers download through Supabase's CDN with no key.
 */
export function supabaseStorage(config: SupabaseStorageConfig, fetchImpl: Fetcher = fetch): EditionStorage {
  const base = `${config.url.replace(/\/+$/, "")}/storage/v1/object`;
  const auth = { authorization: `Bearer ${config.key}`, apikey: config.key };
  return {
    description: `the Supabase bucket ${config.bucket}`,
    put: async (path, body, { cacheControl, overwrite }) => {
      const response = await fetchImpl(`${base}/${config.bucket}/${path}`, {
        method: "POST",
        headers: {
          ...auth,
          "content-type": "application/json",
          "cache-control": cacheControl,
          "x-upsert": overwrite ? "true" : "false",
        },
        body,
      });
      if (response.ok) {
        return "written";
      }
      const { status, text } = await statusOf(response);
      if (status === 409 && !overwrite) {
        return "exists";
      }
      throw new Error(`Uploading ${path} to ${config.bucket} failed with ${status}: ${text}`);
    },
    get: async (path) => {
      const response = await fetchImpl(`${base}/authenticated/${config.bucket}/${path}`, { headers: auth });
      if (response.ok) {
        return response.text();
      }
      const { status, text } = await statusOf(response);
      if (status === 404) {
        return null;
      }
      throw new Error(`Reading ${path} from ${config.bucket} failed with ${status}: ${text}`);
    },
    list: async (folder) => {
      const names: string[] = [];
      for (let offset = 0; ;) {
        const response = await fetchImpl(`${base}/list/${config.bucket}`, {
          method: "POST",
          headers: { ...auth, "content-type": "application/json" },
          body: JSON.stringify({ prefix: folder, limit: listPage, offset, sortBy: { column: "name", order: "asc" } }),
        });
        if (!response.ok) {
          const { status, text } = await statusOf(response);
          throw new Error(`Listing ${folder} in ${config.bucket} failed with ${status}: ${text}`);
        }
        const entries = (await response.json()) as { name: string; id: string | null }[];
        if (entries.length === 0) {
          return names;
        }
        // A folder within this one comes back as an entry without an id.
        names.push(...entries.filter((entry) => entry.id !== null).map((entry) => entry.name));
        offset += entries.length;
      }
    },
    remove: async (paths) => {
      for (let start = 0; start < paths.length; start += removeBatch) {
        const prefixes = paths.slice(start, start + removeBatch);
        const response = await fetchImpl(`${base}/${config.bucket}`, {
          method: "DELETE",
          headers: { ...auth, "content-type": "application/json" },
          body: JSON.stringify({ prefixes }),
        });
        if (!response.ok) {
          const { status, text } = await statusOf(response);
          throw new Error(`Deleting ${prefixes.length} objects from ${config.bucket} failed with ${status}: ${text}`);
        }
      }
    },
  };
}
