// "Something new" for members' bell: a row for each session video Daniel
// posts (one call can cover several days) or note he writes to everyone,
// and a phone alert to everyone who turned on notifications for The Study.
// The push carries no message - the service worker asks
// /api/study/notices?latest=2 what's new.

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
