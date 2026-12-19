// Replay trusted raw snapshots into an empty stats schema using the current importer.
import { get } from "@vercel/blob";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { writeFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const [, , dir, hash] = process.argv;
assert(/^[a-f0-9]{64}$/.test(hash));
async function read(path, expected) {
  const obj = await get(path, { access: "private", useCache: false });
  const bytes = Buffer.from(await new Response(obj.stream).arrayBuffer());
  assert.equal(createHash("sha256").update(bytes).digest("hex"), expected);
  return bytes;
}
const backup = JSON.parse(
  gunzipSync(await read("vzp/1/backups/" + hash + ".json.gz", hash)),
);
const { manifest } = backup.tables.runs
  .map((v) => JSON.parse(v))
  .filter((r) => r.report)
  .sort((a, b) => b.id - a.id)[0];
mkdirSync(dir, { mode: 0o700 });
for (const k of ["data", "wars", "w-1", "b-1", "d-1"]) {
  const item = manifest[k];
  assert.equal(item.path, "vzp/1/" + k + "/" + item.hash + ".json");
  writeFileSync(dir + "/" + k + ".json", await read(item.path, item.hash));
}
writeFileSync(dir + "/manifest.json", JSON.stringify(manifest));
