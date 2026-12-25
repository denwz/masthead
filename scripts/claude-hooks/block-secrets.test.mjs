import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, it } from "node:test";

const hook = path.join(import.meta.dirname, "block-secrets.sh");

/** @param {string} input */
const run = (input) => spawnSync(hook, { input, encoding: "utf8" });
/** @param {Record<string, unknown>} toolInput */
const call = (toolInput) => run(JSON.stringify({ tool_input: toolInput }));

// Each is put together here, so that no line of this file looks like a secret itself.
const filler = "a1B2c3D4e5F6g7H8i9J0k1L2";
/** @type {[string, string][]} */
const secrets = [
  ["a private key", ["-----BEGIN", "PRIVATE KEY-----"].join(" ")],
  ["an Anthropic key", `sk-${"ant"}-api03-${filler}`],
  ["a GitHub token", `gh${"p"}_${filler}`],
  ["a fine-grained GitHub token", `github_${"pat"}_${filler}`],
  ["a Supabase secret key", `sb_${"secret"}_${filler}`],
  ["a Supabase service role key", [`ey${"J"}${filler}`, `ey${"J"}${filler}`, filler].join(".")],
  ["an AWS key", `AK${"IA"}ABCDEFGHIJKLMNOP`],
  ["a database password", `postgres${"ql"}://postgres.abcd:${filler}@db.example.com:5432/postgres`],
];

describe("the secrets hook", () => {
  for (const [name, secret] of secrets) {
    it(`blocks ${name} and doesn't repeat it`, () => {
      const result = call({ file_path: "/repo/a.ts", content: `const key = "${secret}";` });
      assert.equal(result.status, 2);
      assert.ok(!result.stderr.includes(secret));
    });
  }

  const [, token] = /** @type {[string, string]} */ (secrets[2]);

  it("looks at edits, notebooks and commands too", () => {
    for (const field of ["new_string", "new_source", "command"]) {
      assert.equal(call({ [field]: `x\n${token}` }).status, 2, field);
    }
  });

  it("lets an edit take a secret out", () => {
    assert.equal(call({ file_path: "/repo/a.ts", old_string: token, new_string: "process.env.TOKEN" }).status, 0);
  });

  it("blocks .env files but not the example", () => {
    assert.equal(call({ file_path: "/repo/.env", content: "A=1" }).status, 2);
    assert.equal(call({ file_path: "/repo/services/ingest/.env.local", content: "A=1" }).status, 2);
    assert.equal(call({ file_path: "/repo/.env.example", content: "A=" }).status, 0);
  });

  it("lets ordinary text, local databases and placeholders through", () => {
    for (const text of [
      "export const words = 'The front page';",
      "INGEST_DATABASE_URL: postgres://postgres:postgres@localhost:5432/postgres",
      "postgresql://postgres.abcd:[YOUR-PASSWORD]@pooler.example.com:5432/postgres",
      "SUPABASE_SERVICE_ROLE_KEY: ${{ secrets.SUPABASE_SERVICE_ROLE_KEY }}",
    ]) {
      assert.equal(call({ command: text }).status, 0, text);
    }
  });

  it("blocks a call it can't read", () => assert.equal(run("not json").status, 2));
});
