import Platform from "../platform";
import { notFound } from "next/navigation";
import { matchList, people, families, seasons } from "../../lib/demo";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<{ season?: string }>;
}) {
  const { path = [] } = await params;
  const [section = "home", id] = path;
  const counts: Record<string, number> = {
    players: people.length,
    families: families.length,
    matches: matchList.length,
  };
  if (
    ![
      "home",
      "players",
      "families",
      "transfers",
      "matches",
      "maps",
      "faq",
      "account",
    ].includes(section) ||
    path.length > 2 ||
    (id &&
      (!counts[section] || !/^\d+$/.test(id) || Number(id) >= counts[section]))
  )
    notFound();
  const requested = Number((await searchParams).season);
  const season = seasons.find((n) => n === requested) ?? seasons[0];
  return (
    <Platform
      key={path.join("/") + season}
      section={section}
      id={id ? Number(id) : undefined}
      season={season}
    />
  );
}
