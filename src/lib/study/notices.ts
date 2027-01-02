// "Something new" for members' bell: a row for each session video Daniel
// posts (one call can cover several days) or note he writes to everyone,
// and a phone alert to everyone who turned on notifications for The Study.
// The push carries no message - the service worker asks
// /api/study/notices?latest=2 what's new.

import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { D1Db } from "@/lib/analytics/store";
import { chapterLabel } from "@/lib/dashboard/notes";
import { inHold } from "./hold";
import { getSettings } from "./members";
import { sendPush } from "./push";

// Notes from Daniel posted with a change to the site itself. In the bell only
// - no phone alerts (those go from "Tell members" on the Members page). Take
// one out of this list and it's gone from everyone's bell.
export const SITE_NOTES: { id: string; text: string; at: number }[] = [
  {
    id: "site-2027-new-year",
    at: Date.parse("2027-01-01T06:43:00+02:00"),
    text:
      "Happy New Year! May God be revealed to us all, and may we be conformed to His character daily as we read His Word.\n\n" +
      "A reminder as you go: read our notes in your journal, and watch the YouTube videos linked on the days that have them.\n\n" +
      "Something new: your journal now works with no internet. Open The Study once while you're online and leave it open for " +
      "about 30 seconds (from your Home Screen icon, if you use one). After that you can read and write your notes anywhere. " +
      "What you write offline saves to your account the next time you open The Study with internet.",
  },
];

interface D1Like {
  prepare(sql: string): {
    bind(...args: unknown[]): { run(): Promise<unknown> };
    all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  };
}

export async function addVideoNotice(db: D1Like, n: { day: string; dayTo: string | null; video: string }): Promise<void> {
  await db
    .prepare("INSERT INTO study_notices (id, kind, day, day_to, video, created_at) VALUES (?1, 'video', ?2, ?3, ?4, ?5)")
    .bind(crypto.randomUUID(), n.day, n.dayTo, n.video, Date.now())
    .run();
}

/** A note from Daniel to everyone, e.g. "no video this week". */
export async function addMessageNotice(db: D1Like, message: string, day: string): Promise<void> {
  await db
    .prepare("INSERT INTO study_notices (id, kind, day, message, created_at) VALUES (?1, 'message', ?2, ?3, ?4)")
    .bind(crypto.randomUUID(), day, message, Date.now())
    .run();
}

// "Daniel's notes are ready" goes out once for each reading day, a year
// apart at least - ticking, unticking and ticking again doesn't repeat it.
const NOTES_AGAIN = 300 * 86_400_000;

export type NotesTold =
  | "sent"
  | "already" // told about this day before
  | "none" // nothing written there that members can read
  | "private" // the day is kept out of the shared study
  | "held" // kept until each member's own reading gets there
  | "closed"; // his study isn't open to members

/** Days whose notes members have been told about, this time round. */
export async function notesToldDays(db: D1Db): Promise<{ day: string; at: number }[]> {
  const { results } = await db
    .prepare("SELECT day, MAX(created_at) AS at FROM study_notices WHERE kind = 'notes' AND created_at > ?1 GROUP BY day")
    .bind(Date.now() - NOTES_AGAIN)
    .all<{ day: string; at: number }>();
  return results;
}

/** Daniel has finished a day: a notice for members (the phone alert is the caller's to send). */
export async function addNotesNotice(db: D1Db, day: string): Promise<NotesTold> {
  const settings = await getSettings(db);
  if (settings.reading === "off") return "closed";
  if (inHold(day, settings.hold)) return "held";
  const info = await db.prepare("SELECT shared FROM study_days WHERE day = ?1").bind(day).first<{ shared: number }>();
  if (info && !info.shared) return "private";
  const { results: chapters } = await db
    .prepare(
      "SELECT book, chapter FROM study_notes WHERE day = ?1 AND deleted_at IS NULL AND private = 0 GROUP BY book, chapter ORDER BY book, chapter",
    )
    .bind(day)
    .all<{ book: number | null; chapter: number | null }>();
  if (!chapters.length) return "none";
  // "Genesis 4, 5, 6"
  const byBook = new Map<number, number[]>();
  for (const c of chapters) if (c.book && c.chapter) byBook.set(c.book, [...(byBook.get(c.book) ?? []), c.chapter]);
  const names = [...byBook].map(([book, list]) => [chapterLabel({ book, chapter: list[0], verse: null, verseEnd: null }), ...list.slice(1)].join(", "));
  // The check and the save in one step, so two taps can't send it twice.
  const made = (await db
    .prepare(
      "INSERT INTO study_notices (id, kind, day, message, created_at) SELECT ?1, 'notes', ?2, ?3, ?4 " +
        "WHERE NOT EXISTS (SELECT 1 FROM study_notices WHERE kind = 'notes' AND day = ?2 AND created_at > ?5)",
    )
    .bind(crypto.randomUUID(), day, names.slice(0, 4).join("; "), Date.now(), Date.now() - NOTES_AGAIN)
    .run()) as { meta?: { changes?: number } };
  return made.meta?.changes === 0 ? "already" : "sent";
}

/** The weekly reflection is up: one notice for each (its id sits in `video`). False if members were told already. */
export async function addWeeklyNotice(db: D1Db, id: string, day: string): Promise<boolean> {
  const made = (await db
    .prepare(
      "INSERT INTO study_notices (id, kind, day, video, created_at) SELECT ?1, 'weekly', ?2, ?3, ?4 " +
        "WHERE EXISTS (SELECT 1 FROM weekly_reflections WHERE id = ?3 AND deleted_at IS NULL) " +
        "AND NOT EXISTS (SELECT 1 FROM study_notices WHERE kind = 'weekly' AND video = ?3)",
    )
    .bind(crypto.randomUUID(), day, id, Date.now())
    .run()) as { meta?: { changes?: number } };
  return made.meta?.changes !== 0;
}

/** The commentary book is out, or a new chapter of it: one notice for each ("book", or the chapter's day, in `video`). */
export async function addBookNotice(db: D1Db, which: string, title: string, day: string): Promise<boolean> {
  const made = (await db
    .prepare(
      "INSERT INTO study_notices (id, kind, day, video, message, created_at) SELECT ?1, 'book', ?2, ?3, ?4, ?5 " +
        "WHERE NOT EXISTS (SELECT 1 FROM study_notices WHERE kind = 'book' AND video = ?3)",
    )
    .bind(crypto.randomUUID(), day, which, title, Date.now())
    .run()) as { meta?: { changes?: number } };
  return made.meta?.changes !== 0;
}

/** Sends the phone alerts without keeping the page waiting; says how many devices have them on. */
export async function alertPhones(db: D1Db): Promise<number> {
  const job = pushToMembers(db, process.env.VAPID_PRIVATE_JWK).catch((e) => console.error("notice push:", e));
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
  return devices?.n ?? 0;
}

/** Tells every device with notifications on (members not paused). */
export async function pushToMembers(db: D1Like, privateJwk: string | undefined): Promise<number> {
  if (!privateJwk) return 0;
  const { results } = await db
    .prepare(
      "SELECT r.endpoint FROM member_reminders r JOIN members m ON m.id = r.member_id AND m.disabled_at IS NULL",
    )
    .all<{ endpoint: string }>();
  let sent = 0;
  for (const r of results) {
    const status = await sendPush(r.endpoint, privateJwk).catch(() => 0);
    if (status >= 200 && status < 300) sent++;
    else if (status === 404 || status === 410) await db.prepare("DELETE FROM member_reminders WHERE endpoint = ?1").bind(r.endpoint).run();
  }
  return sent;
}
