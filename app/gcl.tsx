import bounds from "../lib/gcl-bounds.json";
// Traced from the seven supplied references. Bounds are pixels on world.webp.
// Sector vertices use percentages of each district's bounds.
const colors = {
  r: "#ff464f",
  b: "#497bff",
  c: "#4fe6ef",
  p: "#d16afa",
  g: "#8de83e",
  o: "#ffa727",
  y: "#ffdd39",
};
function district(
  key: string,
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  paths: Partial<Record<keyof typeof colors, string>>,
) {
  const cx = x + w / 2,
    cy = y + h / 2;
  const sectors = Object.entries(paths).map(([k, path]) => ({
    color: colors[k as keyof typeof colors],
    vertices: path.split(" ").map((pair) => {
      const [u, v] = pair.split(",").map(Number);
      return [x + (w * u) / 100, y + (h * v) / 100] as const;
    }),
  }));
  return {
    key,
    name,
    cx,
    cy,
    w,
    h,
    sectors,
    x: 500 + ((cx - 1800) * 8000) / 1024,
    y: 500 + ((cy - 2300) * 8000) / 576,
    east: 61.83 + (cx - 1823) * 2.8125,
    north: 3701.72 - (cy - 1695) * 2.8125,
  };
}
export const districts = [
  district(
    "paleto",
    "Паллето",
    ...(bounds["paleto"] as [number, number, number, number]),
    {
      b: "58,6 65,1 70,0 90,6 95,11 100,24 79,22 70,25 62,14 59,13",
      r: "40,25 58,6 59,13 62,14 70,25 53,41 48,34",
      g: "70,25 79,22 100,24 99,35 87,35 79,37",
      o: "53,41 70,25 79,37 55,49",
      p: "15,53 17,42 21,39 31,33 40,25 48,34 20,59",
      c: "20,59 48,34 53,41 55,49 44,58 27,74 20,66 18,62",
      y: "15,53 20,59 18,62 20,66 27,74 19,82 16,88 8,93 4,100 1,99 2,89 0,80 3,67",
    },
  ),
  district(
    "vinewood",
    "Вайнвуд",
    ...(bounds["vinewood"] as [number, number, number, number]),
    {
      c: "3,22 29,17 29,38 37,43 41,53 41,79 45,87 24,100 5,57 0,46",
      p: "29,17 39,17 45,13 65,9 68,29 66,47 50,45 37,51 37,43 29,38",
      b: "37,51 50,45 66,47 63,85 45,87 41,79 41,53",
      r: "65,9 71,0 81,5 93,21 100,26 78,35 68,22",
      o: "68,22 78,35 100,26 99,47 85,49 66,47 68,29",
      g: "66,47 85,49 99,47 94,92 78,85 63,85",
    },
  ),
  district(
    "mirror",
    "Миррор",
    ...(bounds["mirror"] as [number, number, number, number]),
    {
      r: "0,41 4,22 13,4 19,0 29,0 42,8 32,30 54,45 37,50 34,55",
      b: "42,8 65,24 58,36 59,45 54,45 32,30",
      o: "65,24 75,31 89,36 93,41 93,49 80,48 63,57 59,45 58,36",
      g: "34,55 37,50 54,45 59,45 63,57 80,48 77,64 54,83 46,78 45,65",
      p: "80,48 93,49 98,52 100,59 97,68 100,80 96,88 90,90 87,64 77,64",
      c: "54,83 77,64 87,64 90,90 87,100 69,100 62,90",
    },
  ),
  district(
    "vespucci",
    "Веспуччи",
    ...(bounds["vespucci"] as [number, number, number, number]),
    {
      b: "11,25 31,14 51,43 25,57 20,48",
      g: "31,14 48,0 72,15 83,26 53,45",
      r: "53,45 83,26 100,55 71,72",
      c: "25,57 51,43 53,45 71,72 37,91 30,78",
      o: "0,57 20,48 25,57 30,78 37,91 13,100 1,75",
    },
  ),
  district(
    "gun-game",
    "Ган Гейм",
    ...(bounds["gun-game"] as [number, number, number, number]),
    {
      c: "15,30 16,19 27,3 34,0 40,2 50,13 46,21 35,30 15,33",
      r: "15,33 35,30 46,21 50,13 58,19 65,31 72,41 57,48 33,72 26,61 20,60",
      b: "15,30 15,33 20,60 26,61 33,72 44,89 36,100 4,70 0,60 0,47 6,34",
      o: "33,72 57,48 72,41 72,50 87,66 98,72 100,77 99,90 71,100 63,95 44,89",
    },
  ),
  district(
    "ghetto",
    "Гетто",
    ...(bounds["ghetto"] as [number, number, number, number]),
    {
      g: "0,59 32,13 48,18 58,27 24,50",
      o: "32,13 39,1 55,0 77,13 86,12 87,25 80,39 58,27 48,18",
      r: "24,50 58,27 80,39 57,68",
      p: "0,59 24,50 57,68 44,84",
      c: "80,39 87,25 98,32 100,61 94,68 72,76 57,68",
      b: "44,84 57,68 72,76 94,68 100,78 75,100 66,99",
    },
  ),
  district(
    "industrial",
    "Индастриал",
    ...(bounds["industrial"] as [number, number, number, number]),
    {
      p: "4,19 29,19 29,57 0,57",
      b: "0,57 29,57 28,100 1,100",
      r: "29,57 48,56 46,100 28,100",
      c: "48,56 74,52 84,72 77,84 75,91 57,99 46,100",
      g: "29,19 51,16 74,52 48,56 29,57",
      o: "51,16 84,0 95,13 100,26 99,38 92,45 74,52",
    },
  ),
];
// Open spaces outside each district's polygons, in overview image pixels.
const watermark: Record<string, [number, number]> = {
  paleto: [1890, 931],
  vinewood: [1445, 2914],
  mirror: [1960, 3253],
  vespucci: [1480, 3485],
  "gun-game": [1510, 3533],
  ghetto: [1780, 3450],
  industrial: [2060, 3550],
};
export function GclOverlay({
  active,
  zoom,
  outlineOnly,
}: {
  active: number;
  zoom: number;
  outlineOnly: boolean;
}) {
  return (
    <g
      pointerEvents="none"
      transform="translate(500 500) scale(7.8125 13.888888889) translate(-1800 -2300)"
    >
      {districts.map((d, i) => (
        <g key={d.key} opacity={active < 0 || active === i ? 1 : 0.45}>
          {zoom > 2.85 && (active < 0 || active === i) && (
            <image
              href="/late.png"
              x={watermark[d.key][0] - Math.min(d.h, d.w) * 0.05}
              y={watermark[d.key][1] - Math.min(d.h, d.w) * 0.05}
              width={Math.min(d.h, d.w) * 0.1}
              height={Math.min(d.h, d.w) * 0.1}
              opacity={0.68}
            />
          )}
          {d.sectors.map(({ color, vertices }) => (
            <polygon
              key={color}
              points={vertices.join(" ")}
              fill={color}
              fillOpacity={
                outlineOnly
                  ? 0
                  : zoom < 2.85
                    ? 0.46
                    : Math.max(0.035, 0.12 - (zoom - 3) * 0.035)
              }
              stroke={color}
              strokeWidth={zoom > 3 ? 2.2 : 1.6}
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
            />
          ))}
        </g>
      ))}
    </g>
  );
}
