import {
  Matrix4,
  Vector3,
  BufferGeometry,
  Float32BufferAttribute,
} from "three";

// Read CodeWalker YBN XML triangle meshes in GTA world coordinates.
// Keep imported files local. Only render the neighbourhood of the selected spawn.
export function collision(
  xml: string,
  east: number,
  north: number,
  limit: number,
) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error();
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) throw Error();
  const floats = (node: Element) =>
    node
      .textContent!.trim()
      .split(/[\s,]+/)
      .map(Number);
  const vertices: number[] = [];
  const heights: number[] = [];
  for (const source of doc.querySelectorAll("Vertices")) {
    const bound = source.parentElement!;
    const center = bound.querySelector(":scope > GeometryCenter");
    const polygons = bound.querySelector(":scope > Polygons");
    if (!center || !polygons) continue;
    const transform = new Matrix4().makeTranslation(
      ...(["x", "y", "z"].map((k) => Number(center.getAttribute(k))) as [
        number,
        number,
        number,
      ]),
    );
    for (let el: Element | null = bound; el; el = el.parentElement) {
      const matrix = el.querySelector(":scope > CompositeTransform");
      if (matrix) {
        const values = floats(matrix);
        if (values.length !== 16 || !values.every(Number.isFinite))
          throw Error();
        transform.premultiply(new Matrix4().fromArray(values));
      }
    }
    const data = floats(source);
    const v = new Vector3();
    for (let i = 0; i < data.length; i += 3) {
      v.fromArray(data, i).applyMatrix4(transform);
      data[i] = v.x - east;
      data[i + 1] = v.z;
      data[i + 2] = north - v.y;
    }
    for (const tri of polygons.querySelectorAll("Triangle")) {
      const ids = ["v1", "v2", "v3"].map(
        (k) => 3 * Number(tri.getAttribute(k) ?? NaN),
      );
      if (
        !ids.every((i) => Number.isInteger(i) && i >= 0 && i + 2 < data.length)
      )
        continue;
      const coords = ids.flatMap((i) => [data[i], data[i + 1], data[i + 2]]);
      if (
        !coords.every(Number.isFinite) ||
        !ids.some((i) => Math.hypot(data[i], data[i + 2]) < limit)
      )
        continue;
      for (const i of ids)
        if (Math.hypot(data[i], data[i + 2]) < limit * 0.16)
          heights.push(data[i + 1]);
      vertices.push(...coords);
      if (vertices.length > 1800000) throw Error();
    }
  }
  if (!vertices.length) throw Error();
  const ground = heights.length
    ? heights.sort((a, b) => a - b)[Math.floor(heights.length * 0.1)]
    : vertices[1];
  for (let i = 1; i < vertices.length; i += 3) vertices[i] -= ground;
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return { geometry, ground };
}
