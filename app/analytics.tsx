import Picker from "./picker";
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

function stability(values: number[]) {
  const avg = mean(values);
  const sd = Math.sqrt(mean(values.map((n) => (n - avg) ** 2)));
  return avg ? Math.round((100 * avg) / (avg + sd)) : 0;
}

// Replay from oldest to newest. Read ratings before applying each result.
function preMatchOdds() {
  const ratings = families.map(() => 1500);
  const odds = new Map<number, number>();
  for (const game of [...matchList].reverse()) {
    const chance = 1 / (1 + 10 ** ((ratings[game.b] - ratings[game.a]) / 400));
    odds.set(game.id, chance);
    const delta = 32 * (Number(game.winner === game.a) - chance);
    ratings[game.a] += delta;
    ratings[game.b] -= delta;
  }
  return odds;
}
const odds = preMatchOdds();

export function archiveImpact(match: Match, family: number, player?: number) {
  const rows = match.lineup.filter((p) =>
    player === undefined ? p.family === family : p.id === player,
  );
  return rows.length ? mean(rows.map(impact)).toFixed(2) : "—";
}

function Trends({ row }: { row: Row }) {
  const { t } = useSite();
  const [chosen, setChosen] = useState<number>();
  const [skill, setSkill] = useState("impact");
  const history: number[] = [];
  const seasonScores: number[] = [];
  let peak: number | undefined;
  let peakDates = "";
  const dates: string[] = [];
  const points = [...matchList].reverse().flatMap((m) => {
    const p = m.lineup.find((r) => r.id === row.id);
    if (!p) return [];
    history.push(impact(p));
    dates.push(m.date);
    if (history.length >= 5) {
      const score = mean(history.slice(-5));
      if (peak === undefined || score > peak) {
        peak = score;
        peakDates = dates[dates.length - 5] + " – " + m.date;
      }
    }
    if (!row.history.some((g) => g.id === m.id)) return [];
    seasonScores.push(impact(p));
    const first = m.a === p.family;
    const chance = odds.get(m.id)!;
    return [
      {
        date: m.date,
        id: m.id,
        consistency:
          seasonScores.length > 1 ? stability(seasonScores) : undefined,
        form: mean(history.slice(-10)),
        count: Math.min(history.length, 10),
        peak,
        peakDates,
        prediction: Math.round(100 * (first ? chance : 1 - chance)),
        rival: families[first ? m.b : m.a],
        skill:
          skill === "kd" ? kd(p) : skill === "damage" ? p.damage : impact(p),
      },
    ];
  });
  const index = chosen ?? points.length - 1;
  const current = points[index];
  if (!current) return null;
  const charts = [
    {
      label: "Consistency",
      key: "consistency",
      unit: "%",
      hint: t("Стабильность за сезон", "Season consistency"),
    },
    {
      label: "Form",
      key: "form",
      unit: "",
      hint:
        t("Средний КПД за", "Mean impact over") +
        " " +
        current.count +
        " " +
        t("ВЗП", "matches"),
    },
    {
      label: "Peak",
      key: "peak",
      unit: "",
      hint: current.peakDates || t("Нужно 5 ВЗП", "Requires 5 matches"),
    },
    {
      label: "Predictions",
      key: "prediction",
      unit: "%",
      hint: t("Шанс семьи против ", "Family odds vs ") + current.rival,
    },
    {
      label: "Skill Dynamics",
      key: "skill",
      unit: "",
      hint: t("За выбранный матч", "Selected match"),
    },
  ] as const;
  return (
    <>
      <div className="trendHead">
        <h3>{t("Динамика игрока", "Player trends")} · DEMO</h3>
        <div className="trendPicker">
          <button
            disabled={!index}
            aria-label={t("Предыдущий матч", "Previous match")}
            onClick={() => setChosen(index - 1)}
          >
            ‹
          </button>
          <select
            aria-label={t("Дата матча", "Match date")}
            value={index}
            onChange={(e) => setChosen(+e.target.value)}
          >
            {points.map((p, i) => (
              <option key={p.id} value={i}>
                {p.date} · #{p.id + 1}
              </option>
            ))}
          </select>
          <button
            disabled={index === points.length - 1}
            aria-label={t("Следующий матч", "Next match")}
            onClick={() => setChosen(index + 1)}
          >
            ›
          </button>
        </div>
      </div>
      <div className="lsGrid trends">
        {charts.map(({ label, key, unit, hint }) => {
          const values = points.map((p) => p[key]);
          const value = values[index],
            prev = values[index - 1];
          const valid = values.filter((n): n is number => n !== undefined);
          const high = Math.max(...valid, 0),
            low = Math.min(...valid, high);
          const gap = high - low || 1;
          const delta =
            value !== undefined && prev !== undefined
              ? Number((value - prev).toFixed(2))
              : 0;
          const xy = values.map((n, i) =>
            n === undefined
              ? null
              : {
                  x: 6 + (308 * i) / Math.max(1, points.length - 1),
                  y: high === low ? 44 : 76 - (64 * (n - low)) / gap,
                },
          );
          return (
            <section className="lsTile trend" key={key}>
              <div className="trendTitle">
                {label}
                {key === "skill" && (
                  <select
                    aria-label={label}
                    value={skill}
                    onChange={(e) => setSkill(e.target.value)}
                  >
                    <option value="impact">{t("КПД", "Impact")}</option>
                    <option value="kd">K/D</option>
                    <option value="damage">{t("Урон", "Damage")}</option>
                  </select>
                )}
              </div>
              <div className="trendValue">
                {value === undefined ? "—" : fmt(value) + unit}
                {prev !== undefined && value !== undefined && (
                  <small>
                    {delta > 0 ? "+" : ""}
                    {fmt(delta)}
                    {unit ? t(" п. п.", " pp") : ""}
                  </small>
                )}
              </div>
              <span>{hint}</span>
              <div className="plot">
                <svg
                  preserveAspectRatio="none"
                  viewBox="0 0 320 88"
                  aria-hidden="true"
                >
                  <path
                    d="M6 12H314 M6 44H314 M6 76H314"
                    stroke="#ffffff22"
                    strokeDasharray="3 4"
                  />
                  <polyline
                    fill="none"
                    stroke="#f6f6f6"
                    strokeWidth="2.4"
                    points={xy
                      .flatMap((p) => (p ? [p.x + "," + p.y] : []))
                      .join(" ")}
                  />
                  {xy.map(
                    (p, i) =>
                      p && (
                        <g key={i}>
                          {i === index && (
                            <path
                              d={"M" + p.x + " 0v88"}
                              stroke="#fff"
                              opacity=".55"
                            />
                          )}
                          <path
                            d={"M" + p.x + " " + p.y + "h0"}
                            strokeLinecap="round"
                            stroke="white"
                            strokeWidth={i === index ? 11 : 7}
                          />
                          {i !== index && (
                            <path
                              d={"M" + p.x + " " + p.y + "h0"}
                              strokeLinecap="round"
                              stroke="#242424"
                              strokeWidth={4}
                            />
                          )}
                        </g>
                      ),
                  )}
                </svg>
                <div>
                  {points.map((p, i) => (
                    <button
                      type="button"
                      key={p.id}
                      title={
                        p.date +
                        " · " +
                        (values[i] === undefined ? "—" : fmt(values[i]!) + unit)
                      }
                      aria-label={label + " " + p.date + " #" + (p.id + 1)}
                      aria-pressed={i === index}
                      onMouseMove={() => setChosen(i)}
                      onClick={() => setChosen(i)}
                      onFocus={() => setChosen(i)}
                    >
                      {p.date.slice(0, 5)}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          );
        })}
      </div>
      <details className="lsHint">
        <summary>{t("Как читать графики", "Reading the charts")}</summary>
        <p>
          {t(
            "Выберите дату на любом графике. Рядом со значением показана разница с предыдущим ВЗП. Шкала каждого графика соответствует его диапазону за сезон.",
            "Pick any date. Changes are relative to the previous match. Each chart uses its own season range.",
          )}
        </p>
        <p>
          {t(
            "Стабильность считается с двух матчей по разбросу КПД за сезон. Form — средний КПД за последние 10 ВЗП или доступные матчи. Peak — лучший средний КПД за пять ВЗП подряд к выбранной дате. Учитываются прошлые сезоны.",
            "Consistency uses seasonal impact variation from the second match. Form averages up to ten recent matches. Peak is the best five-match mean to date, including previous seasons.",
          )}
        </p>
        <p>
          {t(
            "Predictions — демооценка шанса победы семьи до матча. Рейтинг Эло пересчитывается по предыдущим результатам с начального значения 1500 и шагом 32. КПД = (убийства + урон / 100) / максимум из 1 и числа смертей.",
            "Predictions uses pre-match family Elo based on earlier results, starting at 1500 with K=32. Impact = (kills + damage / 100) / max(1, deaths).",
          )}
        </p>
      </details>
    </>
  );
}

export function PlayerStats({ row: r }: { row: Row }) {
  const { t } = useSite();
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
              background: "conic-gradient(#fff " + r.wr + "%,#444 0)",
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
      <Trends row={r} />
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
    <section className="lsTile compactForecast">
      <div className="trendTitle">Predictions · DEMO</div>
      <div className="rivalChoice">
        {t("Соперник", "Opponent")}
        <Picker<number>
          label={t("Соперник", "Opponent")}
          value={rival.id}
          options={rivals.map((r) => [r.id, r.name])}
          change={pick}
        />
      </div>
      <div key={"home" + rival.id} className="forecastValue">
        {row.name} <strong>{chance}%</strong>
      </div>
      <div className="lsBalance">
        <div style={{ width: chance + "%" }} />
      </div>
      <div key={"away" + rival.id} className="forecastValue">
        {rival.name} <strong>{100 - chance}%</strong>
      </div>
      <small>{t("По сезонным рейтингам · Эло", "Season ratings · Elo")}</small>
    </section>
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
          "Точность — доля попаданий среди выстрелов. В голову — доля попаданий в голову среди всех попаданий.",
          "Accuracy is hits per shot. Head hits are a share of all hits.",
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
