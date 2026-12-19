// Height samples in the binary format run south to north. CodeWalker writes XML
// rows in image order (north first). The minimum layer is the ground envelope.
type Bounds = [number, number, number];
type Grid = {
  width: number;
  height: number;
  min: Bounds;
  max: Bounds;
  data: Uint8Array;
  northFirst: boolean;
};
export type Surface = (east: number, north: number) => number;
const check = (w: number, h: number) => {
  if (
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    w < 2 ||
    h < 2 ||
    w * h > 16777216
  )
    throw Error("grid size");
};
function binary(data: ArrayBuffer): Grid {
  const v = new DataView(data);
  const le = v.getUint32(0, true) === 0x484d4150;
  if (v.getUint32(0, le) !== 0x484d4150 || v.getUint8(4) !== 1)
    throw Error("HMAP");
  const width = v.getUint16(12, le),
    height = v.getUint16(14, le);
  check(width, height);
  const vector = (i: number): Bounds => [
    v.getFloat32(i, le),
    v.getFloat32(i + 4, le),
    v.getFloat32(i + 8, le),
  ];
  const min = vector(16),
    max = vector(28),
    bytes = v.getUint32(40, le);
  if (bytes !== v.byteLength - 44) throw Error("length");
  const grid = new Uint8Array(width * height);
  if (v.getUint32(8, le)) {
    const start = 44 + height * 8,
      half = (v.byteLength - start) / 2;
    if (!Number.isInteger(half) || half < 0) throw Error("rows");
    for (let y = 0; y < height; y++) {
      const row = 44 + y * 8,
        left = v.getUint16(row, le),
        count = v.getUint16(row + 2, le),
        offset = v.getInt32(row + 4, le) + left;
      if (!count) continue;
      if (left + count > width || offset < 0 || offset + count > half)
        throw Error("row bounds");
      grid.set(
        new Uint8Array(data, start + half + offset, count),
        y * width + left,
      );
    }
  } else {
    if (bytes !== grid.length) throw Error("payload");
    grid.set(new Uint8Array(data, 44));
  }
  return { width, height, min, max, data: grid, northFirst: false };
}
function xml(root: Element): Grid {
  const dim = (s: string) =>
    Number(root.querySelector(s)?.getAttribute("value"));
  const width = dim("Width"),
    height = dim("Height");
  check(width, height);
  const vec = (name: string) =>
    ["x", "y", "z"].map((k) =>
      Number(root.querySelector(name)?.getAttribute(k) ?? NaN),
    ) as Bounds;
  const text =
    (root.querySelector("MinHeights") ?? root.querySelector("MaxHeights"))
      ?.textContent ?? "";
  const data = new Uint8Array(width * height);
  let offset = 0;
  for (const item of text.matchAll(/\S+/g)) {
    if (offset >= data.length || !/^[a-f0-9]{2}$/i.test(item[0]))
      throw Error("hex");
    data[offset++] = parseInt(item[0], 16);
  }
  if (offset !== data.length) throw Error("length");
  return {
    width,
    height,
    min: vec("BBMin"),
    max: vec("BBMax"),
    data,
    northFirst: true,
  };
}

export function heightmap(
  input: Element | ArrayBuffer,
  east: number,
  north: number,
): Surface {
  const {
    width: w,
    height: h,
    min,
    max,
    data,
    northFirst,
  } = input instanceof ArrayBuffer ? binary(input) : xml(input);
  if (
    !min.every(
      (n, i) => Number.isFinite(n) && Number.isFinite(max[i]) && max[i] > n,
    ) ||
    east < min[0] ||
    east > max[0] ||
    north < min[1] ||
    north > max[1]
  )
    throw Error("coverage");
  const sx = (w - 1) / (max[0] - min[0]),
    sy = (h - 1) / (max[1] - min[1]),
    sz = (max[2] - min[2]) / 255;
  return (x, y) => {
    const u = Math.max(0, Math.min(w - 1, (x - min[0]) * sx));
    const v = Math.max(
      0,
      Math.min(h - 1, (northFirst ? max[1] - y : y - min[1]) * sy),
    );
    const i = Math.min(w - 2, Math.floor(u)),
      j = Math.min(h - 2, Math.floor(v));
    const a = u - i,
      b = v - j,
      k = j * w + i;
    const val =
      a + b <= 1
        ? data[k] * (1 - a - b) + data[k + 1] * a + data[k + w] * b
        : data[k + w + 1] * (a + b - 1) +
          data[k + 1] * (1 - b) +
          data[k + w] * (1 - a);
    return min[2] + val * sz;
  };
}
