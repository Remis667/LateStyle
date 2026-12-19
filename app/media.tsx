import { useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Plus,
  X,
  ArrowUpRight,
  Trash2,
} from "lucide-react";
import { useSite } from "./shell";
import { useSetting } from "./feedback";

const featured = [
  { id: "Hm5SET1U7uI", ru: "Плавное ВЗП", en: "VZP highlights" },
  {
    id: "TeTO4mzjxB8",
    ru: "Зимний пропуск · запись стрима",
    en: "Winter pass · stream replay",
  },
  { id: "0IUEp7Kj4cg", ru: "GTA 5 RP с Рокси", en: "GTA 5 RP with Roxy" },
];
function parseLink(input: string) {
  try {
    const url = new URL(input.trim());
    const host = url.hostname.replace(/^(www|m)\./, "");
    const [path, key] = url.pathname.slice(1).split("/");
    if (host === "twitch.tv" && /^[a-z0-9_]{2,25}$/i.test(path) && !key)
      return "twitch:" + path.toLowerCase();
    const id =
      host === "youtu.be"
        ? path
        : host === "youtube.com"
          ? path === "watch"
            ? url.searchParams.get("v")
            : ["shorts", "live", "embed"].includes(path)
              ? key
              : null
          : null;
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}
export default function Media() {
  const { t } = useSite();
  const ref = useRef<HTMLDialogElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const [open, show] = useState(false);
  const [form, edit] = useState(false);
  const [error, warn] = useState(false);
  const [index, select] = useState(0);
  const [saved, save] = useSetting<string[]>("media-links", []);
  const entries = [
    ...saved.map((id) => ({
      id,
      ru: id.startsWith("twitch:") ? id.slice(7) : "Моё видео",
      en: id.startsWith("twitch:") ? id.slice(7) : "My video",
    })),
    ...featured,
  ];
  function go(i: number, instant = false) {
    const el = feed.current;
    if (!el) return;
    el.scrollTo({
      top: i * el.clientHeight,
      behavior:
        instant || matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
    });
    if (instant) select(i);
  }
  return (
    <>
      <button
        className="mediaHandle"
        aria-haspopup="dialog"
        onClick={() => {
          show(true);
          ref.current?.showModal();
        }}
      >
        <Clapperboard size={18} />
        {t("Медиа", "Media")}
      </button>
      <dialog
        ref={ref}
        className="mediaDrawer"
        aria-label={t("Медиа", "Media")}
        onClose={() => {
          show(false);
          edit(false);
          warn(false);
          select(0);
        }}
        onClick={(e) => {
          if (e.clientX < e.currentTarget.getBoundingClientRect().left)
            ref.current?.close();
        }}
        onKeyDown={(e) => {
          if (e.target instanceof HTMLInputElement) return;
          if (["ArrowDown", "ArrowUp"].includes(e.key)) {
            e.preventDefault();
            go(index + (e.key === "ArrowDown" ? 1 : -1));
          }
        }}
      >
        {open && (
          <>
            <div className="mediaBar">
              <Clapperboard />
              <b>{t("Медиа", "Media")}</b>
              <button
                className="plain"
                aria-expanded={form}
                onClick={() => {
                  edit(!form);
                  warn(false);
                }}
              >
                <Plus />
                {t("Ссылка", "Link")}
              </button>
              <button
                className="plain"
                aria-label={t("Закрыть", "Close")}
                onClick={() => ref.current?.close()}
              >
                <X />
              </button>
            </div>
            {form && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const id = parseLink(
                    String(new FormData(e.currentTarget).get("url")),
                  );
                  if (!id) {
                    warn(true);
                    return;
                  }
                  const found = entries.findIndex((item) => item.id === id);
                  if (found < 0) save([id, ...saved]);
                  edit(false);
                  warn(false);
                  requestAnimationFrame(() => go(Math.max(0, found), true));
                }}
              >
                <input
                  name="url"
                  required
                  placeholder={t(
                    "Ссылка YouTube или канал Twitch",
                    "YouTube URL or Twitch channel URL",
                  )}
                  aria-label="URL"
                />
                <button className="btn">{t("Добавить", "Add")}</button>
                <small role="status">
                  {error
                    ? t(
                        "Проверь ссылку YouTube или Twitch",
                        "Check the YouTube or Twitch URL",
                      )
                    : t(
                        "Ссылки сохраняются только в этом браузере",
                        "Links are saved only in this browser",
                      )}
                </small>
              </form>
            )}
            <div
              className="mediaFeed"
              ref={feed}
              onScroll={(e) => {
                const el = e.currentTarget;
                if (el.clientHeight)
                  select(
                    Math.max(
                      0,
                      Math.min(
                        entries.length - 1,
                        Math.round(el.scrollTop / el.clientHeight),
                      ),
                    ),
                  );
              }}
            >
              {entries.map(({ id, ru, en }, i) => {
                const twitch = id.startsWith("twitch:"),
                  channel = id.slice(7);
                const href = twitch
                  ? "https://www.twitch.tv/" + channel
                  : "https://www.youtube.com/watch?v=" + id;
                return (
                  <article key={id}>
                    <small>
                      {twitch ? "TWITCH" : "YOUTUBE"}　 /　 GTA 5 RP
                    </small>
                    <h2>{t(ru, en)}</h2>
                    <div className="mediaScreen">
                      {index === i && (
                        <iframe
                          title={t(ru, en)}
                          src={
                            twitch
                              ? "https://player.twitch.tv/?channel=" +
                                encodeURIComponent(channel) +
                                "&parent=" +
                                location.hostname +
                                "&muted=true"
                              : "https://www.youtube-nocookie.com/embed/" +
                                encodeURIComponent(id) +
                                "?autoplay=1&mute=1&playsinline=1&rel=0"
                          }
                          allow="autoplay; fullscreen; picture-in-picture"
                          referrerPolicy="strict-origin-when-cross-origin"
                          allowFullScreen
                        />
                      )}
                    </div>
                    <div className="mediaBar">
                      <a href={href} target="_blank" rel="noopener noreferrer">
                        {t("Открыть на ", "Open on ")}
                        {twitch ? "Twitch" : "YouTube"}{" "}
                        <ArrowUpRight size={16} />
                      </a>
                      {i < saved.length && (
                        <button
                          className="plain"
                          aria-label={t("Удалить из ленты", "Remove from feed")}
                          onClick={() => {
                            save(saved.filter((x) => x !== id));
                            requestAnimationFrame(() => go(i, true));
                          }}
                        >
                          <Trash2 size={17} />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
            <div className="mediaBar">
              <b>
                {index + 1} / {entries.length}
              </b>
              <small>{t("Листай вниз", "Scroll down")}</small>
              <button
                className="plain"
                disabled={!index}
                aria-label={t("Назад", "Previous")}
                onClick={() => go(index - 1)}
              >
                <ChevronUp />
              </button>
              <button
                className="plain"
                disabled={index >= entries.length - 1}
                aria-label={t("Далее", "Next")}
                onClick={() => go(index + 1)}
              >
                <ChevronDown />
              </button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
