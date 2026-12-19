import pg from "pg";
import { put, get } from "@vercel/blob";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
if (!process.env.DATABASE_URL || !process.env.BLOB_READ_WRITE_TOKEN)
  throw Error("Missing credentials");
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const dump = {
  schema: readFileSync(new URL("vzp-001.sql", import.meta.url), "utf8"),
  tables: {},
};
try {
  await client.query("begin isolation level repeatable read read only");
  for (const t of [
    "runs",
    "servers",
    "players",
    "aliases",
    "families",
    "memberships",
    "maps",
    "matches",
    "participants",
    "revisions",
    "rating_history",
  ]) {
    dump.tables[t] = (
      await client.query(
        "select row_to_json(t)::text as row from vzp." + t + " t",
      )
    ).rows.map((v) => v.row);
  }
  await client.query("commit");
} finally {
  await client.end();
}
const bytes = gzipSync(JSON.stringify(dump));
const hash = createHash("sha256").update(bytes).digest("hex");
const path = "vzp/1/backups/" + hash + ".json.gz";
await put(path, bytes, {
  access: "private",
  addRandomSuffix: false,
  allowOverwrite: false,
});
const blob = await get(path, { access: "private", useCache: false });
assert(
  bytes.equals(Buffer.from(await new Response(blob.stream).arrayBuffer())),
);
console.log(path, bytes.length);
