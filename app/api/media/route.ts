import { createHash, timingSafeEqual } from "node:crypto";
import {
  expiration,
  parseMedia,
  type Source,
  type Clip,
} from "../../../lib/media";
import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
const shared = !!process.env.BLOB_READ_WRITE_TOKEN;
type Row = Source & { clips: Clip[]; next: number };
type State = {
  rows: Row[];
  blocked: string[];
  limits: Record<string, number[]>;
};
const file =
  "media/" + (process.env.VERCEL_ENV || "local") + "/channels-v1.json";
async function loadState() {
  if (!shared) throw Error();
  const obj = await get(file, { access: "private", useCache: false });
  const data: State = obj
    ? await new Response(obj.stream).json()
    : { rows: [], blocked: [], limits: {} };
  const now = Date.now();
  data.rows = data.rows.filter((s) => s.until > now);
  for (const [ip, times] of Object.entries(data.limits)) {
    data.limits[ip] = times.filter((t) => t > now - 600000);
    if (!data.limits[ip].length) delete data.limits[ip];
  }
  return { data, etag: obj?.blob.etag };
}
async function change<T>(apply: (d: State) => T) {
  for (let i = 0; i < 5; i++) {
    const { data, etag } = await loadState();
    const result = apply(data);
    if (result === false) return result;
    try {
      await put(file, JSON.stringify(data), {
        access: "private",
        contentType: "application/json",
        addRandomSuffix: false,
        allowOverwrite: !!etag,
        ifMatch: etag,
      });
      return result;
    } catch (e) {
      if (etag && !(e instanceof BlobPreconditionFailedError)) throw e;
    }
  }
  throw Error();
}
const client = process.env.TWITCH_CLIENT_ID,
  secret = process.env.TWITCH_CLIENT_SECRET;
const key = process.env.YOUTUBE_API_KEY;
const params = (p: Record<string, string>) => new URLSearchParams(p).toString();
async function read(url: string, headers?: Record<string, string>) {
  const r = await fetch(url, {
    headers,
    cache: "no-store",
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
async function uploads(s: Source, firstOnly = false): Promise<Clip[]> {
  const channel = s.channel;
  let videos: Clip[];
  if (key) {
    const list = firstOnly
      ? []
      : await yt("playlistItems", {
          part: "contentDetails",
          playlistId: "UU" + channel.slice(2),
          maxResults: "49",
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
async function twitchAuth() {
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
  return { "Client-ID": client, Authorization: "Bearer " + auth.access_token };
}
async function streams(names: string[]): Promise<Clip[]> {
  if (!names.length) return [];
  const headers = await twitchAuth();
  const q = new URLSearchParams({ first: "100" });
  names.forEach((n) => q.append("user_login", n));
  const res = await read(
    "https://api.twitch.tv/helix/streams?" + q,
    headers,
  ).catch((e) => {
    auth = undefined;
    throw e;
  });
  return (await res.json()).data.map(
    (v: { user_login: string; title: string; started_at: string }) => ({
      id: "twitch:" + v.user_login,
      title: v.title || v.user_login,
      time: Date.parse(v.started_at),
    }),
  );
}

let live: { names: string; until: number; clips: Promise<Clip[]> } | undefined;
function current(names: string[]) {
  const id = JSON.stringify(names);
  if (!live || live.names !== id || live.until < Date.now()) {
    const batches = [];
    for (let i = 0; i < names.length; i += 100)
      batches.push(streams(names.slice(i, i + 100)));
    live = {
      names: id,
      until: Date.now() + 20000,
      clips: Promise.all(batches).then((values) => values.flat()),
    };
  }
  return live.clips;
}
async function sharedFeed() {
  let { data } = await loadState();
  let partial = false;
  const due = data.rows
    .filter((s) => s.platform === "youtube" && s.next <= Date.now())
    .sort((a, b) => a.next - b.next)
    .slice(0, 8);
  if (due.length) {
    const updates = await Promise.all(
      due.map(async (s) => {
        try {
          return { s, latest: await uploads(s) };
        } catch {
          partial = true;
          return { s, latest: null };
        }
      }),
    );
    data = await change((d) => {
      for (const { s, latest } of updates) {
        const row = d.rows.find(
          (r) =>
            r.channel === s.channel && r.start === s.start && r.next === s.next,
        );
        if (!row) continue;
        row.next = Date.now() + (latest ? (key ? 900000 : 120000) : 60000);
        if (!latest) continue;
        const map = new Map(row.clips.map((v) => [v.id, v]));
        if (key && !latest.some((v) => v.id === s.first)) map.delete(s.first);
        for (const v of latest) map.set(v.id, v);
        row.clips = [...map.values()];
      }
      return d;
    });
  }
  const list = data.rows.filter((s) => s.until > Date.now());
  const names = list
    .filter((s) => s.platform === "twitch")
    .map((s) => s.channel)
    .sort();
  const active = await current(names).catch(() => {
    partial = true;
    return [];
  });
  const hidden = new Set(data.blocked);
  const visible = new Map<string, Clip>();
  for (const v of [...active, ...list.flatMap((s) => s.clips)])
    if (!hidden.has(v.id)) visible.set(v.id, v);
  const clips = [...visible.values()].sort(
    (a, b) =>
      Number(b.id.startsWith("twitch:")) - Number(a.id.startsWith("twitch:")) ||
      b.time - a.time,
  );
  return {
    clips,
    expires: list.length ? Math.min(...list.map((s) => s.until)) : 0,
    partial,
    shared,
    twitch: !!(client && secret),
  };
}
const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });
export async function GET() {
  try {
    const result = await sharedFeed();
    return Response.json(
      {
        ...result,
        validFor: result.expires
          ? Math.min(2147483647, Math.max(1, result.expires - Date.now()))
          : 0,
      },
      {
        headers: {
          "Cache-Control": "no-store",
          "Vercel-CDN-Cache-Control": "no-store",
        },
      },
    );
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
  if (!shared) return fail("storage", 503);
  if (
    typeof body.channel !== "string" ||
    body.channel.length > 512 ||
    (body.platform === "youtube" &&
      (typeof body.first !== "string" || body.first.length > 512))
  )
    return fail("invalid");
  const { platform, term, channel, first } = body;
  const parsed = parseMedia(platform, channel, first);
  if (!parsed || !["week", "month", "year"].includes(term))
    return fail("invalid");
  const ip =
    req.headers.get("x-vercel-forwarded-for") ||
    req.headers.get("x-forwarded-for") ||
    "local";

  const bucket = createHash("sha256").update(ip.split(",")[0]).digest("hex");
  try {
    const allowed = await change((d) => {
      const times = (d.limits[bucket] ??= []);
      if (times.length >= 8) return false;
      times.push(Date.now());
      return true;
    });
    if (!allowed) return fail("limit", 429);
  } catch {
    return fail("storage", 503);
  }
  let initial: Clip[] = [];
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
      initial = await uploads(s, true);
      if (!initial.some((v) => v.id === s.first)) return fail("video");
    } else {
      if (!client || !secret) return fail("twitch", 503);
      const headers = await twitchAuth();
      const res = await read(
        "https://api.twitch.tv/helix/users?login=" + s.channel,
        headers,
      );
      if (!(await res.json()).data.length) return fail("channel");
    }
  } catch {
    return fail("provider", 502);
  }

  try {
    const result = await change((d) => {
      if (
        d.blocked.includes(platform + ":" + s.channel) ||
        d.blocked.includes(s.first)
      )
        return -1;
      if (
        d.rows.some((r) => r.platform === platform && r.channel === s.channel)
      )
        return 0;
      d.rows.push({ ...s, clips: initial, next: start + 120000 });
      return 1;
    });
    if (result === -1) return fail("blocked", 403);
    if (!result) return fail("duplicate", 409);
    return Response.json({ source: s, shared: true }, { status: 201 });
  } catch {
    return fail("storage", 503);
  }
}

// Server-only moderation. DELETE with Bearer MEDIA_ADMIN_TOKEN and
// {video: "videoId"} or {platform: "youtube"|"twitch", channel: canonicalId}.
export async function DELETE(req: Request) {
  const admin = process.env.MEDIA_ADMIN_TOKEN;
  const header = Buffer.from(req.headers.get("authorization") || "");
  const expected = Buffer.from("Bearer " + admin);
  if (
    !admin ||
    header.length !== expected.length ||
    !timingSafeEqual(header, expected)
  )
    return fail("forbidden", 403);
  if (!shared) return fail("storage", 503);
  const { video, platform, channel, block } =
    (await req.json().catch(() => null)) || {};
  try {
    if (typeof video === "string" && /^[\w-]{11}$/.test(video)) {
      await change((d) => {
        if (!d.blocked.includes(video)) d.blocked.push(video);
      });
    } else if (
      typeof channel === "string" &&
      ((platform === "youtube" && /^UC[\w-]{22}$/.test(channel)) ||
        (platform === "twitch" && /^[a-z0-9_]{2,25}$/.test(channel)))
    ) {
      await change((d) => {
        // Remove the channel and prevent re-registration.
        d.rows = d.rows.filter(
          (r) => r.platform !== platform || r.channel !== channel,
        );
        const id = platform + ":" + channel;
        if (block !== false && !d.blocked.includes(id)) d.blocked.push(id);
      });
    } else return fail("invalid");
    return Response.json({ removed: true });
  } catch {
    return fail("storage", 503);
  }
}
