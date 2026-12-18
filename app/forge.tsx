import { branding } from "./branding";
import {
  useEffect,
  useRef,
  useState,
  type RefObject,
  type PointerEvent,
} from "react";

// Asset id, spawn pixel on the local overview, and original Forge coordinates.
const spawns: Record<string, [number, number, number, number, number, number]> =
  {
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

export function useForge(
  name: string,
  canvas: RefObject<HTMLButtonElement | null>,
  handleWheel: (event: WheelEvent) => boolean,
) {
  const initial = { ...home, zoom: branding(name).zoom };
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
  const scale = 2 ** camera.zoom;
  function setCamera(next: Camera | ((prev: Camera) => Camera)) {
    updateCamera((prev) => {
      const cam = typeof next === "function" ? next(prev) : next;
      const radius = 500 / 2 ** cam.zoom;
      function bound(
        value: number,
        center: number,
        extent: number,
        pixels: number,
      ) {
        const ratio = (factor * 1000) / pixels;
        const margin = Math.min(radius, (extent * ratio) / 2);
        return Math.max(
          500 - center * ratio + margin,
          Math.min(value, 500 + (extent - center) * ratio - margin),
        );
      }
      return {
        zoom: cam.zoom,
        x: bound(cam.x, cx, 3600, 1024),
        y: bound(cam.y, cy, 4600, 576),
      };
    });
  }
  const width = 1000 / scale;
  const offsetX = camera.x - width / 2,
    offsetY = camera.y - width / 2;
  const screen = (e: { clientX: number; clientY: number }) => {
    const r = canvas.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * 1000) / r.width,
      y: ((e.clientY - r.top) * 1000) / r.height,
    };
  };
  function navigate(cam: Camera, from: XY, to: XY, change: number) {
    const zoom = Math.min(8 - base, Math.max(1 - base, cam.zoom + change));
    return {
      zoom,
      x: cam.x + (from.x - 500) / 2 ** cam.zoom - (to.x - 500) / 2 ** zoom,
      y: cam.y + (from.y - 500) / 2 ** cam.zoom - (to.y - 500) / 2 ** zoom,
    };
  }
  function zoomBy(amount: number, anchor: XY = home) {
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
    reset: () => {
      setCamera(initial);
    },
    center: (p: XY) => setCamera({ ...camera, x: p.x, y: p.y }),
    viewBox: [offsetX, offsetY, width, width].join(" "),
  };
}

export function ArenaBackdrop({ name }: { name: string }) {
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
      {layer("world", 2 ** (base - 3), cx, cy, 3600, 4600)}
      {layer("low" + id, 4)}
      {layer("ref" + id, 1)}
      {base < 8 &&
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
