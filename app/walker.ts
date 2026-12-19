import * as T from "three";
import { collision } from "./collision";
import { heightmap, type Surface } from "./heightmap";
import {
  resource,
  label,
  placements,
  drawable,
  textureFile,
  type Placement,
} from "./walker-model";

export type Report = {
  objects: number;
  total: number;
  models: number;
  textures: number;
  triangles: number;
  collisions: number;
  terrain: boolean;
  missing: string[];
  skipped: number;
};
export type LocalScene = {
  root: T.Group;
  bounds: T.Group;
  ground: number;
  height?: Surface;
  report: Report;
  dispose: () => void;
};
export function usable(files: File[]) {
  return files.filter((f) =>
    /\.(?:xml|dds|png|webp|jpe?g)$|^heightmap.*\.dat$/i.test(f.name),
  );
}
const MB = 1024 * 1024;
const xml = (text: string) => {
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error("XML");
  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.querySelector("parsererror")) throw Error("XML");
  return doc.documentElement;
};
function mid(values: number[], fraction: number) {
  return values.sort((a, b) => a - b)[Math.floor(values.length * fraction)];
}

export async function loadArea(
  files: File[],
  east: number,
  north: number,
  radius: number,
  renderer: T.WebGLRenderer,
  signal: AbortSignal,
  progress: (file: string) => void,
): Promise<LocalScene> {
  const root = new T.Group(),
    bounds = new T.Group();
  const report: Report = {
    objects: 0,
    total: 0,
    models: 0,
    textures: 0,
    triangles: 0,
    collisions: 0,
    terrain: false,
    missing: [],
    skipped: 0,
  };
  const geometries = new Set<T.BufferGeometry>(),
    materials = new Set<T.Material>(),
    textures = new Map<string, T.Texture>();
  const dispose = () => {
    root.traverse((obj) => {
      if (obj instanceof T.InstancedMesh) obj.dispose();
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => {
      t.dispose();
      if (t.image instanceof ImageBitmap) t.image.close();
    });
    root.clear();
    bounds.clear();
  };
  try {
    let budget = 0,
      last = performance.now();
    async function check(file: File) {
      signal.throwIfAborted();
      if (file.size > 48 * MB || budget + file.size > 384 * MB)
        throw Error("size");
      budget += file.size;
      if (performance.now() - last > 32) {
        progress(file.name);
        await new Promise<void>((r) => setTimeout(r, 0));
        signal.throwIfAborted();
        last = performance.now();
      }
    }
    const images = new Map<string, File>(),
      models = new Map<string, File>();
    const dictionaries: File[] = [];
    const aliases = new Map<string, { model: string; dict: string }>();
    const entities: Placement[] = [];
    const slopes: { geometry: T.BufferGeometry; ground: number }[] = [];
    let height: Surface | undefined;
    for (const file of files) {
      const name = file.name.toLowerCase();
      if (/\.(dds|png|jpe?g|webp)$/.test(name)) {
        images.set(resource(name.replace(/\.[^.]+$/, "")), file);
        continue;
      }
      if (/\.(ydr|yft)\.xml$/.test(name)) {
        models.set(resource(name.slice(0, -8)), file);
        continue;
      }
      if (name.endsWith(".ydd.xml")) {
        dictionaries.push(file);
        continue;
      }
      if (name.endsWith(".ytd.xml")) continue; // DDS sidecars are named by the texture dictionary.
      try {
        await check(file);
        if (name.endsWith(".dat")) {
          if (!height)
            height = heightmap(await file.arrayBuffer(), east, north);
          continue;
        }
        const text = await file.text();
        if (
          name.endsWith(".ybn.xml") ||
          /<BoundsFile[\s>]/.test(text.slice(0, 400))
        ) {
          const part = collision(text, east, north, radius);
          geometries.add(part.geometry);
          const n = part.geometry.attributes.position.count / 3;
          if (report.triangles + n > 1500000) throw Error("bound limit");
          slopes.push(part);
          report.triangles += n;
          continue;
        }
        const doc = xml(text);
        if (doc.localName === "Heightmap") {
          if (!height) height = heightmap(doc, east, north);
        } else if (doc.localName === "CMapData") {
          const found = placements(doc, east, north, radius);
          if (entities.length + found.length > 20000)
            throw Error("entity limit");
          entities.push(...found);
        } else if (doc.localName === "CMapTypes") {
          for (const it of doc.querySelectorAll("archetypes > Item")) {
            const key = resource(label(it, ":scope > name"));
            if (key)
              aliases.set(key, {
                model: resource(label(it, ":scope > assetName")) || key,
                dict: resource(label(it, ":scope > drawableDictionary")),
              });
          }
        } else report.skipped++;
      } catch {
        signal.throwIfAborted();
        report.skipped++;
      }
    }
    report.total = entities.length;
    report.terrain = !!height;
    report.collisions = slopes.length;
    const batches = new Map<string, Placement[]>(),
      neededDicts = new Set<string>();
    for (const entity of entities) {
      const key = resource(entity.name),
        alias = aliases.get(key);
      if (alias?.dict) neededDicts.add(alias.dict);
      const model = alias?.model || key;
      const batch = batches.get(model) ?? [];
      batch.push(entity);
      batches.set(model, batch);
    }
    const ordered = entities
      .slice()
      .sort(
        (a, b) =>
          Math.hypot(a.position.x, a.position.y) -
          Math.hypot(b.position.x, b.position.y),
      );
    const ground = height
      ? height(east, north)
      : slopes.length
        ? mid(
            slopes.map((x) => x.ground),
            0.5,
          )
        : ordered.length
          ? mid(
              ordered.slice(0, 48).map((o) => o.position.z),
              0.12,
            )
          : 0;
    const boundMat = new T.MeshLambertMaterial({
      color: 0xb3bdc4,
      flatShading: true,
      side: T.DoubleSide,
    });
    materials.add(boundMat);
    for (const s of slopes) {
      const mesh = new T.Mesh(s.geometry, boundMat);
      mesh.name = "YBN";
      mesh.position.y = s.ground - ground;
      mesh.receiveShadow = mesh.castShadow = true;
      bounds.add(mesh);
    }
    const failedTextures = new Set<string>();
    let textureBytes = 0;
    async function diffuse(name: string) {
      if (!name) return null;
      const hash = resource(name);
      if (textures.has(hash)) return textures.get(hash)!;
      if (failedTextures.has(hash)) return null;
      const img = images.get(hash);
      if (!img) {
        failedTextures.add(hash);
        return null;
      }
      try {
        if (textureBytes >= 144 * MB || img.size > 24 * MB)
          throw Error("texture budget");
        await check(img);
        const map = await textureFile(img, renderer);
        const weight =
          map.image.width *
          map.image.height *
          (map instanceof T.CompressedTexture ? 1.4 : 5.34);
        if (weight + textureBytes > 144 * MB) {
          map.dispose();
          if (map.image instanceof ImageBitmap) map.image.close();
          throw Error("texture budget");
        }
        textureBytes += weight;
        textures.set(hash, map);
        report.textures++;
        return map;
      } catch {
        signal.throwIfAborted();
        failedTextures.add(hash);
        return null;
      }
    }
    // Convert the Z-up GTA coordinates once per instance, retaining the original
    // placement offsets and avoiding a copy of the model for every building.
    const basis = new T.Matrix4()
      .makeRotationX(-Math.PI / 2)
      .setPosition(0, -ground, 0);
    async function attach(node: Element, key: string) {
      const instances = batches.get(key);
      if (!instances?.length) return;
      const { parts, skipped } = drawable(node);
      report.skipped += skipped;
      let count = 0;
      for (const p of parts) {
        count += (p.geometry.index!.count / 3) * instances.length;
        geometries.add(p.geometry);
      }
      if (
        count + report.triangles > 1500000 ||
        root.children.length + parts.length > 1600
      )
        throw Error("scene budget");
      const names = instances.map((p) => p.name);
      for (const { geometry, diffuse: sampler } of parts) {
        const map = geometry.attributes.uv ? await diffuse(sampler) : null;
        const mat = new T.MeshLambertMaterial({
          map,
          color: map ? 0xffffff : 0xc7c4b9,
          side: T.DoubleSide,
          alphaTest: 0.4,
        });
        materials.add(mat);
        const obj = new T.InstancedMesh(geometry, mat, instances.length);
        obj.name = instances[0].name;
        obj.userData.archetypes = names;
        const temp = new T.Matrix4();
        for (const [i, instance] of instances.entries())
          obj.setMatrixAt(i, temp.multiplyMatrices(basis, instance.matrix));
        obj.instanceMatrix.needsUpdate = true;
        obj.receiveShadow = obj.castShadow = true;
        root.add(obj);
      }
      report.models++;
      report.objects += instances.length;
      report.triangles += count;
      batches.delete(key);
    }
    for (const [key] of batches) {
      const file = models.get(key);
      if (!file) continue;
      try {
        await check(file);
        const node = xml(await file.text());
        await attach(
          node.localName === "Fragment"
            ? node.querySelector(":scope > Drawable")!
            : node,
          key,
        );
      } catch {
        signal.throwIfAborted();
        report.skipped++;
      }
    }
    dictionaries.sort(
      (a, b) =>
        Number(neededDicts.has(resource(b.name.slice(0, -8)))) -
        Number(neededDicts.has(resource(a.name.slice(0, -8)))),
    );
    for (const file of dictionaries) {
      if (!batches.size) break;
      try {
        await check(file);
        const doc = xml(await file.text());
        for (const child of doc.children) {
          const key = resource(label(child, ":scope > Name"));
          if (!batches.has(key)) continue;
          try {
            await attach(child, key);
          } catch {
            signal.throwIfAborted();
            report.skipped++;
          }
        }
      } catch {
        signal.throwIfAborted();
        report.skipped++;
      }
    }
    signal.throwIfAborted();
    report.skipped += failedTextures.size;
    report.missing = Array.from(batches.values(), (v) => v[0].name).slice(
      0,
      12,
    );
    if (!height && !slopes.length && !root.children.length)
      throw Error(report.missing.length ? "models" : "area");
    return { root, bounds, ground, height, report, dispose };
  } catch (e) {
    dispose();
    throw e;
  }
}
