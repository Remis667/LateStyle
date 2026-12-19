import pg from "pg";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const url = process.env.DATABASE_URL;
if (!url) throw Error("DATABASE_URL required");
const db = new pg.Client({ connectionString: url });
await db.connect();
const q = (sql, args) => db.query(sql, args);
await q(readFileSync(new URL("vzp-001.sql", import.meta.url), "utf8"));
await q("set search_path=vzp,pg_catalog");
const run = (await q("insert into runs default values returning id")).rows[0]
  .id;
try {
  const dir = process.argv[2],
    manifest = JSON.parse(readFileSync(dir + "/manifest.json"));
  await q("update runs set manifest=$1 where id=$2", [manifest, run]);
  const [data, recent, w, b, d] = ["data", "wars", "w-1", "b-1", "d-1"].map(
    (k) => {
      const bytes = readFileSync(dir + "/" + k + ".json");
      assert.equal(
        createHash("sha256").update(bytes).digest("hex"),
        manifest[k].hash,
      );
      return JSON.parse(bytes);
    },
  );
  for (const doc of [w, b, d]) assert.equal(doc.srv, 1);
  const server = data.servers.find((x) => x.id === 1);
  assert.equal(server.name, "Downtown");
  function unpack(keys, rows) {
    return rows
      .map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i]])))
      .filter((r) => r.srv === 1);
  }
  const summaries = new Map(
    unpack(data.pk, data.players).map((p) => [String(p.id), p]),
  );
  const history = new Map(unpack(w.wk, w.wars).map((r) => [r.id, r]));
  assert.equal(history.size, w.wars.length);
  assert.equal(history.size, Object.keys(b.battles).length);
  assert(history.size > 0 && Object.keys(d.players).length > 0);
  const report = {
    recentMissing: unpack(recent.wk, recent.wars).filter(
      (r) => !history.has(r.id),
    ).length,
  };
  const names = new Map(),
    evidence = new Map(),
    families = new Set(Object.keys(d.fams)),
    maps = new Set(Object.keys(d.maps));
  const players = [],
    aliases = [],
    memberships = [],
    matches = [],
    participants = [];
  function add(index, k, pid) {
    if (!index.has(k)) index.set(k, new Set());
    index.get(k).add(pid);
  }
  for (const [pid, p] of Object.entries(d.players)) {
    players.push({
      pid,
      name: p.name,
      profile: p,
      summary: summaries.get(pid),
    });
    add(names, p.name.toLowerCase(), pid);
    for (const a of p.was || []) {
      add(names, a.name.toLowerCase(), pid);
      if (a.seen) aliases.push({ pid, name: a.name, seen: a.seen });
    }
    for (const f of p.fams || []) {
      families.add(f.name);
      memberships.push({
        pid,
        family: f.name,
        since: f.from,
        until_day: f.to,
        games: f.n,
      });
    }
    for (const r of p.last || [])
      add(evidence, [r.id, r.side, r.dmg, r.kills].join("/"), pid);
  }
  for (const [mid, m] of Object.entries(b.battles)) {
    const summary = history.get(mid);
    assert(
      summary &&
        summary.t === m.t &&
        summary.map === m.map &&
        summary.won === Number(m.atk.won) &&
        summary.people === m.atk.rows.length + m.def.rows.length,
      "Detail and summary out of sync",
    );
    maps.add(m.map);
    const flag = m.x || summary.x || null;
    matches.push({
      mid,
      played: m.t,
      code: m.map,
      flag,
      eligible: !flag,
      detail: m,
      summary,
    });
    const day = m.t.slice(0, 10),
      group = [];
    for (const side of ["atk", "def"]) {
      const family = m[side].name;
      families.add(family);
      for (const [slot, [nick, damage, kills]] of m[side].rows.entries()) {
        const candidates = [...(names.get(nick.toLowerCase()) || [])];
        const exact = candidates.filter((id) =>
          evidence.get([mid, side, damage, kills].join("/"))?.has(id),
        );
        const valid = candidates.filter((id) => {
          const p = d.players[id];
          return (
            p.name.toLowerCase() === nick.toLowerCase() ||
            (p.was || []).some(
              (a) =>
                a.name.toLowerCase() === nick.toLowerCase() && a.seen >= day,
            )
          );
        });
        let method = "unknown",
          pid = null;
        if (exact.length === 1) {
          pid = exact[0];
          method = "match";
        } else if (candidates.length > 1) method = "ambiguous";
        else if (valid.length === 1) {
          const f = (d.players[valid[0]].fams || []).filter(
            (v) => v.from <= day && v.to >= day,
          );
          if (!f.length || f.some((v) => v.name === family)) {
            pid = valid[0];
            method = f.length ? "family" : "unique";
          } else method = "family_conflict";
        } else if (candidates.length) method = "date_conflict";
        group.push({
          mid,
          side,
          slot,
          family,
          nick,
          damage,
          kills,
          pid,
          method,
          candidates,
        });
      }
    }
    const ids = group.map((r) => r.pid);
    for (const r of group)
      if (r.pid && ids.indexOf(r.pid) !== ids.lastIndexOf(r.pid)) {
        r.pid = null;
        r.method = "ambiguous";
      }
    participants.push(...group);
  }
  await q("begin");
  await q("select pg_advisory_xact_lock(740911)");
  assert(
    !(
      await q(
        "select 1 from runs where report is not null and (manifest->'b-1'->>'at' > $1 or manifest->'d-1'->>'at' > $2) limit 1",
        [b.at, d.at],
      )
    ).rowCount,
    "Stale archive",
  );
  async function save(table, keys, rows) {
    const cols = ["srv", ...Object.keys(rows[0] || {})];
    const updates = cols
      .filter((c) => !keys.split(",").includes(c))
      .map((c) => c + "=excluded." + c);
    if (!updates.length) updates.push("srv=excluded.srv");
    for (let i = 0; i < rows.length; i += 2500) {
      await q(
        "insert into " +
          table +
          " as old select * from jsonb_populate_recordset(null::" +
          table +
          ",$1) on conflict (" +
          keys +
          ") do update set " +
          updates.join(",") +
          " where old.* is distinct from excluded.*",
        [
          JSON.stringify(
            rows.slice(i, i + 2500).map((r) => ({ srv: 1, ...r })),
          ),
        ],
      );
    }
  }
  await q(
    "insert into servers values(1,$1) on conflict(srv) do update set info=excluded.info",
    [server],
  );
  await save("players", "srv,pid", players);
  await save(
    "families",
    "srv,name",
    [...families].map((name) => ({ name, profile: d.fams[name] })),
  );
  await save(
    "maps",
    "srv,code",
    [...maps].map((code) => ({ code, profile: d.maps[code] })),
  );
  await q(
    "delete from aliases where srv=1 and pid in (select jsonb_object_keys($1)::bigint)",
    [d.players],
  );
  await q(
    "delete from memberships where srv=1 and pid in (select jsonb_object_keys($1)::bigint)",
    [d.players],
  );
  await save("aliases", "srv,pid,name,seen", [
    ...new Map(aliases.map((r) => [JSON.stringify(r), r])).values(),
  ]);
  await save("memberships", "srv,pid,family,since", memberships);
  report.revisions = (
    await q(
      "insert into revisions select $1,1,m.mid,to_jsonb(m) from matches m join jsonb_populate_recordset(null::matches,$2) n using(mid) where m.srv=1 and (m.detail,m.summary) is distinct from (n.detail,n.summary)",
      [run, JSON.stringify(matches)],
    )
  ).rowCount;
  await save("matches", "srv,mid", matches);
  await q(
    "delete from participants where srv=1 and mid in (select mid from revisions where run=$1)",
    [run],
  );
  await save("participants", "srv,mid,side,slot", participants);
  report.counts = {};
  for (const table of [
    "players",
    "families",
    "maps",
    "matches",
    "participants",
    "pending_review",
    "aliases",
    "memberships",
  ])
    report.counts[table] = (
      await q("select count(*)::int n from " + table + " where srv=1")
    ).rows[0].n;
  report.methods = (
    await q(
      "select method,count(*)::int n from participants where srv=1 group by method",
    )
  ).rows;
  report.flags = (
    await q(
      "select flag,eligible,count(*)::int n from matches where srv=1 group by flag,eligible",
    )
  ).rows;
  report.profileFamilies = Object.keys(d.fams).length;
  report.verified = (
    await q(
      `select count(*)::int n from participants p join matches m using(srv,mid) where srv=1 and (m.detail->p.side->'rows'->p.slot) @> '[]'::jsonb and m.detail->p.side->'rows'->p.slot->>0=p.nick and (m.detail->p.side->'rows'->p.slot->>1)::int=p.damage and (m.detail->p.side->'rows'->p.slot->>2)::int=p.kills`,
    )
  ).rows[0].n;
  assert.equal(report.verified, report.counts.participants);
  assert.equal(
    report.counts.participants,
    (
      await q(
        "select sum((summary->>'people')::int)::int n from matches where srv=1",
      )
    ).rows[0].n,
  );
  await q("update runs set finished=now(),report=$1 where id=$2", [
    report,
    run,
  ]);
  await q("commit");
  console.log(JSON.stringify(report));
} catch (e) {
  await q("rollback");
  await q("update runs set finished=now(),error=$1 where id=$2", [
    String(e.message).slice(0, 500),
    run,
  ]);
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await db.end();
}
