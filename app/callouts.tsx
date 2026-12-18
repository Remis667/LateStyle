import { guides } from "../lib/callouts";

export function Callouts({
  name,
  scale,
  labels = true,
}: {
  name: string;
  scale: number;
  labels?: boolean;
}) {
  const guide = guides[name];
  if (!guide) return null;
  const [a, b, c, d, x, y] = guide.matrix;
  const angle = (Math.atan2(b, a) * 180) / Math.PI;
  return (
    <g
      pointerEvents="none"
      className="callouts"
      transform={`translate(500 500) scale(${1000 / 1024} ${1000 / 576}) matrix(${a} ${b} ${c} ${d} ${x} ${y})`}
    >
      {guide.zones.map((zone, i) => {
        const style = {
          fill: "none",
          stroke: name === "Тупик Миррор" ? "#ec443b" : "white",
          strokeWidth: i ? 3 : 3.6,
          strokeDasharray: i ? "1 9" : "17 11",
          strokeLinecap: i ? ("round" as const) : ("butt" as const),
        };
        return zone.length === 3 ? (
          <circle key={i} cx={zone[0]} cy={zone[1]} r={zone[2]} {...style} />
        ) : (
          <polygon key={i} points={zone.join(" ")} {...style} />
        );
      })}
      {labels &&
        guide.labels.map(([text, left, top, size, rotation], index) => {
          const font = Math.min(size, 34 / (scale * Math.hypot(a, b)));
          const lines = text.split("\n");
          const flip = Math.cos(((angle + rotation) * Math.PI) / 180) < 0;
          return (
            <text
              key={index}
              transform={`translate(${left} ${top}) rotate(${rotation + (flip ? 180 : 0)}) skewX(-9)`}
              fontSize={font}
              strokeWidth={font * 0.14}
              textAnchor="middle"
              dominantBaseline="central"
            >
              {lines.map((line, j) => (
                <tspan key={j} x={0} y={(j - (lines.length - 1) / 2) * font}>
                  {line}
                </tspan>
              ))}
            </text>
          );
        })}
    </g>
  );
}
