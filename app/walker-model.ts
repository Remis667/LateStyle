import * as T from "three";
import { DDSLoader } from "three/examples/jsm/loaders/DDSLoader.js";

// Identifiers in CodeWalker exports can be human-readable names or hash_XXXXXXXX.
export function resource(name: string) {
  const s = name
    .trim()
    .toLowerCase()
    .replace(/\.ydr$/, "");
  if (/^hash_[a-f0-9]{8}$/.test(s)) return s;
  if (!s) return "";
  let value = 0;
  for (let i = 0; i < s.length; i++) {
    value += s.charCodeAt(i);
    value += value << 10;
    value ^= value >>> 6;
  }
  value += value << 3;
  value ^= value >>> 11;
  value += value << 15;
  return "hash_" + (value >>> 0).toString(16).padStart(8, "0");
}
export function label(node: Element, selector: string) {
  return node.querySelector(selector)?.textContent?.trim() ?? "";
}
function value(node: Element, selector: string, fallback = 0) {
  return Number(
    node.querySelector(selector)?.getAttribute("value") ?? fallback,
  );
}
function vec(el: Element | null) {
  return new T.Vector3(
    ...["x", "y", "z"].map((k) => Number(el?.getAttribute(k) ?? NaN)),
  );
}
export type Placement = {
  name: string;
  position: T.Vector3;
  matrix: T.Matrix4;
};
export function placements(
  root: Element,
  east: number,
  north: number,
  radius: number,
) {
  const result: Placement[] = [];
  for (const item of root.querySelectorAll(":scope > entities > Item")) {
    const name = label(item, "archetypeName"),
      level = label(item, "lodLevel");
    if (!name || (level && !/(^|_)((ORPHAN)?HD)$/i.test(level))) continue;
    const position = vec(item.querySelector(":scope > position"));
    position.x -= east;
    position.y -= north;
    if (
      !position.toArray().every(Number.isFinite) ||
      Math.hypot(position.x, position.y) > radius
    )
      continue;
    const rot = item.querySelector(":scope > rotation");
    const q = rot
      ? new T.Quaternion(
          ...["x", "y", "z", "w"].map((k) =>
            Number(rot.getAttribute(k) ?? (k === "w" ? 1 : 0)),
          ),
        ).normalize()
      : new T.Quaternion();
    if (item.getAttribute("type") !== "CMloInstanceDef") q.invert();
    const xy = value(item, "scaleXY", 1),
      z = value(item, "scaleZ", 1);
    const matrix = new T.Matrix4().compose(
      position,
      q,
      new T.Vector3(xy, xy, z),
    );
    if (matrix.elements.every(Number.isFinite) && xy > 0 && z > 0)
      result.push({ name, position, matrix });
  }
  return result;
}

function readGeometry(item: Element) {
  const layout = item.querySelector("VertexBuffer > Layout");
  const text =
    label(item, "VertexBuffer > Data") || label(item, "VertexBuffer > Data2");
  const index = label(item, "IndexBuffer > Data");
  if (!layout || !text || !index) throw Error("vertex data");
  const fields = Array.from(layout.children, (n) => n.localName.toLowerCase());
  const position = fields.indexOf("position"),
    normal = fields.indexOf("normal"),
    tex = fields.indexOf("texcoord0");
  if (position < 0) throw Error("position");
  const rows = text.split(/\r?\n/);
  if (rows.length > 500000) throw Error("vertex limit");
  const xyz: number[] = [],
    uv: number[] = [],
    normals: number[] = [];
  const sizes = fields.map((f) =>
    f.startsWith("texcoord") ? 2 : /position|normal/.test(f) ? 3 : 4,
  );
  for (const row of rows) {
    if (!row.trim()) continue;
    // The XML writer separates vertex semantics by three spaces. Some exporters flatten whitespace.
    let attrs = row.trim().split(/\s{3,}/);
    if (attrs.length !== fields.length) {
      const values = row.trim().split(/\s+/);
      let start = 0;
      attrs = sizes.map((n) => {
        const out = values.slice(start, start + n);
        start += n;
        return out.join(" ");
      });
      if (start !== values.length) throw Error("layout");
    }
    const p = attrs[position].split(/\s+/).map(Number);
    xyz.push(p[0], p[1], p[2]);
    if (normal >= 0) {
      const n = attrs[normal].split(/\s+/).map(Number);
      normals.push(n[0], n[1], n[2]);
    }
    if (tex >= 0) {
      const t = attrs[tex].split(/\s+/).map(Number);
      uv.push(t[0], t[1]);
    }
  }
  const indices = index.split(/[\s,]+/).map(Number);
  if (
    !xyz.length ||
    !indices.length ||
    indices.length % 3 ||
    indices.length > 3000000 ||
    !xyz.every(Number.isFinite) ||
    !uv.every(Number.isFinite) ||
    !normals.every(Number.isFinite) ||
    !indices.every((i) => Number.isInteger(i) && i >= 0 && i < xyz.length / 3)
  )
    throw Error("geometry");
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setIndex(indices);
  if (uv.length) g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  if (normals.length)
    g.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  else g.computeVertexNormals();
  return g;
}

export function drawable(node: Element) {
  const shaders = Array.from(
    node.querySelectorAll(":scope > ShaderGroup > Shaders > Item"),
    (shader) => {
      const params = Array.from(shader.querySelectorAll("Parameters > Item"));
      const diffuse =
        params.find((p) =>
          /^diffusesampler$/i.test(p.getAttribute("name") ?? ""),
        ) ??
        params.find((p) =>
          /diffuse|albedo/i.test(p.getAttribute("name") ?? ""),
        );
      return diffuse ? label(diffuse, "Name") : "";
    },
  );
  const lod = ["High", "Medium", "Low", "VeryLow"]
    .map((l) => node.querySelector(":scope > DrawableModels" + l))
    .find((l) => l?.firstElementChild);
  if (!lod) throw Error("models");
  const parts: { geometry: T.BufferGeometry; diffuse: string }[] = [];
  let skipped = 0;
  for (const item of lod.querySelectorAll("Geometries > Item")) {
    try {
      parts.push({
        geometry: readGeometry(item),
        diffuse: shaders[value(item, "ShaderIndex")] ?? "",
      });
    } catch {
      skipped++;
    }
  }
  if (!parts.length) throw Error("empty model");
  return { parts, skipped };
}

export async function textureFile(file: File, renderer: T.WebGLRenderer) {
  let map: T.Texture;
  if (/\.dds$/i.test(file.name)) {
    const bytes = await file.arrayBuffer();
    const h = new DataView(bytes);
    if (
      h.getUint32(0, true) !== 0x20534444 ||
      h.getUint32(12, true) > 4096 ||
      h.getUint32(16, true) > 4096 ||
      h.getUint32(28, true) > 16
    )
      throw Error("DDS");
    const d = new DDSLoader().parse(bytes, true);
    if (!d.width || !d.height || !d.mipmaps.length || d.isCubemap)
      throw Error("DDS type");
    if (d.format === T.RGBAFormat)
      map = new T.DataTexture(d.mipmaps[0].data, d.width, d.height);
    else {
      if (
        !renderer.extensions.has("WEBGL_compressed_texture_s3tc") ||
        !(
          [
            T.RGB_S3TC_DXT1_Format,
            T.RGBA_S3TC_DXT1_Format,
            T.RGBA_S3TC_DXT3_Format,
            T.RGBA_S3TC_DXT5_Format,
          ] as number[]
        ).includes(d.format)
      )
        throw Error("DXT");
      map = new T.CompressedTexture(
        d.mipmaps,
        d.width,
        d.height,
        d.format as T.CompressedPixelFormat,
      );
    }
    if (
      d.mipmaps.length <
      1 + Math.floor(Math.log2(Math.max(d.width, d.height)))
    )
      map.minFilter = T.LinearFilter;
  } else {
    const image = await createImageBitmap(file);
    if (image.width > 4096 || image.height > 4096) {
      image.close();
      throw Error("texture size");
    }
    map = new T.Texture(image);
  }
  map.flipY = false;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}
