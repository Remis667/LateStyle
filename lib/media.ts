export type Source = {
  platform: "youtube" | "twitch";
  channel: string;
  first: string;
  until: number;
  start: number;
};
export type Clip = { id: string; title: string; time: number };
export function expiration(start: number, term: string) {
  const d = new Date(start);
  if (term === "week") d.setUTCDate(d.getUTCDate() + 7);
  else {
    const day = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + (term === "month" ? 1 : 12));
    d.setUTCDate(
      Math.min(
        day,
        new Date(
          Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
        ).getUTCDate(),
      ),
    );
  }
  return d.getTime();
}
export function parseMedia(platform: string, raw: string, first: string) {
  try {
    const u = new URL(raw.trim());
    if (u.username || u.password || u.port) return;
    const host = u.hostname.replace(/^(www|m)\./, "");
    const [path, id, ...rest] = u.pathname
      .slice(1)
      .replace(/\/$/, "")
      .split("/");
    if (
      (rest.length &&
        !(
          path === "channel" &&
          rest.length === 1 &&
          ["videos", "shorts", "streams", "featured"].includes(rest[0])
        )) ||
      (path.startsWith("@") &&
        id &&
        !["videos", "shorts", "streams", "featured"].includes(id))
    )
      return;
    if (!["https:", "http:"].includes(u.protocol)) return;
    if (platform === "twitch") {
      if (host === "twitch.tv" && /^[a-z0-9_]{2,25}$/i.test(path) && !id)
        return { channel: path.toLowerCase(), first: "" };
      return;
    }
    if (platform !== "youtube" || host !== "youtube.com") return;
    const channel =
      path === "channel" && /^UC[\w-]{22}$/.test(id)
        ? id
        : decodeURIComponent(path);
    if (
      !/^UC[\w-]{22}$/.test(channel) &&
      !/^@[\p{L}\p{M}\p{N}_.-]{1,60}$/u.test(channel)
    )
      return;
    const v = new URL(first.trim());
    if (
      !["http:", "https:"].includes(v.protocol) ||
      v.username ||
      v.password ||
      v.port
    )
      return;
    const [route, key, ...more] = v.pathname
      .slice(1)
      .replace(/\/$/, "")
      .split("/");
    if (
      more.length ||
      (key && (v.hostname.endsWith("youtu.be") || route === "watch"))
    )
      return;
    const domain = v.hostname.replace(/^(www|m)\./, "");
    const video =
      domain === "youtu.be"
        ? route
        : domain === "youtube.com"
          ? route === "watch"
            ? v.searchParams.get("v")
            : ["shorts", "live", "embed"].includes(route)
              ? key
              : null
          : null;
    if (video && /^[\w-]{11}$/.test(video)) return { channel, first: video };
  } catch {}
}
