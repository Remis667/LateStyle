import { Callouts } from "./callouts";
import { branding } from "./branding";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
  type PointerEvent,
} from "react";

// Asset id, spawn pixel on the local overview, and original Forge coordinates.
export const spawns: Record<
  string,
  [number, number, number, number, number, number]
> = {
  Мусорка: [0, 1628, 3614, -485.96422142214215, -1694.9679342934287, 6],
  "Тупик Миррор": [1, 2279, 3213, 1344.8047929792979, -568.0974347434737, 6],
  "Малая нефть": [2, 2345, 3765, 1532.0305468046804, -2120.7527002700263, 7],
  Татушка: [3, 2280, 3618, 1349.5513613861388, -1707.098053555355, 7],
  "Сенди Шорс": [4, 2443, 1647, 1809.08950270027, 3837.24544329433, 7],
  Байкерка: [5, 1823, 1695, 61.83255449578605, 3701.7172074235004, 8],
  Ветряки: [6, 2567, 2269, 2156.1224139431188, 2087.538947854325, 6],
  Муравейник: [7, 1916, 3734, 325.52317731773184, -2033.5564806480643, 7],
  Мясо: [8, 1761, 3802, -110.98531728172811, -2223.9466134113404, 7],
  "Палето Бей": [9, 1722, 766, -219.6289941494149, 6315.657346984699, 7],
  Лесопилка: [10, 1612, 1131, -529.476894574075, 5288.911669320785, 6],
  "Миррор Парк": [11, 2204, 3241, 1136.3073807380738, -645.2731210621056, 7],
  Киностудия: [12, 1399, 3197, -1128.6847434743474, -521.6865436543649, 6],
  "Биз стройка": [13, 2164, 2172, 1022.2139401440145, 2360.886869936994, 7],
};
export function spawnURL(name: string) {
  const [, , , x, y, z] = spawns[name];
  return `https://forge.plebmasters.de/map/?x=${x}&y=${y}&z=${z}&b=Realmap&o=`;
}
type XY = { x: number; y: number };
type Camera = XY & { zoom: number };
const home = { x: 500, y: 500, zoom: 0 };
const distance = (a: XY, b: XY) =>
  Math.hypot(a.x - b.x, ((a.y - b.y) * 9) / 16);
const midpoint = (a: XY, b?: XY) =>
  b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : a;

// World drafts use a single level-6 frame centred on the 3600 × 4600 overview.
// Fit the full map width, preserving the original 16:9 draft coordinates.
const worldZoom = Math.log2(1024 / 3600) - 3;
const lateAnchor = {
  x: 500 + ((1250 - 1800) * 8000) / 1024,
  y: 500 + ((1910 - 2300) * 8000) / 576,
};
const overviewY = 2300;
// Crop the unused ocean outside the island, keeping the terrain at its native aspect.
const overview = {
  x: 500 + ((1900 - 1800) * 8000) / 1024,
  y: 500 + ((2350 - 2300) * 8000) / 576,
  zoom: Math.log2(1024 / 2850) - 3,
};
const ease = (t: number) => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};
export const sites = Object.entries(spawns).map(
  ([name, [id, x, y, , , base]]) => {
    const ratio = 2 ** (6 - base);
    const logo = branding(name);
    const center = {
      x: 500 + ((x - 1800) * 8000) / 1024,
      y: 500 + ((y - 2300) * 8000) / 576,
    };
    return {
      name,
      id,
      ...center,
      logo,
      ratio,
      camera: { ...center, zoom: Math.min(2, logo.zoom + base - 6) },
      transform: `translate(${center.x} ${center.y}) scale(${ratio}) translate(-500 -500)`,
    };
  },
);

export function useForge(
  name: string,
  canvas: RefObject<HTMLButtonElement | null>,
  handleWheel: (event: WheelEvent) => boolean,
  onOverview?: () => void,
) {
  const world = name === "world";
  const [aspect, setAspect] = useState(world ? 1 : 16 / 9);
  useLayoutEffect(() => {
    const node = canvas.current;
    if (!node || !name) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) setAspect(width / height);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [name, canvas]);
  const vertical = 16 / 9 / aspect;
  // Keep the original cartographic proportions at every zoom and viewport size.
  const scaleYAt = (zoom: number) => 2 ** zoom;
  const scaleAt = scaleYAt;
  const initial = world ? overview : { ...home, zoom: branding(name).zoom };
  const flight = useRef(0);
  function stop() {
    cancelAnimationFrame(flight.current);
    flight.current = 0;
  }
  const [camera, updateCamera] = useState<Camera>(initial);
  const pointers = useRef(new Map<number, XY>());
  const gesture = useRef<{
    start: XY;
    distance: number;
    cam: Camera;
    moved: boolean;
  } | null>(null);
  const [, cx, cy, , , base] = spawns[name] ?? [0, 1800, 2300, 0, 0, 6];
  const factor = 2 ** (base - 3);
  const scale = scaleAt(camera.zoom);
  function setCamera(next: Camera | ((prev: Camera) => Camera)) {
    stop();
    moveCamera(next);
  }
  function moveCamera(next: Camera | ((prev: Camera) => Camera)) {
    updateCamera((prev) => {
      const cam = typeof next === "function" ? next(prev) : next;
      const zoom = name
        ? Math.max(worldZoom + 6 - base - (world ? 0.65 : 0), cam.zoom)
        : cam.zoom;
      const radius = 500 / scaleAt(zoom);
      function bound(
        value: number,
        center: number,
        extent: number,
        pixels: number,
      ) {
        const ratio = (factor * 1000) / pixels;
        const margin = Math.min(
          (pixels === 576 ? (500 * vertical) / scaleYAt(zoom) : radius) + ratio,
          (extent * ratio) / 2,
        );
        return Math.max(
          500 - center * ratio + margin,
          Math.min(value, 500 + (extent - center) * ratio - margin),
        );
      }
      return {
        zoom,
        x: bound(cam.x, cx, 3600, 1024),
        y: bound(cam.y, cy, 4600, 576),
      };
    });
  }
  function fly(from: Camera, to: Camera) {
    stop();
    const span = Math.max(Math.abs(from.x - to.x), Math.abs(from.y - to.y));
    const high = Math.max(
      worldZoom + 6 - base,
      Math.min(from.zoom, to.zoom, Math.log2(640 / Math.max(1, span))),
    );
    const lift = from.zoom - high > 0.05;
    const descent = to.zoom - high > 0.05;
    if (
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      (!lift && !descent && span * scale < 1)
    ) {
      moveCamera(to);
      return;
    }
    // Pull up, travel at altitude, then settle directly over the spawn.
    const duration = lift && descent ? 1550 : 1150;
    const riseEnd = lift ? (descent ? 0.32 : 0.7) : 0;
    const start = performance.now();
    function tick(now: number) {
      const t = (now - start) / duration;
      if (t >= 1) {
        flight.current = 0;
        moveCamera(to);
        return;
      }
      const travel = ease((t - riseEnd * 0.55) / (descent ? 0.46 : 0.61));
      const up = lift ? ease(t / riseEnd) : 1;
      const down = ease((t - (lift ? 0.51 : 0.22)) / (lift ? 0.49 : 0.78));
      moveCamera({
        x: from.x + (to.x - from.x) * travel,
        y: from.y + (to.y - from.y) * travel,
        zoom: from.zoom + (high - from.zoom) * up + (to.zoom - high) * down,
      });
      flight.current = requestAnimationFrame(tick);
    }
    moveCamera(from);
    flight.current = requestAnimationFrame(tick);
  }

  useLayoutEffect(() => {
    // A card opens a fresh editor in spawn-relative coordinates.
    if (name && !world) {
      fly(
        {
          x: 500 + ((1800 - cx) * factor * 1000) / 1024,
          y: 500 + ((overviewY - cy) * factor * 1000) / 576,
          zoom: worldZoom + 6 - base,
        },
        initial,
      );
    }
    const node = canvas.current;
    node?.addEventListener("pointerdown", stop, true);
    node?.addEventListener("keydown", stop, true);
    return () => {
      stop();
      node?.removeEventListener("pointerdown", stop, true);
      node?.removeEventListener("keydown", stop, true);
    };
  }, [name]);

  const width = 1000 / scale;
  const height = (1000 * vertical) / scaleYAt(camera.zoom);
  const offsetX = camera.x - width / 2,
    offsetY = camera.y - height / 2;
  const screen = (e: { clientX: number; clientY: number }) => {
    const r = canvas.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * 1000) / r.width,
      y: 500 + ((e.clientY - r.top) / r.height - 0.5) * 1000 * vertical,
    };
  };
  function navigate(cam: Camera, from: XY, to: XY, change: number) {
    const zoom = Math.min(
      8 - base,
      Math.max(worldZoom + 6 - base - (world ? 0.65 : 0), cam.zoom + change),
    );
    return {
      zoom,
      x:
        cam.x +
        (from.x - 500) / scaleAt(cam.zoom) -
        (to.x - 500) / scaleAt(zoom),
      y:
        cam.y +
        (from.y - 500) / scaleYAt(cam.zoom) -
        (to.y - 500) / scaleYAt(zoom),
    };
  }
  // Only deliberate zoom-out gestures may leave a district. Flyovers also cross this zoom.
  const overviewLimit = 2.85 - base;
  function zoomBy(amount: number, anchor: XY = home) {
    if (
      world &&
      amount < 0 &&
      camera.zoom + amount <= overviewLimit &&
      onOverview
    ) {
      onOverview();
      return;
    }
    setCamera((cam) => navigate(cam, anchor, anchor, amount));
  }
  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    function wheel(e: WheelEvent) {
      e.preventDefault();
      if (!handleWheel(e) && name && !pointers.current.size)
        zoomBy(Math.max(-1, Math.min(1, -e.deltaY / 240)), screen(e));
    }
    node.addEventListener("wheel", wheel, { passive: false });
    return () => node.removeEventListener("wheel", wheel);
  }, [name, handleWheel]);

  function begin(e: PointerEvent<HTMLButtonElement>, continued = false) {
    stop();
    pointers.current.set(e.pointerId, screen(e));
    const [a, b] = Array.from(pointers.current.values());
    gesture.current = {
      cam: camera,
      start: midpoint(a, b),
      distance: b ? distance(a, b) : 0,
      moved: continued || !!b,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function pan(e: PointerEvent<HTMLButtonElement>) {
    const active = gesture.current;
    if (!active || !pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, screen(e));
    const [a, b] = Array.from(pointers.current.values());
    const mid = midpoint(a, b);
    if (!active.moved && distance(active.start, mid) < 6) return;
    active.moved = true;
    const delta =
      b && active.distance
        ? Math.log2(Math.max(1, distance(a, b)) / active.distance)
        : 0;
    if (
      world &&
      delta < 0 &&
      active.cam.zoom + delta <= overviewLimit &&
      onOverview
    ) {
      gesture.current = null;
      onOverview();
      return;
    }
    setCamera(navigate(active.cam, active.start, mid, delta));
  }
  function end(e: PointerEvent<HTMLButtonElement>) {
    if (!pointers.current.delete(e.pointerId)) return true;
    const moved = gesture.current?.moved;
    const [a, b] = Array.from(pointers.current.values());
    gesture.current = a
      ? {
          cam: camera,
          start: midpoint(a, b),
          distance: b ? distance(a, b) : 0,
          moved: true,
        }
      : null;
    return moved;
  }
  return {
    begin,
    pan,
    end,
    zoomBy,
    zoom: camera.zoom + base,
    scale,
    offsetX,
    offsetY,
    height,
    aspect,
    stretch: scale / scaleYAt(camera.zoom),
    focusDistrict: (d: XY & { w: number; h: number }) =>
      fly(camera, {
        x: d.x,
        y: d.y,
        zoom: Math.log2(128 / (1.28 * Math.max(d.w, d.h * aspect))),
      }),
    fitOverview: () =>
      fly(camera, {
        ...overview,
        y: 500 + ((2200 - 2300) * 8000) / 576,
        zoom: Math.log2(128 / Math.max(2850, 3660 * aspect)),
      }),
    visitZone: (p: XY & { size?: number }) =>
      fly(camera, {
        x: p.x,
        y: p.y,
        zoom: Math.min(2, Math.log2(280 / (p.size ?? 170))),
      }),
    jump: (name: string) => {
      const target = sites.find((s) => s.name === name);
      if (target) {
        const image = new Image();
        image.src = "/arenas/ref" + target.id + ".webp";
        fly(camera, target.camera);
      }
    },
    reset: () => {
      fly(camera, initial);
    },
    center: (p: XY) => setCamera({ ...camera, x: p.x, y: p.y }),
    viewBox: [offsetX, offsetY, width, height].join(" "),
  };
}

export function ArenaBackdrop({
  name,
  detail,
}: {
  name: string;
  detail?: number;
}) {
  const [id, cx, cy, , , base] = spawns[name];
  const detailHeight = [0, 9, 11, 13].includes(id) ? 1120 : 1360;
  // All imagery shares the same 1024×576 spawn frame as the vector guides.
  function layer(
    file: string,
    factor: number,
    x = 832,
    y = 488,
    w = 1664,
    h = 976,
  ) {
    return (
      <image
        href={"/arenas/" + file + ".webp"}
        x={500 - (x * factor * 1000) / 1024}
        y={500 - (y * factor * 1000) / 576}
        width={(w * factor * 1000) / 1024}
        height={(h * factor * 1000) / 576}
        preserveAspectRatio="none"
      />
    );
  }
  return (
    <g pointerEvents="none">
      {detail === undefined &&
        layer("world", 2 ** (base - 3), cx, cy, 3600, 4600)}
      {layer("low" + id, 4)}
      {(detail === undefined || detail > 0.28) && layer("ref" + id, 1)}
      {base < 8 &&
        (detail === undefined || detail > 0.85) &&
        layer(
          "hi" + id,
          2 ** (base - 8),
          1200,
          detailHeight / 2,
          2400,
          detailHeight,
        )}
    </g>
  );
}

// Paint crops in increasing resolution order so a neighbouring overview
// can never hide a detailed roof or road. Units match the saved world drafts.
const terrainLayers = sites
  .flatMap((site) => {
    const base = spawns[site.name][5];
    function tile(prefix: string, level: number, width = 1664, height = 976) {
      const w = ((width * 1000) / 1024) * 2 ** (6 - level);
      const h = ((height * 1000) / 576) * 2 ** (6 - level);
      return {
        x: site.x - w / 2,
        y: site.y - h / 2,
        w,
        h,
        level,
        file: prefix + site.id,
      };
    }
    return [
      tile("low", base - 2),
      tile("ref", base),
      ...(base < 8
        ? [tile("hi", 8, 2400, [0, 9, 11, 13].includes(site.id) ? 1120 : 1360)]
        : []),
    ];
  })
  .sort((a, b) => a.level - b.level);

type WorldView = ReturnType<typeof useForge>;
export function WorldBackdrop({
  view,
  labels,
  gcl,
  selected,
}: {
  view: WorldView;
  labels: boolean;
  gcl?: boolean;
  selected?: string;
}) {
  const sharpenId = useId();
  const visible = sites.filter((site) => {
    const margin = site.ratio * 3500;
    return (
      site.x + margin >= view.offsetX &&
      site.y + margin >= view.offsetY &&
      site.x - margin <= view.offsetX + 1000 / view.scale &&
      site.y - margin <= view.offsetY + view.height
    );
  });
  // Paint the nearest detailed terrain last where neighbouring crops overlap.
  const distanceToView = (site: (typeof sites)[number]) =>
    Math.hypot(
      site.x - view.offsetX - 500 / view.scale,
      ((site.y - view.offsetY - view.height / 2) * 9) / 16,
    );
  visible.sort((a, b) => distanceToView(b) - distanceToView(a));
  return (
    <g pointerEvents="none">
      <defs>
        <filter
          id={sharpenId}
          filterUnits="userSpaceOnUse"
          x={view.offsetX}
          y={view.offsetY}
          width={1000 / view.scale}
          height={view.height}
          colorInterpolationFilters="sRGB"
        >
          <feConvolveMatrix
            order="3"
            kernelMatrix="0 -0.32 0 -0.32 2.28 -0.32 0 -0.32 0"
            divisor="1"
            preserveAlpha="true"
          />
        </filter>
      </defs>
      <g filter={view.zoom > 3.1 ? `url(#${sharpenId})` : undefined}>
        <image
          href="/arenas/world.webp"
          x={500 - (1800 * 8000) / 1024}
          y={500 - (2300 * 8000) / 576}
          width={(3600 * 8000) / 1024}
          height={(4600 * 8000) / 576}
          preserveAspectRatio="none"
        />
        {view.zoom > 2.35 &&
          terrainLayers.map((layer) => {
            const { x, y, w, h, level, file } = layer;
            if (
              (level > Math.ceil(view.zoom) + 2 && view.zoom < 3.45) ||
              x + w < view.offsetX ||
              y + h < view.offsetY ||
              x > view.offsetX + 1000 / view.scale ||
              y > view.offsetY + view.height
            )
              return null;
            return (
              <image
                key={file}
                href={`/arenas/${file}.webp`}
                x={x}
                y={y}
                width={w}
                height={h}
                preserveAspectRatio="none"
              />
            );
          })}
      </g>
      {view.zoom < 2.25 && (
        <g
          transform={`translate(${lateAnchor.x} ${lateAnchor.y}) scale(${52 / view.stretch} 92.4444) rotate(-8)`}
          opacity={0.84 * Math.max(0, Math.min(1, (2.25 - view.zoom) / 0.85))}
          style={{ filter: "drop-shadow(0 1px 3px #000b)" }}
        >
          <image href="/late.png" x={-44} y={-15} width={30} height={30} />
          <text
            x={-11}
            y={10}
            fill="white"
            fontFamily="Inter Variable, sans-serif"
            fontWeight={900}
            fontSize={29}
            letterSpacing={-1.6}
            transform="skewX(-10)"
          >
            late
          </text>
        </g>
      )}
      {visible
        .filter(
          (site) =>
            !gcl && (selected ? site.name === selected : view.zoom > 3.75),
        )
        .map(({ name, id, transform, ratio, logo }) => (
          <g key={id} transform={transform}>
            {labels && name === selected && (
              <Callouts
                name={name}
                scale={view.scale * ratio}
                labels={view.zoom > 4}
              />
            )}
            {view.zoom > 3.75 && (
              <image
                href="/late.png"
                x={logo.x - logo.size / 2}
                y={logo.y - (logo.size * 8) / 9}
                width={logo.size}
                height={(logo.size * 16) / 9}
                opacity={0.44}
                preserveAspectRatio="none"
              />
            )}
          </g>
        ))}
    </g>
  );
}

// Separate nearby labels in screen space, keeping the anchor on the actual spawn.
export function WorldLinks({
  view,
  width,
  jump,
  anchorsList = sites,
}: {
  anchorsList?: (XY & { name: string })[];
  view: WorldView;
  width: number;
  jump: (name: string) => void;
}) {
  if (view.zoom > 4) return null;
  const height = width / view.aspect;
  const anchors = anchorsList
    .map((s) => ({
      name: s.name,
      x: ((s.x - view.offsetX) * view.scale * width) / 1000,
      y: ((s.y - view.offsetY) * height) / view.height,
    }))
    .filter((p) => p.x > 0 && p.x < width && p.y > 0 && p.y < height);
  const compact = width < 560;
  const step = compact ? 24 : 31;
  const inset = compact ? 96 : 135;
  // Reserve the rotated watermark in screen pixels, just like the label rows.
  const markX = ((lateAnchor.x - view.offsetX) * view.scale * width) / 1000;
  const markY = ((lateAnchor.y - view.offsetY) * height) / view.height;
  const markUnit = (52 * view.scale * width) / (1000 * view.stretch);
  const clearance = 26 * markUnit + step / 2 + 12;
  const sorted = anchors.sort((a, b) => a.x - b.x);
  const split = compact
    ? Math.ceil(sorted.length / 2)
    : sorted.filter((p) => p.x < width / 2).length;
  return (
    <>
      {[-1, 1].map((side) => {
        const list = (
          side < 0 ? sorted.slice(0, split) : sorted.slice(split)
        ).sort((a, b) => a.y - b.y);
        const right = side > 0;
        const edge = right ? 54 : 0;
        let last = step / 2 + 2 - step;
        return list.map(({ name, x, y }, i) => {
          const limit = height - step / 2 - 2 - (list.length - i - 1) * step;
          let top = Math.max(last + step, Math.min(y, limit));
          const left =
            side < 0
              ? Math.max(inset, Math.min(width / 2 - 3, x - 45))
              : Math.min(width - inset - edge, Math.max(width / 2 + 3, x + 45));
          if (
            view.zoom < 2.25 &&
            Math.abs(top - markY) < clearance &&
            left - (right ? 0 : inset) < markX + 52 * markUnit + 12 &&
            left + (right ? inset : 0) > markX - 52 * markUnit - 12
          ) {
            const above = markY - clearance;
            top =
              above >= last + step && above <= limit
                ? above
                : markY + clearance <= limit
                  ? markY + clearance
                  : Math.max(step / 2, above);
          }
          last = top;
          return (
            <div key={name} className="worldLink" style={{ left: x, top: y }}>
              <i
                style={{
                  width: Math.hypot(left - x, top - y),
                  transform: `rotate(${Math.atan2(top - y, left - x)}rad)`,
                }}
              />
              <button
                type="button"
                onClick={() => jump(name)}
                style={{
                  ...(compact && {
                    fontSize: 11,
                    padding: "2px 5px",
                    minHeight: 22,
                  }),
                  left: left - x,
                  top: top - y,
                  transform:
                    side < 0 ? "translate(-100%,-50%)" : "translateY(-50%)",
                }}
              >
                {name}
              </button>
            </div>
          );
        });
      })}
    </>
  );
}
