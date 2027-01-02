/**
 * Each reading day's own details - a title, the key takeaway, and (owner
 * only) whether the day is included when the study is shared. For the
 * owner (study_days) or a member (member_days), see ./scope.ts.
 *
 *   GET                                   -> { days }
 *   PUT  { day, title, takeaway, shared, video?, videoTo? } -> { day, also? }
 *        video: owner only, a YouTube link; videoTo: the last day the same
 *        call covered (up to 30 days on) - it goes on each of those days.
 *        A new video tells members (their bell, and their phones).
 *   PATCH { day, read: boolean }          -> { day }   tick the day's reading done (or not)
 *        Owner: ticking it also tells members the day's notes are ready
 *        (once for each day) -> { day, told, devices }; see ./notices.ts
 *   PATCH { day, tell: true }             -> the same for a day already ticked (owner only)
 *   PATCH { day, star: boolean }          -> { day }   star the day as a favourite (or not)
 *
 * Nothing is ever lost: each change first copies the old row into the
 * versions table. The owner's GET also says which days are held back from
 * the shared study until next year (study_settings "hold").
 */
import { getDb, type D1Db } from "@/lib/analytics/store";
import { isDay, type StudyDay } from "@/lib/dashboard/notes";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getSettings } from "./members";
import { addNotesNotice, addVideoNotice, notesToldDays, pushToMembers, type NotesTold } from "./notices";
import { andMine, mine, mineArgs, pre, preQ, type ScopeOf } from "./scope";
import { parseYouTube } from "./youtube";

interface Row {
  day: string;
  title: string | null;
  takeaway: string | null;
  shared: number;
  updated_at: number;
  read_at: number | null;
  starred_at?: number | null;
  video?: string | null; // owner only
}

const toDay = (r: Row): StudyDay => ({
  day: r.day,
  title: r.title ?? "",
  takeaway: r.takeaway ?? "",
  shared: Boolean(r.shared),
  updatedAt: r.updated_at,
  readAt: r.read_at ?? null,
  starredAt: r.starred_at ?? null,
  video: r.video ?? null,
});

const nextDayOf = (d: string) => new Date(Date.parse(`${d}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

const unavailable = () => Response.json({ error: "Storage isn't available here." }, { status: 503 });

// The owner's finished a day: members' bell, and phones with notifications on.
async function tellNotes(db: D1Db, day: string): Promise<{ told: NotesTold; devices?: number }> {
  const told = await addNotesNotice(db, day);
  if (told !== "sent") return { told };
  const job = pushToMembers(db, process.env.VAPID_PRIVATE_JWK).catch((e) => console.error("notes push:", e));
  try {
    const { ctx } = await getCloudflareContext({ async: true });
    ctx.waitUntil(job);
  } catch {
    await job;
  }
  const devices = await db
    .prepare("SELECT COUNT(*) AS n FROM member_reminders r JOIN members m ON m.id = r.member_id AND m.disabled_at IS NULL")
    .first<{ n: number }>()
    .catch(() => null);
  return { told, devices: devices?.n ?? 0 };
}

export function daysApi(scopeOf: ScopeOf) {
  async function GET(req: Request) {
    const s = await scopeOf(req);
    if (s instanceof Response) return s;
    const db = await getDb();
    if (!db) return unavailable();
    try {
      const { results } = await db
        .prepare(`SELECT * FROM ${s.days} WHERE ${mine(s)} ORDER BY day`)
        .bind(...mineArgs(s))
        .all<Row>();
      const hold = s.member ? undefined : (await getSettings(db)).hold;
      // Owner: who may read his held days now (by name, for the day's note).
      const allow = hold?.allow ?? [];
      const holdReaders = allow.length
        ? (
            await db
              .prepare(`SELECT name FROM members WHERE id IN (${allow.map(() => "?").join(", ")}) ORDER BY name`)
              .bind(...allow)
              .all<{ name: string }>()
          ).results.map((r) => r.name.split(" ")[0])
        : [];
      return Response.json(
        {
          days: results.map(toDay),
          // told: the days members have been told are ready.
          ...(s.member ? {} : { hold, holdReaders, told: await notesToldDays(db).catch(() => []) }),
        },
        { headers: { "cache-control": "no-store" } },
      );
    } catch (e) {
      console.error("days GET:", e);
      return Response.json({ error: "Couldn't load the days." }, { status: 500 });
    }
  }

  async function PUT(req: Request) {
    const s = await scopeOf(req);
    if (s instanceof Response) return s;
    const db = await getDb();
    if (!db) return unavailable();
    const body = (await req.json().catch(() => ({}))) as Partial<StudyDay>;
    if (!isDay(body.day)) return Response.json({ error: "Which day?" }, { status: 400 });
    const title = String(body.title ?? "").trim().slice(0, 200);
    const takeaway = String(body.takeaway ?? "").trim().slice(0, 4000);
    const shared = body.shared === false ? 0 : 1;
    // The owner's session video: kept as it is unless sent.
    const setVideo = !s.member && "video" in body;
    const videoText = String(body.video ?? "").trim().slice(0, 300);
    if (setVideo && videoText && !parseYouTube(videoText)) {
      return Response.json({ error: "That doesn't look like a YouTube link - copy it from YouTube's Share button." }, { status: 400 });
    }
    const video = videoText || null;
    const vcol = s.member ? "" : ", video";
    const now = Date.now();
    // One call can cover several days: the same video on each, up to 30 on.
    const videoTo =
      setVideo && video && isDay((body as { videoTo?: unknown }).videoTo) ? String((body as { videoTo?: unknown }).videoTo) : null;
    const rangeDays: string[] = [];
    if (videoTo && videoTo > body.day) {
      for (let d = nextDayOf(body.day); d <= videoTo && rangeDays.length < 30; d = nextDayOf(d)) rangeDays.push(d);
    }
    try {
      const before = setVideo
        ? await db.prepare("SELECT video FROM study_days WHERE day = ?1").bind(body.day).first<{ video: string | null }>()
        : null;
      await db.batch([
        db
          .prepare(
            `INSERT INTO ${s.dayVersions} (${pre(s)}day, title, takeaway, shared${vcol}, saved_at) ` +
              `SELECT ${pre(s)}day, title, takeaway, shared${vcol}, ? FROM ${s.days} WHERE day = ?${andMine(s)}`,
          )
          .bind(now, body.day, ...mineArgs(s)),
        db
          .prepare(
            `INSERT INTO ${s.days} (${pre(s)}day, title, takeaway, shared, updated_at${setVideo ? ", video" : ""}) ` +
              `VALUES (${preQ(s)}?, ?, ?, ?, ?${setVideo ? ", ?" : ""}) ` +
              `ON CONFLICT(${s.member ? "member_id, day" : "day"}) DO UPDATE SET title = excluded.title, ` +
              `takeaway = excluded.takeaway, shared = excluded.shared, updated_at = excluded.updated_at${setVideo ? ", video = excluded.video" : ""}`,
          )
          .bind(...mineArgs(s), body.day, title, takeaway, shared, now, ...(setVideo ? [video] : [])),
      ]);
      // The rest of the call's days: just the video (their own titles kept).
      for (const d of rangeDays) {
        await db.batch([
          db
            .prepare(
              "INSERT INTO study_day_versions (day, title, takeaway, shared, video, saved_at) " +
                "SELECT day, title, takeaway, shared, video, ? FROM study_days WHERE day = ?",
            )
            .bind(now, d),
          db
            .prepare(
              "INSERT INTO study_days (day, title, takeaway, shared, updated_at, video) VALUES (?, '', '', 1, ?, ?) " +
                "ON CONFLICT(day) DO UPDATE SET video = excluded.video, updated_at = excluded.updated_at",
            )
            .bind(d, now, video),
        ]);
      }
      const row = await db
        .prepare(`SELECT * FROM ${s.days} WHERE day = ?${andMine(s)}`)
        .bind(body.day, ...mineArgs(s))
        .first<Row>();
      const also = rangeDays.length
        ? (
            await db
              .prepare(`SELECT * FROM study_days WHERE day IN (${rangeDays.map(() => "?").join(", ")})`)
              .bind(...rangeDays)
              .all<Row>()
          ).results.map(toDay)
        : [];
      // A new or different video on a shared day: tell members (bell now;
      // phones in the background) - not when the same video is saved again.
      const newVideo = parseYouTube(video)?.id !== parseYouTube(before?.video)?.id;
      const notified = Boolean(setVideo && video && shared && (newVideo || rangeDays.length));
      if (notified && video) {
        await addVideoNotice(db, { day: body.day, dayTo: rangeDays.length ? rangeDays[rangeDays.length - 1] : null, video }).catch(
          (e) => console.error("notice:", e),
        );
        const job = pushToMembers(db, process.env.VAPID_PRIVATE_JWK).catch((e) => console.error("video push:", e));
        try {
          const { ctx } = await getCloudflareContext({ async: true });
          ctx.waitUntil(job);
        } catch {
          await job;
        }
      }
      return Response.json({
        day: row ? toDay(row) : { day: body.day, title, takeaway, shared: Boolean(shared), updatedAt: now },
        ...(also.length ? { also } : {}),
        ...(notified ? { notified: true } : {}),
      });
    } catch (e) {
      console.error("days PUT:", e);
      return Response.json({ error: "Couldn't save that." }, { status: 500 });
    }
  }

  async function PATCH(req: Request) {
    const s = await scopeOf(req);
    if (s instanceof Response) return s;
    const db = await getDb();
    if (!db) return unavailable();
    const body = (await req.json().catch(() => ({}))) as { day?: unknown; read?: unknown; star?: unknown; tell?: unknown };
    if (body.tell === true && !s.member && isDay(body.day)) {
      try {
        return Response.json({ day: { day: body.day }, ...(await tellNotes(db, body.day)) });
      } catch (e) {
        console.error("tell notes:", e);
        return Response.json({ error: "Couldn't tell members - try again." }, { status: 500 });
      }
    }
    const field = typeof body.read === "boolean" ? "read_at" : typeof body.star === "boolean" ? "starred_at" : null;
    if (!isDay(body.day) || !field) {
      return Response.json({ error: "Which day?" }, { status: 400 });
    }
    const on = field === "read_at" ? body.read === true : body.star === true;
    const now = Date.now();
    try {
      await db
        .prepare(
          `INSERT INTO ${s.days} (${pre(s)}day, ${field}, updated_at) VALUES (${preQ(s)}?, ?, ?) ` +
            `ON CONFLICT(${s.member ? "member_id, day" : "day"}) DO UPDATE SET ${field} = excluded.${field}, updated_at = excluded.updated_at`,
        )
        .bind(...mineArgs(s), body.day, on ? now : null, now)
        .run();
      const row = await db
        .prepare(`SELECT * FROM ${s.days} WHERE day = ?${andMine(s)}`)
        .bind(body.day, ...mineArgs(s))
        .first<Row>();
      if (!row) return Response.json({ error: "Couldn't save that." }, { status: 500 });
      // The day is saved either way; if telling members fails, the button's still there.
      const told =
        !s.member && field === "read_at" && on
          ? await tellNotes(db, body.day).catch((e) => {
              console.error("tell notes:", e);
              return {};
            })
          : {};
      return Response.json({ day: toDay(row), ...told });
    } catch (e) {
      console.error("days PATCH:", e);
      return Response.json({ error: "Couldn't save that." }, { status: 500 });
    }
  }

  return { GET, PUT, PATCH };
}
