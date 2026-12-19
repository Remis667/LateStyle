import { put, head } from "@vercel/blob";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
if (!process.env.BLOB_READ_WRITE_TOKEN)
  throw Error("Missing private Blob credentials");
const dir = process.argv[2];
mkdirSync(dir, { recursive: false, mode: 0o700 });
const manifest = {};
for (const name of ["data", "wars", "w-1", "b-1", "d-1"]) {
  const r = await fetch("https://vzpstats.com/" + name + ".json", {
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  if (!r.ok) throw Error(name + " HTTP " + r.status);
  const bytes = Buffer.from(await r.arrayBuffer());
  const doc = JSON.parse(bytes);
  if (!doc.at || (name.endsWith("-1") && doc.srv !== 1))
    throw Error("Invalid snapshot " + name);
  const hash = createHash("sha256").update(bytes).digest("hex");
  const path = "vzp/1/" + name + "/" + hash + ".json";
  try {
    await put(path, bytes, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: false,
      contentType: "application/json",
    });
  } catch (e) {
    if ((await head(path)).size !== bytes.length) throw e;
  }
  manifest[name] = { path, hash, at: doc.at };
  writeFileSync(dir + "/" + name + ".json", bytes);
  console.log(name, bytes.length, doc.at);
  await delay(1500);
}
writeFileSync(dir + "/manifest.json", JSON.stringify(manifest));
