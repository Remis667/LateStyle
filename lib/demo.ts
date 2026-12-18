// Fixed demonstration fixtures. Rankings are illustrative snapshots, never production calculations.
export const servers = [
  "Downtown",
  "Eclipse",
  "Rockford",
  "Redwood",
  "Murrieta",
  "Chiliad",
  "Mirror",
  "Blaine",
];
export const families = [
  "Red Dragons",
  "Imperial",
  "Kingsman",
  "Venom",
  "Falcons",
  "Samurai",
  "Legion",
  "Savage",
  "Kitsune",
];
const first = [
  "Dante",
  "Mia",
  "Travis",
  "Nika",
  "Alex",
  "Eva",
  "James",
  "Ghost",
  "Lexi",
  "Diego",
  "Luna",
  "Tyler",
  "Rico",
  "Kate",
  "Max",
  "Anna",
  "John",
  "Vincent",
  "Lucas",
  "Chris",
  "Erik",
  "Andrey",
  "Roman",
  "Felix",
  "Clara",
  "Tony",
  "Nicole",
  "Marcus",
  "Ryan",
  "Alice",
  "Victor",
  "Sofia",
  "Mike",
  "Leo",
  "Ivan",
  "Tom",
];
const last = [
  "Moretti",
  "Blackwood",
  "Warren",
  "Sokolova",
  "Vercetti",
  "Reyes",
  "White",
  "Walker",
  "Carter",
  "Rossi",
  "Stone",
  "Bennett",
  "Morales",
  "Scott",
  "Volkov",
  "Hayes",
  "West",
  "Vega",
  "King",
  "Brown",
  "Frost",
  "Vargas",
  "Green",
  "Diaz",
  "Moon",
  "Cole",
  "Kim",
  "Harris",
  "Gomez",
  "Queen",
  "Hill",
  "Martinez",
  "Graham",
  "Johnson",
  "Orlov",
  "Smith",
];
// https://vzp-gta5rp.com/maps — 17.12.2026. Keep the asset key stable for saved tactics.
export const locations = [
  { name: "Мусорка", key: "NEW_S_PUERTA_DUMP", large: false },
  { name: "Тупик Миррор", key: "NEW_S_NICOLA_PLACE", large: false },
  { name: "Малая нефть", key: "NEW_S_EL_RANCHO_SMALL_OILBASE", large: false },
  { name: "Татушка", key: "NEW_S_ELBURRO", large: false },
  { name: "Сенди Шорс", key: "NEW_S_SANDYSHORES", large: false },
  { name: "Байкерка", key: "NEW_S_STABCITY", large: false },
  { name: "Ветряки", key: "NEW_S_WINDFARM", large: false },
  { name: "Муравейник", key: "NEW_S_GHETTO_ANTS", large: false },
  { name: "Мясо", key: "NEW_S_BANNING_ANGAR", large: false },
  { name: "Палето Бей", key: "NEW_B_PALETOBAY", large: true },
  { name: "Татушка", key: "NEW_B_ELBURRO", large: true },
  { name: "Лесопилка", key: "NEW_B_PB_LUMBER", large: true },
  { name: "Миррор Парк", key: "NEW_B_MIRROR_PARK", large: true },
  { name: "Киностудия", key: "NEW_B_LS_CINEMA", large: true },
  { name: "Ветряки", key: "NEW_B_WINDFARM", large: true },
  { name: "Муравейник", key: "NEW_B_GHETTO_ANTS", large: true },
  { name: "Биз стройка", key: "NEW_B_SS_CONSTRUCTION", large: true },
  { name: "Сенди Шорс", key: "NEW_B_SANDYSHORES", large: true },
];
// These size variants use identical source photographs, but separate tactics.
export const mapPhotos = locations.map(
  ({ name, key }) =>
    locations.find((location) => location.name === name)?.key ?? key,
);
export const maps = locations.map(({ name }) => name);
export const legacyMaps = [
  "Terminal",
  "Davis Quartz",
  "La Mesa",
  "Sandy Shores",
];
export const people = first.map((name, id) => ({
  id,
  name: name + " " + last[id],
  family: id % 9,
  server: servers[id % 3],
}));
export const matchList = Array.from({ length: 72 }, (_, id) => {
  const season = id < 36 ? 2 : 1;
  const statSeed = id < 36 ? 12 : 11;
  const i = id % 36;
  const a = i % 9,
    b = (a + 3) % 9;
  const lineup = people
    .filter((p) => [a, b].includes(p.family))
    .map((p) => ({
      ...p,
      kills: 1 + ((p.id * 7 + i * 5 + statSeed) % 13),
      deaths: 0,
      damage: 240 + ((p.id * 233 + id * 71) % 1150),
    }));
  // Demo only. Derive both teams' deaths from the same feed used by the timeline.
  const attacks = lineup
    .flatMap((p) =>
      Array.from({ length: p.kills }, (_, n) => ({
        killer: p.id,
        family: p.family,
        order: (p.id * 73 + n * 193 + id * 17) % 997,
      })),
    )
    .sort((a, b) => a.order - b.order);
  const events = attacks.map(({ killer, family }, index) => {
    const targets = lineup.filter((p) => p.family !== family);
    const victim = targets.reduce((a, b) => (a.deaths < b.deaths ? a : b));
    victim.deaths++;
    return {
      killer,
      victim: victim.id,
      seconds: Math.floor(((index + 1) * 1020) / (attacks.length + 1)),
    };
  });
  const players = lineup.map((p) => {
    const seed = p.id * 37 + id * 11;
    const hits = Math.max(p.kills, Math.ceil(p.damage / 28));
    const shots = Math.ceil((hits * 100) / (23 + (seed % 42)));
    const heads = Math.floor((hits * (12 + (seed % 43))) / 100);
    return { ...p, hits, heads, shots };
  });
  // Synthetic side assignment, independent of the winner. Alternate sides
  // between repeated games so each map has demo attack and defense results.
  const attack = (i + Math.floor(id / maps.length)) % 2 === 0 ? a : b;
  const defense = attack === a ? b : a;
  const win = (i + statSeed) % 7 < 4;
  const score = win ? [10, 3 + (i % 7)] : [2 + (i % 8), 10];
  return {
    id,
    season,
    a,
    b,
    attack,
    defense,
    server: servers[a % 3],
    score,
    winner: win ? a : b,
    map: i % maps.length,
    date:
      (17 - Math.floor(i / 3)).toString().padStart(2, "0") +
      "." +
      statSeed +
      ".2026",
    lineup: players,
    events,
  };
});
export const seasons = [...new Set(matchList.map((m) => m.season))].sort(
  (a, b) => b - a,
);
export type Match = (typeof matchList)[number];
export type Kind = "players" | "families";
export function leaderboard(kind: Kind, season: number) {
  const player = kind === "players";
  const source = player
    ? people
    : families.map((name, id) => ({
        id,
        name,
        server: servers[id % 3],
        family: id,
      }));
  const list = source
    .map((p) => {
      const history = matchList.filter(
        (m) =>
          (!season || m.season === season) &&
          (player
            ? m.lineup.some((r) => r.id === p.id)
            : m.a === p.family || m.b === p.family),
      );
      const stats = history.flatMap((m) =>
        m.lineup.filter((r) => (player ? r.id === p.id : r.family === p.id)),
      );
      const sum = (field: "kills" | "damage" | "deaths") =>
        stats.reduce((s, r) => s + r[field], 0);
      const wins = history.filter((m) => m.winner === p.family).length;
      const rankFor = (n: number) =>
        (n === 1 ? p.id * 5 + 3 : p.id) % source.length;
      const rank = rankFor(season);
      const familyRating = (n: number) =>
        [4862, 4710, 4558, 4394, 4267, 4199, 4111, 4030, 3891][rankFor(n)];
      const global = player
        ? 4980 - p.id * 61
        : Math.round(
            seasons.reduce((sum, n) => sum + familyRating(n), 0) /
              seasons.length,
          );
      const rating = player
        ? ([2984, 2871, 2796, 2732, 2695][rank] ?? 2650 - rank * 37)
        : familyRating(season);
      return {
        ...p,
        history,
        wins,
        wr: Math.round((100 * wins) / history.length),
        rating: season ? rating : global,
        global,
        kills: sum("kills"),
        damage: sum("damage"),
        deaths: sum("deaths"),
        kd: sum("kills") / Math.max(1, sum("deaths")),
      };
    })
    .sort((a, b) => b.rating - a.rating);
  return list.map((p, i) => ({
    ...p,
    place: i + 1,
    local: 1 + list.slice(0, i).filter((r) => p.server === r.server).length,
  }));
}
export type Row = ReturnType<typeof leaderboard>[number];
export const transfers = people.slice(0, 18).map((p, i) => ({
  ...p,
  from: i % 4 === 0 ? null : (p.family + 3) % 9,
  date: 30 - i + ".10.2026",
}));
