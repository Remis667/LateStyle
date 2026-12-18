import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { families, leaderboard, type Row } from "../lib/demo";
import { useSite } from "./shell";
import { Sprite } from "./sprite";

export function SeasonStar({ id, season }: { id: number; season: number }) {
  const { t } = useSite();
  const star = leaderboard("players", season).find((r) => r.family === id);
  return star ? (
    <Link
      className="seasonStar"
      href={"/players/" + star.id + "?season=" + season}
    >
      <Sprite id={star.id} />
      <span>
        {t("Лучший игрок сезона", "Season leader")}
        <b>{star.name}</b>
      </span>
      <strong>
        {star.rating} <ArrowUpRight size={14} aria-hidden />
      </strong>
    </Link>
  ) : null;
}

export function TransferStats({
  person,
  team,
  roster,
}: {
  person: Row;
  team: Row;
  roster: Row[];
}) {
  const { t } = useSite();
  const rest = roster.filter((p) => p.family === team.id && p.id !== person.id);
  const baseline =
    rest.reduce((n, p) => n + p.kills, 0) /
    Math.max(
      1,
      rest.reduce((n, p) => n + p.deaths, 0),
    );
  const delta = Number((person.kd - baseline).toFixed(2));
  return (
    <div className="transferStats">
      <b>K/D {person.kd.toFixed(2)}</b>
      <span>
        {team.name} · Tier {team.local}
      </span>
      <span>
        {t("K/D остальных", "Other members’ K/D")} {baseline.toFixed(2)}
      </span>
      <strong>
        {delta > 0 ? "+" : ""}
        {delta.toFixed(2)} ·{" "}
        {delta === 0
          ? t("На уровне состава", "On par")
          : delta > 0
            ? t("Выше состава", "Above roster")
            : t("Ниже состава", "Below roster")}
      </strong>
    </div>
  );
}

export function FamilyChart({
  row,
  roster = false,
}: {
  row: Row;
  roster?: boolean;
}) {
  const { t } = useSite();
  const [metric, change] = useState(roster ? "kd" : "wr");
  const [player, pick] = useState(-1);
  const [selected, select] = useState<number>();
  const games = [...row.history].reverse();
  const members = new Map<number, string>();
  let wins = 0;
  const points = games.flatMap((m, i) => {
    const team = m.lineup.filter((p) => p.family === row.id);
    team.forEach((p) => members.set(p.id, p.name));
    const players = team.filter((p) => player === -1 || player === p.id);
    if (!players.length) return [];
    if (m.winner === row.id) wins++;
    const sum = (field: "kills" | "deaths" | "damage") =>
      players.reduce((s, p) => s + p[field], 0);
    const value =
      metric === "wr"
        ? Math.round((wins * 100) / (i + 1))
        : metric === "kd"
          ? Number((sum("kills") / Math.max(1, sum("deaths"))).toFixed(2))
          : metric === "damage"
            ? sum("damage")
            : sum("kills");
    return [{ m, value }];
  });
  const index = Math.min(selected ?? points.length - 1, points.length - 1);
  const point = points[index];
  if (!point) return null;
  const max =
    metric === "wr" ? 100 : Math.max(1, ...points.map((p) => p.value));
  const unit = metric === "wr" ? "%" : "";
  const delta = Number(
    (point.value - (points[index - 1]?.value ?? point.value)).toFixed(2),
  );
  return (
    <section className="lsTile familyChart">
      <div className="trendTitle">
        {roster
          ? t("Динамика состава", "Roster trends")
          : t("Винрейт за сезон", "Season win rate")}
        {roster && (
          <>
            <select
              aria-label={t("Участник", "Member")}
              value={player}
              onChange={(e) => {
                pick(+e.target.value);
                select(undefined);
              }}
            >
              <option value={-1}>{t("Весь состав", "All members")}</option>
              {[...members].map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
            <select
              aria-label={t("Метрика", "Metric")}
              value={metric}
              onChange={(e) => change(e.target.value)}
            >
              <option value="kd">K/D</option>
              <option value="kills">{t("Убийства", "Kills")}</option>
              <option value="damage">{t("Урон", "Damage")}</option>
            </select>
          </>
        )}
      </div>
      <div className="trendValue">
        {point.value}
        {unit}
        {index > 0 && (
          <small>
            {delta > 0 ? "+" : ""}
            {delta}
            {unit ? t(" п. п.", " pp") : ""}
          </small>
        )}
      </div>
      <Link href={"/matches/" + point.m.id}>
        {point.m.date} ·{" "}
        {families[point.m.a === row.id ? point.m.b : point.m.a]}{" "}
        <ArrowUpRight size={14} aria-hidden />
      </Link>
      <div className="familyPlot">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <polyline
            fill="none"
            stroke="#fff"
            vectorEffect="non-scaling-stroke"
            strokeWidth="2"
            points={points
              .map((p, i) =>
                [
                  ((i + 0.5) * 100) / points.length,
                  92 - (84 * p.value) / max,
                ].join(","),
              )
              .join(" ")}
          />
        </svg>
        {points.map(({ m, value }, i) => (
          <button
            key={m.id}
            aria-pressed={i === index}
            aria-label={m.date + " · " + value + unit}
            onMouseMove={() => select(i)}
            onFocus={() => select(i)}
            onClick={() => select(i)}
          >
            <i style={{ top: 92 - (84 * value) / max + "%" }} />
            <span>{m.date.slice(0, 5)}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function Duels({ left, right }: { left: Row; right: Row }) {
  const { t } = useSite();
  const matches = left.history.flatMap((m) => {
    const a = m.lineup.find((p) => p.id === left.id),
      b = m.lineup.find((p) => p.id === right.id);
    if (!a || !b || a.family === b.family) return [];
    const count = (killer: number, victim: number) =>
      m.events.filter((e) => e.killer === killer && e.victim === victim).length;
    return [
      {
        m,
        a: count(a.id, b.id),
        b: count(b.id, a.id),
        win: m.winner === a.family,
      },
    ];
  });
  const wins = matches.filter((g) => g.win).length;
  return (
    <details open className="duels">
      <summary>
        {t("Личные встречи", "Head-to-head")} · {matches.length}
      </summary>
      {!matches.length ? (
        <p>
          {t(
            "В этом периоде игроки не встречались друг против друга.",
            "No opposing matches in this period.",
          )}
        </p>
      ) : (
        <>
          <div>
            <b>
              {wins} : {matches.length - wins}
            </b>{" "}
            {t("Победы в матчах", "Match wins")}
          </div>
          <div>
            <b>
              {matches.reduce((n, g) => n + g.a, 0)} :{" "}
              {matches.reduce((n, g) => n + g.b, 0)}
            </b>{" "}
            {t("Убийства друг друга", "Direct kills")}
          </div>
          {matches.map(({ m, a, b, win }) => (
            <Link key={m.id} href={"/matches/" + m.id}>
              <span>{m.date}</span>
              <strong>
                {a} : {b}
              </strong>
              <span>
                {t("Победа", "Winner")} · {win ? left.name : right.name}{" "}
                <ArrowUpRight size={14} aria-hidden />
              </span>
            </Link>
          ))}
        </>
      )}
    </details>
  );
}
