import { island } from "./island";
import { districts } from "./gcl";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Scan,
  MapPinOff,
  Layers,
  Sun,
  FileUp,
  FolderOpen,
  Database,
  X,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  ChevronsUp,
  ChevronsDown,
} from "lucide-react";
import { createFlight, type Probe } from "./flight-scene";
import { useSite } from "./shell";
import type { Point } from "./drawing";
import "./flight.css";

import { usable, type Report } from "./walker";
import { spawns } from "./forge";

// Browser File references live only in this tab. Never persist the user's assets.
const library = new Map<string, File[]>();
type Props = {
  name: string;
  points: Point[];
  world: boolean;
  gcl?: boolean;
  close: () => void;
};
export default function Flight({
  name,
  world,
  points,
  close,
  gcl = false,
}: Props) {
  const district = districts.find((d) => d.name === name);
  const { t } = useSite();
  const entire = name === "world";
  const title = entire ? t("Вся карта GTA", "Full GTA map") : name;
  const origin = entire ? island : district;
  const dialog = useRef<HTMLDialogElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof createFlight> | null>(null);
  const [hour, time] = useState(14),
    [labels, show] = useState(true),
    [asset, file] = useState<Report>(),
    [panel, expand] = useState(false),
    [reading, busy] = useState(""),
    [visible, toggle] = useState({
      terrain: false,
      buildings: false,
      collisions: false,
    }),
    [message, note] = useState("");
  const [state, status] = useState<"loading" | "ready" | "error">("loading");
  const [probe, inspect] = useState<Probe>();
  const pending = useRef<AbortController | null>(null);
  async function selectFiles(selected: File[], auto = false) {
    const api = engine.current;
    if (!api) return;
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    busy(t("Чтение…", "Reading…"));
    note("");
    try {
      const files = usable(selected);
      const report = await api.load(files, request.signal, busy);
      if (request.signal.aborted) return;
      library.set(name, files);
      file(report);
      toggle({
        terrain: report.terrain,
        buildings: !!report.objects,
        collisions: !!report.collisions && !report.objects,
      });
      if (!auto) expand(true);
    } catch (err) {
      if (request.signal.aborted) return;
      if (auto) library.delete(name);
      expand(true);
      note(
        err instanceof Error && err.message === "models"
          ? t(
              "В YMAP есть объекты, но модели не найдены. Добавьте соответствующие YDR или YDD и YTYP в формате XML.",
              "Objects found, but no models. Include matching YDR or YDD and YTYP XML files.",
            )
          : t(
              "Нет подходящих данных рядом с этой точкой. Проверьте координаты, форматы и размер файлов.",
              "No usable data near this location. Check coordinates, file types and sizes.",
            ),
      );
    } finally {
      if (pending.current === request) {
        busy("");
        pending.current = null;
      }
    }
  }
  function cancel() {
    pending.current?.abort();
    pending.current = null;
    busy("");
  }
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
        inspect,
        gcl,
      );
      const cached = library.get(name);
      if (cached) void selectFiles(cached, true);
      element.focus({ preventScroll: true });
    } catch {
      fail();
    }
    return () => {
      pending.current?.abort();
      document.body.style.overflow = last;
      engine.current?.dispose();
      engine.current = null;
      delete document.body.dataset.flight;
      node.close();
    };
  }, [name, world, points, gcl]);
  return (
    <dialog
      ref={dialog}
      className="lateFlight"
      aria-label={title + " 3D"}
      onCancel={(e) => {
        e.preventDefault();
        if (panel) expand(false);
        else close();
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
          <b>{title}</b>
          <small>
            Late 3D ·{" "}
            {asset
              ? t("Локальная сцена", "Local scene")
              : entire
                ? t(
                    "Свободный полёт · примерный рельеф",
                    "Free flight · approximate relief",
                  )
                : district
                  ? t(
                      "Схема секторов · без зданий",
                      "Sector model · no buildings",
                    )
                  : t(
                      "Схема · высоты примерные",
                      "Schematic · estimated heights",
                    )}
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
        <button
          title={t("Данные CodeWalker", "CodeWalker files")}
          aria-expanded={panel}
          onClick={() => expand(!panel)}
        >
          <Database />
          <span>CodeWalker</span>
        </button>
      </div>
      {panel && (
        <section
          className="localArea"
          aria-label={t("Данные локации", "Area data")}
        >
          <div className="localHead">
            <b>{t("Данные локации", "Area data")}</b>
            <button
              aria-label={t("Свернуть", "Collapse")}
              onClick={() => expand(false)}
            >
              <X />
            </button>
          </div>
          <div className="localCoord">
            {title} · X {(origin?.east ?? spawns[name][3]).toFixed(1)} · Y{" "}
            {(origin?.north ?? spawns[name][4]).toFixed(1)}
          </div>
          <p>
            {t(
              "Выберите папку с экспортом CodeWalker. Файлы читаются на этом устройстве и доступны до перезагрузки вкладки.",
              "Choose your CodeWalker export. Files stay on this device until you reload the tab.",
            )}
          </p>
          <div className="fileRow">
            {[true, false].map((folder) => (
              <label className="flightImport" key={String(folder)}>
                {folder ? <FolderOpen /> : <FileUp />}
                {folder ? t("Папка", "Folder") : t("Файлы", "Files")}
                <input
                  type="file"
                  multiple
                  ref={(node) => {
                    if (node && folder)
                      node.setAttribute("webkitdirectory", "");
                  }}
                  aria-label={
                    folder
                      ? t("Папка CodeWalker", "CodeWalker folder")
                      : t("Файлы CodeWalker", "CodeWalker files")
                  }
                  accept={
                    folder ? undefined : ".xml,.dat,.dds,.png,.jpg,.jpeg,.webp"
                  }
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []);
                    e.target.value = "";
                    if (files.length) void selectFiles(files);
                  }}
                />
              </label>
            ))}
          </div>
          <details open={!asset && !reading}>
            <summary>{t("Какие файлы выбрать", "Supported files")}</summary>
            <p>
              {t(
                "Рельеф — heightmap.dat или Heightmap XML. Здания — YMAP, YTYP и модели YDR, YDD или YFT в формате XML. Текстуры — DDS или изображения. Коллизии — YBN XML.",
                "Terrain uses heightmap.dat or Heightmap XML. Buildings use YMAP, YTYP and YDR, YDD or YFT XML. Textures use DDS or images. Collisions use YBN XML.",
              )}
            </p>
            <p>
              {t(
                "Соберите набор для этой локации. До 48 МБ на файл, 384 МБ на сцену. Архивы RPF не поддерживаются.",
                "Use an area export. Up to 48 MB per file and 384 MB per scene. RPF archives are not supported.",
              )}
            </p>
          </details>
          {reading && (
            <button className="localCancel" onClick={cancel}>
              {t("Отмена", "Cancel")} · {reading}
            </button>
          )}
          {message && <p role="alert">{message}</p>}
          {asset && (
            <>
              <div className="localStats">
                <b>
                  {asset.objects} / {asset.total} {t("объектов", "objects")}
                </b>
                <span>
                  {t("Моделей", "Models")} {asset.models} ·{" "}
                  {t("Текстур", "Textures")} {asset.textures}
                </span>
                <span>
                  {asset.triangles.toLocaleString()}{" "}
                  {t("треугольников", "triangles")}
                </span>
              </div>
              {(["terrain", "buildings", "collisions"] as const).map(
                (key, i) => {
                  const available = [
                    asset.terrain,
                    asset.objects,
                    asset.collisions,
                  ][i];
                  const caption = [
                    t("Рельеф", "Terrain"),
                    t("Модели", "Models"),
                    t("Коллизии", "Collisions"),
                  ][i];
                  return (
                    <label className="localLayer" key={key}>
                      <input
                        type="checkbox"
                        checked={visible[key]}
                        disabled={!available}
                        onChange={(e) => {
                          const on = e.target.checked;
                          toggle({ ...visible, [key]: on });
                          engine.current?.layers(key, on);
                        }}
                      />
                      {caption}
                      {!available && (
                        <small>{t("Нет данных", "Unavailable")}</small>
                      )}
                    </label>
                  );
                },
              )}
              {asset.skipped > 0 && (
                <p>
                  {t(
                    "Пропущено файлов, частей моделей или текстур",
                    "Skipped files, model parts or textures",
                  )}{" "}
                  · {asset.skipped}
                </p>
              )}
              {asset.missing.length > 0 && (
                <p>
                  {t("Без модели", "Missing models")} ·{" "}
                  {asset.missing.join(", ")}
                </p>
              )}
              <button
                onClick={() => {
                  cancel();
                  library.delete(name);
                  engine.current?.clearImport();
                  file(undefined);
                  note("");
                  expand(false);
                }}
              >
                <X />
                {t("Вернуться к схеме", "Back to schematic")}
              </button>
            </>
          )}
        </section>
      )}
      {reading && !panel && (
        <button className="flightStatus" onClick={cancel}>
          {t("Загрузка · Отмена", "Loading · Cancel")}
        </button>
      )}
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
      {probe && !panel && (
        <div className="flightProbe">
          <b>{probe.name || t("Точка на карте", "Map point")}</b>
          <span>{probe.coords}</span>
        </div>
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
