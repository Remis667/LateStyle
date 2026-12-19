import { type Clip, type Source } from "../lib/media";
import { useRef, useState, useEffect } from "react";
import {
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Plus,
  X,
  ArrowUpRight,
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
export default function Media() {
  const { t } = useSite();
  const ref = useRef<HTMLDialogElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const [open, show] = useState(false);
  const [form, edit] = useState(false);
  const [error, warn] = useState("");
  const [platform, choose] = useState("youtube");
  const [remote, setRemote] = useState<Clip[]>([]);
  const [notice, message] = useState("");
  const [busy, sending] = useState(false);
  const [mode, settings] = useState<{ shared: boolean; twitch: boolean }>();
  const [version, refresh] = useState(0);
  useEffect(() => {
    if (!open) return;
    const abort = new AbortController();
    let running = false;
    let expiry: ReturnType<typeof setTimeout> | undefined;
    async function update() {
      if (running || abort.signal.aborted) return;
      running = true;
      try {
        const result = await fetch("/api/media", {
          signal: abort.signal,
          cache: "no-store",
        });
        const data = await result.json();
        if (abort.signal.aborted) return;
        if (!result.ok || !data.shared) {
          settings({ shared: false, twitch: false });
          setRemote([]);
          message(
            t("Общая лента временно недоступна", "Public feed unavailable"),
          );
          return;
        }
        settings(data);
        setRemote(data.clips);
        clearTimeout(expiry);
        if (data.validFor > 0)
          expiry = setTimeout(() => {
            setRemote([]);
            update();
          }, data.validFor);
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
      } finally {
        running = false;
      }
    }
    const resume = () => {
      if (!document.hidden) update();
    };
    document.addEventListener("visibilitychange", resume);
    update();
    const timer = setInterval(() => {
      if (!document.hidden) update();
    }, 20000);
    return () => {
      clearTimeout(expiry);
      document.removeEventListener("visibilitychange", resume);
      clearInterval(timer);
      abort.abort();
    };
  }, [open, version]);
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
        limit: t(
          "Слишком много попыток. Попробуй через 10 минут.",
          "Too many attempts. Try again in 10 minutes.",
        ),
        blocked: t("Публикация недоступна.", "Listing unavailable."),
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
        duplicate: t("Канал уже подключён.", "Channel is already active."),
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
      if (!data.shared) throw Error();
      message(
        t("В общей ленте до ", "In the public feed until ") +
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
  const entries = remote.map((v) => ({ id: v.id, ru: v.title, en: v.title }));
  useEffect(() => {
    if (index >= entries.length) select(Math.max(0, entries.length - 1));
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
                        "Подключение временно недоступно.",
                        "Channel registration unavailable.",
                      )}{" "}
                </small>
                {platform === "twitch" && mode && !mode?.twitch && (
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
                    busy ||
                    !mode?.shared ||
                    (platform === "twitch" && !mode?.twitch)
                  }
                  className="btn mediaConnect"
                >
                  <span>
                    {busy
                      ? t("Проверяем…", "Checking…")
                      : t("Подключить для всех", "Publish to feed")}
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
                  {!entries.length && (
                    <article>
                      <h2>
                        {!mode
                          ? t("Загрузка…", "Loading…")
                          : mode.shared
                            ? t("Публикаций пока нет", "No posts yet")
                            : t(
                                "Лента временно недоступна",
                                "Feed unavailable",
                              )}
                      </h2>
                    </article>
                  )}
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
                        </div>
                      </article>
                    );
                  })}
                </div>
                <div className="mediaBar">
                  <b>
                    {entries.length ? index + 1 : 0} / {entries.length}
                  </b>
                  <small role="status">
                    {notice ||
                      (entries.length > 1
                        ? t("Листай вниз", "Scroll down")
                        : "")}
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
