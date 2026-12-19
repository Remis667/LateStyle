// Reference frame of world.webp, in game metres. The built-in relief is
// schematic. A user-supplied heightmap takes precedence in the flight viewer.
export const island = {
  east: 61.83 - 23 * 2.8125,
  north: 3701.72 - 605 * 2.8125,
  unit: 2.8125,
};
const ridges = [
  // Image centre, radii and approximate prominence.
  [1880, 1000, 345, 260, 730],
  [2180, 990, 260, 210, 310],
  [1240, 1240, 320, 320, 390],
  [1430, 1510, 280, 260, 195],
  [2640, 1290, 285, 380, 420],
  [2880, 1730, 230, 420, 230],
  [1010, 1910, 330, 210, 235],
  [1460, 1930, 270, 250, 220],
  [950, 2580, 350, 370, 475],
  [1330, 2490, 330, 340, 255],
  [1770, 2600, 380, 250, 310],
  [2080, 2710, 330, 250, 225],
  [2600, 2490, 285, 420, 380],
  [2700, 3020, 200, 320, 210],
  [2530, 3380, 155, 250, 130],
  [1800, 3060, 550, 265, 55],
];
export function reliefHeight(x: number, z: number) {
  const u = 1800 + x / island.unit,
    v = 2300 + z / island.unit;
  let height = 0;
  for (const [cx, cy, rx, ry, h] of ridges) {
    const r = ((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2;
    if (r < 3.2) height += h * Math.exp(-r * 1.35) * (1 - r / 3.2) ** 2;
  }
  return (
    height *
    (1 +
      0.045 * Math.sin(u / 35) * Math.sin(v / 27) +
      0.04 * Math.sin((u + v) / 51))
  );
}
