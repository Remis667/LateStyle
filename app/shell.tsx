"use client";
import { createContext, useContext, useEffect, useState } from "react";
import Ash from "./ash";
import Picker from "./picker";
import { Feedback, useNotify, useSetting } from "./feedback";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ScanFace,
  ShieldHalf,
  ArrowRightLeft,
  Crosshair,
  MapPinned,
  MessageCircleQuestion,
  Menu,
  X,
  Server,
  UserRound,
  Globe,
  ArrowRight,
  ArrowUpRight,
  MessagesSquare,
  UsersRound,
  Play,
} from "lucide-react";
import { servers, people, matchList, transfers, locations } from "../lib/demo";
type Translate = (ru: string, en: string) => string;
const Context = createContext({
  t: ((ru) => ru) as Translate,
  server: "",
  resetServer: () => {},
  email: "",
  setEmail: (email: string) => {},
  ready: false,
  failed: false,
  retry: () => {},
});
export const useSite = () => useContext(Context);
export function Brand() {
  return (
    <Link className="brand" href="/">
      <img src="/late.png" alt="" width="48" height="48" />
      late
    </Link>
  );
}
export default function Shell({ children }: { children: React.ReactNode }) {
  return (
    <Feedback close="Закрыть / Close">
      <Navigation>{children}</Navigation>
    </Feedback>
  );
}
function Navigation({ children }: { children: React.ReactNode }) {
  const [hideDiscord, dismissDiscord] = useSetting(
    "discord-invite-dismissed",
    false,
    true,
  );
  const [server, setServer] = useState("");
  const [email, setEmail] = useState("");
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, refresh] = useState(0);
  const notify = useNotify();
  const [english, setEnglish] = useState(false);
  const [menu, setMenu] = useState(false);
  const path = usePathname();
  const t: Translate = (ru, en) => (english ? en : ru);
  useEffect(() => {
    let en = navigator.language.startsWith("en");
    try {
      en = (localStorage.lang || navigator.language.slice(0, 2)) === "en";
    } catch {}
    setEnglish(en);
    document.documentElement.lang = en ? "en" : "ru";
  }, []);
  useEffect(() => {
    let current = true;
    setFailed(false);
    setReady(false);
    fetch("/api/account", { signal: AbortSignal.timeout(15000) })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((data) => {
        if (current) setEmail(data.email || "");
      })
      .catch(() => {
        if (current) setFailed(true);
      })
      .finally(() => {
        if (current) setReady(true);
      });
    return () => {
      current = false;
    };
  }, [attempt]);
  function preference(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      notify(
        t(
          "Настройка действует до перезагрузки",
          "Preference applies until reload",
        ),
        "info",
      );
    }
  }
  useEffect(() => {
    setMenu(false);
  }, [path]);
  const icons = [
    LayoutDashboard,
    ScanFace,
    ShieldHalf,
    ArrowRightLeft,
    Crosshair,
    MapPinned,
    MessageCircleQuestion,
  ];
  const links = [
    ["", t("Главная", "Home")],
    ["players", t("Игроки", "Players")],
    ["families", t("Семьи", "Families")],
    ["transfers", t("Трансферы", "Transfers")],
    ["matches", t("Архив ВЗП", "Matches")],
    ["maps", t("Карты", "Maps")],
    ["faq", "FAQ"],
  ];
  const section = path.split("/")[1];
  const inScope = (row: { server: string }) => !server || row.server === server;
  const scopedPlayers = people.filter(inScope);
  const scopedMatches = matchList.filter(inScope);
  const scopedTransfers = transfers.filter(inScope);
  const summaries: Record<string, [string, number][]> = {
    players: [
      [t("Игроков в базе", "Players in database"), scopedPlayers.length],
      [
        t("Представлено семей", "Families represented"),
        new Set(scopedPlayers.map((p) => p.family)).size,
      ],
    ],
    families: [
      [
        t("Семей в базе", "Families in database"),
        new Set(scopedPlayers.map((p) => p.family)).size,
      ],
      [t("Игроков в составах", "Rostered players"), scopedPlayers.length],
    ],
    matches: [
      [t("Матчей в архиве", "Archived matches"), scopedMatches.length],
      [
        t("Сезонов", "Seasons"),
        new Set(scopedMatches.map((m) => m.season)).size,
      ],
    ],
    transfers: [
      [t("Записей", "Records"), scopedTransfers.length],
      [
        t("Семей назначения", "Destination families"),
        new Set(scopedTransfers.map((p) => p.family)).size,
      ],
    ],
    maps: [
      [t("Малых карт", "Small maps"), locations.filter((l) => !l.large).length],
      [
        t("Больших карт", "Large maps"),
        locations.filter((l) => l.large).length,
      ],
    ],
  };
  const summary = path === `/${section}` ? summaries[section] : undefined;
  const related = ["families", "matches", "maps", "players"]
    .filter((href) => href !== section)
    .slice(0, 3);
  const here =
    links.find((a) => a[0] === path.split("/")[1])?.[1] ||
    t("Кабинет", "Account");
  return (
    <Context.Provider
      value={{
        server,
        resetServer: () => setServer(""),
        email,
        setEmail,
        t,
        ready,
        failed,
        retry: () => refresh((a) => a + 1),
      }}
    >
      <div className="site">
        <Ash />
        <a href="#main" className="skip">
          {t("К содержанию", "Skip to content")}
        </a>
        <header
          onKeyDown={(e) => {
            if (e.key === "Escape") setMenu(false);
          }}
        >
          <div className="wrap bar">
            <div className="sideHead">
              <Brand />
            </div>
            <nav
              aria-label={t("Разделы", "Sections")}
              className={menu ? "open" : ""}
            >
              {links.map(([href, label], i) => {
                const Icon = icons[i];
                return (
                  <Link
                    key={href}
                    title={label}
                    aria-label={label}
                    aria-current={
                      path.split("/")[1] === href ? "page" : undefined
                    }
                    onClick={() => setMenu(false)}
                    href={"/" + href}
                  >
                    <Icon size={19} />
                    <span>{label}</span>
                  </Link>
                );
              })}
              {path === "/" && (
                <div className="population">
                  <i />
                  <span>1 284 {t("онлайн", "online")}</span>
                </div>
              )}
            </nav>
            <div className="actions">
              <Picker
                label={t("Сервер", "Server")}
                value={server}
                change={setServer}
                icon={<Server size={16} />}
                options={[
                  ["", t("Все серверы", "All servers")],
                  ...servers.map((s) => [s, s] as [string, string]),
                ]}
              />
              <button
                className="plain lang"
                title={t("Switch to English", "Перейти на русский")}
                aria-label={t("Switch to English", "Перейти на русский")}
                onClick={() => {
                  document.documentElement.lang = english ? "ru" : "en";
                  preference("lang", document.documentElement.lang);
                  setEnglish(!english);
                }}
              >
                <Globe size={17} />
                {t("RU", "EN")}
              </button>

              <a
                className={email ? "btn login" : "btn login discordLogin"}
                aria-label={
                  email ? t("Кабинет", "Account") : t("Войти", "Sign in")
                }
                href={email ? "/account" : "/api/discord"}
              >
                {email ? <UserRound /> : <MessagesSquare aria-hidden />}
                <span>
                  {email ? t("Кабинет", "Account") : t("Войти", "Sign in")}
                </span>
              </a>
              <button
                className="plain burger"
                aria-expanded={menu}
                aria-label={t("Меню", "Menu")}
                onClick={() => setMenu(!menu)}
              >
                {menu ? <X /> : <Menu />}
              </button>
            </div>
          </div>
        </header>
        <main className={section ? "wrap innerPage" : "wrap"} id="main">
          {path.split("/").length > 2 && (
            <div className="crumb">
              <Link href="/">{t("Главная", "Home")}</Link> /{" "}
              <Link href={"/" + path.split("/")[1]}>{here}</Link> /{" "}
              {t("Подробности", "Details")}
            </div>
          )}
          <div className="pageIn" key={path}>
            {children}
          </div>
          {summary && (
            <section
              className="sectionSummary"
              aria-label={t("Сводка раздела", "Section summary")}
            >
              <div>
                <h2>{t("Сводка раздела", "Section summary")}</h2>
                <span>
                  {section === "maps"
                    ? t("Каталог ВЗП", "Map catalog")
                    : (server || t("Все серверы", "All servers")) + " · DEMO"}
                </span>
              </div>
              <dl>
                {summary.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {section && (
            <nav
              className="relatedSections"
              aria-label={t("Другие разделы", "Other sections")}
            >
              {links.map(([href, label], index) => {
                if (!related.includes(href)) return null;
                const Icon = icons[index];
                return (
                  <Link key={href} href={"/" + href}>
                    <Icon size={18} aria-hidden />
                    <span>{label}</span>
                    <ArrowRight size={16} aria-hidden />
                  </Link>
                );
              })}
            </nav>
          )}
        </main>
        <footer className="wrap">
          <Brand />
          <div
            className="mediaLinks"
            role="group"
            aria-label={t("Наши медиа", "Our media")}
          >
            <a
              href="https://discord.gg/latestyle"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="late · Discord"
            >
              <MessagesSquare size={17} aria-hidden />
              late
              <ArrowUpRight size={14} aria-hidden />
            </a>
            <a
              href="https://discord.gg/798SsEFhQd"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="late community · Discord"
            >
              <UsersRound size={17} aria-hidden />
              late community
              <ArrowUpRight size={14} aria-hidden />
            </a>
            <span>
              <Play size={16} aria-hidden />
              {t("Медиа семьи", "Family media")}{" "}
              <small>{t("Скоро", "Soon")}</small>
            </span>
          </div>
          <Link className="more" href="/faq">
            FAQ <ArrowRight />
          </Link>
        </footer>
        {!hideDiscord && (
          <aside className="discordInvite" aria-label="Late Style Discord">
            <a
              href="https://discord.gg/latestyle"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="discordInviteIcon">
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M19.7 5.2a18 18 0 0 0-4.4-1.4l-.6 1.2a16 16 0 0 0-5.3 0l-.6-1.2a18 18 0 0 0-4.5 1.4C1.5 9.4.7 13.5 1.1 17.6a18 18 0 0 0 5.5 2.8l1.2-1.9-1.7-.8.4-.3a13.6 13.6 0 0 0 11 0l.4.3-1.7.8 1.2 1.9a18 18 0 0 0 5.5-2.8c.5-4.8-.8-8.8-3.2-12.4ZM8.4 15c-1 0-1.8-1-1.8-2.2s.8-2.1 1.8-2.1 1.8.9 1.8 2.1S9.4 15 8.4 15Zm7.2 0c-1 0-1.8-1-1.8-2.2s.8-2.1 1.8-2.1 1.8.9 1.8 2.1-.8 2.2-1.8 2.2Z" />
                </svg>
              </span>
              <span>
                <small>Late Style · Discord</small>
                <strong>{t("Присоединяйся к нам", "Join our Discord")}</strong>
              </span>
              <ArrowUpRight size={16} />
            </a>
            <button
              type="button"
              className="plain"
              aria-label={t("Закрыть приглашение", "Dismiss invitation")}
              onClick={() => dismissDiscord(true)}
            >
              <X size={15} />
            </button>
          </aside>
        )}
      </div>
    </Context.Provider>
  );
}
