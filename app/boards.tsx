import { Highlight, matchName, useQuery, SearchSkeleton } from "./live-match";
import Picker from "./picker";
import Link from "next/link";
import { Empty, useSetting, useScrollMemory } from "./feedback";
import QuickSearch from "./search";
import { ArrowRight, Trophy, Shield, ArrowDown, ArrowUp } from "lucide-react";
import { families, leaderboard, Kind, Row, seasons } from "../lib/demo";
import { useSite } from "./shell";
import { Sprite } from "./sprite";
import { Podium } from "./spotlight";
export function Family({
  id,
  season = seasons[0],
}: {
  id: number;
  season?: number;
}) {
  return (
    <Link
      className="identity familyName"
      href={"/families/" + id + "?season=" + season}
    >
      {families[id]}
    </Link>
  );
}
export function Place({ n }: { n: number }) {
  return <span className={"place p" + n}>{n}</span>;
}
export function Boards({
  kind,
  compact = false,
  roster,
  initialSeason = seasons[0],
}: {
  initialSeason?: number;
  kind: Kind;
  compact?: boolean;
  roster?: number;
}) {
  const { t, server, resetServer } = useSite();
  const players = kind === "players";
  const scope = roster === undefined ? kind : "roster-" + roster;
  const key = compact ? "top-" + kind : scope;
  const [search, setSearch] = useSetting(key + "-query", "", true);
  const [page, setPage] = useSetting(key + "-page", 0, true);
  const [sort, setSort] = useSetting<keyof Row>(key + "-metric", "rating");
  const [desc, setDesc] = useSetting(key + "-desc", true);
  const scroll = useScrollMemory(key, !compact && roster === undefined);
  const selectedSeason = initialSeason;
  const ordered = leaderboard(kind, selectedSeason);
  if (!compact)
    ordered.sort(
      (a, b) => (Number(b[sort]) - Number(a[sort])) * (desc ? 1 : -1),
    );
  const all = ordered.map((r, i) => ({
    ...r,
    place: i + 1,
    local: 1 + ordered.slice(0, i).filter((p) => p.server === r.server).length,
  }));
  const candidates = all.filter((row) => !server || row.server === server);
  const ranked = !compact && roster === undefined;
  const query = useQuery(search);
  const pending = query !== search.trim();
  const leaders = ranked && !search.trim() ? candidates.slice(0, 3) : [];
  const matchesSearch = (row: Row) => !!matchName(row.name, query);
  const visibleLeaders = leaders.filter(matchesSearch);
  const rows = compact
    ? all.slice(0, 5)
    : all.filter(
        (r) =>
          (roster !== undefined
            ? r.family === roster
            : !server || r.server === server) &&
          matchesSearch(r) &&
          !leaders.some((leader) => leader.id === r.id),
      );
  const current = Math.min(page, Math.max(0, Math.ceil(rows.length / 12) - 1));
  const heading = players
    ? t("Топ игроков", "Top players")
    : t("Топ семей", "Top families");
  const title = players ? t("Игроки", "Players") : t("Семьи", "Families");
  const filters: [keyof Row, string][] = [
    ["rating", players ? "Season Rating" : "Family Rating"],
    ...(players
      ? ([
          ["global", "Global Rating"],
          ["kd", "K/D"],
          ["kills", t("Убийства", "Kills")],
          ["damage", t("Урон", "Damage")],
        ] as [keyof Row, string][])
      : ([
          ["global", "Global Rating"],
          ["kd", "K/D"],
          ["kills", t("Убийства", "Kills")],
        ] as [keyof Row, string][])),
    ["wr", "WR"],
  ];
  return (
    <section
      className={
        "card board " +
        (players ? "players" : "families") +
        (compact ? " compact" : " full")
      }
    >
      <div className="cap">
        <h2>
          {players ? <Trophy /> : <Shield />}
          {compact
            ? heading
            : roster !== undefined
              ? t("Состав", "Roster")
              : title}
        </h2>
        {compact ? (
          <Link className="more" href={"/" + kind}>
            {players
              ? t("Все игроки", "All players")
              : t("Все семьи", "All families")}
            <ArrowRight />
          </Link>
        ) : (
          <div className="filters">
            <QuickSearch
              scope={scope}
              value={search}
              change={(q) => {
                setSearch(q);
                setPage(0);
              }}
            />
            {roster === undefined && (
              <span className="serverTag">
                {t("Сезон", "Season")} {selectedSeason}
              </span>
            )}
            <Picker
              label={t("Сортировка", "Sort")}
              value={sort}
              options={filters}
              change={(k) => {
                setSort(k);
                setPage(0);
              }}
            />
            <button
              title={
                desc
                  ? t(
                      "По убыванию. Сортировать по возрастанию",
                      "Descending. Sort ascending",
                    )
                  : t(
                      "По возрастанию. Сортировать по убыванию",
                      "Ascending. Sort descending",
                    )
              }
              aria-label={t("Изменить порядок", "Reverse order")}
              className="plain"
              onClick={() => {
                setDesc(!desc);
                setPage(0);
              }}
            >
              {desc ? <ArrowDown /> : <ArrowUp />}
            </button>
          </div>
        )}
      </div>
      {pending ? (
        <SearchSkeleton />
      ) : (
        <>
          {visibleLeaders.length > 0 && (
            <Podium
              rows={visibleLeaders}
              kind={kind}
              season={selectedSeason}
              local={!!server}
              metric={sort}
              label={filters.find((f) => f[0] === sort)![1]}
            />
          )}
          {!compact && (
            <div className="rankingMeta">
              <p className="resultCount" role="status">
                {ranked && !search.trim() && leaders.length
                  ? t("Остальные участники", "Other entries")
                  : t("Найдено", "Results")}
                {" · "}
                {rows.length + (search.trim() ? visibleLeaders.length : 0)}
              </p>
              {ranked && !search.trim() && desc && leaders.length > 1 && (
                <p className="leaderNote">
                  {t("Отрыв лидера", "Leader’s advantage")}{" "}
                  <strong>
                    +
                    {(
                      Number(leaders[0][sort]) - Number(leaders[1][sort])
                    ).toLocaleString("ru-RU", {
                      maximumFractionDigits: 2,
                    })}{" "}
                    {sort === "wr"
                      ? t("п. п.", "pp")
                      : filters.find((f) => f[0] === sort)?.[1]}
                  </strong>
                </p>
              )}
            </div>
          )}
          <div className="scroll" hidden={!rows.length} ref={scroll}>
            <table>
              <thead>
                <tr>
                  <th
                    title={t(
                      "Место среди всех серверов",
                      "Rank across all servers",
                    )}
                  >
                    {compact ? "#" : t("Проект", "Project")}
                  </th>
                  {!compact && <th>{t("Сервер №", "Local #")}</th>}
                  <th>
                    {players ? t("Игрок", "Player") : t("Семья", "Family")}
                  </th>
                  <th className="srv">{t("Сервер", "Server")}</th>
                  {players && roster === undefined && (
                    <th className="fam">{t("Семья", "Family")}</th>
                  )}
                  <th
                    className="num"
                    title={t(
                      "Рейтинг за выбранный сезон",
                      "Rating for the selected season",
                    )}
                  >
                    {players ? "Season Rating" : "Family Rating"}
                  </th>
                  {!players && compact && <th className="num">WR</th>}
                  {!compact && !players && (
                    <>
                      <th>Global Rating</th>
                      <th>K/D</th>
                      <th>{t("Убийства", "Kills")}</th>
                      <th>{t("Смерти", "Deaths")}</th>
                    </>
                  )}
                  {!compact && (
                    <>
                      {players && (
                        <>
                          <th
                            title={t(
                              "Сохраняется между сезонами",
                              "Carries over to the next season",
                            )}
                          >
                            Global Rating
                          </th>
                          <th>K/D</th>
                          <th>{t("Убийства", "Kills")}</th>
                          {roster !== undefined && (
                            <th>{t("Смерти", "Deaths")}</th>
                          )}
                          <th>{t("Урон", "Damage")}</th>
                        </>
                      )}
                      <th title={t("Процент побед", "Win rate")}>WR</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.slice(current * 12, current * 12 + 12).map((r) => (
                  <tr key={r.id}>
                    <td>
                      <Place n={r.place} />
                    </td>
                    {!compact && <td>{r.local}</td>}
                    <td>
                      <Link
                        className="identity mainlink"
                        href={
                          "/" + kind + "/" + r.id + "?season=" + selectedSeason
                        }
                      >
                        {players && roster === undefined && (
                          <Sprite id={r.id} />
                        )}
                        <span>
                          <Highlight name={r.name} query={query} />
                          <small>
                            <span className="serverText">
                              {r.server}
                              {players && " · "}
                            </span>
                            {players && families[r.family]}
                          </small>
                        </span>
                      </Link>
                    </td>
                    <td className="srv">
                      <span className="serverTag">{r.server}</span>
                    </td>
                    {players && roster === undefined && (
                      <td className="fam">
                        <Family id={r.family} season={selectedSeason} />
                      </td>
                    )}
                    <td className="num rating">
                      {r.rating.toLocaleString("ru-RU")}
                      <span aria-hidden className="scoreTrack">
                        <span
                          style={{
                            width:
                              (100 * r.rating) /
                                Math.max(...all.map((x) => x.rating)) +
                              "%",
                          }}
                        />
                      </span>
                    </td>
                    {!players && compact && (
                      <td className="num win">{r.wr}%</td>
                    )}
                    {!compact && !players && (
                      <>
                        <td>{r.global}</td>
                        <td>{r.kd.toFixed(2)}</td>
                        <td>{r.kills}</td>
                        <td>{r.deaths}</td>
                      </>
                    )}
                    {!compact && (
                      <>
                        {players && (
                          <>
                            <td>{r.global}</td>
                            <td>{r.kd.toFixed(2)}</td>
                            <td>{r.kills}</td>
                            {roster !== undefined && <td>{r.deaths}</td>}
                            <td>{r.damage}</td>
                          </>
                        )}
                        <td className="win">{r.wr}%</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!rows.length && !candidates.length && roster === undefined ? (
            <Empty
              title={t(
                "Для этого сервера пока нет демоданных",
                "No demo data for this server yet",
              )}
            >
              <button className="more" onClick={resetServer}>
                {t("Все серверы", "All servers")}
              </button>
            </Empty>
          ) : (
            !rows.length &&
            !visibleLeaders.length && (
              <Empty title={t("Совпадений нет", "No results")}>
                <span>
                  {t("Попробуйте другой запрос", "Try another search")}
                </span>
                <button
                  className="more"
                  onClick={() => {
                    setSearch("");
                    setPage(0);
                  }}
                >
                  {t("Сбросить поиск", "Reset search")}
                </button>
              </Empty>
            )
          )}
          {rows.length > 12 && (
            <div className="pages">
              {Array.from({ length: Math.ceil(rows.length / 12) }, (_, i) => (
                <button
                  key={i}
                  className={current === i ? "btn" : "plain"}
                  aria-current={current === i ? "page" : undefined}
                  onClick={() => {
                    setPage(i);
                    scroll.current?.scrollTo(0, 0);
                    scroll.current
                      ?.closest("section")
                      ?.scrollIntoView({ block: "start" });
                  }}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
