import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { database } from "../../../../lib/accounts";

const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");

export async function GET(request: Request) {
  const url = new URL(request.url);
  const fail = (reason: string) =>
    new Response(null, {
      status: 303,
      headers: { Location: "/account?discord=" + reason },
    });
  const {
    DISCORD_CLIENT_ID: clientId,
    DISCORD_CLIENT_SECRET: secret,
    DISCORD_REDIRECT_URI: redirect,
  } = process.env;
  if (!clientId || !secret || !redirect) return fail("setup");

  const jar = await cookies();
  const secure = new URL(redirect).protocol === "https:";
  const options = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
  };
  if (url.pathname === "/api/discord") {
    const state = randomBytes(32).toString("hex");
    jar.set("late_discord_state", state, { ...options, maxAge: 600 });
    const query = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirect,
      response_type: "code",
      scope: "identify",
      state,
    });
    return Response.redirect(
      "https://discord.com/oauth2/authorize?" + query,
      303,
    );
  }
  if (url.pathname !== "/api/discord/callback")
    return new Response(null, { status: 404 });

  const code = url.searchParams.get("code");
  const state = jar.get("late_discord_state")?.value;
  jar.delete("late_discord_state");
  if (!state || url.searchParams.get("state") !== state) return fail("failed");
  if (!code)
    return fail(
      url.searchParams.get("error") === "access_denied"
        ? "cancelled"
        : "failed",
    );

  try {
    const exchange = await fetch("https://discord.com/api/v10/oauth2/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: secret,
        code,
        grant_type: "authorization_code",
        redirect_uri: redirect,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!exchange.ok) return fail("failed");
    const { access_token: accessToken } = await exchange.json();
    if (typeof accessToken !== "string" || !accessToken) return fail("failed");
    const response = await fetch("https://discord.com/api/v10/users/@me", {
      headers: { Authorization: "Bearer " + accessToken },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return fail("failed");
    const profile = await response.json();
    if (
      typeof profile.id !== "string" ||
      !/^\d{17,20}$/.test(profile.id) ||
      typeof profile.username !== "string"
    )
      return fail("failed");

    const account = "discord:" + profile.id;
    const session = randomBytes(32).toString("hex");
    const db = database();
    try {
      db.exec("BEGIN IMMEDIATE");
      db.prepare("INSERT OR IGNORE INTO users VALUES(?, ?, ?)").run(
        account,
        "",
        Buffer.alloc(64),
      );
      db.prepare(
        "INSERT INTO discord_profiles VALUES(?, ?) ON CONFLICT(account) DO UPDATE SET name=excluded.name",
      ).run(account, profile.username);
      db.prepare("INSERT INTO sessions VALUES(?, ?, ?)").run(
        hash(session),
        account,
        Date.now(),
      );
      const previous = jar.get("late")?.value;
      if (previous)
        db.prepare("DELETE FROM sessions WHERE key=?").run(hash(previous));
      db.exec("COMMIT");
    } finally {
      db.close();
    }
    jar.set("late", session, options);
    return new Response(null, {
      status: 303,
      headers: { Location: "/account" },
    });
  } catch {
    return fail("failed");
  }
}
