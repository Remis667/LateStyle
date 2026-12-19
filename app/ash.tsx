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
    const backdrop = document.createElement("canvas");
    const bg = backdrop.getContext("2d");
    if (!bg) return;
    let backgroundX = NaN,
      backgroundY = NaN;
    let driftX = "",
      driftY = "";
    let active = false;
    function leave() {
      active = false;
      tx = ty = 0;
    }
    function pointer(e: PointerEvent) {
      if (e.pointerType === "touch") return;
      if (!reduced.matches && e.target instanceof Element) {
        const card = e.target.closest<HTMLElement>(
          ".spotlight, .familyPodium, .match, .mapChoice",
        );
        if (card) {
          const { left, top, width, height } = card.getBoundingClientRect();
          const dx = (e.clientX - left) / width - 0.5;
          const dy = (e.clientY - top) / height - 0.5;
          const angle = Math.hypot(dx, dy) * 8;
          card.style.setProperty(
            "--photo-tilt",
            angle ? `${dy} ${-dx} 0 ${angle}deg` : "none",
          );
        }
      }
      active = true;
      tx = e.clientX / innerWidth - 0.5;
      ty = e.clientY / innerHeight - 0.5;
    }
    const intro = document.querySelector(".lateIntro");
    function paint(now: number) {
      if (!ctx || !bg) return;
      if (!reduced.matches) frame = requestAnimationFrame(paint);
      // Resume just before the overlay starts revealing the site.
      if (document.body.hasAttribute("data-flight")) return;
      if (
        intro?.hasAttribute("data-language") &&
        !intro.hasAttribute("data-revealing")
      )
        return;
      if (now && now - last < 16) return;
      last = now;
      const w = innerWidth,
        h = innerHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      x = reduced.matches ? 0 : x + (tx - x) * 0.09;
      y = reduced.matches ? 0 : y + (ty - y) * 0.09;
      const nextX = x * 56 + "px";
      const nextY = reduced.matches
        ? "0px"
        : y * 36 + Math.min(14, scrollY * 0.055) + "px";
      if (nextX !== driftX) {
        root.style.setProperty("--drift-x", nextX);
        driftX = nextX;
      }
      if (nextY !== driftY) {
        root.style.setProperty("--drift-y", nextY);
        driftY = nextY;
      }
      // Reuse the static light and grid until their inputs actually change.
      if (
        backdrop.width !== w ||
        backdrop.height !== h ||
        backgroundX !== x ||
        backgroundY !== y
      ) {
        if (backdrop.width !== w || backdrop.height !== h) {
          backdrop.width = w;
          backdrop.height = h;
        }
        bg.clearRect(0, 0, w, h);
        // Move the background itself, including the gutters outside the content.
        const light = bg.createRadialGradient(
          (x + 0.5) * w,
          (y + 0.5) * h,
          0,
          (x + 0.5) * w,
          (y + 0.5) * h,
          Math.max(w * 0.52, 480),
        );
        light.addColorStop(0, "#ffffff32");
        light.addColorStop(0.45, "#ffffff16");
        light.addColorStop(1, "#ffffff00");
        bg.globalAlpha = 1;
        bg.fillStyle = light;
        bg.fillRect(0, 0, w, h);
        bg.strokeStyle = "#ffffff0b";
        bg.lineWidth = 1;
        bg.beginPath();
        const shift = (x * 102 + y * 64) % 62;
        for (let i = -h - 80; i < w + 100; i += 62) {
          bg.moveTo(i + shift, h);
          bg.lineTo(i + h * 0.68 + shift, 0);
        }
        bg.stroke();

        backgroundX = x;
        backgroundY = y;
      }
      ctx.globalAlpha = 1;
      ctx.drawImage(backdrop, 0, 0);
      ctx.fillStyle = "#fff";
      const t = reduced.matches ? 0 : now / 1000;
      for (let i = 0; i < Math.min(motes.length, (w * h) / 1050); i++) {
        const p = motes[i],
          a = t * 0.62 + p.phase;
        const left =
          (p.x * w + Math.sin(a) * 17 + (65 + p.z * 285) * x + w) % w;
        const top =
          (((p.y * h -
            t * (4 + 19 * p.z) +
            (p.z + 0.22) * (y * 235 - (reduced.matches ? 0 : scrollY * 0.3))) %
            h) +
            h) %
          h;
        const dx = left - (x + 0.5) * w,
          dy = top - (y + 0.5) * h;
        const push =
          active && !reduced.matches && Math.abs(dx) < 270 && Math.abs(dy) < 270
            ? Math.max(0, 1 - Math.hypot(dx, dy) / 270) ** 2 * (1.05 + p.z)
            : 0;
        ctx.globalAlpha = (0.34 + p.z * 0.65) * (0.68 + 0.32 * Math.sin(a * 2));
        ctx.beginPath();
        ctx.ellipse(
          left + push * dx,
          top + push * dy,
          0.55 + p.z * 0.88,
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
    document.documentElement.addEventListener("pointerleave", leave);
    window.addEventListener("blur", leave);
    window.addEventListener("resize", reset);
    document.addEventListener("visibilitychange", reset);
    return () => {
      cancelAnimationFrame(frame);
      reduced.removeEventListener("change", reset);
      window.removeEventListener("pointermove", pointer);
      document.documentElement.removeEventListener("pointerleave", leave);
      window.removeEventListener("blur", leave);
      window.removeEventListener("resize", reset);
      document.removeEventListener("visibilitychange", reset);
    };
  }, []);
  return <canvas ref={ref} aria-hidden className="ash" />;
}
