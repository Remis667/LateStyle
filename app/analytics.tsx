import { useState } from "react";
import { Trophy, Globe, Crosshair, Activity, Zap } from "lucide-react";
import {
  families,
  leaderboard,
  matchList,
  type Match,
  type Row,
} from "../lib/demo";
import { useSite } from "./shell";
import Link from "next/link";

type Player = Match["lineup"][number];
const ratio = (a: number, b: number) => Math.round((100 * a) / Math.max(1, b));
const kd = (p: Player) => p.kills / Math.max(1, p.deaths);
const impact = (p: Player) =>
  (p.kills + p.damage / 100) / Math.max(1, p.deaths);
const fmt = (n: number) =>
  n.toLocaleString("ru-RU", { maximumFractionDigits: 2 });
const mean = (a: number[]) => a.reduce((s, n) => s + n, 0) / a.length;

export function PlayerStats({ row: r }: { row: Row }) {
  const { t } = useSite();
  const career = matchList.flatMap((m) => {
    const p = m.lineup.find((p) => p.id === r.id);
    return p ? [{ ...p, date: m.date, match: m.id, score: impact(p) }] : [];
  });
  const recent = career.slice(0, 10);
  const windowSize = Math.min(career.length, 5);
  const peak = career
    .slice(0, career.length - windowSize + 1)
    .map((_, i) => career.slice(i, i + windowSize))
    .reduce((best, group) =>
      mean(group.map((p) => p.score)) > mean(best.map((p) => p.score))
        ? group
        : best,
    );
  const points = career
    .filter((p) => r.history.some((m) => m.id === p.match))
    .reverse();
  const scores = points.map((p) => p.score);
  const avg = mean(scores);
  const variation = Math.sqrt(mean(scores.map((n) => (n - avg) ** 2)));
  const consistency = avg ? Math.round((100 * avg) / (avg + variation)) : 0;
  return (
    <>
      <h3>{t("Рейтинг игрока", "Player rating")}</h3>
      <div className="lsGrid">
        <section className="lsTile lsHero">
          <Trophy />
          {t("Сезонный рейтинг", "Season rating")}
          <b>{fmt(r.rating)}</b>
        </section>
        <section className="lsTile">
          <Globe />
          {t("Глобальный рейтинг", "Global rating")}
          <b>{fmt(r.global)}</b>
        </section>
      </div>
      <h3>{t("Игровая статистика", "Game statistics")}</h3>
      <div className="lsGrid">
        <section className="lsTile lsWin">
          <div
            style={{
              background: "conic-gradient(#b397ff " + r.wr + "%,#393644 0)",
            }}
          >
            <strong>{r.wr}%</strong>
          </div>
          <div>
            {t("Винрейт", "Win rate")} · {r.history.length}{" "}
            {t("ВЗП", "matches")}
            <p>
              {t("Победы", "Wins")} · {r.wins}
            </p>
            <span>
              {t("Поражения", "Losses")} · {r.history.length - r.wins}
            </span>
          </div>
        </section>
        <section className="lsTile">
          <Crosshair />
          K/D<b>{r.kd.toFixed(2)}</b>
          <div className="lsBalance">
            <div style={{ width: ratio(r.kills, r.kills + r.deaths) + "%" }} />
          </div>
          {t("Убийства", "Kills")} {r.kills} · {t("Смерти", "Deaths")}{" "}
          {r.deaths}
        </section>
      </div>
      <div className="lsGrid three">
        <section className="lsTile">
          <Crosshair />
          {t("Убийства", "Kills")}
          <b>{r.kills}</b>
        </section>
        <section className="lsTile">
          <Activity />
          {t("Смерти", "Deaths")}
          <b>{r.deaths}</b>
        </section>
        <section className="lsTile">
          <Zap />
          {t("Урон", "Damage")}
          <b>{fmt(r.damage)}</b>
        </section>
      </div>
      <h3>{t("Аналитика игрока", "Player insights")} · DEMO</h3>
      <div className="lsGrid three">
        <section className="lsTile">
          Consistency<b>{consistency}%</b>
          {t("Стабильность за сезон", "Season consistency")}
        </section>
        <section className="lsTile">
          Form<b>{fmt(mean(recent.map((p) => p.score)))}</b>
          {t("Средний КПД за последние", "Mean impact over last")}{" "}
          {recent.length} {t("ВЗП", "matches")}
        </section>
        <section className="lsTile">
          Peak · {windowSize} {t("ВЗП", "matches")}
          <b>{fmt(mean(peak.map((p) => p.score)))}</b>
          {peak[peak.length - 1].date} – {peak[0].date}
        </section>
      </div>
      <details className="lsHint">
        <summary>{t("Как считаются показатели", "How scores work")}</summary>
        {t(
          "КПД = (убийства + урон / 100) / смерти. При нуле смертей делим на 1. Стабильность = 100 × средний КПД / (средний КПД + стандартное отклонение). Form и Peak учитывают всю карьеру. Peak — лучший средний КПД за пять ВЗП подряд.",
          "Impact = (kills + damage / 100) / deaths, with a minimum divisor of 1. Consistency = 100 × mean impact / (mean impact + standard deviation). Form and Peak span all seasons. Peak is the best five-match rolling average.",
        )}
      </details>
      <h3>Skill Dynamics · {t("за сезон", "season")}</h3>
      <div className="lsGrid three">
        {[
          { label: t("КПД", "Impact"), values: scores },
          { label: "K/D", values: points.map(kd) },
          { label: t("Урон", "Damage"), values: points.map((p) => p.damage) },
        ].map(({ label, values }) => {
          const max = Math.max(1, ...values);
          const xy = values.map((n, i) => [
            8 + (224 * i) / Math.max(1, values.length - 1),
            73 - (64 * n) / max,
          ]);
          return (
            <section className="lsTile" key={label}>
              {label} · {fmt(values[0])} → {fmt(values[values.length - 1])}
              <svg
                className="lsChart"
                viewBox="0 0 240 82"
                role="img"
                aria-label={label + " " + values.map(fmt).join(", ")}
              >
                <polyline
                  points={xy.join(" ")}
                  fill="none"
                  stroke="#b899ff"
                  strokeWidth="2.5"
                />
                {xy.map(([x, y], i) => (
                  <circle key={i} cx={x} cy={y} r="3.5" fill="#ddd0ff">
                    <title>{points[i].date + " · " + fmt(values[i])}</title>
                  </circle>
                ))}
              </svg>
              {points[0].date} – {points[points.length - 1].date}
            </section>
          );
        })}
      </div>
    </>
  );
}

export function Forecast({ row }: { row: Row }) {
  const { t } = useSite();
  const rivals = leaderboard("families", row.history[0].season).filter(
    (r) => r.server === row.server && r.id !== row.id,
  );
  const [opponent, pick] = useState(rivals[0]?.id);
  const rival = rivals.find((r) => r.id === opponent) ?? rivals[0];
  if (!rival) return null;
  const chance = Math.round(
    100 / (1 + 10 ** ((rival.rating - row.rating) / 400)),
  );
  return (
    <>
      <h3>Predictions · DEMO</h3>
      <section className="lsTile">
        <label>
          {t("Соперник", "Opponent")}{" "}
          <select value={rival.id} onChange={(e) => pick(+e.target.value)}>
            {rivals.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        <b>
          {row.name} {chance}%
        </b>
        <div className="lsBalance">
          <div style={{ width: chance + "%" }} />
        </div>
        {rival.name} {100 - chance}% ·{" "}
        {t(
          "Оценка шанса победы по разнице сезонных рейтингов (модель Эло, шкала 400).",
          "Estimated win probability from season ratings (Elo, scale 400).",
        )}
      </section>
    </>
  );
}

export function MatchStats({ match: m }: { match: Match }) {
  const { t } = useSite();
  const players = new Map(m.lineup.map((p) => [p.id, p]));
  const sum = (key: "shots" | "hits" | "heads") =>
    m.lineup.reduce((s, p) => s + p[key], 0);
  return (
    <section className="card padded lsMatch">
      <h2>{t("Статистика матча", "Match statistics")} · DEMO</h2>
      <p>
        {t("Точность", "Accuracy")} {ratio(sum("hits"), sum("shots"))}% ·{" "}
        {t("В голову", "Head hits")} {ratio(sum("heads"), sum("hits"))}%
      </p>
      <p>
        {t(
          "Точность — доля попаданий среди выстрелов. В голову — доля попаданий в голову среди всех попаданий. КПД = (убийства + урон / 100) / смерти. Для K/D и КПД при нуле смертей делим на 1.",
          "Accuracy is hits per shot. Head hits are a share of all hits. Impact = (kills + damage / 100) / deaths. K/D and impact use 1 for zero deaths.",
        )}
      </p>
      {[m.a, m.b].map((id) => (
        <section key={id}>
          <h3>{families[id]}</h3>
          <div className="lsScroll">
            <table>
              <thead>
                <tr>
                  {[
                    t("Игрок", "Player"),
                    t("Убийства", "Kills"),
                    t("Смерти", "Deaths"),
                    "K/D",
                    t("Урон", "Damage"),
                    t("Точность", "Accuracy"),
                    t("В голову", "Head hits"),
                    t("КПД", "Impact"),
                  ].map((s) => (
                    <th key={s}>{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {m.lineup
                  .filter((p) => p.family === id)
                  .map((p) => (
                    <tr key={p.id}>
                      <td>
                        <Link href={"/players/" + p.id + "?season=" + m.season}>
                          {p.name}
                        </Link>
                      </td>
                      <td>{p.kills}</td>
                      <td>{p.deaths}</td>
                      <td>{kd(p).toFixed(2)}</td>
                      <td>{p.damage}</td>
                      <td>{ratio(p.hits, p.shots)}%</td>
                      <td>{ratio(p.heads, p.hits)}%</td>
                      <td>{impact(p).toFixed(2)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <h3>
        {t("Хронология убийств", "Kill timeline")} · {m.events.length}
      </h3>
      <p>
        {t(
          "Демособытия и попадания смоделированы. Время — от начала ВЗП.",
          "Simulated events and shots. Time since match start.",
        )}
      </p>
      <ol className="lsFeed">
        {m.events.map(({ seconds, killer, victim }, i) => (
          <li key={i}>
            <time>
              {String(Math.floor(seconds / 60)).padStart(2, "0")}:
              {String(seconds % 60).padStart(2, "0")}
            </time>
            <small>
              {seconds < 420 ? t("Атака", "Attack") : t("Бой", "Fight")}
            </small>
            <strong>{players.get(killer)?.name}</strong>
            <Crosshair size={15} aria-label={t("убил", "killed")} />
            <span>{players.get(victim)?.name}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
