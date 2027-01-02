/**
 * The commentary book's written chapters, one for each reading day - Daniel's
 * notes and his call with Reggie woven together. Days without one are shown
 * from his notes as they stand (src/components/study/commentary-book.tsx).
 * Members read the approved ones (/api/study/read?book=1). Owner only (admin
 * session; also in the middleware).
 *
 *   GET                                         -> { chapters }
 *   PUT { day, title?, body?, checks?, approved?, woven? } -> { chapter }
 *       woven: freshly written from the notes - notes changed after this show as new
 *
 *   POST { tell: "book" | day }                 -> { told, devices }  members' bell and phones, once for each
 *
 * Nothing is lost: each change first copies the old chapter into
 * commentary_versions. The chapters live only in the database, never in the code.
 */
import { getDb, type D1Db } from "@/lib/analytics/store";
import { isSignedIn } from "@/lib/admin-auth";
import { isDay } from "@/lib/dashboard/notes";
import { addBookNotice, alertPhones } from "@/lib/study/notices";
import { localNow } from "@/lib/study/push";
import { ownerYear, storedDay } from "@/lib/study/year";

export const dynamic = "force-dynamic";

const noStore = { "cache-control": "no-store" };

interface Row {
  day: string;
  title: string;
  body: string;
  checks: string;
  approved_at: number | null;
  woven_at: number;
  updated_at: number;
}
const toChapter = (r: Row) => ({
  day: r.day,
  title: r.title,
  body: r.body,
  checks: r.checks,
  approvedAt: r.approved_at,
  wovenAt: r.woven_at,
  updatedAt: r.updated_at,
});

// Made the first time it's needed (also in db/schema.sql).
async function tables(db: D1Db) {
  const cols = "title TEXT NOT NULL, body TEXT NOT NULL, checks TEXT NOT NULL DEFAULT '', approved_at INTEGER, woven_at INTEGER NOT NULL, updated_at INTEGER NOT NULL";
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS commentary_chapters (day TEXT PRIMARY KEY, ${cols})`),
    db.prepare(`CREATE TABLE IF NOT EXISTS commentary_versions (day TEXT NOT NULL, ${cols}, saved_at INTEGER NOT NULL)`),
  ]);
}

async function open(): Promise<D1Db | Response> {
  const db = await getDb();
  if (!db) return Response.json({ error: "Not available right now." }, { status: 503 });
  await tables(db);
  return db;
}

async function get() {
  try {
    const db = await open();
    if (db instanceof Response) return db;
    const { results } = await db.prepare("SELECT * FROM commentary_chapters ORDER BY day").all<Row>();
    return Response.json({ chapters: results.map(toChapter) }, { headers: noStore });
  } catch (e) {
    console.error("commentary GET:", e);
    return Response.json({ error: "Couldn't open the book." }, { status: 500 });
  }
}

async function put(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Partial<Record<"day" | "title" | "body" | "checks" | "approved" | "woven", unknown>>;
  if (!isDay(b.day)) return Response.json({ error: "Which day?" }, { status: 400 });
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r\n?/g, "\n").trim().slice(0, max) : undefined);
  const title = text(b.title, 200);
  const body = text(b.body, 100_000);
  const checks = text(b.checks, 20_000);
  try {
    const db = await open();
    if (db instanceof Response) return db;
    const was = await db.prepare("SELECT * FROM commentary_chapters WHERE day = ?1").bind(b.day).first<Row>();
    const now = Date.now();
    const next: Row = {
      day: b.day,
      title: title ?? was?.title ?? "",
      body: body ?? was?.body ?? "",
      checks: checks ?? was?.checks ?? "",
      approved_at: b.approved === true ? now : b.approved === false ? null : (was?.approved_at ?? null),
      woven_at: b.woven === true || !was ? now : was.woven_at,
      updated_at: now,
    };
    if (!next.body) return Response.json({ error: "There's nothing in this chapter yet." }, { status: 400 });
    await db.batch([
      db
        .prepare(
          "INSERT INTO commentary_versions (day, title, body, checks, approved_at, woven_at, updated_at, saved_at) " +
            "SELECT day, title, body, checks, approved_at, woven_at, updated_at, ?2 FROM commentary_chapters WHERE day = ?1",
        )
        .bind(b.day, now),
      db
        .prepare(
          "INSERT INTO commentary_chapters (day, title, body, checks, approved_at, woven_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) " +
            "ON CONFLICT(day) DO UPDATE SET title = excluded.title, body = excluded.body, checks = excluded.checks, " +
            "approved_at = excluded.approved_at, woven_at = excluded.woven_at, updated_at = excluded.updated_at",
        )
        .bind(next.day, next.title, next.body, next.checks, next.approved_at, next.woven_at, next.updated_at),
    ]);
    return Response.json({ chapter: toChapter(next) }, { headers: noStore });
  } catch (e) {
    console.error("commentary PUT:", e);
    return Response.json({ error: "Couldn't save that." }, { status: 500 });
  }
}

async function post(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { tell?: unknown };
  const which = b.tell === "book" ? "book" : isDay(b.tell) ? storedDay(b.tell) : null;
  if (!which) return Response.json({ error: "Tell them about what?" }, { status: 400 });
  try {
    const db = await open();
    if (db instanceof Response) return db;
    const c = await db
      .prepare("SELECT title FROM commentary_chapters WHERE approved_at IS NOT NULL AND (?1 = 'book' OR day = ?1) LIMIT 1")
      .bind(which)
      .first<{ title: string }>();
    if (!c) return Response.json({ error: "Approve it first, so members can read it." }, { status: 400 });
    const told = await addBookNotice(db, which, c.title, localNow("Africa/Johannesburg").day);
    return Response.json({ told, devices: told ? await alertPhones(db) : 0 }, { headers: noStore });
  } catch (e) {
    console.error("commentary POST:", e);
    return Response.json({ error: "Couldn't tell them." }, { status: 500 });
  }
}

// The login is checked first: ownerYear hands on a request without its cookies.
const mine = (handler: (req: Request) => Promise<Response>) => async (req: Request) =>
  (await isSignedIn(req.headers.get("cookie"))) ? ownerYear(handler)(req) : Response.json({ error: "Please log in to the dashboard." }, { status: 401 });

export const GET = mine(get);
export const PUT = mine(put);
export const POST = mine(post);
