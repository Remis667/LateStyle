import { useState } from "react";
import { useSite } from "./shell";
import { MapPin, Route, Circle, Pencil } from "lucide-react";

export const MOUSE = 4,
  PEN = 3,
  ZONE = 2;
export type Point = {
  zoneName?: string;
  routeId?: string;
  x: number;
  y: number;
  tool: number;
  size?: number;
  color?: string;
  path?: [number, number][];
};
export const defaults = [36, 24, 170, 5];
const colors = [
  "#ff4549",
  "#10e6a1",
  "#29cfff",
  "#ffb21f",
  "#ad74ff",
  "#ff6da5",
  "#ffffff",
];
export function limitSize(tool: number, n: number) {
  return Math.max(
    [10, 8, 10, 1][tool],
    Math.min([120, 60, 800, 48][tool], Math.round(n)),
  );
}
function Cursor() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M5 2v17l4.6-4.3 3.2 7.2 3.5-1.6-3.3-7.1H20Z"
        fill="currentColor"
        stroke="currentColor"
        strokeLinejoin="round"
      />
    </svg>
  );
}
export const icons = [MapPin, Route, Circle, Pencil, Cursor];
export function Brush({
  tool,
  color,
  size,
  change,
}: {
  tool: number;
  color: string;
  size: number;
  change: (size: number, color: string) => void;
}) {
  const { t } = useSite();
  const [typed, type] = useState<string | null>(null);
  const names = [
    t("Красный", "Red"),
    t("Мятный", "Mint"),
    t("Голубой", "Blue"),
    t("Оранжевый", "Orange"),
    t("Фиолетовый", "Purple"),
    t("Розовый", "Pink"),
    t("Белый", "White"),
  ];
  const label = tool === PEN ? t("Толщина", "Width") : t("Диаметр", "Diameter");
  return (
    <div className="brush">
      <div className="swatches" role="group" aria-label={t("Цвет", "Color")}>
        {colors.map((c, i) => (
          <button
            key={c}
            title={names[i]}
            aria-label={names[i]}
            aria-pressed={color === c}
            onClick={() => change(size, c)}
          >
            <i style={{ background: c }} />
          </button>
        ))}
      </div>
      {tool !== 1 && (
        <div className="brushSizes" role="group" aria-label={label}>
          <span>{label}</span>
          <div className="sizeStepper">
            <button
              type="button"
              aria-label={t("Уменьшить", "Decrease")}
              disabled={size <= limitSize(tool, 0)}
              onClick={() => change(limitSize(tool, size - 1), color)}
            >
              −
            </button>
            <label>
              <input
                type="number"
                aria-label={label}
                title={label}
                min={limitSize(tool, 0)}
                max={limitSize(tool, 999)}
                value={typed ?? size}
                onFocus={(e) => e.target.select()}
                onChange={(e) => type(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                  if (e.key === "Escape") type(null);
                }}
                onBlur={() => {
                  if (typed) {
                    const n = limitSize(tool, Number(typed));
                    if (n !== size) change(n, color);
                  }
                  type(null);
                }}
              />
            </label>
            <button
              type="button"
              aria-label={t("Увеличить", "Increase")}
              disabled={size >= limitSize(tool, 999)}
              onClick={() => change(limitSize(tool, size + 1), color)}
            >
              +
            </button>
          </div>
          <div className="sizeSamples">
            {(tool === PEN
              ? [2, 5, 10, 16, 24]
              : tool === ZONE
                ? [50, 100, 170, 340, 600]
                : [16, 24, 36, 48, 72]
            ).map((v, i) => (
              <button
                type="button"
                key={v}
                title={label + " · " + v}
                aria-label={label + " " + v}
                aria-pressed={size === v}
                onClick={() => change(v, color)}
              >
                <i
                  style={{
                    width: tool === PEN ? 18 : 5 + 3 * i,
                    height: tool === PEN ? 2 + 2 * i : 5 + 3 * i,
                  }}
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function Marks({
  stretch = 1,
  width,
  points,
  selected,
  wide,
  scale,
  interactive,
}: {
  stretch?: number;
  width: number;
  points: Point[];
  selected: number;
  wide: boolean;
  scale: number;
  interactive: boolean;
}) {
  let number = 0;
  const routes = new Map<string | undefined, Point[]>();
  for (const point of points) {
    if (point.tool !== 1) continue;
    const route = routes.get(point.routeId) ?? [];
    route.push(point);
    routes.set(point.routeId, route);
  }
  const waypointNumbers = new Map(
    [...routes.values()].flatMap((route) =>
      route.map((point, index) => [point, index + 1] as const),
    ),
  );
  const aspect = wide ? 16 / 9 : 1;
  return (
    <g className="drawn" pointerEvents={interactive ? "auto" : "none"}>
      {[...routes].map(([id, route]) => (
        <polyline
          key={id ?? "legacy"}
          data-route=""
          pointerEvents="none"
          style={{ filter: "drop-shadow(0 0 3px black)" }}
          fill="none"
          stroke={route[0].color ?? "white"}
          strokeWidth={1.8}
          vectorEffect="non-scaling-stroke"
          strokeDasharray="5 3"
          strokeLinejoin="round"
          points={route.map((p) => p.x + "," + p.y).join(" ")}
        />
      ))}
      {points
        .map((p, i) => ({ ...p, i, waypoint: waypointNumbers.get(p) }))
        .sort((a, b) => b.tool - a.tool)
        .map(({ x, y, tool, i, size, color, path, waypoint, zoneName }) => {
          const r =
            tool === 1 ? 3 : (size ?? (tool === 0 ? 50 : defaults[tool])) / 2;
          const ink = color ?? "white";
          const active = selected === i;
          const zoom =
            tool === ZONE || tool === PEN
              ? 1
              : (tool === 1 ? 900 / Math.max(240, width) : 1) / scale;
          const id = tool === 0 ? String(++number) : "";
          return (
            <g
              key={i}
              data-index={i}
              transform={`translate(${x} ${y}) scale(${zoom} ${aspect * zoom * (tool === PEN || tool === ZONE ? 1 : stretch)})`}
            >
              {path ? (
                <polyline
                  points={path.map((pair) => pair.join(",")).join(" ")}
                  fill="none"
                  stroke={ink}
                  strokeWidth={size}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{
                    filter:
                      active && interactive
                        ? "drop-shadow(0 0 3px white)"
                        : "none",
                  }}
                />
              ) : (
                <>
                  {tool === ZONE && (
                    <circle
                      r={r}
                      fill={ink}
                      fillOpacity=".15"
                      stroke={ink}
                      strokeWidth={Math.min(4, r / 5)}
                      style={{ filter: "drop-shadow(0 0 5px " + ink + ")" }}
                    />
                  )}
                  {tool === ZONE && zoneName && (
                    <text
                      textAnchor="middle"
                      pointerEvents="none"
                      transform={`scale(${1 / scale} ${stretch / scale})`}
                      y={(-r * scale) / stretch - 7}
                      fill="#fff"
                      stroke="#111"
                      strokeWidth="3"
                      paintOrder="stroke"
                      fontSize="13"
                      fontWeight="700"
                    >
                      {zoneName}
                    </text>
                  )}
                  {tool !== ZONE && (
                    <circle
                      r={r}
                      fill={tool === 0 ? "#161616" : ink}
                      stroke={ink}
                      strokeWidth={Math.min(3, r * 0.16)}
                    />
                  )}
                  {tool === 1 && (
                    <>
                      <circle r={10} fill="transparent" />
                      {active && (
                        <circle
                          r={5}
                          fill="none"
                          stroke="white"
                          strokeWidth={1}
                        />
                      )}
                      <text
                        x={0}
                        y={-7}
                        textAnchor="middle"
                        fill={ink}
                        stroke="#111"
                        strokeWidth={3}
                        paintOrder="stroke"
                        fontWeight={750}
                        fontSize={12}
                      >
                        {waypoint}
                      </text>
                    </>
                  )}
                  {active && tool !== 1 && (
                    <circle
                      r={r + 5}
                      stroke="white"
                      fill="none"
                      strokeDasharray="5 4"
                      strokeWidth={1.6}
                    />
                  )}
                  {id && (
                    <text
                      dominantBaseline="central"
                      textAnchor="middle"
                      fill="white"
                      fontWeight={750}
                      fontSize={Math.min(1.13, 2.4 / id.length) * r}
                    >
                      {id}
                    </text>
                  )}
                </>
              )}
            </g>
          );
        })}
    </g>
  );
}
