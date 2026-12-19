import { type Clip, type Source } from "../lib/media";
import { useRef, useState, useEffect } from "react";
import {
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Plus,
  X,
  ArrowUpRight,
  Trash2,
  Play,
  Radio,
  CircleCheck,
  Circle,
  CalendarDays,
  Link2,
  RefreshCw,
  ArrowRight,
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
export default function Media() {
  const { t } = useSite();
  const ref = useRef<HTMLDialogElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const [open, show] = useState(false);
  const [form, edit] = useState(false);
  const [error, warn] = useState("");
  const [platform, choose] = useState("youtube");
  const [local, saveLocal] = useSetting<Source[]>("media-subscriptions", []);
  const [remote, setRemote] = useState<Clip[]>([]);
  const [notice, message] = useState("");
  const [busy, sending] = useState(false);
  const [mode, settings] = useState<{ shared: boolean; twitch: boolean }>();
  const [version, refresh] = useState(0);
  useEffect(() => {
    if (!open) return;
    const abort = new AbortController();
    async function update() {
      try {
        const active = local.filter((s) => s.until > Date.now());
        const result = await fetch("/api/media", {
          signal: abort.signal,
          cache: "no-store",
        });
        if (!result.ok) throw Error();
        let data = await result.json();
        settings(data);
        if (!data.shared && active.length) {
          const personal = await fetch("/api/media", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ preview: active }),
            signal: abort.signal,
          });
          if (!personal.ok) throw Error();
          data = await personal.json();
        }
        if (abort.signal.aborted) return;
        setRemote(data.clips);
        if (data.partial)
          message(
            t(
              "Часть каналов временно недоступна",
              "Some channels are unavailable",
            ),
          );
      } catch {
        if (!abort.signal.aborted)
          message(t("Не удалось обновить ленту", "Feed update failed"));
      }
    }
    update();
    const timer = setInterval(() => {
      if (!document.hidden) update();
    }, 60000);
    return () => {
      clearInterval(timer);
      abort.abort();
    };
  }, [open, version, local]);
  async function subscribe(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    warn("");
    sending(true);
    try {
      const res = await fetch("/api/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, platform }),
      });
      const data = await res.json();
      const errors: Record<string, string> = {
        invalid: t(
          "Проверь ссылки и выбранную площадку",
          "Check the links and platform",
        ),
        channel: t(
          "Канал не найден. Попробуй ссылку с ID канала.",
          "Channel not found. Try the channel ID URL.",
        ),
        video: t(
          "Выбери недавний публичный ролик этого канала с разрешённым встраиванием.",
          "Choose a recent public, embeddable video from this channel.",
        ),
        twitch: t(
          "Для проверки эфиров нужны ключи Twitch на сервере.",
          "Twitch credentials are missing on the server.",
        ),
        duplicate: t(
          "Канал уже подключён или список заполнен.",
          "Channel is already active or the list is full.",
        ),
        storage: t(
          "Общее хранилище недоступно.",
          "Shared storage unavailable.",
        ),
      };
      if (!res.ok) {
        warn(
          errors[data.error] ||
            t(
              "Площадка не ответила. Попробуй позже.",
              "Provider unavailable. Try again later.",
            ),
        );
        return;
      }
      const source: Source = data.source;
      if (!data.shared) {
        const list = local.filter(
          (s) => s.until > Date.now() && s.channel !== source.channel,
        );
        if (list.length >= 8) {
          warn(t("Лимит 8 каналов в браузере", "Browser limit of 8 channels"));
          return;
        }
        saveLocal([source, ...list]);
      }
      message(
        (data.shared
          ? t("В общей ленте до ", "In the public feed until ")
          : t("В этом браузере до ", "In this browser until ")) +
          new Date(source.until).toLocaleDateString(),
      );
      edit(false);
      select(0);
      refresh((x) => x + 1);
    } catch {
      warn(t("Не удалось подключить канал", "Unable to connect channel"));
    } finally {
      sending(false);
    }
  }
  const [index, select] = useState(0);
  const [saved, save] = useSetting<string[]>("media-links", []);
  const entries = [
    ...remote.map((v) => ({ id: v.id, ru: v.title, en: v.title })),
    ...saved.map((id) => ({
      id,
      ru: id.startsWith("twitch:") ? id.slice(7) : "Моё видео",
      en: id.startsWith("twitch:") ? id.slice(7) : "My video",
    })),
    ...featured,
  ].filter((item, i, all) => all.findIndex((v) => v.id === item.id) === i);
  useEffect(() => {
    if (index >= entries.length) select(entries.length - 1);
  }, [index, entries.length]);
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
          warn("");
          select(0);
        }}
        onClick={(e) => {
          if (e.clientX < e.currentTarget.getBoundingClientRect().left)
            ref.current?.close();
        }}
        onKeyDown={(e) => {
          if (form || e.target instanceof HTMLInputElement) return;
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
                  select(0);
                  warn("");
                }}
              >
                {form ? <ChevronUp /> : <Plus />}
                {form ? t("К ленте", "Feed") : t("Ссылка", "Link")}
              </button>
              <button
                className="plain"
                aria-label={t("Закрыть", "Close")}
                onClick={() => ref.current?.close()}
              >
                <X />
              </button>
            </div>
            {form ? (
              <form className="mediaPlan" onSubmit={subscribe}>
                <h2>{t("Подключить канал", "Connect a channel")}</h2>
                <div className="sourceChoice">
                  {["youtube", "twitch"].map((p, i) => (
                    <button
                      type="button"
                      key={p}
                      aria-pressed={p === platform}
                      onClick={() => {
                        choose(p);
                        warn("");
                      }}
                    >
                      <span className="sourceChoiceHead">
                        <span className="sourceChoiceIcon">
                          {i ? <Radio size={23} /> : <Play size={23} />}
                        </span>
                        {p === platform ? (
                          <CircleCheck size={18} />
                        ) : (
                          <Circle size={18} />
                        )}
                      </span>
                      <strong>{i ? "Twitch" : "YouTube"}</strong>
                      <small>
                        {i
                          ? t("Прямые эфиры", "Live streams")
                          : t("Новые ролики", "New videos")}
                      </small>
                    </button>
                  ))}
                </div>
                <div className="mediaFields">
                  <label>
                    {t("Ссылка на канал", "Channel URL")}
                    <span className="mediaUrl">
                      <Link2 size={18} aria-hidden />
                      <input
                        key={platform}
                        type="url"
                        required
                        name="channel"
                        placeholder={
                          platform === "youtube"
                            ? "https://www.youtube.com/@channel"
                            : "https://www.twitch.tv/channel"
                        }
                      />
                    </span>
                  </label>
                  {platform === "youtube" && (
                    <label>
                      {t("Первый ролик", "First video")}
                      <span className="mediaUrl">
                        <Play size={17} aria-hidden />
                        <input
                          type="url"
                          required
                          name="first"
                          placeholder="https://youtu.be/…"
                        />
                      </span>
                    </label>
                  )}
                </div>
                <fieldset>
                  <legend>{t("Период размещения", "Listing period")}</legend>
                  {["week", "month", "year"].map((value, i) => (
                    <label key={value}>
                      <input
                        type="radio"
                        name="term"
                        value={value}
                        defaultChecked={!i}
                      />
                      <span className="mediaTermHead">
                        <CalendarDays size={20} aria-hidden />
                        <span className="mediaTermDot" aria-hidden />
                      </span>
                      <strong>
                        {
                          [
                            t("Неделя", "Week"),
                            t("Месяц", "Month"),
                            t("Год", "Year"),
                          ][i]
                        }
                      </strong>
                      <small>
                        {
                          [
                            t("7 дней", "7 days"),
                            t("1 месяц", "1 month"),
                            t("12 месяцев", "12 months"),
                          ][i]
                        }
                      </small>
                    </label>
                  ))}
                </fieldset>
                <div className="mediaAuto">
                  <RefreshCw size={19} aria-hidden />
                  <div>
                    <strong>
                      {t("Автоматическое обновление", "Automatic updates")}
                    </strong>
                    <p>
                      {platform === "youtube"
                        ? t(
                            "В ленту попадут первый ролик и новые открытые видео канала.",
                            "Show the first video and new public uploads.",
                          )
                        : t(
                            "Эфир появится при запуске и исчезнет после завершения.",
                            "Streams appear when live and disappear when they end.",
                          )}
                    </p>
                  </div>
                </div>
                <small className="mediaPlanNote">
                  {mode?.shared
                    ? t(
                        "Канал будет виден всем. Без оплаты и автопродления.",
                        "Public listing. No charges or renewals.",
                      )
                    : t(
                        "Сейчас подписка доступна только в этом браузере. Без оплаты.",
                        "Browser-only subscription. No charges.",
                      )}
                </small>
                {platform === "twitch" && mode && !mode.twitch && (
                  <small>
                    {t(
                      "Проверка эфиров Twitch пока не подключена.",
                      "Twitch live checks are not configured yet.",
                    )}
                  </small>
                )}
                {error && <p role="alert">{error}</p>}
                <button
                  disabled={
                    busy || !mode || (platform === "twitch" && !mode.twitch)
                  }
                  className="btn mediaConnect"
                >
                  <span>
                    {busy
                      ? t("Проверяем…", "Checking…")
                      : mode?.shared
                        ? t("Подключить для всех", "Publish to feed")
                        : t("Подключить для себя", "Subscribe locally")}
                  </span>
                  <ArrowRight size={19} aria-hidden />
                </button>
              </form>
            ) : (
              <>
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
                        <div
                          className="mediaScreen"
                          style={
                            !twitch && Math.abs(i - index) <= 1
                              ? {
                                  backgroundImage:
                                    "url(https://i.ytimg.com/vi/" +
                                    encodeURIComponent(id) +
                                    "/hqdefault.jpg)",
                                  backgroundSize: "cover",
                                  backgroundPosition: "center",
                                }
                              : undefined
                          }
                        >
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
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {t("Открыть на ", "Open on ")}
                            {twitch ? "Twitch" : "YouTube"}{" "}
                            <ArrowUpRight size={16} />
                          </a>
                          {saved.includes(id) &&
                            !remote.some((v) => v.id === id) && (
                              <button
                                className="plain"
                                aria-label={t(
                                  "Удалить из ленты",
                                  "Remove from feed",
                                )}
                                onClick={() => {
                                  save(saved.filter((x) => x !== id));
                                  requestAnimationFrame(() =>
                                    go(Math.min(i, entries.length - 2), true),
                                  );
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
                  <small role="status">
                    {notice || t("Листай вниз", "Scroll down")}
                  </small>
                </div>
                <div className="mediaArrows">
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
          </>
        )}
      </dialog>
    </>
  );
}
