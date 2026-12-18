import { database } from "../../../lib/accounts";
import { scrypt, randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
const derive = promisify(scrypt);
const token = () => randomBytes(32).toString("hex");
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
async function sessionKey() {
  return hash((await cookies()).get("late")?.value || "");
}
export async function GET() {
  const key = await sessionKey();
  const db = database();
  try {
    return Response.json(
      db
        .prepare(
          "SELECT COALESCE('Discord · ' || discord_profiles.name, sessions.email) AS email, created FROM sessions LEFT JOIN discord_profiles ON account=sessions.email WHERE key=?",
        )
        .get(key) ?? {},
      { headers: { "Cache-Control": "no-store" } },
    );
  } finally {
    db.close();
  }
}
export async function POST(request: Request) {
  if (
    request.headers.get("origin") !== new URL(request.url).origin &&
    request.headers.get("origin") !== "http://" + request.headers.get("host")
  )
    return new Response(null, { status: 403 });
  if (request.headers.get("content-type") !== "application/json")
    return new Response(null, { status: 415 });
  const { action, email, password } =
    (await request.json().catch(() => null)) ?? {};
  const jar = await cookies();
  const key = await sessionKey();
  const db = database();
  try {
    if (action === "logout") {
      db.prepare("DELETE FROM sessions WHERE key=?").run(key);
      jar.delete("late");
      return Response.json({});
    }
    if (
      !["login", "register"].includes(action) ||
      typeof email !== "string" ||
      email.length > 254 ||
      !/^\S+@\S+\.\S+$/.test(email) ||
      typeof password !== "string" ||
      password.length < 10 ||
      password.length > 128
    )
      return new Response(null, { status: 400 });
    const address = email.toLowerCase();
    const now = Date.now();
    db.prepare("DELETE FROM attempts WHERE reset<=?").run(now);
    const attempts = db
      .prepare(
        "INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count",
      )
      .get(hash(address), now + 900000);
    if (Number(attempts?.count) > 10)
      return new Response(null, { status: 429 });
    const user = db.prepare("SELECT * FROM users WHERE email=?").get(address);
    const salt = String(user?.salt ?? token());
    const digest = (await derive(password, salt, 64)) as Buffer;
    if (action === "register") {
      if (
        !db
          .prepare("INSERT OR IGNORE INTO users VALUES(?,?,?)")
          .run(address, salt, digest).changes
      )
        return new Response(null, { status: 409 });
    } else if (!user || !timingSafeEqual(user.digest as Uint8Array, digest))
      return new Response(null, { status: 401 });
    const secret = token();
    db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
      hash(secret),
      address,
      now,
    );
    db.prepare("DELETE FROM attempts WHERE key=?").run(hash(address));
    db.prepare("DELETE FROM sessions WHERE key=?").run(key);
    jar.set("late", secret, {
      httpOnly: true,
      sameSite: "lax",
      secure: new URL(request.url).protocol === "https:",
      path: "/",
    });
    return Response.json({ email: address, created: now });
  } finally {
    db.close();
  }
}
