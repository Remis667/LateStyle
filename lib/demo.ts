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
  const season = 1;
  const statSeed = id < 36 ? 12 : 11;
  const i = id % 36;
  const a = i % 9,
    b = (a + 3) % 9;
  const lineup = people
    .filter((p) => [a, b].includes(p.family))
    .map((p) => ({
      ...p,
      kills: 1 + ((p.id * 7 + i * 5 + statSeed) % 13),
      deaths: 1 + ((p.id * 3 + id * 7) % 9),
      damage: 240 + ((p.id * 233 + id * 71) % 1150),
    }));
  const win = (i + statSeed) % 7 < 4;
  const score = win ? [10, 3 + (i % 7)] : [2 + (i % 8), 10];
  return {
    id,
    season,
    a,
    b,
    server: servers[a % 3],
    score,
    winner: win ? a : b,
    map: i % maps.length,
    date:
      (17 - Math.floor(i / 3)).toString().padStart(2, "0") +
      "." +
      statSeed +
      ".2026",
    lineup,
  };
});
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
        (m) => m.season === season && (m.a === p.family || m.b === p.family),
      );
      const stats = history.flatMap((m) =>
        m.lineup.filter((r) => (player ? r.id === p.id : r.family === p.id)),
      );
      const sum = (field: "kills" | "damage" | "deaths") =>
        stats.reduce((s, r) => s + r[field], 0);
      const wins = history.filter((m) => m.winner === p.family).length;
      const rank = p.id % source.length;
      const rating = player
        ? ([2984, 2871, 2796, 2732, 2695][rank] ?? 2650 - rank * 37)
        : [4862, 4710, 4558, 4394, 4267, 4199, 4111, 4030, 3891][rank];
      return {
        ...p,
        history,
        wins,
        wr: Math.round((100 * wins) / history.length),
        rating,
        global: 4980 - p.id * 61,
        lcr: [2.84, 2.71, 2.56, 2.48, 2.39][rank] ?? 2.32 - rank * 0.04,
        kills: sum("kills"),
        damage: sum("damage"),
        deaths: sum("deaths"),
        kd: sum("kills") / sum("deaths"),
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
