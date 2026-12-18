"use client";
import { locations, mapPhotos } from "../lib/demo";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  useLayoutEffect,
} from "react";
import {
  CheckCircle2,
  AlertCircle,
  Info,
  X,
  LoaderCircle,
  SearchX,
  ImageOff,
} from "lucide-react";

type Tone = "success" | "error" | "info";
type Action = { label: string; run: () => void };
type Notice = { message: string; tone: Tone; action?: Action };
type Notify = (message: string, tone?: Tone, action?: Action) => void;
const Notifications = createContext<Notify>(() => {});
export const useNotify = () => useContext(Notifications);
export function Feedback({
  children,
  close,
}: {
  children: React.ReactNode;
  close: string;
}) {
  const [notice, setNotice] = useState<Notice>();
  const [paused, pause] = useState(false);
  const notify = useCallback<Notify>((message, tone = "success", action) => {
    pause(false);
    setNotice({ message, tone, action });
  }, []);
  useEffect(() => {
    if (!notice || paused) return;
    const timer = setTimeout(
      () => setNotice(undefined),
      notice.action || notice.tone === "error" ? 8000 : 3600,
    );
    return () => clearTimeout(timer);
  }, [notice, paused]);
  const Icon =
    notice?.tone === "error"
      ? AlertCircle
      : notice?.tone === "info"
        ? Info
        : CheckCircle2;
  return (
    <Notifications.Provider value={notify}>
      {children}
      {notice && (
        <div
          className={"notice " + notice.tone}
          onMouseEnter={() => pause(true)}
          onMouseLeave={() => pause(false)}
          onFocus={() => pause(true)}
          onBlur={() => pause(false)}
        >
          <Icon size={20} />
          <span role={notice.tone === "error" ? "alert" : "status"}>
            {notice.message}
          </span>
          {notice.action && (
            <button
              className="more"
              onClick={() => {
                setNotice(undefined);
                notice.action?.run();
              }}
            >
              {notice.action.label}
            </button>
          )}
          <button
            className="plain"
            aria-label={close}
            onClick={() => setNotice(undefined)}
          >
            <X />
          </button>
        </div>
      )}
    </Notifications.Provider>
  );
}
export function Spinner() {
  return <LoaderCircle className="spin" size={18} aria-hidden />;
}
export function Skeleton({
  title,
  rows = 5,
}: {
  title: string;
  rows?: number;
}) {
  return (
    <div role="status" aria-label={title} className="skeleton" aria-busy="true">
      <div className="pendingLine" />
      <div />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} />
      ))}
    </div>
  );
}
export function Empty({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="empty" role="status">
      <SearchX size={28} />
      <b>{title}</b>
      {children}
    </div>
  );
}
export function Confirm({
  title,
  message,
  accept,
  cancel,
  onClose,
}: {
  title: string;
  message: string;
  accept: string;
  cancel: string;
  onClose: (yes: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="confirm"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-body"
      onCancel={() => onClose(false)}
    >
      <h2 id="confirm-title">{title}</h2>
      <p id="confirm-body">{message}</p>
      <div className="filters">
        <button className="plain" onClick={() => onClose(false)}>
          {cancel}
        </button>
        <button className="btn danger" onClick={() => onClose(true)}>
          {accept}
        </button>
      </div>
    </dialog>
  );
}
export function useGuard(active: boolean, message: string) {
  useEffect(() => {
    if (!active) return;
    function unload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    function leave(e: MouseEvent) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0)
        return;
      const link = (e.target as Element).closest("a");
      if (
        !link ||
        link.target === "_blank" ||
        link.hash ||
        link.href === location.href
      )
        return;
      if (!window.confirm(message)) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", leave, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", leave, true);
    };
  }, [active, message]);
}
export function readSetting<T>(key: string, initial: T, temporary = false): T {
  try {
    const raw = (temporary ? sessionStorage : localStorage).getItem(
      "ls:" + key,
    );
    if (raw === null) return initial;
    const value = JSON.parse(raw);
    if (
      typeof value !== typeof initial ||
      Array.isArray(value) !== Array.isArray(initial)
    )
      return initial;
    return value ?? initial;
  } catch {
    return initial;
  }
}
export function writeSetting(key: string, value: unknown, temporary = false) {
  try {
    (temporary ? sessionStorage : localStorage).setItem(
      "ls:" + key,
      JSON.stringify(value),
    );
    return true;
  } catch {
    return false;
  }
}
export function useSetting<T>(key: string, initial: T, temporary = false) {
  const [value, set] = useState(initial);
  useLayoutEffect(() => {
    set(readSetting(key, initial, temporary));
  }, [key]);
  function update(next: T) {
    set(next);
    return writeSetting(key, next, temporary);
  }
  return [value, update] as const;
}
export function useScrollMemory(key: string, enabled = true) {
  const container = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!enabled) return;
    const element = container.current;
    const stored = readSetting("scroll:" + key, [0, 0, 0], true);
    let scrollFrame = 0;
    function schedule() {
      if (!scrollFrame)
        scrollFrame = requestAnimationFrame(() => {
          scrollFrame = 0;
          remember();
        });
    }
    const frame = requestAnimationFrame(() => {
      if (element) {
        element.scrollLeft = stored[0];
        element.scrollTop = stored[1];
      }
      if (stored[2] && !location.hash) window.scrollTo(0, stored[2]);
    });
    function remember() {
      writeSetting(
        "scroll:" + key,
        [element?.scrollLeft || 0, element?.scrollTop || 0, window.scrollY],
        true,
      );
    }
    window.addEventListener("pagehide", remember);
    document.addEventListener("click", capture, true);
    function capture(e: MouseEvent) {
      if ((e.target as Element).closest("a")) remember();
    }
    window.addEventListener("scroll", schedule, { passive: true });
    element?.addEventListener("scroll", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(scrollFrame);
      window.removeEventListener("pagehide", remember);
      document.removeEventListener("click", capture, true);
      window.removeEventListener("scroll", schedule);
      element?.removeEventListener("scroll", schedule);
    };
  }, [key, enabled]);
  return container;
}
const updatedPhotos = new Set([
  "NEW_B_PALETOBAY",
  "NEW_S_SANDYSHORES",
  "NEW_S_WINDFARM",
  "NEW_B_MIRROR_PARK",
  "NEW_S_ELBURRO",
  "NEW_B_PB_LUMBER",
  "NEW_S_GHETTO_ANTS",
  "NEW_B_SS_CONSTRUCTION",
  "NEW_B_LS_CINEMA",
]);

export function Scene({
  id,
  original = false,
}: {
  id: number;
  original?: boolean;
}) {
  const key = mapPhotos[id];
  const photo = !original && updatedPhotos.has(key) ? "late-" + key : key;
  const [state, set] = useState("loading");
  const image = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    // Cached images can finish loading before hydration attaches onLoad.
    const node = image.current;
    if (node?.complete) set(node.naturalWidth ? "ready" : "error");
  }, [id]);
  return state === "error" ? (
    <ImageOff className="imageMissing" aria-hidden />
  ) : (
    <img
      ref={image}
      key={id}
      className={"scene " + state}
      alt=""
      loading="lazy"
      decoding="async"
      src={
        locations[id]
          ? `/maps/${photo}.webp`
          : `/map${id - locations.length}.webp`
      }
      onLoad={() => set("ready")}
      onError={() => set("error")}
    />
  );
}
