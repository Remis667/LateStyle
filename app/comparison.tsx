import { Duels } from "./family-insights";
import { useState, useRef, useId } from "react";
import { ChevronDown, Search, X, Check } from "lucide-react";
import { Row, seasons, leaderboard, locations, families } from "../lib/demo";
import { useSite } from "./shell";
import { Highlight, matchName, SearchSkeleton, useQuery } from "./live-match";
import "./comparison.css";

function Entry({
  label,
  a,
  b,
  lower = false,
  format = String,
}: {
  label: string;
  a?: number;
  b?: number;
  lower?: boolean;
  format?: (n: number) => string;
}) {
  const { t } = useSite();
  const diff =
    a === undefined || b === undefined ? 0 : (a - b) * (lower ? -1 : 1);
  const delta = Math.abs((a ?? 0) - (b ?? 0));
  const difference =
    format === percent ? delta + " " + t("п.п.", "pp") : format(delta);
  function value(n: number | undefined, better: boolean) {
    return (
      <b className={better ? "ahead" : ""}>
        {n === undefined ? "—" : format(n)}
        {better && (
          <small className="duelDelta">
            {lower ? "−" : "+"}
            {difference}
          </small>
        )}
      </b>
    );
  }
  return (
    <div className="duelRow">
      {value(a, diff > 0)}
      <span>{label}</span>
      {value(b, diff < 0)}
    </div>
  );
}
function overall(row: Row, player: boolean, period: number) {
  const rating = Math.min(1, row.rating / (player && period ? 3000 : 5000));
  const efficiency = Math.min(1, (row.kd || 0) / 2);
  return Math.round(
    100 * (0.5 * rating + 0.3 * ((row.wr || 0) / 100) + 0.2 * efficiency),
  );
}
function rate(row: Row, index: number) {
  const games = row.history.filter((g) => g.map === index);
  if (games.length)
    return Math.round(
      (100 * games.filter((g) => g.winner === row.family).length) /
        games.length,
    );
}
const percent = (n: number) => n + "%";
const decimal = (n: number) => n.toFixed(2);
export default function Comparison({
  left: initial,
  others,
  player,
  season,
  close,
}: {
  left: Row;
  others: Row[];
  player: boolean;
  season: number;
  close: () => void;
}) {
  const { t } = useSite();
  const [leftId, setLeft] = useState(initial.id);
  const [period, setPeriod] = useState(season);
  const statsRef = useRef<HTMLElement>(null);
  function changePeriod(n: number) {
    if (n === period) return;
    setPeriod(n);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      statsRef.current?.animate(
        [
          { opacity: 0.45, transform: "translateY(5px)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        { duration: 280, easing: "ease-out" },
      );
  }
  const [side, setSide] = useState<0 | 1>(1);
  const [chosen, choose] = useState(() => {
    if (!player) return others[0].id;
    return (
      others.find((r) =>
        initial.history.some((m) =>
          m.lineup.some((p) => p.id === r.id && p.family !== initial.family),
        ),
      )?.id ?? others[0].id
    );
  });
  const pool = player ? leaderboard("players", period) : [initial, ...others];
  const left = pool.find((r) => r.id === leftId)!;
  const right = pool.find((r) => r.id === chosen) ?? others[0];
  const [text, write] = useState("");
  const query = useQuery(text);
  const pending = query !== text.trim();
  const [open, toggle] = useState(false);
  const [index, focus] = useState(0);
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const results = pool
    .filter((row) => row.id !== (side === 0 ? right.id : left.id))
    .flatMap((row) => {
      const match = matchName(row.name, query);
      return match ? [{ row, cost: match.cost }] : [];
    })
    .sort((a, b) => a.cost - b.cost);
  function meta(row: Row) {
    return player ? row.server + " · " + families[row.family] : row.server;
  }
  function reset() {
    toggle(false);
    write("");
    focus(0);
  }
  function pick(row: Row) {
    if (side === 0) setLeft(row.id);
    else choose(row.id);
    reset();
    input.current?.blur();
  }
  const placeholder = player
    ? t("Найти игрока", "Find player")
    : t("Найти семью", "Find family");
  return (
    <>
      <header className="duelHead">
        <div className="duelBar">
          <strong>
            {t("Сравнение", "Compare")}{" "}
            {!player && (
              <small>
                {t("Сезон", "Season")} {season}
              </small>
            )}{" "}
          </strong>
          <div className="duelFind" onBlur={reset}>
            <Search size={16} />
            <input
              ref={input}
              placeholder={placeholder}
              aria-label={placeholder}
              role="combobox"
              aria-expanded={open}
              aria-controls={listId}
              autoComplete="off"
              maxLength={64}
              aria-autocomplete="list"
              aria-activedescendant={
                open && !pending && results[index] ? listId + index : undefined
              }
              value={text}
              onFocus={() => toggle(true)}
              onClick={() => toggle(true)}
              onChange={(e) => {
                write(e.target.value);
                focus(0);
                toggle(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape" && open) {
                  e.preventDefault();
                  e.stopPropagation();
                  reset();
                  return;
                }
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  toggle(true);
                  const next = Math.max(
                    0,
                    Math.min(
                      results.length - 1,
                      open ? index + (e.key === "ArrowDown" ? 1 : -1) : 0,
                    ),
                  );
                  focus(next);
                  document
                    .getElementById(listId + next)
                    ?.scrollIntoView({ block: "nearest" });
                }
                if (e.key === "Enter" && open && !pending && results[index])
                  pick(results[index].row);
              }}
            />
            {open && (
              <div
                className="duelMenu"
                key={query}
                id={listId}
                role="listbox"
                aria-label={placeholder}
              >
                {pending ? (
                  <SearchSkeleton />
                ) : results.length ? (
                  results.map(({ row }, i) => (
                    <div
                      key={row.id}
                      role="option"
                      aria-selected={
                        row.id === (side === 0 ? left.id : right.id)
                      }
                      id={listId + i}
                      className={index === i ? "cursor" : ""}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => pick(row)}
                    >
                      <div>
                        <Highlight name={row.name} query={query} />
                        <small>{meta(row)}</small>
                      </div>
                      {right.id === row.id && <Check size={16} />}
                    </div>
                  ))
                ) : (
                  <p>{t("Совпадений нет", "No matches")}</p>
                )}
              </div>
            )}
          </div>
          <button
            className="plain"
            autoFocus
            aria-label={t("Закрыть", "Close")}
            onClick={close}
          >
            <X size={18} />
          </button>
        </div>
        {player && (
          <div
            className="periodTabs"
            role="group"
            aria-label={t("Период сравнения", "Comparison period")}
          >
            <span
              aria-hidden
              style={{
                width: 100 / (seasons.length + 1) + "%",
                transform:
                  "translateX(" + [...seasons, 0].indexOf(period) * 100 + "%)",
              }}
            />
            {[...seasons, 0].map((n) => (
              <button
                key={n}
                aria-pressed={period === n}
                onClick={() => changePeriod(n)}
              >
                {n ? t("Сезон", "Season") + " " + n : t("Глобальный", "Global")}
              </button>
            ))}
          </div>
        )}
        <div className="duelFaces">
          {[left, right].map((r, i) => (
            <div key={i}>
              <button
                type="button"
                className="duelName"
                aria-label={t("Заменить", "Replace") + " " + r.name}
                aria-expanded={side === i && open}
                onClick={() => {
                  setSide(i === 0 ? 0 : 1);
                  write("");
                  focus(0);
                  toggle(true);
                  input.current?.focus();
                }}
              >
                <b>
                  {r.name} <ChevronDown size={13} aria-hidden="true" />
                </b>
              </button>
              <small>{meta(r)}</small>
            </div>
          ))}
          <em>VS</em>
        </div>
      </header>
      <section className="duelBody" ref={statsRef}>
        <Entry
          label={t("Общий балл / 100", "Overall score / 100")}
          a={overall(left, player, period)}
          b={overall(right, player, period)}
        />
        <details className="duelFormula">
          <summary>
            {t("Как считается общий балл", "How the overall score works")}
            <ChevronDown />
          </summary>
          <p>
            {t(
              "50% — выбранный рейтинг относительно цели, 30% — винрейт, 20% — K/D относительно 2. Рейтинг и K/D ограничены на уровне цели.",
              "50% selected rating relative to its target, 30% win rate, 20% K/D relative to 2. Rating and K/D are capped at their targets.",
            )}
          </p>
          <p>
            {t("Цель по рейтингу", "Rating target")} ·{" "}
            {player && period ? "3 000" : "5 000"}
          </p>
        </details>
        {player && <Duels left={left} right={right} />}
        <details open>
          <summary>
            {t("Основные показатели", "Overview")}
            <ChevronDown />
          </summary>
          <Entry
            label={
              player
                ? period
                  ? "Season Rating"
                  : "Global Rating"
                : "Family Rating"
            }
            a={left.rating}
            b={right.rating}
          />
          {!player && (
            <Entry label="Global Rating" a={left.global} b={right.global} />
          )}
          <Entry
            label={t("Победы", "Wins")}
            a={left.wins}
            b={right.wins}
            format={String}
          />
          <Entry
            label={t("Матчи", "Matches")}
            a={left.history.length}
            b={right.history.length}
          />
          <Entry
            label={t("Винрейт", "Win rate")}
            a={left.wr}
            b={right.wr}
            format={percent}
          />
        </details>
        <details open>
          <summary>
            {t("Боевая статистика", "Combat")}
            <ChevronDown />
          </summary>
          <Entry label="K/D" a={left.kd} b={right.kd} format={decimal} />
          <Entry
            label={t("Убийства", "Kills")}
            a={left.kills}
            b={right.kills}
          />
          <Entry
            label={t("Смерти", "Deaths")}
            a={left.deaths}
            b={right.deaths}
            lower
          />
          <Entry label={t("Урон", "Damage")} a={left.damage} b={right.damage} />
        </details>
        <details>
          <summary>
            {t("Винрейт по картам", "Win rate by map")}
            <ChevronDown />
          </summary>
          {locations.map((loc, i) => {
            const a = rate(left, i),
              b = rate(right, i);
            if (a === undefined && b === undefined) return null;
            return (
              <Entry
                key={loc.key}
                label={loc.name + " · " + (loc.large ? "L" : "S")}
                a={a}
                b={b}
                format={percent}
              />
            );
          })}
        </details>
      </section>
    </>
  );
}
