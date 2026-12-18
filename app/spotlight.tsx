import Link from "next/link";
import { useState } from "react";
import {
  Crown,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  CalendarDays,
  Server,
} from "lucide-react";
import { leaderboard, seasons, Kind, Row } from "../lib/demo";
import { useSite } from "./shell";
import { Sprite } from "./sprite";

export default function Spotlight() {
  const { t } = useSite();
  const [index, choose] = useState(0);
  const leaders = leaderboard("families", seasons[0]).slice(0, 3);
  const family = leaders[index];
  const best = leaderboard("players", seasons[0]).find(
    (player) => player.family === family.id,
  )!;
  return (
    <>
      <div className="seasonTitle">
        <h1>
          {t("Сезон", "Season")} <span>{seasons[0]}</span>
        </h1>
        <span>{t("Статистика GTA 5 RP", "GTA 5 RP statistics")}</span>
        <div>
          <small>DEMO</small>
          <CalendarDays size={15} />
          03.12 — 31.12.2026
        </div>
      </div>
      <section
        className="spotlight"
        aria-label={t("Лидеры сезона", "Season leaders")}
      >
        {leaders.map((row, i) => (
          <img
            key={row.id}
            src={"/portrait-" + i + ".webp"}
            alt=""
            className={i === index ? "poster active" : "poster"}
            fetchPriority={i === 0 ? "high" : "low"}
          />
        ))}
        <div className="spotContent" aria-live="polite">
          <div key={family.id}>
            <div className="spotKicker">
              {index === 0
                ? t("Лидер сезона", "Season leader")
                : t("Место №", "Rank #") + (index + 1)}
              <span>
                <Server size={13} />
                {family.server}
              </span>
            </div>
            <h2>{family.name}</h2>
            <div className="spotStats">
              <div>
                <b>{family.rating.toLocaleString("ru-RU")}</b>Family Rating
              </div>
              <div>
                <b>{family.history.length}</b>
                {t("Матчей", "Matches")}
              </div>
              <div>
                <b>{family.wr}%</b>
                {t("Побед", "Win rate")}
              </div>
            </div>
            <div className="spotAction">
              <Link href={"/families/" + family.id} className="btn">
                {t("Профиль семьи", "Family profile")}
                <ArrowUpRight />
              </Link>
              <Link href={"/players/" + best.id} className="star">
                <Sprite id={best.id} />
                <span>
                  <small>{t("Лучший игрок", "Top player")}</small>
                  {best.name}
                </span>
              </Link>
            </div>
          </div>
        </div>
        <div className="slideControls">
          <button
            onClick={() => choose((index + 2) % 3)}
            aria-label={t("Предыдущая семья", "Previous family")}
          >
            <ChevronLeft />
          </button>
          <span>
            0{index + 1} <em>/ 03</em>
          </span>
          <button
            onClick={() => choose((index + 1) % 3)}
            aria-label={t("Следующая семья", "Next family")}
          >
            <ChevronRight />
          </button>
        </div>
      </section>
    </>
  );
}

export function Podium({
  kind,
  rows,
  season,
  local,
  metric,
  label,
}: {
  kind: Kind;
  rows: Row[];
  season: number;
  local: boolean;
  metric: keyof Row;
  label: string;
}) {
  const { t } = useSite();
  const player = kind === "players";
  return (
    <div className="podium">
      {rows.slice(0, 3).map((r) => {
        const rank = local ? r.local : r.place;
        return (
          <Link
            className={
              player ? "card podiumItem" : "card podiumItem familyPodium"
            }
            key={r.id}
            href={"/" + kind + "/" + r.id + "?season=" + season}
          >
            {!player && (
              <img
                className="podiumBackdrop"
                src={
                  rank === 1
                    ? "/family-podium-tree.jpg"
                    : `/family-podium-${rank}.jpg`
                }
                alt=""
                decoding="async"
              />
            )}
            <div className="podiumRank">
              {rank === 1 && <Crown size={17} />}{" "}
              {String(rank).padStart(2, "0")}
            </div>
            <div className="podiumTitle">
              {player && <Sprite id={r.id} />}
              <div>
                <b>{r.name}</b>
                <small>{r.server}</small>
              </div>
            </div>
            <div className="spotStats">
              <div>
                <b>
                  {metric === "kd"
                    ? r.kd.toFixed(2)
                    : metric === "wr"
                      ? r.wr + "%"
                      : Number(r[metric]).toLocaleString("ru-RU")}
                </b>
                {label}
              </div>
              <div>
                <b>{r.history.length}</b>
                {t("Матчей", "Matches")}
              </div>
              <div>
                <b>{metric === "wr" ? r.wins : r.wr + "%"}</b>
                {metric === "wr" ? t("Побед", "Wins") : "WR"}
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
