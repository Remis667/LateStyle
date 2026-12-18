import { guides } from "../lib/callouts";

// Project guide vertices into the editor's 1000 × 1000 coordinate system.
// Use the true horizontal extent of each transformed circle.
export function branding(name: string) {
  const guide = guides[name];
  if (!guide?.zones.length) return { x: 932, y: 900, size: 74, zoom: 0 };
  const [a, b, c, d, tx, ty] = guide.matrix;
  const bounds = guide.zones.flatMap((zone) => {
    const edges = [];
    for (let i = 0; i < zone.length - 1; i += 2) {
      const x = a * zone[i] + c * zone[i + 1] + tx,
        y = b * zone[i] + d * zone[i + 1] + ty;
      const radius = zone.length === 3 ? zone[2] : 0;
      for (const sign of [-1, 1])
        edges.push({
          x: x + sign * radius * Math.hypot(a, c),
          y: y + sign * radius * Math.hypot(b, d),
        });
    }
    return edges;
  });
  const right = Math.max(...bounds.map((p) => p.x)),
    left = Math.min(...bounds.map((p) => p.x));
  const top = Math.min(...bounds.map((p) => p.y)),
    bottom = Math.max(...bounds.map((p) => p.y));
  const extent = Math.max(
    1,
    Math.max(right, -left) / 450,
    Math.max(bottom, -top) / 260,
  );
  const size = 60 * extent;
  // Choose the clearest nearby spot on either side, staying outside every zone.
  const candidates = [right + size, left - size].flatMap((x) =>
    [0, -0.22, 0.22, -0.36, 0.36].map((offset) => ({
      x,
      y: (top + bottom) / 2 + offset * (bottom - top),
    })),
  );
  const clearance = ({ x, y }: { x: number; y: number }) =>
    Math.min(
      size * 2,
      ...guide.labels.map(([label, u, v, font]) => {
        const distance = Math.hypot(
          x - (a * u + c * v + tx),
          y - (b * u + d * v + ty),
        );
        const radius =
          Math.min(font * Math.hypot(a, b), 34 * extent) *
          Math.max(...label.split("\n").map((line) => line.length)) *
          0.35;
        return distance - radius;
      }),
    );
  const anchor = candidates.reduce((best, p) =>
    clearance(p) > clearance(best) ? p : best,
  );
  return {
    x: 500 + (anchor.x * 1000) / 1024,
    y: 500 + (anchor.y * 1000) / 576,
    size,
    zoom: -Math.log2(extent * 1.1),
  };
}
