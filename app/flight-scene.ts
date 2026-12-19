import { island, reliefHeight } from "./island";
import { districts } from "./gcl";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { blocks } from "../lib/flight-blocks";
import { guides } from "../lib/callouts";
import { sites, spawns } from "./forge";
import type { Point } from "./drawing";
import { loadArea, type LocalScene } from "./walker";

export type Probe = { name: string; coords: string };
export function createFlight(
  canvas: HTMLCanvasElement,
  name: string,
  world: boolean,
  points: Point[],
  ready: () => void,
  error: () => void,
  inspect: (probe?: Probe) => void,
  gcl = false,
) {
  const entire = name === "world";
  const district = districts.find((d) => d.name === name);
  // Fit each district in the central 60% of the flight surface.
  const [id, , , east, north, base] = entire
    ? [-1, 0, 0, island.east, island.north, 3]
    : district
      ? [
          -1,
          0,
          0,
          district.east,
          district.north,
          3 + Math.log2(560 / Math.max(district.w, district.h)),
        ]
      : spawns[name];
  const site = entire
    ? { x: 500, y: 500, ratio: 8 }
    : district
      ? { ...district, ratio: 2 ** (6 - base) }
      : sites.find((s) => s.name === name)!;
  const unit = 2.8125 / 2 ** (base - 3);
  const W = (entire ? 3600 : 1664) * unit,
    H = (entire ? 4600 : 976) * unit;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(58, 1, 0.18, W * 4);
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
    alpha: false,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  const sun = new T.DirectionalLight(0xffefdb, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -W * 0.62,
    right: W * 0.62,
    top: W * 0.62,
    bottom: -W * 0.62,
    near: 1,
    far: W * 3,
  });
  sun.shadow.normalBias = 0.15;
  sun.shadow.bias = -0.00035;
  const sky = new T.HemisphereLight(0xf6fbff, 0x9d9790, 1.25);
  const horizon = new T.Color(0xbad6e4);
  scene.background = horizon;
  scene.fog = new T.Fog(
    horizon,
    W * (entire ? 1.05 : 0.42),
    W * (entire ? 2.25 : 1.12),
  );
  scene.add(sky, sun);
  const texture = new T.TextureLoader().load(
    entire || district ? "/arenas/world.webp" : "/arenas/ref" + id + ".webp",
    () => {
      if (!disposed) {
        invalidate();
        ready();
      }
    },
    undefined,
    () => {
      if (!disposed) error();
    },
  );
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const floor = new T.Mesh(
    new T.PlaneGeometry(W, H),
    new T.MeshLambertMaterial({ map: texture }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const surround = entire
    ? texture
    : new T.TextureLoader().load(
        district ? "/arenas/world.webp" : "/arenas/low" + id + ".webp",
        invalidate,
      );
  surround.colorSpace = T.SRGBColorSpace;
  if (district) {
    for (const [map, extent] of [
      [texture, 1],
      [surround, 4],
    ] as const) {
      map.repeat.set(
        (W * extent) / (3600 * 2.8125),
        (H * extent) / (4600 * 2.8125),
      );
      map.offset.set(
        district.cx / 3600 - map.repeat.x / 2,
        1 - district.cy / 4600 - map.repeat.y / 2,
      );
    }
  }
  const out = new T.Mesh(
    new T.PlaneGeometry(W * 4, H * 4),
    new T.MeshLambertMaterial(entire ? { color: 0x0c2934 } : { map: surround }),
  );
  out.rotation.x = -Math.PI / 2;
  out.position.y = -0.08;
  // Draw distant water first so it never competes with the island depth buffer.
  if (entire) {
    out.renderOrder = -2;
    out.material.depthWrite = false;
  }
  scene.add(out);
  const solids: T.BufferGeometry[] = [];
  function addBlock(
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    angle: number,
  ) {
    const geo = g.index ? g.toNonIndexed() : g;
    geo.rotateY((-angle * Math.PI) / 180).translate(x, y, z);
    solids.push(geo);
    const p = geo.attributes.position,
      n = geo.attributes.normal,
      uv = geo.attributes.uv;
    for (let j = 0; j < p.count; j++) {
      // Align the facade courses to ground level even on rotated blocks.
      const u = p.getX(j) * n.getZ(j) - p.getZ(j) * n.getX(j);
      uv.setXY(j, u / 8, p.getY(j) / 6.5);
      if (n.getY(j) > 0.95)
        roofPoints.push(p.getX(j), p.getY(j) + 0.024, p.getZ(j));
    }
  }
  const roofPoints: number[] = [];
  if (entire) {
    for (const [index, cx, cy, , , level] of Object.values(spawns)) {
      const meters = island.unit / 2 ** (level - 3);
      for (const [x, z, w, d, a, h] of blocks[index] ?? []) {
        const px = (cx - 1800) * unit + (x / 370 - 0.5) * 1664 * meters;
        const pz = (cy - 2300) * unit + (z / 217 - 0.5) * 976 * meters;
        const size = (w / 370) * 1664 * meters;
        addBlock(
          d
            ? new T.BoxGeometry(size, h + 4, (d / 217) * 976 * meters)
            : new T.CylinderGeometry(size / 2, size / 2, h + 4, 16),
          px,
          reliefHeight(px, pz) + h / 2 - 2,
          pz,
          a,
        );
      }
    }
  }
  for (const [x, z, w, d, a, h] of blocks[id] ?? []) {
    const size = (w * W) / 370;
    addBlock(
      d
        ? new T.BoxGeometry(size, h, (d * H) / 217)
        : new T.CylinderGeometry(size / 2, size / 2, h, 18),
      (x / 370 - 0.5) * W,
      h * 0.5,
      (z / 217 - 0.5) * H,
      a,
    );
  }
  if (id === 6) {
    for (const [x, z] of [
      [85, 38],
      [145, 64],
      [215, 84],
      [253, 160],
      [124, 162],
      [181, 136],
      [300, 67],
      [37, 149],
    ]) {
      const tx = (x / 370 - 0.5) * W,
        tz = (z / 217 - 0.5) * H;
      addBlock(new T.CylinderGeometry(0.85, 2, 48, 10), tx, 24, tz, 0);
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3 + x;
        addBlock(
          new T.BoxGeometry(1, 34, 0.8).rotateZ(a),
          tx - 11 * Math.sin(a),
          48 + 11 * Math.cos(a),
          tz + 2,
          0,
        );
      }
    }
  }
  const facade = document.createElement("canvas");
  facade.width = 128;
  facade.height = 104;
  const wall = facade.getContext("2d")!;
  wall.fillStyle = "#c6bcae";
  wall.fillRect(0, 0, 128, 104);
  for (let y = 0; y < 104; y += 52) {
    wall.fillStyle = "#978d80";
    wall.fillRect(0, y, 128, 3);
    for (let x = 0; x < 128; x += 64) {
      wall.fillStyle = "#80796d";
      wall.fillRect(x + 11, y + 11, 39, 26);
      wall.fillStyle = "#495764";
      wall.fillRect(x + 13, y + 13, 35, 21);
      wall.fillStyle = "#e0d7ca";
      wall.fillRect(x + 30, y + 13, 2, 21);
      wall.fillRect(x + 9, y + 36, 43, 3);
    }
  }
  const walls = new T.CanvasTexture(facade);
  walls.wrapS = walls.wrapT = T.RepeatWrapping;
  walls.colorSpace = T.SRGBColorSpace;
  const body = new T.Mesh(
    solids.length ? mergeGeometries(solids) : new T.BufferGeometry(),
    new T.MeshLambertMaterial({ map: walls }),
  );
  body.castShadow = body.receiveShadow = true;
  const roofGeo = new T.BufferGeometry();
  roofGeo.setAttribute("position", new T.Float32BufferAttribute(roofPoints, 3));
  roofGeo.setAttribute(
    "uv",
    new T.Float32BufferAttribute(
      roofPoints.flatMap((v, i) =>
        i % 3 === 0 ? [v / W + 0.5, 0.5 - roofPoints[i + 2] / H] : [],
      ),
      2,
    ),
  );
  roofGeo.computeVertexNormals();
  const roof = new T.Mesh(
    roofGeo,
    new T.MeshLambertMaterial({
      map: texture,
      polygonOffset: true,
      polygonOffsetUnits: -2,
      polygonOffsetFactor: -1,
    }),
  );
  roof.receiveShadow = true;
  scene.add(body, roof);
  let imported: LocalScene | undefined;
  let altitude = (x: number, z: number) => 0;
  let terrain = false;
  let buildings = false;
  let collisions = false;
  const overlay = document.createElement("canvas");
  overlay.width = W / unit;
  overlay.height = H / unit;
  const pen = overlay.getContext("2d")!;
  pen.translate(overlay.width / 2, overlay.height / 2);
  const group = new T.Group();
  scene.add(group);
  const labels: { at: T.Vector3; text: string }[] = [];
  if (entire) {
    for (const loc of gcl ? districts : sites) {
      labels.push({
        text: loc.name,
        at: new T.Vector3(
          ((loc.x - 500) * 1.024 * unit) / 8,
          22,
          ((loc.y - 500) * 0.576 * unit) / 8,
        ),
      });
    }
    if (gcl)
      for (const d of districts)
        for (const { color, vertices } of d.sectors) {
          pen.beginPath();
          for (const [u, v] of vertices) pen.lineTo(u - 1800, v - 2300);
          pen.closePath();
          pen.fillStyle = color + "44";
          pen.fill();
          pen.strokeStyle = color;
          pen.lineWidth = 2;
          pen.stroke();
        }
  }
  if (district) {
    for (const { color, vertices } of district.sectors) {
      pen.beginPath();
      const shape = new T.Shape();
      vertices.forEach(([u, v], i) => {
        const x = (u - district.cx) * 2.8125,
          z = (v - district.cy) * 2.8125;
        pen.lineTo(x / unit, z / unit);
        if (i === 0) shape.moveTo(x, -z);
        else shape.lineTo(x, -z);
      });
      pen.closePath();
      pen.fillStyle = color + "42";
      pen.fill();
      pen.strokeStyle = color;
      pen.lineWidth = 3;
      pen.stroke();
      const edge = new T.Mesh(
        new T.ExtrudeGeometry(shape, { depth: W * 0.012, bevelEnabled: false }),
        new T.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.13,
          depthWrite: false,
          side: T.DoubleSide,
        }),
      );
      edge.rotation.x = -Math.PI / 2;
      group.add(edge);
    }
  }
  const guide = guides[name];
  if (guide) {
    const [a, b, c, d, e, f] = guide.matrix;
    for (const [text, x, y] of guide.labels) {
      labels.push({
        text,
        at: new T.Vector3(
          (a * x + c * y + e) * unit,
          10,
          (b * x + d * y + f) * unit,
        ),
      });
    }
    pen.save();
    pen.transform(a, b, c, d, e, f);
    pen.lineWidth = 2;
    pen.strokeStyle = "#fff9";
    for (const zone of guide.zones) {
      pen.beginPath();
      if (zone.length === 3) pen.arc(zone[0], zone[1], zone[2], 0, Math.PI * 2);
      else {
        for (let j = 0; j < zone.length; j += 2)
          pen.lineTo(zone[j], zone[j + 1]);
        pen.closePath();
      }
      pen.stroke();
    }
    pen.restore();
  }
  const factor = world ? 1 / site.ratio : 1;
  const routes = new Map<string, [number, number]>();
  pen.lineCap = "round";
  pen.lineJoin = "round";
  let num = 0;
  for (const p of points) {
    const x = (p.x - (world ? site.x : 500)) * 1.024 * factor,
      z = (p.y - (world ? site.y : 500)) * 0.576 * factor;
    const r = (p.size ?? 10) * 1.024 * factor;
    if (district && !p.path && (Math.abs(x) > 832 + r || Math.abs(z) > 488 + r))
      continue;
    pen.beginPath();
    pen.fillStyle = pen.strokeStyle = p.color ?? "white";
    pen.lineWidth = 3;
    if (p.path) {
      pen.lineWidth = Math.max(2, r);
      for (const [dx, dy] of p.path)
        pen.lineTo(x + dx * 1.024 * factor, z + dy * 1.024 * factor);
    } else if (p.tool === 2) {
      pen.arc(x, z, r / 2, 0, Math.PI * 2);
      pen.globalAlpha = 0.22;
      pen.fill();
      pen.globalAlpha = 1;
    } else {
      if (p.tool === 1) {
        const key = p.routeId ?? "",
          prev = routes.get(key);
        if (prev) {
          pen.moveTo(...prev);
          pen.lineTo(x, z);
          pen.stroke();
          pen.beginPath();
        }
        routes.set(key, [x, z]);
      } else
        labels.unshift({
          text: "#" + ++num,
          at: new T.Vector3(x * unit, 15, z * unit),
        });
      pen.arc(x, z, p.tool === 1 ? 5 : 12, 0, Math.PI * 2);
      pen.fill();
    }
    pen.stroke();
  }
  const ink = new T.CanvasTexture(overlay);
  ink.colorSpace = T.SRGBColorSpace;
  const marks = new T.Mesh(
    new T.PlaneGeometry(W, H),
    new T.MeshBasicMaterial({
      map: ink,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      opacity: 0.95,
    }),
  );
  marks.rotation.x = -Math.PI / 2;
  marks.position.y = 0.1;
  marks.renderOrder = 1;
  group.add(marks);
  const tagLayer =
    canvas.parentElement!.querySelector<HTMLElement>(".flightLabels")!;
  const tags = labels.map(({ text }) => {
    const node = document.createElement("span");
    node.textContent = text;
    tagLayer.append(node);
    return node;
  });
  const pin = new T.Group();
  const pinMaterial = new T.MeshBasicMaterial({ color: 0xffcd62 });
  const ring = new T.Mesh(new T.RingGeometry(1.4, 1.85, 32), pinMaterial);
  ring.rotation.x = -Math.PI / 2;
  const beam = new T.Mesh(
    new T.CylinderGeometry(0.18, 0.18, 12, 8),
    pinMaterial,
  );
  beam.position.y = 6;
  pin.add(beam, ring);
  pin.visible = false;
  scene.add(pin);
  let disposed = false,
    frame = 0,
    last = 0,
    yaw = 0,
    pitch = -0.67,
    drag: number | undefined,
    px = 0,
    py = 0,
    travel = 0;
  const keys = new Set<string>();
  const temp = new T.Vector3(),
    forward = new T.Vector3(),
    right = new T.Vector3(),
    delta = new T.Vector3();
  let width = 1,
    height = 1;
  function orient() {
    camera.rotation.order = "YXZ";
    camera.rotation.set(pitch, yaw, 0);
    camera.updateMatrixWorld();
  }
  function home() {
    yaw = 0;
    pitch = entire ? -0.65 : district ? -1.04 : -0.72;
    camera.position.set(
      0,
      W * (entire ? 0.26 : district ? 0.46 : 0.225) +
        Math.max(0, altitude(0, H * 0.43)),
      H * 0.43,
    );
    orient();
    invalidate();
  }
  function bound() {
    camera.position.x = T.MathUtils.clamp(camera.position.x, -W * 0.5, W * 0.5);
    if (entire)
      camera.position.z = T.MathUtils.clamp(camera.position.z, -H / 2, H / 2);
    const level = altitude(camera.position.x, camera.position.z);
    camera.position.y = T.MathUtils.clamp(
      camera.position.y,
      level + 1.7,
      Math.max(W * 0.85, level + W * 0.4),
    );
    camera.position.z = T.MathUtils.clamp(
      camera.position.z,
      -H * 0.55,
      H * 0.55,
    );
  }
  function invalidate() {
    if (!frame && !disposed && !document.hidden)
      frame = requestAnimationFrame(draw);
  }
  function speed() {
    if (!entire) return Math.max(10, W * 0.15);
    const p = camera.position;
    return T.MathUtils.clamp(60 + (p.y - altitude(p.x, p.z)) * 0.65, 60, 1550);
  }
  function draw(now: number) {
    frame = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (keys.size) {
      camera.getWorldDirection(forward);
      if (entire) forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      const axis = (a: string, b: string) =>
        Number(keys.has(a)) - Number(keys.has(b));
      delta
        .copy(forward)
        .multiplyScalar(axis("KeyW", "KeyS"))
        .addScaledVector(right, axis("KeyD", "KeyA"));
      delta.y += axis("KeyE", "KeyQ");
      camera.position.addScaledVector(
        delta.normalize(),
        speed() * dt * (keys.has("ShiftLeft") ? 2.8 : 1),
      );
      bound();
      if (delta.lengthSq()) invalidate();
    }
    orient();
    renderer.render(scene, camera);
    if (group.visible) {
      const used: number[][] = [];
      labels.forEach(({ at, text }, i) => {
        const pos = temp.copy(at).project(camera);
        const x = ((pos.x + 1) * width) / 2,
          y = ((1 - pos.y) * height) / 2;
        const w = Math.min(105, text.length * 3.8 + 10);
        const visible =
          pos.z < 1 &&
          pos.z > 0 &&
          x > w &&
          x < width - w &&
          y > 72 &&
          y < height - 82 &&
          !used.some(
            ([u, v, r]) => Math.abs(u - x) < r + w && Math.abs(v - y) < 24,
          );
        tags[i].hidden = !visible;
        if (visible) {
          tags[i].style.transform =
            "translate(-50%,-50%) translate(" +
            Math.round(x) +
            "px," +
            Math.round(y) +
            "px)";
          used.push([x, y, w]);
        }
      });
    }
  }
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!height || !width) return;
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.5, Math.sqrt(2100000 / (width * height))),
    );
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    invalidate();
  }
  function setTime(hour: number) {
    const a = ((hour - 6) * Math.PI) / 12,
      light = Math.sin(a),
      day = T.MathUtils.smoothstep(light, -0.2, 0.42);
    sun.position.set(Math.cos(a) * W, Math.max(0.12, light) * W, W * 0.32);
    sun.intensity = Math.max(0, light) * 1.9;
    sun.color.set(0xff974e).lerp(new T.Color(0xfff5e4), Math.max(0, light));
    sky.intensity = 0.56 + day * 1.18;
    sky.color.set(0x809bd6).lerp(new T.Color(0xf5f9ff), day);
    horizon
      .set(0x111927)
      .lerp(new T.Color(0xe7b48e), T.MathUtils.smoothstep(light, -0.22, 0.07))
      .lerp(new T.Color(0xb6d7e9), day);
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  }

  const events = new AbortController();
  const options = { signal: events.signal };
  function control(code: string, down: boolean) {
    if (down) keys.add(code);
    else keys.delete(code);
    invalidate();
  }
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (
        ["KeyW", "KeyS", "KeyA", "KeyD", "KeyQ", "KeyE", "ShiftLeft"].includes(
          e.code,
        )
      ) {
        e.preventDefault();
        control(e.code, true);
      }
    },
    options,
  );
  window.addEventListener("keyup", (e) => control(e.code, false), options);
  window.addEventListener(
    "blur",
    () => {
      keys.clear();
      drag = undefined;
    },
    options,
  );
  document.addEventListener(
    "visibilitychange",
    () => {
      keys.clear();
      invalidate();
    },
    options,
  );
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (!e.isPrimary) return;
      drag = e.pointerId;
      px = e.clientX;
      py = e.clientY;
      travel = 0;
      canvas.setPointerCapture(drag);
      canvas.focus({ preventScroll: true });
    },
    options,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerId !== drag) return;
      travel += Math.hypot(e.clientX - px, e.clientY - py);
      yaw -= (e.clientX - px) * 0.004;
      pitch = T.MathUtils.clamp(pitch - (e.clientY - py) * 0.004, -1.56, 1.45);
      px = e.clientX;
      py = e.clientY;
      invalidate();
    },
    options,
  );
  canvas.addEventListener(
    "pointercancel",
    () => {
      drag = undefined;
    },
    options,
  );
  canvas.addEventListener(
    "pointerup",
    (e) => {
      if (e.pointerId !== drag) return;
      drag = undefined;
      if (travel > 4) return;
      const rect = canvas.getBoundingClientRect();
      const ray = new T.Raycaster();
      ray.setFromCamera(
        new T.Vector2(
          ((e.clientX - rect.left) / width) * 2 - 1,
          1 - ((e.clientY - rect.top) / height) * 2,
        ),
        camera,
      );
      const hit = ray.intersectObjects(
        imported
          ? [
              ...(buildings ? [imported.root] : []),
              ...(collisions ? [imported.bounds] : []),
              ...(floor.visible ? [floor] : []),
            ]
          : [body, floor],
        true,
      )[0];
      if (hit) {
        if (imported) {
          const values = [east + hit.point.x, north - hit.point.z];
          if (hit.object !== floor || terrain)
            values.push(imported.ground + hit.point.y);
          inspect({
            name:
              hit.object.userData.archetypes?.[hit.instanceId ?? 0] ??
              hit.object.name,
            coords: values.map((n) => n.toFixed(2)).join(", "),
          });
        }
        pin.position.copy(hit.point);
        pin.position.y += 0.12;
        pin.visible = true;
        invalidate();
      }
    },
    options,
  );
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      camera.position.addScaledVector(
        camera.getWorldDirection(forward),
        -Math.sign(e.deltaY) * (entire ? speed() * 0.2 : W * 0.035),
      );
      bound();
      invalidate();
    },
    { ...options, passive: false },
  );
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  canvas.addEventListener("webglcontextlost", error, options);
  resize();
  home();
  setTime(14);
  const originalLabels = labels.map((label) => label.at.y);
  // PlaneGeometry is XY before its -90 degree rotation. Z is the new elevation.
  function updateGround() {
    const sample = terrain ? imported?.height : undefined;
    const datum = imported?.ground ?? 0;
    const schematic = entire && !imported;
    altitude = sample
      ? (x, z) => sample(east + x, north - z) - datum
      : schematic
        ? reliefHeight
        : () => 0;
    const relief = (
      plane: typeof floor | typeof marks,
      w: number,
      h: number,
      cols: number,
      rows: number,
    ) => {
      plane.geometry.dispose();
      plane.geometry = new T.PlaneGeometry(
        w,
        h,
        sample || schematic ? cols : 1,
        sample || schematic ? rows : 1,
      );
      if (!sample && !schematic) return;
      const p = plane.geometry.attributes.position;
      for (let i = 0; i < p.count; i++)
        p.setZ(i, altitude(p.getX(i), -p.getY(i)));
      plane.geometry.computeVertexNormals();
    };
    relief(floor, W, H, entire ? 240 : 208, entire ? 306 : 122);
    relief(marks, W, H, entire ? 240 : 208, entire ? 306 : 122);
    if (!entire) relief(out, W * 4, H * 4, 160, 96);
    // Cut the centre from the lower resolution surround to prevent it
    // from clipping through the surface on steep slopes.
    if (sample && !entire) {
      const keep: number[] = [];
      const idx = out.geometry.index!;
      for (let i = 0; i < idx.count; i += 3) {
        const tri = i / 3,
          col = Math.floor(tri / 2) % 160,
          row = Math.floor(tri / 320);
        if (col < 60 || col >= 100 || row < 36 || row >= 60)
          keep.push(idx.getX(i), idx.getX(i + 1), idx.getX(i + 2));
      }
      out.geometry.setIndex(keep);
    }
    for (const [i, label] of labels.entries())
      label.at.y = originalLabels[i] + altitude(label.at.x, label.at.z);
    bound();
  }
  if (entire) updateGround();
  function refresh() {
    if (imported) {
      imported.root.visible = buildings;
      imported.bounds.visible = collisions;
      floor.visible = true;
      // With survey meshes only, keep the map below the geometry.
      if (!terrain && collisions) {
        floor.position.y = -Math.max(1, W * 0.012);
        out.position.y = floor.position.y - 0.08;
      } else {
        floor.position.y = 0;
        out.position.y = -0.08;
      }
    }
    pin.visible = false;
    inspect();
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  }
  function release() {
    if (!imported) return;
    scene.remove(imported.root, imported.bounds);
    imported.dispose();
    imported = undefined;
  }
  function clearImport() {
    release();
    terrain = buildings = collisions = false;
    body.visible = roof.visible = floor.visible = true;
    floor.position.y = 0;
    out.position.y = -0.08;
    updateGround();
    refresh();
    home();
  }
  return {
    home,
    setTime,
    control,
    clearImport,
    clearPin() {
      inspect();
      pin.visible = false;
      invalidate();
    },
    show(value: boolean) {
      group.visible = value;
      tagLayer.hidden = !value;
      invalidate();
    },
    async load(
      files: File[],
      signal: AbortSignal,
      progress: (s: string) => void,
    ) {
      const next = await loadArea(
        files,
        east,
        north,
        W * 0.72,
        renderer,
        signal,
        progress,
      );
      if (disposed || signal.aborted) {
        next.dispose();
        throw Error("cancel");
      }
      release();
      imported = next;
      scene.add(next.root, next.bounds);
      terrain = next.report.terrain;
      buildings = !!next.report.objects;
      collisions = !buildings && !!next.report.collisions;
      body.visible = roof.visible = false;
      updateGround();
      refresh();
      home();
      return next.report;
    },
    layers(layer: "terrain" | "buildings" | "collisions", active: boolean) {
      if (layer === "terrain") {
        terrain = active;
        updateGround();
      }
      if (layer === "buildings") buildings = active;
      if (layer === "collisions") collisions = active;
      refresh();
    },
    dispose() {
      release();
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      events.abort();
      tagLayer.replaceChildren();
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      walls.dispose();
      texture.dispose();
      if (!entire) surround.dispose();
      ink.dispose();
      sun.shadow.dispose();
      renderer.dispose();
    },
  };
}
