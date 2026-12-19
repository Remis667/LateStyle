import { districts, GclOverlay } from "./gcl";
import { lazy, Suspense } from "react";
import { branding } from "./branding";
import { Callouts } from "./callouts";
import { guides } from "../lib/callouts";
import {
  WorldBackdrop,
  WorldLinks,
  ArenaBackdrop,
  spawnURL,
  useForge,
} from "./forge";
import Picker from "./picker";
import { useLayoutEffect, useEffect, useRef, useState } from "react";
import {
  PanelLeft,
  SlidersHorizontal,
  Eraser,
  ArrowUpRight,
  LocateFixed,
  Undo2,
  Redo2,
  Trash2,
  Check,
  AlertCircle,
  HelpCircle,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { maps, locations, legacyMaps, matchList } from "../lib/demo";
import { useSite } from "./shell";
import {
  Scene,
  Confirm,
  Spinner,
  useGuard,
  useSetting,
  useNotify,
} from "./feedback";

import {
  Brush,
  Marks,
  icons,
  MOUSE,
  PEN,
  ZONE,
  limitSize,
  defaults,
  type Point,
} from "./drawing";
const Flight = lazy(() =>
  import("./flight").catch(() => ({
    default: function FlightUnavailable({ close }: { close: () => void }) {
      const { t } = useSite();
      return (
        <button className="plain" onClick={close}>
          {t("3D недоступен · Закрыть", "3D unavailable · Close")}
        </button>
      );
    },
  })),
);
const ERASER = 5;
type Snapshot = { points: Point[]; selected: number };
type Drag = {
  pointer: number;
  index: number;
  startX: number;
  startY: number;
  original: Point;
};
const recoveries = new Map<
  string,
  { points: Point[]; base: string | null | undefined }
>();
function readDraft(key: string) {
  try {
    const raw = localStorage.getItem(key);
    const data = JSON.parse(raw ?? "[]");
    if (
      !Array.isArray(data) ||
      !data.every(
        (p) =>
          p &&
          (p.zoneName === undefined || typeof p.zoneName === "string") &&
          Number.isFinite(p.x) &&
          Number.isFinite(p.y) &&
          [0, 1, 2, PEN].includes(p.tool) &&
          (p.size === undefined ||
            (Number.isFinite(p.size) && p.size > 0 && p.size <= 800)) &&
          (p.color === undefined || /^#[a-f0-9]{6}$/i.test(p.color)) &&
          (p.tool === PEN
            ? Array.isArray(p.path) &&
              p.path.every(
                (v: unknown) =>
                  Array.isArray(v) &&
                  v.length === 2 &&
                  v.every(Number.isFinite),
              )
            : p.path === undefined),
      )
    )
      throw Error();
    return { points: data as Point[], raw };
  } catch {
    return null;
  }
}
export default function Editor() {
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => setReady(true), []);
  const [selectedKey, select] = useState("");
  const [size, setSize] = useSetting("location-size", "all", true);
  const [old, setOld] = useState<number[]>([]);
  useEffect(() => {
    try {
      setOld(
        legacyMaps
          .map((_, i) => i)
          .filter((i) =>
            [0, 1].some((n) => {
              const value = localStorage.getItem("draft-" + i + "-" + n);
              return value && value !== "[]";
            }),
          ),
      );
    } catch {}
  }, [selectedKey]);
  const keys = [...locations.map((l) => l.key), ...legacyMaps];
  const map = keys.indexOf(selectedKey);
  const lastCard = useRef<{ index: number; offset: number } | null>(null);
  const visit = useRef<string>(undefined);
  const choose = (index: number) => {
    if (index >= 0) {
      lastCard.current = { index, offset: window.scrollY };
      visit.current ??= crypto.randomUUID();
      history.pushState(
        { arenaKey: keys[index], arenaVisit: visit.current },
        "",
        location.href,
      );
    } else if (
      history.state?.arenaKey &&
      history.state.arenaVisit === visit.current
    ) {
      history.back();
      return;
    }
    select(keys[index] ?? "");
  };
  useLayoutEffect(() => {
    const saved = lastCard.current;
    if (!saved) return;
    if (selectedKey) {
      window.scrollTo({ top: 0, behavior: "instant" });
      document
        .querySelector<HTMLButtonElement>(".editor .more")
        ?.focus({ preventScroll: true });
    } else {
      window.scrollTo({ top: saved.offset, behavior: "instant" });
      document
        .getElementById("location-" + saved.index)
        ?.focus({ preventScroll: true });
      lastCard.current = null;
    }
  }, [selectedKey]);
  const isWide = !!locations[map];
  const title = maps[map] ?? legacyMaps[map - maps.length];
  const [phase, change] = useSetting("phase", 0, true);
  const [unsafe, setUnsafe] = useState(false);
  const { t } = useSite();
  const warning = t(
    "Изменения не сохранены. Покинуть редактор?",
    "Changes are unsaved. Leave the editor?",
  );
  useGuard(unsafe, warning);
  useEffect(() => {
    function navigate(event: PopStateEvent) {
      if (location.pathname !== "/maps") return;
      const next =
        event.state?.arenaVisit === visit.current
          ? (event.state?.arenaKey ?? "")
          : "";
      if (unsafe && !window.confirm(warning)) {
        history.pushState(
          { arenaKey: selectedKey, arenaVisit: visit.current },
          "",
          location.href,
        );
        return;
      }
      setUnsafe(false);
      select(next);
    }
    window.addEventListener("popstate", navigate);
    return () => window.removeEventListener("popstate", navigate);
  }, [unsafe, warning, selectedKey]);
  function switchView(action: () => void) {
    if (unsafe && !window.confirm(warning)) return;
    setUnsafe(false);
    action();
  }
  const label = (i: number) =>
    locations[i]?.large ? t("Большая", "Large") : t("Малая", "Small");
  if (!title)
    return (
      <section className="atlas">
        <div className="atlasHead">
          <h1>
            {size === "all"
              ? t("Карта GTA", "GTA map")
              : t("Карты ВЗП", "Maps")}
          </h1>
          <div role="group" aria-label={t("Размер карты", "Map size")}>
            {["all", "small", "large"].map((key, i) => (
              <button
                key={key}
                aria-pressed={size === key}
                onClick={() => {
                  if (key !== size) switchView(() => setSize(key));
                }}
              >
                {
                  [
                    t("Общая карта", "World map"),
                    t("Малые", "Small"),
                    t("Большие", "Large"),
                  ][i]
                }
              </button>
            ))}
          </div>
        </div>
        {size === "all" ? (
          <section className="card padded editor worldEditor">
            {ready ? (
              <Draft
                storageKey={"draft-world-v1-" + phase}
                forgeSource="world"
                map={-1}
                onRisk={setUnsafe}
                worldPhase={{
                  phase,
                  change: (n) => switchView(() => change(n)),
                }}
              />
            ) : (
              <Spinner />
            )}
          </section>
        ) : (
          <>
            <p className="mapRateNote">
              {t(
                "Средний винрейт сторон за все сезоны · DEMO",
                "Side win rates across all seasons · DEMO",
              )}
            </p>
            <div className="mapGrid" key={size}>
              {locations.map(({ name, key, large }, i) => {
                if (size !== (large ? "large" : "small")) return null;
                return (
                  <button
                    id={"location-" + i}
                    key={key}
                    className="mapChoice"
                    onClick={() => choose(i)}
                  >
                    <Scene id={i} />
                    <SideRates indices={[i]} />
                    <small className="sizeMark">{label(i)}</small>
                    <b className="mapTitle">{name}</b>
                    <ArrowUpRight aria-hidden="true" size={21} />
                  </button>
                );
              })}
            </div>
          </>
        )}
        {old.length > 0 && (
          <details>
            <summary>{t("Прежние схемы", "Previous tactics")}</summary>
            {old.map((i) => (
              <button
                className="more"
                key={i}
                onClick={() => switchView(() => choose(i + maps.length))}
              >
                {legacyMaps[i]}
              </button>
            ))}
          </details>
        )}
      </section>
    );
  return (
    <MapEditor
      key={selectedKey}
      {...{
        title,
        map,
        phase,
        change,
        switchView,
        choose,
        isWide,
        selectedKey,
        setUnsafe,
      }}
      sizeLabel={label(map)}
    />
  );
}
function SideRates({
  indices,
  compact = false,
}: {
  indices: number[];
  compact?: boolean;
}) {
  const { t, server } = useSite();
  const games = matchList.filter(
    (m) => indices.includes(m.map) && (!server || m.server === server),
  );
  const attackWins = games.filter((m) => m.winner === m.attack).length;
  const defenseWins = games.filter((m) => m.winner === m.defense).length;
  const rate = (wins: number) =>
    games.length
      ? ((100 * wins) / games.length).toLocaleString("ru-RU", {
          maximumFractionDigits: 1,
        }) + "%"
      : "—";
  return (
    <div className={"mapSideRates" + (compact ? " inlineRates" : "")}>
      <div>
        <small>{t("Атака", "Attack")}</small>
        <strong>{rate(attackWins)}</strong>
      </div>
      <div>
        <small>{t("Деф", "Defense")}</small>
        <strong>{rate(defenseWins)}</strong>
      </div>
      <small className="mapSample">
        {games.length} {t("ВЗП", "matches")}
        {compact && " · DEMO"}
      </small>
    </div>
  );
}

function MapEditor({
  title,
  map,
  phase,
  change,
  switchView,
  choose,
  isWide,
  selectedKey,
  setUnsafe,
  sizeLabel,
}: {
  title: string;
  map: number;
  phase: number;
  change: (value: number) => unknown;
  switchView: (action: () => void) => void;
  choose: (value: number) => void;
  isWide: boolean;
  selectedKey: string;
  setUnsafe: (value: boolean) => void;
  sizeLabel: string;
}) {
  const { t } = useSite();
  const source = isWide ? spawnURL(title) : "";
  const storageKey =
    "draft-" + (isWide ? selectedKey : map - maps.length) + "-" + phase;
  const draftKey = source
    ? storageKey + "-forge-" + new URL(source).search
    : storageKey;

  return (
    <section className="card padded editor">
      <div className="cap">
        <button className="more" onClick={() => switchView(() => choose(-1))}>
          ← {t("Карты", "Maps")}
        </button>
        <h2 className="mapTitle">
          {title}
          {isWide && <small>{sizeLabel}</small>}
        </h2>
        <div className="phaseSelector">
          <small>{phase === 0 ? "07:00" : "10:00"}</small>
          <Picker
            label={t("Этап", "Phase")}
            value={phase}
            change={(n) => switchView(() => change(n))}
            options={[
              [0, t("Атака", "Attack")],
              [1, t("Бой", "Battle")],
            ]}
          />
        </div>
      </div>
      {isWide && <SideRates indices={[map]} compact />}
      <Draft
        storageKey={draftKey}
        forgeSource={source}
        map={map}
        onRisk={setUnsafe}
      />
    </section>
  );
}
function Draft({
  worldPhase,
  map,
  storageKey: baseStorageKey,
  onRisk,
  forgeSource,
}: {
  map: number;
  worldPhase?: { phase: number; change: (n: number) => void };
  storageKey: string;
  forgeSource: string;
  onRisk: (v: boolean) => void;
}) {
  const { t } = useSite();
  const notify = useNotify();
  const world = !!worldPhase;
  const [flying, setFlying] = useState(false);
  const [destination, setDestination] = useState(-1);
  const [gcl, setGcl] = useState(false);
  const [districtIndex, chooseDistrict] = useState(-1);
  const district = gcl ? districts[districtIndex] : undefined;
  const storageKey = gcl
    ? "draft-world-gcl-v1"
    : world && destination >= 0
      ? "draft-world-area-v1-" +
        locations[destination].key +
        "-" +
        worldPhase!.phase
      : baseStorageKey;
  const [outlineOnly, setOutlineOnly] = useSetting("gcl-outline-only", false);
  const [showGuide, setShowGuide] = useSetting(
    world ? "world-callouts" : "show-callouts",
    true,
  );
  const board = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  const [left, setLeft] = useState(true);
  const [right, setRight] = useState(true);
  async function toggleFull() {
    if (full) {
      if (document.fullscreenElement === board.current)
        await document.exitFullscreen();
      setFull(false);
      return;
    }
    setLeft(true);
    setRight(innerWidth > 720);
    setFull(true);
    try {
      await board.current?.requestFullscreen?.();
    } catch {
      /* CSS fallback for embedded browsers */
    }
  }
  useEffect(() => {
    if (!full) return;
    function sync() {
      if (!document.fullscreenElement) setFull(false);
    }
    function escape(e: KeyboardEvent) {
      if (
        e.key === "Escape" &&
        !document.fullscreenElement &&
        !document.querySelector("dialog[open]") &&
        !e.defaultPrevented
      )
        setFull(false);
    }
    document.addEventListener("fullscreenchange", sync);
    window.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      window.removeEventListener("keydown", escape);
    };
  }, [full]);
  const [expanded, setExpanded] = useState(!world);
  const [initial, load] = useState(() => readDraft(storageKey));
  const recovery = recoveries.get(storageKey);
  const previous = useRef(recovery ? recovery.base : initial?.raw);
  const [current, set] = useState<Snapshot>(() => ({
    points: recovery?.points ?? initial?.points ?? [],
    selected: -1,
  }));
  const { points, selected } = current;
  const [tool, pick] = useSetting(
    world ? "world-tool" : "map-tool",
    MOUSE as number,
  );
  const [past, remember] = useState<Snapshot[]>([]);
  const [future, forward] = useState<Snapshot[]>([]);
  const [savedAt, stamp] = useState(0);
  const [failed, fail] = useState(() => recoveries.has(storageKey));
  const [conflict, reportConflict] = useState(false);
  const [confirm, ask] = useState<"clear" | "replace" | null>(null);
  const drag = useRef<Drag | null>(null);
  const erasing = useRef<{ pointer: number; remaining: Point[] } | null>(null);
  const [preview, move] = useState<Point[]>();
  const [help, showHelp] = useState(false);
  const revision = useRef(0);
  const canvas = useRef<HTMLButtonElement>(null);
  const stroke = useRef<{ pointer: number; point: Point } | null>(null);
  const [sizes, setSizes] = useSetting("drawing-sizes", defaults);
  const [inks, setInks] = useSetting("drawing-colors", [
    "#ffffff",
    "#ffffff",
    "#29cfff",
    "#ff4549",
  ]);
  const editing =
    tool === MOUSE || (tool === ZONE && points[selected]?.tool === ZONE)
      ? points[selected]
      : undefined;
  const brush = editing?.tool ?? tool;
  const size =
    editing?.size ??
    (editing
      ? brush === 0
        ? 50
        : defaults[brush]
      : (sizes[brush] ?? defaults[brush]));
  const [routeId, setRouteId] = useState<string>();
  const activeRoute =
    routeId && points.find((p) => p.tool === 1 && p.routeId === routeId);
  const ink =
    (brush === 1 ? (activeRoute || undefined)?.color : editing?.color) ??
    (editing ? "#ffffff" : (inks[brush] ?? "#ffffff"));
  const adjustable = [0, PEN, ZONE].includes(brush);
  function configure(n: number, color: string) {
    if (brush === 1) {
      if (activeRoute)
        commit({
          points: points.map((p) =>
            p.tool === 1 && p.routeId === routeId ? { ...p, color } : p,
          ),
          selected,
        });
    } else if (editing) {
      commit({
        points: points.map((p, i) =>
          i === selected ? { ...p, size: n, color } : p,
        ),
        selected,
      });
      if (tool === MOUSE) return;
    }
    setSizes(defaults.map((v, i) => (i === brush ? n : (sizes[i] ?? v))));
    setInks(
      defaults.map((_, i) => (i === brush ? color : (inks[i] ?? "#ffffff"))),
    );
  }
  const view = useForge(
    world ? "world" : forgeSource ? maps[map] : "",
    canvas,
    (e) => {
      if (stroke.current || drag.current) return true;
      if (adjustable && (e.ctrlKey || e.metaKey)) {
        const n = limitSize(
          brush,
          size - Math.sign(e.deltaY) * (brush === ZONE ? 5 : 1),
        );
        if (n !== size) configure(n, ink);
        return true;
      }
      return e.ctrlKey || e.metaKey;
    },
    world
      ? () => {
          if (failed && !confirmSwitch()) return;
          chooseDistrict(-1);
          setDestination(-1);
          setRouteId(undefined);
          pick(MOUSE);
          set({ ...current, selected: -1 });
          view.fitOverview();
        }
      : undefined,
  );
  function goTo(index: number) {
    setDestination(index);
    if (index < 0) view.fitOverview();
    else view.jump(maps[index]);
  }
  const [canvasWidth, setCanvasWidth] = useState(1000);
  useLayoutEffect(() => {
    const node = canvas.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) =>
      setCanvasWidth(entry.contentRect.width),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [!!initial]);
  const space = useRef(false);
  const touches = useRef(new Set<number>());
  const pendingTap = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    function release() {
      space.current = false;
      canvas.current?.removeAttribute("data-pan");
    }
    function down(e: KeyboardEvent) {
      if (
        document.querySelector("dialog[open]") ||
        e.code !== "Space" ||
        !canvas.current?.matches(":hover") ||
        e.target instanceof HTMLInputElement
      )
        return;
      e.preventDefault();
      space.current = true;
      canvas.current.dataset.pan = "true";
    }
    function up(e: KeyboardEvent) {
      if (e.code === "Space") release();
    }
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", release);
    };
  }, []);
  const activeKey = useRef(storageKey);
  useLayoutEffect(() => {
    if (activeKey.current === storageKey) return;
    activeKey.current = storageKey;
    erasing.current = null;
    setRouteId(undefined);
    ask(null);
    revision.current++;
    const data = readDraft(storageKey);
    previous.current = recovery ? recovery.base : data?.raw;
    load(data);
    set({ points: recovery?.points ?? data?.points ?? [], selected: -1 });
    remember([]);
    forward([]);
    stamp(0);
    fail(!!recovery);
    reportConflict(false);
    drag.current = null;
    stroke.current = null;
    move(undefined);
  }, [storageKey]);
  const actions = [
    t("Позиция", "Position"),
    t("Маршрут", "Route"),
    t("Зона", "Zone"),
    t("Карандаш", "Pencil"),
    t("Мышь", "Mouse"),
    t("Ластик", "Eraser"),
  ];
  const groups = [
    t("Позиции", "Positions"),
    t("Точки маршрута", "Waypoints"),
    t("Зоны", "Zones"),
    t("Штрихи", "Strokes"),
  ];
  const hints = [
    t(
      "Нажмите для установки метки. Ctrl + колесо меняет размер.",
      "Click to place markers. Ctrl + scroll changes size.",
    ),
    t(
      "Добавляйте точки маршрута. Esc завершает маршрут.",
      "Add waypoints. Esc finishes the route.",
    ),
    t(
      "Нажмите для установки зоны. Ctrl + колесо меняет диаметр.",
      "Click to place a zone. Ctrl + scroll to resize.",
    ),
    t(
      "Рисуйте с зажатой кнопкой мыши. Ctrl + колесо меняет толщину.",
      "Drag to draw. Ctrl + scroll changes width.",
    ),
    t(
      "Перетаскивайте карту или элементы. Колесо меняет масштаб.",
      "Drag the map or items. Scroll to zoom.",
    ),
    t(
      "Нажмите или проведите по объектам, чтобы стереть их.",
      "Click or drag over objects to erase them.",
    ),
  ];
  useEffect(() => {
    onRisk(failed);
  }, [failed, onRisk]);
  useEffect(
    () => () => {
      revision.current++;
    },
    [],
  );
  function save(next: Point[], force = false) {
    try {
      if (!force && localStorage.getItem(storageKey) !== previous.current) {
        reportConflict(true);
        throw Error();
      }
      const raw = JSON.stringify(next);
      localStorage.setItem(storageKey, raw);
      stamp(Date.now());
      previous.current = raw;
      recoveries.delete(storageKey);
      if (failed) notify(t("Черновик сохранён", "Draft saved"));
      fail(false);
      reportConflict(false);
      return true;
    } catch {
      recoveries.set(storageKey, { points: next, base: previous.current });
      fail(true);
      notify(
        t(
          "Не удалось сохранить схему. Правки остаются в этой вкладке.",
          "Save failed. Changes remain in this tab.",
        ),
        "error",
      );
      return false;
    }
  }
  function apply(next: Snapshot) {
    revision.current++;
    set(next);
    return save(next.points);
  }
  function commit(next: Snapshot, message?: string) {
    const history = [...past.slice(-49), current];
    remember(history);
    forward([]);
    const ok = apply(next);
    const version = revision.current;
    if (message && ok)
      notify(message, "success", {
        label: t("Отменить", "Undo"),
        run: () => {
          if (revision.current !== version) {
            notify(
              t("Используйте отмену в редакторе", "Use undo in the editor"),
              "info",
            );
            return;
          }
          remember(history.slice(0, -1));
          forward([next]);
          apply(current);
        },
      });
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (flying) return;
      if (
        e.key === "Escape" &&
        tool === 1 &&
        activeRoute &&
        !confirm &&
        !e.defaultPrevented
      ) {
        e.preventDefault();
        setRouteId(undefined);
        return;
      }
      if (
        confirm ||
        e.defaultPrevented ||
        !(e.ctrlKey || e.metaKey) ||
        e.altKey ||
        !(e.code === "KeyZ" || e.key.toLowerCase() === "z")
      )
        return;
      if (
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable ||
          e.target.matches("input,textarea,select"))
      )
        return;
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });
  function undo() {
    if (!past.length) return;
    remember(past.slice(0, -1));
    forward([current, ...future]);
    apply(past[past.length - 1]);
  }
  function redo() {
    if (!future.length) return;
    remember([...past, current]);
    forward(future.slice(1));
    apply(future[0]);
  }
  function remove() {
    if (selected < 0) return;
    commit(
      { points: points.filter((_, i) => i !== selected), selected: -1 },
      t("Элемент удалён", "Item deleted"),
    );
  }
  // Keep square drafts in their original coordinates, with room on both sides.
  const spanX = forgeSource ? 1000 : (1000 * 16) / 9;
  const extraX = (spanX - 1000) / 2;
  function translate(event: React.PointerEvent<HTMLButtonElement>, item: Drag) {
    const rect = event.currentTarget.getBoundingClientRect();
    const clamp = (v: number, extra = 0) =>
      forgeSource ? v : Math.min(985 + extra, Math.max(15 - extra, v));
    return points.map((p, i) =>
      i !== item.index
        ? p
        : {
            ...p,
            x: clamp(
              item.original.x +
                ((event.clientX - item.startX) * spanX) /
                  view.scale /
                  rect.width,
              extraX,
            ),
            y: clamp(
              item.original.y +
                ((event.clientY - item.startY) * view.height) / rect.height,
            ),
          },
    );
  }
  const drawSize =
    world && (tool === PEN || tool === ZONE)
      ? Math.min(800, size / view.scale)
      : size;
  function add(x: number, y: number) {
    if (tool === MOUSE || tool === ERASER) return;
    const point: Point = { x, y, tool, size: drawSize, color: ink };
    if (gcl && tool === ZONE)
      point.zoneName = t("Зона ГЦЛ ", "GCL zone ") + (zones.length + 1);
    if (tool === 1) {
      point.routeId = activeRoute ? routeId : crypto.randomUUID();
      setRouteId(point.routeId);
    }
    if (tool === PEN)
      point.path = [
        [0, 0],
        [0, 0],
      ];
    commit({ points: [...points, point], selected: points.length });
  }
  function position(e: React.PointerEvent<HTMLButtonElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x:
        view.offsetX +
        (((e.clientX - r.left) * spanX) / r.width - extraX) / view.scale,
      y: view.offsetY + ((e.clientY - r.top) * view.height) / r.height,
    };
  }
  // Hit-test the rendered SVG so zoom and marker sizes stay in sync.
  function eraseAt(e: React.PointerEvent<HTMLButtonElement>) {
    const batch = erasing.current;
    if (!batch || batch.pointer !== e.pointerId) return;
    const el = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest("[data-index]");
    if (!el || !e.currentTarget.contains(el)) return;
    const item = (preview ?? points)[Number(el.getAttribute("data-index"))];
    if (!item) return;
    batch.remaining = batch.remaining.filter((p) => p !== item);
    move(batch.remaining);
  }
  function extend(e: React.PointerEvent<HTMLButtonElement>) {
    const line = stroke.current;
    if (!line || line.pointer !== e.pointerId) return;
    const { x, y } = position(e);
    const p = line.point;
    p.path!.push([x - p.x, (y - p.y) * (forgeSource ? 9 / 16 : 1)]);
    move([...points, p]);
  }
  if (!initial)
    return (
      <div role="alert" className="empty">
        <AlertCircle />
        {t(
          "Не удалось прочитать черновик. Проверьте доступ к хранилищу браузера.",
          "Cannot open this draft. Check browser storage.",
        )}
        <button
          className="more"
          onClick={() => {
            const data = readDraft(storageKey);
            if (data) {
              previous.current = recovery ? recovery.base : data.raw;
              set({
                points: recovery?.points ?? data.points,
                selected: -1,
              });
              load(data);
            } else
              notify(t("Черновик недоступен", "Draft unavailable"), "error");
          }}
        >
          {t("Повторить", "Retry")}
        </button>
      </div>
    );
  const area = world ? destination : map;
  const zones = points.flatMap((p, i) => (p.tool === ZONE ? [{ p, i }] : []));
  function swap(mode: boolean) {
    if (mode === gcl || (failed && !confirmSwitch())) return;
    setGcl(mode);
    chooseDistrict(-1);
    if (mode) {
      setDestination(-1);
      view.fitOverview();
    } else goTo(-1);
    pick(MOUSE);
  }
  function confirmSwitch() {
    return window.confirm(
      t(
        "Изменения не сохранены. Сменить слой?",
        "Unsaved changes. Switch layers?",
      ),
    );
  }
  function visit(i: number) {
    setRouteId(undefined);
    chooseDistrict(i <= -2 ? -i - 2 : -1);
    if (i < 0) {
      const target = districts[-i - 2];
      if (target) view.focusDistrict(target);
      else view.fitOverview();
      pick(MOUSE);
      set({ ...current, selected: -1 });
      return;
    }
    pick(MOUSE);
    set({ ...current, selected: i });
    view.visitZone(points[i]);
  }

  const displayed = preview ?? points;
  const logo = branding(!world && forgeSource ? maps[map] : "");
  const logoHeight = logo.size * (forgeSource ? 16 / 9 : 1);
  const covered = displayed.some(
    (p) =>
      Math.abs(p.x - logo.x) < logo.size && Math.abs(p.y - logo.y) < logoHeight,
  );
  return (
    <div
      ref={board}
      className={
        "draft" +
        (forgeSource ? " mapStudio" : "") +
        (full ? " studioFull" : "")
      }
      data-left={left}
      data-right={right}
    >
      {full && (
        <div className="panelSwitch">
          <button
            aria-pressed={left}
            aria-label={t("Инструменты", "Tools")}
            onClick={() => {
              setLeft(!left);
              if (!left && innerWidth <= 720) setRight(false);
            }}
          >
            <PanelLeft size={19} />
          </button>
          <button
            aria-pressed={right}
            aria-label={t("Настройки", "Settings")}
            onClick={() => {
              setRight(!right);
              if (!right && innerWidth <= 720) setLeft(false);
            }}
          >
            <SlidersHorizontal size={19} />
          </button>
        </div>
      )}
      {worldPhase && (
        <div className="worldNav">
          <div
            className="zoneMode"
            role="group"
            aria-label={t("Слой зон", "Zone layer")}
          >
            <button aria-pressed={!gcl} onClick={() => swap(false)}>
              {t("ВЗП", "VZP")}
            </button>
            <button aria-pressed={gcl} onClick={() => swap(true)}>
              {t("ГЦЛ", "GCL")}
            </button>
          </div>
          {gcl ? (
            <>
              <div className="areaSelect">
                <Picker<number>
                  label={t("Зоны ГЦЛ", "GCL zones")}
                  value={
                    district
                      ? -2 - districtIndex
                      : points[selected]?.tool === ZONE
                        ? selected
                        : -1
                  }
                  options={[
                    [-1, t("Вся карта GTA", "Full GTA map")],
                    ...districts.map((d, i): [number, string] => [
                      -2 - i,
                      d.name,
                    ]),
                    ...zones.map(({ i, p }): [number, string] => [
                      i,
                      p.zoneName || "GCL",
                    ]),
                  ]}
                  change={visit}
                />
              </div>
              <button
                className="btn"
                onClick={() =>
                  visit(
                    district
                      ? -2 - districtIndex
                      : points[selected]?.tool === ZONE
                        ? selected
                        : -1,
                  )
                }
              >
                <LocateFixed size={17} />
                {t("Перейти", "Go to")}
              </button>
              <button
                className="btn"
                onClick={() => {
                  pick(ZONE);
                  set({ ...current, selected: -1 });
                }}
              >
                {t("+ Зона ГЦЛ", "+ GCL zone")}
              </button>
            </>
          ) : (
            <>
              <div className="areaSelect">
                <Picker<number>
                  label={t("Перейти к ВЗП", "Go to match area")}
                  value={destination}
                  options={[
                    [-1, t("Вся карта GTA", "Full GTA map")],
                    ...locations.map(({ name, large }, i): [number, string] => [
                      i,
                      name +
                        " · " +
                        (large ? t("Большая", "Large") : t("Малая", "Small")),
                    ]),
                  ]}
                  change={goTo}
                />
              </div>

              <button
                type="button"
                className="btn"
                onClick={() => {
                  goTo(destination);
                  canvas.current?.scrollIntoView({ block: "nearest" });
                }}
              >
                <LocateFixed size={17} />
                {t("Перейти", "Go")}
              </button>
              <Picker<number>
                label={t("Этап", "Phase")}
                value={worldPhase.phase}
                options={[
                  [0, t("Атака", "Attack")],
                  [1, t("Бой", "Battle")],
                ]}
                change={worldPhase.change}
              />
              {destination >= 0 && (
                <SideRates indices={[destination]} compact />
              )}
            </>
          )}
        </div>
      )}

      <div className="filters tools">
        {[MOUSE, 0, 1, PEN, ZONE, ERASER].map((i) => {
          const Icon = i === ERASER ? Eraser : icons[i];
          return (
            <button
              key={i}
              aria-label={actions[i]}
              title={actions[i] + " · " + hints[i]}
              aria-pressed={tool === i}
              className={tool === i ? "btn" : "plain"}
              onClick={() => {
                pick(i);
                if (full && innerWidth <= 720) {
                  setLeft(false);
                  setRight(i !== MOUSE && i !== ERASER);
                }
                set({ ...current, selected: -1 });
              }}
            >
              <Icon />
              <span>{actions[i]}</span>
            </button>
          );
        })}
        {forgeSource && (
          <button
            className="plain"
            title={
              world ? t("Вся карта", "Overview") : t("К спавну", "Reset view")
            }
            onClick={
              gcl ? () => visit(-1) : world ? () => goTo(-1) : view.reset
            }
          >
            <LocateFixed />
            <span>
              {world ? t("Вся карта", "Overview") : t("К спавну", "Reset view")}
            </span>
          </button>
        )}
        <div className="historyButtons">
          {[
            {
              Icon: Undo2,
              label: t("Отменить", "Undo"),
              run: undo,
              disabled: !past.length,
            },
            {
              Icon: Redo2,
              label: t("Повторить", "Redo"),
              run: redo,
              disabled: !future.length,
            },
            {
              Icon: Trash2,
              label: t("Удалить выбранное", "Delete selected"),
              run: remove,
              disabled: selected < 0,
            },
          ].map(({ Icon, label, run, disabled }) => (
            <button
              className="plain"
              key={label}
              aria-label={label}
              title={label}
              onClick={run}
              disabled={disabled}
            >
              <Icon />
            </button>
          ))}
        </div>
      </div>
      {flying && (world || locations[area]) && (
        <Suspense
          fallback={
            <button className="plain" onClick={() => setFlying(false)}>
              {t("Загрузка 3D · Отменить", "Loading 3D · Cancel")}
            </button>
          }
        >
          <Flight
            name={district?.name ?? maps[area] ?? "world"}
            gcl={gcl}
            world={world}
            points={points}
            close={() => setFlying(false)}
          />
        </Suspense>
      )}
      <div className={forgeSource ? "studioSettings" : "legacySettings"}>
        <div className="mapZoom">
          {forgeSource && (
            <strong className="toolName">{actions[brush]}</strong>
          )}
          {tool === 1 && (
            <button
              type="button"
              className="more"
              disabled={!activeRoute}
              onClick={() => setRouteId(undefined)}
            >
              {t("Завершить маршрут (Esc)", "Finish route (Esc)")}
            </button>
          )}
          {adjustable || brush === 1 ? (
            <Brush
              key={brush}
              tool={brush}
              size={size}
              color={ink}
              change={configure}
            />
          ) : (
            <span className="toolHint">{hints[tool]}</span>
          )}
          {gcl && points[selected]?.tool === ZONE && (
            <label className="zoneName">
              {t("Название зоны", "Zone name")}
              <input
                key={selected + "-" + points[selected].zoneName}
                defaultValue={points[selected].zoneName}
                maxLength={30}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
                onBlur={(e) => {
                  const zoneName = e.currentTarget.value.trim();
                  if (zoneName && zoneName !== points[selected].zoneName)
                    commit({
                      points: points.map((p, i) =>
                        i === selected ? { ...p, zoneName } : p,
                      ),
                      selected,
                    });
                  else e.currentTarget.value = points[selected].zoneName ?? "";
                }}
              />
            </label>
          )}
          {gcl && (
            <button
              type="button"
              className="guideToggle"
              aria-pressed={outlineOnly}
              onClick={() => setOutlineOnly(!outlineOnly)}
            >
              {t("Только границы", "Outlines only")}
            </button>
          )}
          {!gcl && forgeSource && (world || guides[maps[map]]) && (
            <button
              type="button"
              className="guideToggle"
              aria-pressed={showGuide}
              onClick={() => setShowGuide(!showGuide)}
            >
              {t("Названия позиций", "Callouts")}
            </button>
          )}
        </div>
        <div className="layers">
          <h3>
            {t("Элементы", "Items")} · {points.length}
          </h3>
          {!points.length && (
            <p>
              {gcl
                ? t(
                    "Границы секторов нанесены по скриншотам и могут отличаться от игровых.",
                    "Sector outlines are approximate, based on screenshots.",
                  )
                : t(
                    "Добавьте первую метку на карту.",
                    "Place the first marker on the map.",
                  )}
            </p>
          )}
          <div>
            {groups.map((label, k) => {
              const ids = points.flatMap((p, i) => (p.tool === k ? [i] : []));
              if (!ids.length) return null;
              const Icon = icons[k];
              return (
                <button
                  key={k}
                  className="plain"
                  title={t("Выбрать следующий элемент", "Select next item")}
                  aria-pressed={ids.includes(selected)}
                  onClick={() => {
                    const i = ids[(ids.indexOf(selected) + 1) % ids.length];
                    pick(MOUSE);
                    set({ ...current, selected: i });
                    if (forgeSource) view.center(points[i]);
                    canvas.current?.focus({ preventScroll: true });
                  }}
                >
                  <Icon />
                  {label}
                  <b>{ids.length}</b>
                </button>
              );
            })}
          </div>
          {points.length > 0 && (
            <button className="more" onClick={() => ask("clear")}>
              <Trash2 />
              {t("Очистить этап", "Clear phase")}
            </button>
          )}
        </div>
      </div>
      <div className={expanded ? "draftLayout mapExpanded" : "draftLayout"}>
        <div>
          <div className="mapViewport">
            <button
              className="plain mapExpand"
              type="button"
              aria-pressed={forgeSource ? full : expanded}
              aria-label={
                forgeSource
                  ? full
                    ? t("Выйти из полноэкранного режима", "Exit fullscreen")
                    : t("На весь экран", "Fullscreen")
                  : expanded
                    ? t("Уменьшить карту", "Reduce map")
                    : t("Увеличить карту", "Enlarge map")
              }
              onClick={forgeSource ? toggleFull : () => setExpanded(!expanded)}
            >
              {(forgeSource ? full : expanded) ? (
                <Minimize2 size={19} />
              ) : (
                <Maximize2 size={19} />
              )}
            </button>
            {process.env.NEXT_PUBLIC_ENABLE_FLIGHT !== "0" &&
              (world || locations[area]) && (
                <button
                  type="button"
                  className="plain mapExpand"
                  style={{
                    top: 16,
                    right: 60,
                    width: 32,
                    height: 32,
                    minHeight: 32,
                    fontSize: 11,
                    color: "#ccc",
                    borderColor: "#ffffff30",
                  }}
                  title={
                    world && !district && area < 0
                      ? t(
                          "Свободный полёт · вся карта",
                          "Free flight · entire map",
                        )
                      : "CodeWalker 3D · β"
                  }
                  aria-label={
                    world && !district && area < 0
                      ? t("Открыть всю карту в 3D", "Open full map in 3D")
                      : t("Открыть CodeWalker 3D", "Open CodeWalker 3D")
                  }
                  onClick={() => setFlying(true)}
                >
                  3D
                </button>
              )}
            <div className={forgeSource ? "forgeCanvas" : undefined}>
              <button
                ref={canvas}
                data-mouse={tool === ERASER ? "erase" : tool === MOUSE}
                className={
                  forgeSource
                    ? "canvas widescreen"
                    : "canvas widescreen legacyBoard"
                }
                aria-label={hints[tool]}
                aria-describedby="drawing-tip"
                onContextMenu={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  const touch = e.pointerType === "touch" && forgeSource;
                  if (touch) {
                    touches.current.add(e.pointerId);
                    if (touches.current.size > 1) {
                      pendingTap.current = null;
                      erasing.current = null;
                      stroke.current = null;
                      drag.current = null;
                      move(undefined);
                      view.begin(e, true);
                      return;
                    }
                    if (tool !== MOUSE) view.begin(e);
                  }
                  if (
                    forgeSource &&
                    (space.current || e.button === 1 || e.button === 2)
                  ) {
                    e.preventDefault();
                    view.begin(e);
                    return;
                  }
                  if (e.button !== 0) return;
                  if (tool === ERASER && e.isPrimary) {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    erasing.current = {
                      pointer: e.pointerId,
                      remaining: points,
                    };
                    eraseAt(e);
                    return;
                  }
                  if (tool !== MOUSE) {
                    if (!e.isPrimary) return;
                    const { x, y } = position(e);
                    if (tool === PEN) {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      stroke.current = {
                        pointer: e.pointerId,
                        point: {
                          x,
                          y,
                          tool,
                          size: drawSize,
                          color: ink,
                          path: [
                            [0, 0],
                            [0, 0],
                          ],
                        },
                      };
                      move([...points, stroke.current.point]);
                    } else if (touch) pendingTap.current = { x, y };
                    else add(x, y);
                    return;
                  }
                  const target = (e.target as Element).closest("[data-index]");
                  if (!target) {
                    if (forgeSource && !drag.current) view.begin(e);
                    if (selected >= 0) set({ ...current, selected: -1 });
                    return;
                  }
                  if (!e.isPrimary) return;
                  const index = Number(target.getAttribute("data-index"));
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drag.current = {
                    index,
                    pointer: e.pointerId,
                    startX: e.clientX,
                    startY: e.clientY,
                    original: points[index],
                  };
                  set({ ...current, selected: index });
                }}
                onPointerMove={(e) => {
                  if (erasing.current) return eraseAt(e);
                  if (
                    touches.current.has(e.pointerId) &&
                    touches.current.size === 1 &&
                    tool !== MOUSE &&
                    !stroke.current
                  )
                    return;
                  const item = drag.current;
                  if (stroke.current) return extend(e);
                  if (item?.pointer === e.pointerId) move(translate(e, item));
                  else if (forgeSource) view.pan(e);
                }}
                onPointerCancel={(e) => {
                  erasing.current = null;
                  touches.current.delete(e.pointerId);
                  pendingTap.current = null;
                  stroke.current = null;
                  if (forgeSource) view.end(e);
                  drag.current = null;
                  move(undefined);
                }}
                onPointerUp={(e) => {
                  if (touches.current.delete(e.pointerId) && tool !== MOUSE) {
                    view.end(e);
                    if (pendingTap.current) {
                      add(pendingTap.current.x, pendingTap.current.y);
                      pendingTap.current = null;
                      return;
                    }
                  }
                  if (erasing.current?.pointer === e.pointerId) {
                    const { remaining } = erasing.current;
                    erasing.current = null;
                    move(undefined);
                    if (remaining.length !== points.length)
                      commit({ points: remaining, selected: -1 });
                    return;
                  }
                  if (stroke.current?.pointer === e.pointerId) {
                    extend(e);
                    commit({
                      points: [...points, stroke.current.point],
                      selected: points.length,
                    });
                    stroke.current = null;
                    move(undefined);
                    return;
                  }
                  if (!drag.current) {
                    if (forgeSource) view.end(e);
                    return;
                  }
                  if (e.button !== 0 || !e.isPrimary) return;
                  const item = drag.current;
                  drag.current = null;
                  move(undefined);
                  if (item) {
                    if (
                      Math.hypot(
                        e.clientX - item.startX,
                        e.clientY - item.startY,
                      ) > 2
                    )
                      commit({
                        points: translate(e, item),
                        selected: item.index,
                      });
                    return;
                  }
                }}
                onClick={(e) => {
                  if (e.detail === 0 && tool !== MOUSE)
                    add(
                      view.offsetX + 500 / view.scale,
                      view.offsetY + view.height / 2,
                    );
                }}
                onKeyDown={(e) => {
                  if (selected < 0) return;
                  if (e.key === "Delete") {
                    remove();
                    return;
                  }
                  if (
                    ![
                      "ArrowUp",
                      "ArrowDown",
                      "ArrowLeft",
                      "ArrowRight",
                    ].includes(e.key)
                  )
                    return;
                  e.preventDefault();
                  const delta = (e.shiftKey ? 30 : 5) / view.scale;
                  const limit = (v: number, extra = 0) =>
                    forgeSource
                      ? v
                      : Math.min(1000 + extra, Math.max(-extra, v));
                  const next = points.map((p, i) =>
                    i !== selected
                      ? p
                      : {
                          ...p,
                          x: limit(
                            p.x +
                              (e.key === "ArrowLeft"
                                ? -delta
                                : e.key === "ArrowRight"
                                  ? delta
                                  : 0),
                            extraX,
                          ),
                          y: limit(
                            p.y +
                              (e.key === "ArrowUp"
                                ? -delta
                                : e.key === "ArrowDown"
                                  ? delta
                                  : 0),
                          ),
                        },
                  );
                  commit({ points: next, selected });
                }}
              >
                {!forgeSource && <Scene id={map} original />}
                <svg
                  preserveAspectRatio="none"
                  viewBox={
                    forgeSource ? view.viewBox : `${-extraX} 0 ${spanX} 1000`
                  }
                  aria-hidden
                >
                  {world ? (
                    <>
                      {" "}
                      <WorldBackdrop
                        view={view}
                        labels={!gcl && showGuide}
                        selected={maps[destination]}
                        gcl={gcl}
                      />
                      {gcl && (
                        <GclOverlay
                          outlineOnly={outlineOnly}
                          active={districtIndex}
                          zoom={view.zoom}
                        />
                      )}
                    </>
                  ) : (
                    <>
                      {forgeSource && <ArenaBackdrop name={maps[map]} />}
                      <image
                        href="/late.png"
                        x={logo.x - logo.size / 2}
                        y={logo.y - logoHeight / 2}
                        width={logo.size}
                        height={logoHeight}
                        preserveAspectRatio="none"
                        pointerEvents="none"
                        opacity={covered ? 0.07 : 0.36}
                      />
                      {showGuide && forgeSource && (
                        <Callouts name={maps[map]} scale={view.scale} />
                      )}
                    </>
                  )}
                  <Marks
                    stretch={view.stretch}
                    width={(canvasWidth * 1000) / spanX}
                    points={displayed}
                    wide={!!forgeSource}
                    scale={view.scale}
                    selected={selected}
                    interactive={tool === MOUSE || tool === ERASER}
                  />
                </svg>
              </button>
              {world && (
                <>
                  {(!gcl || (view.zoom < 2.85 && !district)) &&
                    tool === MOUSE && (
                      <WorldLinks
                        view={view}
                        width={canvasWidth}
                        anchorsList={gcl ? districts : undefined}
                        jump={(name) =>
                          gcl
                            ? visit(
                                -2 -
                                  districts.findIndex((d) => d.name === name),
                              )
                            : goTo(
                                maps[destination] === name
                                  ? destination
                                  : maps.indexOf(name),
                              )
                        }
                      />
                    )}
                  <div className="worldZoom">
                    <button
                      type="button"
                      aria-label={t("Приблизить", "Zoom in")}
                      onClick={() => view.zoomBy(1)}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      aria-label={t("Отдалить", "Zoom out")}
                      onClick={() => view.zoomBy(-1)}
                    >
                      −
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
          <p className="hint" id="drawing-tip">
            {forgeSource &&
              t(
                "Колесо — масштаб · ПКМ или пробел + ЛКМ — перемещение · На телефоне — два пальца",
                "Scroll to zoom · Right-drag or Space + drag to pan · Two fingers on touchscreens",
              )}
            {adjustable &&
              t(" · Ctrl + колесо — размер", " · Ctrl + scroll to resize")}
          </p>
        </div>
      </div>
      <div className="saveRow">
        <div role="status" className={failed ? "fieldError" : "saved"}>
          {failed ? (
            <>
              <AlertCircle />
              {conflict
                ? t(
                    "Черновик изменился в другой вкладке",
                    "Draft changed in another tab",
                  )
                : t("Не сохранено", "Unsaved")}
            </>
          ) : preview ? (
            <>
              <Spinner />
              {tool === PEN
                ? t("Рисование…", "Drawing…")
                : t("Перемещение…", "Moving…")}
            </>
          ) : (
            <>
              <Check key={savedAt} />
              {savedAt
                ? t("Сохранено", "Saved") +
                  " · " +
                  new Date(savedAt).toLocaleTimeString("ru-RU", {
                    timeZone: "Europe/Moscow",
                  }) +
                  " " +
                  t("МСК", "MSK")
                : t("Автосохранение в браузере", "Browser autosave")}
            </>
          )}
        </div>
        {failed && (
          <button
            className="more"
            onClick={() => (conflict ? ask("replace") : save(points))}
          >
            {conflict ? t("Заменить", "Overwrite") : t("Повторить", "Retry")}
          </button>
        )}
        <button
          className="more"
          aria-expanded={help}
          onClick={() => showHelp(!help)}
        >
          <HelpCircle />
          {t("Как редактировать", "Editing help")}
        </button>
      </div>
      {help && (
        <p className="instructions">
          {t(
            "Выберите инструмент и нажмите на карту. В режиме «Мышь» можно двигать карту и элементы. Нажатие на группу выбирает следующий элемент. С клавиатуры выберите элемент в списке и двигайте стрелками. Delete удаляет, Ctrl+Z отменяет правку.",
            "Choose a tool and click the map. In mouse mode drag the map or items. Click a group to cycle through items. Select an item from the list and use arrow keys to move it. Delete removes it, Ctrl+Z undoes an edit.",
          )}
        </p>
      )}
      {confirm && (
        <Confirm
          title={
            confirm === "clear"
              ? t("Очистить этап?", "Clear phase?")
              : t("Заменить черновик?", "Replace draft?")
          }
          message={
            confirm === "clear"
              ? t(
                  "Все элементы текущего этапа будут удалены.",
                  "All items in this phase will be removed.",
                )
              : t(
                  "Сохранённая в другой вкладке версия будет заменена текущей.",
                  "The current version will replace the other tab’s changes.",
                )
          }
          accept={
            confirm === "clear"
              ? t("Очистить", "Clear")
              : t("Заменить", "Replace")
          }
          cancel={t("Отмена", "Cancel")}
          onClose={(yes) => {
            ask(null);
            if (!yes) return;
            if (confirm === "clear")
              commit(
                { points: [], selected: -1 },
                t("Этап очищен", "Phase cleared"),
              );
            else save(points, true);
          }}
        />
      )}
    </div>
  );
}
