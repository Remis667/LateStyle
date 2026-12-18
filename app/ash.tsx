import { useEffect, useRef } from "react";
export default function Ash() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const root = document.documentElement;
    const motes = Array.from({ length: 1250 }, () => ({
      x: Math.random(),
      y: Math.random(),
      z: Math.random() ** 2,
      phase: Math.random() * 6.28,
    }));
    let x = 0,
      y = 0,
      tx = 0,
      ty = 0,
      frame = 0,
      last = 0;
    function pointer(e: PointerEvent) {
      tx = e.clientX / innerWidth - 0.5;
      ty = e.clientY / innerHeight - 0.5;
    }
    function paint(now: number) {
      if (!ctx) return;
      if (!reduced.matches) frame = requestAnimationFrame(paint);
      if (now && now - last < 32) return;
      last = now;
      const w = innerWidth,
        h = innerHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      x = reduced.matches ? 0 : x + (tx - x) * 0.07;
      y = reduced.matches ? 0 : y + (ty - y) * 0.07;
      root.style.setProperty("--drift-x", x * 24 + "px");
      root.style.setProperty(
        "--drift-y",
        reduced.matches ? "0px" : y * 16 + Math.min(14, scrollY * 0.055) + "px",
      );
      ctx.fillStyle = "#fff";
      const t = reduced.matches ? 0 : now / 1000;
      for (let i = 0; i < Math.min(motes.length, (w * h) / 1050); i++) {
        const p = motes[i],
          a = t * 0.62 + p.phase;
        const left = (p.x * w + Math.sin(a) * 17 + p.z * x * 80 + w) % w;
        const top =
          (((p.y * h -
            t * (4 + 19 * p.z) +
            p.z * (y * 60 - (reduced.matches ? 0 : scrollY * 0.3))) %
            h) +
            h) %
          h;
        ctx.globalAlpha = (0.22 + p.z * 0.66) * (0.68 + 0.32 * Math.sin(a * 2));
        ctx.beginPath();
        ctx.ellipse(
          left,
          top,
          0.48 + p.z * 0.65,
          0.52 + p.z * 1.25,
          p.phase + t * 0.4,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
    function reset() {
      cancelAnimationFrame(frame);
      if (!document.hidden) paint(0);
    }
    reset();
    reduced.addEventListener("change", reset);
    window.addEventListener("pointermove", pointer);
    window.addEventListener("resize", reset);
    document.addEventListener("visibilitychange", reset);
    return () => {
      cancelAnimationFrame(frame);
      reduced.removeEventListener("change", reset);
      window.removeEventListener("pointermove", pointer);
      window.removeEventListener("resize", reset);
      document.removeEventListener("visibilitychange", reset);
    };
  }, []);
  return <canvas ref={ref} aria-hidden className="ash" />;
}
