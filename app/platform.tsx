"use client";
import { archiveImpact, PlayerStats, PlayerTrends, Forecast, MatchStats } from "./analytics";
import { FamilyChart, TransferStats, SeasonStar } from "./family-insights";
import Comparison from "./comparison";
import Link from "next/link";
import { useRef, useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Swords,
  GitCompareArrows,
} from "lucide-react";
import {
  families,
  leaderboard,
  Kind,
  matchList,
  seasons,
  Match,
  maps,
  locations,
  Row,
  transfers,
} from "../lib/demo";
import { useSite } from "./shell";
import { Account } from "./account";
import { Scene, Empty, useSetting, useScrollMemory } from "./feedback";
import Spotlight from "./spotlight";
import { Sprite } from "./sprite";
import { Boards, Family } from "./boards";
import Editor from "./editor";
export default function Platform({
  section,
  id,
  season,
}: {
  section: string;
  id?: number;
  season: number;
}) {
  const { t, server } = useSite();
  if (section === "players" || section === "families")
    return id === undefined ? (
      <Boards kind={section} initialSeason={season} />
    ) : (
      <Profile kind={section} id={id} season={season} />
    );
  if (section === "matches")
    return id === undefined ? <Archive /> : <MatchPage match={matchList[id]} />;
  if (section === "maps") return <Editor />;
  if (section === "account") return <Account />;
  if (section === "faq") return <Faq />;
  if (section === "transfers") {
    const roster = leaderboard("players", season),
      teams = leaderboard("families", season);
    return (
      <section className="card padded">
        <h1>{t("Трансферы", "Transfers")}</h1>
        <p>
          {t(
            "DEMO · Сравнение K/D за сезон после перехода. Тир семьи соответствует месту на сервере.",
            "DEMO · Season K/D after joining. Family tier follows server rank.",
          )}
        </p>
        {server && !transfers.some((r) => r.server === server) && (
          <Empty
            title={t(
              "На этом сервере пока нет трансферов",
              "No transfers on this server yet",
            )}
          />
        )}
        {transfers
          .filter((r) => !server || r.server === server)
          .map((p) => (
            <div className="transfer" key={p.id}>
              <Link className="identity" href={"/players/" + p.id}>
                <Sprite id={p.id} />
                {p.name}
              </Link>
              {p.from === null ? <span>—</span> : <Family id={p.from} />}
              <ArrowRight size={16} />
              <Family id={p.family} season={season} />
              <span>
                {p.server} · {p.date}
              </span>
              <TransferStats
                person={roster.find((r) => r.id === p.id)!}
                team={teams.find((r) => r.id === p.family)!}
                roster={roster}
              />
            </div>
          ))}
      </section>
    );
  }
  return (
    <>
      <Spotlight />
      <div className="leaders">
        <Boards compact kind="players" />
        <Boards compact kind="families" />
      </div>
      <Archive home />
    </>
  );
}

function Archive({
  home = false,
  playerId,
  history,
  heading,
}: {
  home?: boolean;
  playerId?: number;
  history?: Match[];
  heading?: string;
}) {
  const { server, t } = useSite();
  const [limit, setLimit] = useSetting("archive-limit", 9, true);
  useScrollMemory("matches", !home && !history);
  const rows =
    history || matchList.filter((m) => !server || m.server === server);
  return (
    <section className="archive">
      <div className="cap">
        <h2>
          <Swords />
          {heading ??
            (home
              ? t("Последние ВЗП", "Recent matches")
              : t("Архив ВЗП", "Match archive"))}
        </h2>
        {home && (
          <Link className="more" href="/matches">
            {t("Все матчи", "All matches")}
            <ArrowRight />
          </Link>
        )}
      </div>
      {!rows.length && (
        <Empty
          title={
            history
              ? t("Это первая встреча", "First encounter")
              : t("Завершённых матчей пока нет", "No finished matches yet")
          }
        />
      )}
      <div className="grid">
        {rows.slice(0, home ? 3 : limit).map((m) => (
          <Link href={"/matches/" + m.id} key={m.id} className="card match">
            <div className="photo">
              <Scene id={m.map} />
              {playerId !== undefined && (
                <b className="personalImpact">
                  {t("КПД", "Impact")} {archiveImpact(m, m.a, playerId)}
                </b>
              )}
              <b className="mapTitle">{maps[m.map]}</b>
              <small className="sizeMark">
                {locations[m.map].large ? "L" : "S"}
              </small>
              <span>
                {m.server} · {m.date}
              </span>
            </div>
            <div className="versus">
              <div>
                {families[m.a]}
                {playerId === undefined && (
                  <small className="teamImpact">
                    {t("Ср. КПД", "Avg impact")} {archiveImpact(m, m.a)}
                  </small>
                )}
                <small
                  className={m.a === m.winner ? "resultWin" : "resultLoss"}
                >
                  {m.a === m.winner
                    ? t("Победа", "Win")
                    : t("Поражение", "Loss")}
                </small>
              </div>
              <strong>
                <span className={m.a === m.winner ? "resultWin" : "resultLoss"}>
                  {m.score[0]}
                </span>{" "}
                :{" "}
                <span className={m.b === m.winner ? "resultWin" : "resultLoss"}>
                  {m.score[1]}
                </span>
              </strong>
              <div>
                {families[m.b]}
                {playerId === undefined && (
                  <small className="teamImpact">
                    {t("Ср. КПД", "Avg impact")} {archiveImpact(m, m.b)}
                  </small>
                )}
                <small
                  className={m.b === m.winner ? "resultWin" : "resultLoss"}
                >
                  {m.b === m.winner
                    ? t("Победа", "Win")
                    : t("Поражение", "Loss")}
                </small>
              </div>
            </div>
          </Link>
        ))}
      </div>
      {!home && limit < rows.length && (
        <div className="archiveProgress">
          <span role="status">
            {limit} / {rows.length}
          </span>
          <progress
            value={limit}
            max={rows.length}
            aria-label={t("Показано матчей", "Visible matches")}
          />
          <button className="btn load" onClick={() => setLimit(limit + 9)}>
            {t("Ещё матчи", "More matches")}
          </button>
        </div>
      )}
    </section>
  );
}
function MatchPage({ match: m }: { match: Match }) {
  const { t } = useSite();
  const mvp = m.lineup.reduce((best, p) => (p.kills > best.kills ? p : best));
  return (
    <>
      <section className="card padded matchBanner">
        <Scene id={m.map} />
        <p>
          {m.date} · {m.server} · {maps[m.map]} ·{" "}
          {locations[m.map].large ? t("Большая", "Large") : t("Малая", "Small")}
        </p>
        <h1 className="versus">
          <Family id={m.a} season={m.season} />
          <span>
            <span className={m.a === m.winner ? "resultWin" : "resultLoss"}>
              {m.score[0]}
            </span>
            {" : "}
            <span className={m.b === m.winner ? "resultWin" : "resultLoss"}>
              {m.score[1]}
            </span>
          </span>
          <Family id={m.b} season={m.season} />
        </h1>
        <p>
          <span className="resultWin">
            {t("Победа", "Winner")} · {families[m.winner]}
          </span>
        </p>
        <Link
          className="matchMvp"
          href={"/players/" + mvp.id + "?season=" + m.season}
        >
          <Sprite id={mvp.id} />
          <div>
            <small>MVP · {families[mvp.family]}</small>
            <b>
              {mvp.name} <ArrowUpRight size={14} aria-hidden />
            </b>
          </div>
          <div>
            <small>{t("Убийства", "Kills")}</small>
            <b>{mvp.kills}</b>
          </div>
          <div>
            <small>{t("Урон", "Damage")}</small>
            <b>{mvp.damage}</b>
          </div>
          <div>
            <small>{t("КПД", "Impact")}</small>
            <b>{archiveImpact(m, mvp.family, mvp.id)}</b>
          </div>
        </Link>
      </section>
      <MatchStats match={m} />
      <Archive
        heading={t("Очные встречи", "Head-to-head")}
        history={matchList.filter(
          (r) => r.a === m.a && r.b === m.b && r.id > m.id,
        )}
      />
    </>
  );
}
function Stats({ row, player }: { row: Row; player: boolean }) {
  const { t } = useSite();
  return (
    <>
      {player ? (
        <PlayerStats row={row} />
      ) : (
        <>
          <div className="lsGrid">
            <section className="lsTile lsHero">
              Family Rating<b>{row.rating}</b>Global Rating · {row.global}
            </section>
            <section className="lsTile">
              {t("Винрейт", "Win rate")}
              <b>{row.wr}%</b>
              {row.wins} / {row.history.length} {t("побед", "wins")}
            </section>
          </div>
          <div className="lsGrid three">
            {[
              [t("Убийства", "Kills"), row.kills],
              [t("Смерти", "Deaths"), row.deaths],
              ["K/D", row.kd.toFixed(2)],
            ].map(([k, v]) => (
              <section key={k} className="lsTile">
                {k}
                <b>{v}</b>
              </section>
            ))}
          </div>
          <div className="familySummary">
            <FamilyChart row={row} /> <Forecast row={row} />
          </div>
        </>
      )}
      <h3>{t("Винрейт по картам", "Win rate by map")}</h3>
      <div className="mapRates">
        {locations.map((location, i) => {
          const games = row.history.filter((m) => m.map === i);
          if (!games.length) return null;
          const wins = games.filter((m) => m.winner === row.family).length;
          const rate = Math.round((100 * wins) / games.length);
          return (
            <article
              key={location.key}
              className={rate < 50 ? "mapRate low" : "mapRate"}
            >
              <div className="mapRatePhoto">
                <Scene id={i} />
                <span>{location.large ? "L" : "S"}</span>
              </div>
              <div className="mapRateBody">
                <strong>{location.name}</strong>
                <div className="mapRateScore">
                  <b>{rate}%</b>
                  <span>
                    {t("ВЗП", "Matches")} · {games.length}
                  </span>
                </div>
                <div className="mapRateTrack" aria-hidden="true">
                  <div style={{ width: rate + "%" }} />
                </div>
                <div className="mapRateRecord">
                  <span>
                    {t("Победы", "Wins")} {wins}
                  </span>
                  <span>
                    {t("Поражения", "Losses")} {games.length - wins}
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
function PlayerSeason({ row }: { row: Row }) {
  const { t } = useSite();
  const games = row.history.map((game) => ({
    game,
    stats: game.lineup.find((p) => p.id === row.id)!,
  }));
  if (!games.length) return null;
  const teams = [...new Set(games.map((g) => g.stats.family))]
    .map((id) => families[id])
    .join(", ");
  const best = games.reduce((a, b) => (b.stats.kills > a.stats.kills ? b : a));
  const wins = games.filter((g) => g.game.winner === g.stats.family).length;
  return (
    <div className="yearReport">
      <div>
        <small>{t("Семьи за сезон", "Season teams")}</small>
        <b>{teams}</b>
        <span>
          {t("Победы", "Wins")} {wins}/{games.length} ·{" "}
          {Math.round((100 * wins) / games.length)}%
        </span>
      </div>
      <div>
        <small>K/D</small>
        <b>{row.kd.toFixed(2)}</b>
        <span>
          {row.kills} / {row.deaths}
        </span>
      </div>
      <div>
        <small>{t("Средний урон", "Avg. damage")}</small>
        <b>{Math.round(row.damage / games.length)}</b>
        <span>{t("за матч", "per match")}</span>
      </div>
      <Link href={"/matches/" + best.game.id}>
        <small>{t("Рекорд убийств", "Most kills")} ↗</small>
        <b>
          {best.stats.kills} · {maps[best.game.map]}
        </b>
        <span>{best.game.date}</span>
      </Link>
    </div>
  );
}
function Profile({
  id,
  kind,
  season,
}: {
  id: number;
  kind: Kind;
  season: number;
}) {
  const { t } = useSite();
  const list = leaderboard(kind, season);
  const p = list.find((r) => r.id === id)!;
  const player = kind === "players";
  const modal = useRef<HTMLDialogElement>(null);
  const others = list.filter(
    (r) => r.id !== id && (player || r.server === p.server),
  );
  const [showCompare, setShowCompare] = useState(false);
  const [tab, selectTab] = useState("overview");
  const tabs = [
    ["overview", t("Обзор", "Overview")],
    ...(player ? [["dynamics", t("Динамика", "Dynamics")]] : []),
    ["matches", t("Матчи", "Matches")],
    ...(!player ? [["team", t("Состав", "Roster")]] : []),
    ["seasons", t("Сезоны", "Seasons")],
  ];
  return (
    <>
      <section className="card profileHead">
        <div className="cap">
          <div className="profileTitle">
            {player && <Sprite id={id} />}
            <div>
              <div className="eyebrow">
                {player ? t("Игрок", "Player") : t("Семья", "Family")} ·{" "}
                {t("Сезон", "Season")} {season}
              </div>
              <h1>{p.name}</h1>
            </div>
          </div>
          {!player && <SeasonStar id={id} season={season} />}
          <button
            className="btn"
            disabled={!others.length}
            title={
              !player
                ? t("Только семьи сервера ", "Families on ") + p.server
                : t(
                    "Сравнение доступно для всех серверов",
                    "Compare across all servers",
                  )
            }
            onClick={() => {
              setShowCompare(true);
              modal.current?.showModal();
            }}
          >
            <GitCompareArrows />
            {t("Сравнить", "Compare")}
          </button>
        </div>
        <div className="rankTags">
          <span className="serverTag">{p.server}</span>
          {player && <Family id={p.family} season={season} />}
          <span>
            <b>#{p.local}</b> {t("на сервере", "on server")}
          </span>
          <span>
            <b>#{p.place}</b> {t("на проекте", "globally")}
          </span>
        </div>
      </section>
      <div className="profileTabs">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            className="plain"
            aria-pressed={key === tab}
            onClick={() => selectTab(key)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "overview" && (
        <section className="card padded profileStats">
          <Stats row={p} player={player} />
        </section>
      )}
      {tab === "dynamics" && player && (
        <section className="card padded profileStats">
          <PlayerTrends key={id + "-" + season} row={p} />
        </section>
      )}
      {tab === "seasons" && (
        <section className="card padded seasons">
          <h2>{t("Сезоны", "Seasons")}</h2>
          {seasons.map((n) => {
            const seasonRow = leaderboard(kind, n).find((r) => r.id === id)!;
            return (
              <div key={n} className="seasonEntry">
                <Link
                  aria-current={season === n ? "page" : undefined}
                  href={"/" + kind + "/" + id + "?season=" + n}
                >
                  <span>
                    {t("Сезон", "Season")} {n}
                  </span>
                  <span>#{seasonRow.place}</span>
                  <b>
                    {player ? "Season Rating" : "Family Rating"} ·{" "}
                    {seasonRow.rating}
                  </b>
                </Link>
                {player ? (
                  <PlayerSeason row={seasonRow} />
                ) : (
                  <SeasonStar id={id} season={n} />
                )}
              </div>
            );
          })}
        </section>
      )}
      {tab === "team" && !player && (
        <>
          <FamilyChart row={p} roster />
          <Boards kind="players" roster={id} initialSeason={season} />
        </>
      )}
      {(tab === "matches" || tab === "overview") && (
        <Archive
          playerId={player ? id : undefined}
          history={
            tab === "matches" || player ? p.history : p.history.slice(0, 5)
          }
        />
      )}
      <dialog
        className="duel"
        ref={modal}
        aria-label={t("Сравнение", "Compare")}
        onClose={() => setShowCompare(false)}
      >
        {showCompare && (
          <Comparison
            left={p}
            others={others}
            player={player}
            season={season}
            close={() => modal.current?.close()}
          />
        )}
      </dialog>
    </>
  );
}
function Faq() {
  const { t } = useSite();
  return (
    <section className="card padded">
      <h1>FAQ</h1>
      {[
        [
          t("Почему оценки помечены DEMO?", "Why DEMO?"),
          t(
            "Значения тестовые. Официальные формулы ещё не утверждены.",
            "All scores are samples. Official formulas are pending approval.",
          ),
        ],
        [
          t("Когда начинается сезон?", "When does the season start?"),
          t(
            "В первый четверг месяца в 07:00 МСК. Завершается в последний день месяца в 23:59:59 МСК.",
            "On the first Thursday at 07:00 Moscow time. It ends at 23:59:59 on the last day of the month.",
          ),
        ],
        [
          t(
            "Как сравнить игроков или семьи?",
            "How can I compare players or families?",
          ),
          t(
            "Откройте профиль и нажмите «Сравнить». Семьи можно сравнивать в пределах одного сервера.",
            "Open a profile and select Compare. Families must be on the same server.",
          ),
        ],
        [
          t(
            "Как посмотреть матчи одного сервера?",
            "How can I filter matches?",
          ),
          t(
            "Выберите сервер в верхнем меню. На главной топы остаются глобальными.",
            "Select a server in the header. Home leaderboards stay global.",
          ),
        ],
        [
          "MAPS",
          t(
            "Создайте локальную схему атаки или боя. Черновики сохраняются в этом браузере.",
            "Draft attack and battle plans locally in this browser.",
          ),
        ],
        [
          t("Как работает кабинет?", "How does my account work?"),
          t(
            "Для входа в DEMO используйте тестовую почту и пароль. Игровые профили существуют отдельно.",
            "Use a test email and password. Player profiles are independent.",
          ),
        ],
      ].map(([q, a]) => (
        <details key={q}>
          <summary>{q}</summary>
          <p>{a}</p>
        </details>
      ))}
    </section>
  );
}
