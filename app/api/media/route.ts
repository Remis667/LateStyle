import {
  expiration,
  parseMedia,
  type Source,
  type Clip,
} from "../../../lib/media";
const store = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token =
  process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const shared = !!(store && token);
const client = process.env.TWITCH_CLIENT_ID,
  secret = process.env.TWITCH_CLIENT_SECRET;
const key = process.env.YOUTUBE_API_KEY;
const params = (p: Record<string, string>) => new URLSearchParams(p).toString();
async function redis(...args: string[]) {
  const r = await fetch(store!, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  });
  const data = await r.json();
  if (!r.ok || data.error) throw Error();
  return data.result;
}
const root = "late:media:channels:1";
async function sources(): Promise<Source[]> {
  if (!shared) return [];
  await redis("ZREMRANGEBYSCORE", root, "-inf", String(Date.now()));
  return (await redis("ZREVRANGE", root, "0", "49")).map((s: string) =>
    JSON.parse(s),
  );
}
async function read(url: string, headers?: Record<string, string>) {
  const r = await fetch(url, {
    headers,
    next: { revalidate: 60 },
    signal: AbortSignal.timeout(5000),
    redirect: "error",
  });
  if (!r.ok) throw Error();
  return r;
}
async function yt(endpoint: string, p: Record<string, string>) {
  const r = await read(
    "https://www.googleapis.com/youtube/v3/" +
      endpoint +
      "?" +
      params({ ...p, key: key! }),
  );
  return (await r.json()).items;
}
async function channelID(channel: string) {
  if (!channel.startsWith("@")) return channel;
  if (key)
    return (await yt("channels", { part: "id", forHandle: channel }))[0]?.id;
  const html = await (
    await read(
      "https://www.youtube.com/@" + encodeURIComponent(channel.slice(1)),
    )
  ).text();
  return html.match(
    /(?:channel_id=|"externalId":"|itemprop="channelId" content=")(UC[\w-]{22})/,
  )?.[1];
}
async function uploads(s: Source): Promise<Clip[]> {
  const channel = s.channel;
  let videos: Clip[];
  if (key) {
    const list = await yt("playlistItems", {
      part: "contentDetails",
      playlistId: "UU" + channel.slice(2),
      maxResults: "15",
    });
    const ids = new Set<string>([
      s.first,
      ...list.map(
        (i: { contentDetails: { videoId: string } }) =>
          i.contentDetails.videoId,
      ),
    ]);
    const items = await yt("videos", {
      part: "snippet,status",
      id: [...ids].join(","),
    });
    videos = items
      .filter(
        (v: {
          snippet: { channelId: string };
          status: { embeddable: boolean; privacyStatus: string };
        }) =>
          v.snippet.channelId === channel &&
          v.status.embeddable &&
          v.status.privacyStatus === "public",
      )
      .map(
        (v: {
          id: string;
          snippet: { title: string; publishedAt: string };
        }) => ({
          id: v.id,
          title: v.snippet.title,
          time: Date.parse(v.snippet.publishedAt),
        }),
      );
  } else {
    const xml = await (
      await read(
        "https://www.youtube.com/feeds/videos.xml?channel_id=" + channel,
      )
    ).text();
    if (!xml.includes("<feed")) throw Error();
    videos = xml
      .split("<entry>")
      .slice(1)
      .flatMap((entry) => {
        const id = entry.match(/<yt:videoId>([\w-]{11})</)?.[1];
        const title = entry
          .match(/<title>(.*?)<\/title>/s)?.[1]
          ?.replaceAll("&amp;", "&")
          .replaceAll("&quot;", '"');
        return id
          ? [
              {
                id,
                title: title || "YouTube",
                time: Date.parse(entry.match(/<published>(.*?)</)?.[1] || ""),
              },
            ]
          : [];
      });
  }
  return videos
    .filter((v) => v.id === s.first || v.time >= s.start)
    .map((v) => (v.id === s.first ? { ...v, time: s.start } : v));
}
let auth: { access_token: string; expires: number } | undefined;
async function streams(names: string[]): Promise<Clip[]> {
  if (!names.length) return [];
  if (!client || !secret) throw Error();
  if (!auth || auth.expires < Date.now()) {
    const res = await fetch("https://id.twitch.tv/oauth2/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id: client,
        client_secret: secret,
        grant_type: "client_credentials",
      }),
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) throw Error();
    const a = await res.json();
    auth = {
      access_token: a.access_token,
      expires: Date.now() + (a.expires_in - 120) * 1000,
    };
  }
  const q = new URLSearchParams({ first: "100" });
  names.forEach((n) => q.append("user_login", n));
  const res = await read("https://api.twitch.tv/helix/streams?" + q, {
    "Client-ID": client!,
    Authorization: "Bearer " + auth.access_token,
  });
  return (await res.json()).data.map(
    (v: { user_login: string; title: string; started_at: string }) => ({
      id: "twitch:" + v.user_login,
      title: v.title || v.user_login,
      time: Date.parse(v.started_at),
    }),
  );
}
async function feed(list: Source[]) {
  const results = await Promise.allSettled([
    streams(list.filter((s) => s.platform === "twitch").map((s) => s.channel)),
    ...list.filter((s) => s.platform === "youtube").map(uploads),
  ]);
  const clips = results
    .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .sort((a, b) => b.time - a.time);
  return {
    clips,
    partial: results.some((r) => r.status === "rejected"),
    shared,
    twitch: !!(client && secret),
  };
}
const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });
export async function GET() {
  try {
    return Response.json(await feed(await sources()), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return fail("storage", 503);
  }
}
export async function POST(req: Request) {
  if (
    (req.headers.get("origin") !== new URL(req.url).origin &&
      req.headers.get("origin") !== "https://" + req.headers.get("host") &&
      !(
        req.headers.get("host")?.startsWith("127.0.0.1:") &&
        req.headers.get("origin") === "http://" + req.headers.get("host")
      )) ||
    req.headers.get("content-type") !== "application/json"
  )
    return fail("origin", 403);
  const body = await req.json().catch(() => null);
  if (!body) return fail("invalid");
  if (body.preview && !shared && Array.isArray(body.preview)) {
    const list = body.preview
      .slice(0, 8)
      .filter(
        (s: Source) =>
          s &&
          typeof s.channel === "string" &&
          s.until > Date.now() &&
          ((s.platform === "twitch" && /^[a-z0-9_]{2,25}$/.test(s.channel)) ||
            (s.platform === "youtube" &&
              /^UC[\w-]{22}$/.test(s.channel) &&
              /^[\w-]{11}$/.test(s.first))),
      );
    return Response.json(await feed(list));
  }
  const { platform, term, channel, first } = body;
  const parsed = parseMedia(platform, channel, first);
  if (!parsed || !["week", "month", "year"].includes(term))
    return fail("invalid");
  const start = Date.now();
  const s: Source = {
    platform,
    ...parsed,
    start,
    until: expiration(start, term),
  };
  try {
    if (platform === "youtube") {
      s.channel = await channelID(parsed.channel);
      if (!/^UC[\w-]{22}$/.test(s.channel)) return fail("channel");
      if (!(await uploads(s)).some((v) => v.id === s.first))
        return fail("video");
    } else {
      if (!client || !secret) return fail("twitch", 503);
      await streams([s.channel]);
      const res = await read(
        "https://api.twitch.tv/helix/users?login=" + s.channel,
        { "Client-ID": client, Authorization: "Bearer " + auth!.access_token },
      );
      if (!(await res.json()).data.length) return fail("channel");
    }
  } catch {
    return fail("provider", 502);
  }
  if (shared) {
    try {
      const script =
        "local rows=redis.call('ZRANGE',KEYS[1],0,-1); if #rows>=50 then return 0 end; for _,v in ipairs(rows) do local s=cjson.decode(v); if s.channel==ARGV[1] and s.platform==ARGV[2] then return 0 end end; return redis.call('ZADD',KEYS[1],ARGV[3],ARGV[4])";
      await redis("ZREMRANGEBYSCORE", root, "-inf", String(start));
      if (
        !(await redis(
          "EVAL",
          script,
          "1",
          root,
          s.channel,
          platform,
          String(s.until),
          JSON.stringify(s),
        ))
      )
        return fail("duplicate", 409);
    } catch {
      return fail("storage", 503);
    }
  }
  return Response.json({ source: s, shared });
}
