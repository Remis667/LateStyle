import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Scan,
  MapPinOff,
  Layers,
  Sun,
  FileUp,
  X,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  ChevronsUp,
  ChevronsDown,
} from "lucide-react";
import { createFlight } from "./flight-scene";
import { useSite } from "./shell";
import type { Point } from "./drawing";
import "./flight.css";

type Props = {
  name: string;
  points: Point[];
  world: boolean;
  close: () => void;
};
export default function Flight({ name, world, points, close }: Props) {
  const { t } = useSite();
  const dialog = useRef<HTMLDialogElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof createFlight> | null>(null);
  const [hour, time] = useState(14),
    [labels, show] = useState(true),
    [asset, file] = useState(""),
    [message, note] = useState("");
  const [state, status] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    document.body.dataset.flight = "";
    const element = canvas.current!;
    const fail = () => status("error");
    const last = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    try {
      engine.current = createFlight(
        element,
        name,
        world,
        points,
        () => status("ready"),
        fail,
      );
      element.focus({ preventScroll: true });
    } catch {
      fail();
    }
    return () => {
      document.body.style.overflow = last;
      engine.current?.dispose();
      engine.current = null;
      delete document.body.dataset.flight;
      node.close();
    };
  }, [name, world, points]);
  return (
    <dialog
      ref={dialog}
      className="lateFlight"
      aria-label={name + " 3D"}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <canvas
        tabIndex={0}
        ref={canvas}
        aria-label={t("Свободная камера", "Free camera")}
      />
      <div className="flightLabels" />
      <div className="flightTop">
        <button onClick={close}>
          <ArrowLeft />
          2D
        </button>
        <div className="flightTitle">
          <b>{name}</b>
          <small>
            Code Walker β ·{" "}
            {asset
              ? t("Коллизии YBN", "YBN collision")
              : t("Схема · высоты примерные", "Schematic · estimated heights")}
          </small>
        </div>
        <label className="flightTime">
          <Sun />
          {String(Math.floor(hour)).padStart(2, "0")}:{hour % 1 ? "30" : "00"}
          <input
            aria-label={t("Время суток", "Time of day")}
            type="range"
            min="0"
            max="23.5"
            step=".5"
            value={hour}
            onChange={(e) => {
              const h = Number(e.target.value);
              time(h);
              engine.current?.setTime(h);
            }}
          />
        </label>
      </div>
      <div className="flightTools">
        <button
          title={t("К точке старта", "Reset view")}
          onClick={() => engine.current?.home()}
        >
          <Scan />
          <span>{t("К старту", "Reset")}</span>
        </button>
        <button
          aria-pressed={labels}
          title={t("Показать тактику", "Show tactics")}
          onClick={() => {
            engine.current?.show(!labels);
            show(!labels);
          }}
        >
          <Layers />
          <span>{t("Тактика", "Tactics")}</span>
        </button>
        <button
          title={t("Убрать указатель", "Clear pointer")}
          onClick={() => engine.current?.clearPin()}
        >
          <MapPinOff />
          <span>{t("Убрать метку", "Clear pin")}</span>
        </button>
        {asset ? (
          <button
            title={asset}
            onClick={() => {
              engine.current?.clearImport();
              file("");
            }}
          >
            <X />
            YBN
          </button>
        ) : (
          <label
            className="flightImport"
            title={t(
              "Локальный экспорт коллизий CodeWalker .ybn.xml, до 12 МБ",
              "Local CodeWalker collision export .ybn.xml, up to 12 MB",
            )}
          >
            <FileUp />
            YBN XML
            <input
              type="file"
              aria-label="CodeWalker .ybn.xml"
              accept=".xml"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                const api = engine.current;
                if (!api) return;
                try {
                  if (f.size > 12 * 1024 * 1024) throw Error();
                  const xml = await f.text();
                  if (api !== engine.current) return;
                  api.load(xml);
                  file(f.name);
                  note("");
                } catch {
                  note(
                    t(
                      "Нужен .ybn.xml до 12 МБ с треугольниками этой локации в мировых координатах.",
                      "Choose a .ybn.xml up to 12 MB with triangles for this area in world coordinates.",
                    ),
                  );
                }
              }}
            />
          </label>
        )}
      </div>
      {state !== "ready" && (
        <div className="flightStatus" role="status">
          {state === "loading"
            ? t("Загрузка локации…", "Loading area…")
            : t(
                "Не удалось открыть карту. Проверьте поддержку WebGL 2 и подключение.",
                "Unable to load the area. Check WebGL 2 support and your connection.",
              )}
        </div>
      )}
      {message && (
        <button className="flightStatus" onClick={() => note("")}>
          {message}
          <X />
        </button>
      )}
      <div className="flightBottom">
        <div className="flightHint">
          {t(
            "Зажми и тяни для обзора · Клик ставит метку",
            "Drag to look · Click to mark",
          )}
          <br />
          <span>
            WASD · Q / E {t("высота", "altitude")} · Shift{" "}
            {t("быстрее", "boost")} · Esc
          </span>
        </div>
        <div className="flightPad">
          {(
            [
              ["KeyA", ArrowLeft],
              ["KeyW", ArrowUp],
              ["KeyD", ArrowRight],
              ["KeyQ", ChevronsDown],
              ["KeyS", ArrowDown],
              ["KeyE", ChevronsUp],
            ] as const
          ).map(([code, Icon]) => (
            <button
              key={code}
              aria-label={code.slice(3)}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                engine.current?.control(code, true);
              }}
              onLostPointerCapture={() => engine.current?.control(code, false)}
              onPointerUp={() => engine.current?.control(code, false)}
            >
              <Icon />
            </button>
          ))}
        </div>
      </div>
    </dialog>
  );
}
