import { grid } from "../lib/gcl-grid.mjs";
import sharp from "sharp";
import { readFile, mkdir } from "node:fs/promises";
const json = async (name) =>
  JSON.parse(await readFile("lib/" + name + ".json", "utf8"));
const frames = await json("arena-frames"),
  districts = await json("gcl-bounds");
// One world pixel covers 8 pixels at level 6. Work in registered world
// coordinates so changes of detail never move a road relative to a stroke.
const dest = "public/gcl-detail";
await mkdir(dest, { recursive: true });
sharp.concurrency(2);
sharp.cache({ memory: 48 });
const tiles = grid(districts);
const sources = [
  { file: "world", left: 0, top: 0, width: 3600, height: 4600, density: 1 },
];
for (const [id, x, y, , , base] of Object.values(frames)) {
  for (const [kind, level] of [
    ["low", base - 2],
    ["ref", base],
  ]) {
    if (level > 6) continue;
    const density = 2 ** (level - 3),
      width = 1664 / density,
      height = 976 / density;
    sources.push({
      file: kind + id,
      left: x - width / 2,
      top: y - height / 2,
      width,
      height,
      density,
    });
  }
}
sources.sort((a, b) => a.density - b.density);
const decoded = new Map();
async function crop(src, x, y, endX, endY) {
  const { file, density, left, top } = src;
  if (!decoded.has(file))
    decoded.set(
      file,
      await sharp("public/arenas/" + file + ".webp")
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true }),
    );
  const { data, info } = decoded.get(file);
  // Sharpen at the native sampling scale before resampling. Use overlapping
  // margins so local contrast and interpolation are continuous across tiles.
  let pipeline = sharp(data, { raw: info }).extract({
    left: (x - left) * density,
    top: (y - top) * density,
    width: (endX - x) * density,
    height: (endY - y) * density,
  });
  const raw = await pipeline
    .sharpen({ sigma: 1.05, m1: 1.05, m2: 1.85, x1: 4, y2: 16, y3: 22 })
    .raw()
    .toBuffer({ resolveWithObject: true });
  return sharp(raw.data, { raw: raw.info })
    .resize((endX - x) * 8, (endY - y) * 8, { kernel: "lanczos3" })
    .raw()
    .toBuffer({ resolveWithObject: true });
}
async function render(key) {
  const [i, j] = key.split("-").map(Number),
    x = i * 128 - 6,
    y = j * 128 - 6;
  const side = 140 * 8,
    rgb = Buffer.alloc(side * side * 3);
  for (const src of sources) {
    const l = Math.max(x, src.left),
      t = Math.max(y, src.top),
      r = Math.min(x + 140, src.left + src.width),
      b = Math.min(y + 140, src.top + src.height);
    if (l >= r || t >= b) continue;
    const { data, info } = await crop(src, l, t, r, b);
    for (let row = 0; row < info.height; row++) {
      const k = ((t - y) * 8 * side + (l - x) * 8 + row * side) * 3;
      data.copy(rgb, k, row * info.width * 3, (row + 1) * info.width * 3);
    }
  }
  // The 2-pixel bleed hides fractional-pixel seams while panning.
  await sharp(rgb, { raw: { width: side, height: side, channels: 3 } })
    .extract({ left: 46, top: 46, width: 1028, height: 1028 })
    .linear(1.07, -7)
    .webp({ quality: 93, effort: 2, smartSubsample: true })
    .toFile(dest + "/" + key + ".webp");
}
for (const key of tiles) await render(key);
console.log("Prepared", tiles.length, "GCL detail tiles");
