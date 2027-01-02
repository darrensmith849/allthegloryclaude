/**
 * Members' bell: what's new in The Study - each session video Daniel posts,
 * and notes he writes to everyone (the Members page on the dashboard).
 *
 *   GET            -> { notices, unseen }   the latest (90 days), newest first
 *                                           ("Daniel's notes are ready" comes as a
 *                                           message with a title and a link)
 *   GET ?latest=2  -> { notice, recent, next } for the phone's service worker: a
 *                                           video or note posted in the last
 *                                           12 hours, and the day the member
 *                                           is up to
 *   GET ?latest=1  -> the same, videos only (service workers from before
 *                     notes, which would call a note a new video)
 *   POST { seen: true } -> { ok }           the bell was opened
 *
 * Only videos still on a shared day. Members only.
 */
import { getDb } from "@/lib/analytics/store";
import { planDay } from "@/lib/dashboard/notes";
import { getMember, getSettings } from "@/lib/study/members";
import { SITE_NOTES } from "@/lib/study/notices";
import { memberReach } from "@/lib/study/progress";

export const dynamic = "force-dynamic";

const noStore = { "cache-control": "no-store" };

interface Row {
  id: string;
  kind: string;
  day: string;
  day_to: string | null;
  video: string | null;
  message: string | null;
  created_at: number;
  title: string | null;
  weekly_title: string | null;
  weekly_by: string | null;
}

const toNotice = (r: Row, author = "Daniel") =>
  r.kind === "book"
    ? {
        id: r.id,
        kind: "message" as const,
        ...(r.video === "book"
          ? { title: "New: our Bible commentary", text: "Our notes and calls, written up as a book. Read the first chapters free.", url: "/study/commentary" }
          : { title: `New chapter · Day ${planDay(r.video ?? "").n}`, text: `"${r.message}" is in the commentary.`, url: `/study/commentary#day-${planDay(r.video ?? "").n}` }),
        at: r.created_at,
      }
    : r.kind === "weekly"
    ? {
        id: r.id,
        kind: "message" as const,
        title: `This week from ${r.weekly_by ?? author}`,
        text: r.weekly_title ?? "",
        url: "/study/community",
        at: r.created_at,
      }
    : r.kind === "notes"
    ? {
        id: r.id,
        kind: "message" as const, // as phones from before this know it
        title: `${author}'s notes are ready · Day ${planDay(r.day).n}`,
        text: `The notes for Day ${planDay(r.day).n}${r.message ? ` (${r.message})` : ""} are finished. Open your journal and read them.`,
        url: `/study/journal?day=${r.day}`,
        at: r.created_at,
      }
    : r.kind === "message"
    ? { id: r.id, kind: "message" as const, text: r.message ?? "", at: r.created_at }
    : {
        id: r.id,
        kind: "video" as const,
        day: r.day,
        dayTo: r.day_to,
        from: planDay(r.day).n,
        to: r.day_to ? planDay(r.day_to).n : null,
        title: r.title ?? "",
        at: r.created_at,
      };

export async function GET(req: Request) {
  const db = await getDb();
  if (!db) return Response.json({ error: "Not available right now." }, { status: 503 });
  const member = await getMember(req, db).catch(() => null);
  if (!member) return Response.json({ error: "Log in to see what's new." }, { status: 401, headers: noStore });
  const latestParam = new URL(req.url).searchParams.get("latest");
  const latest = latestParam === "1" || latestParam === "2";
  const withMessages = latestParam !== "1";
  const since = Date.now() - (latest ? 12 * 3_600_000 : 90 * 86_400_000);
  const { results } = await db
    .prepare(
      "SELECT n.id, n.kind, n.day, n.day_to, n.video, n.message, n.created_at, d.title, w.title AS weekly_title, w.author_name AS weekly_by FROM study_notices n " +
        "LEFT JOIN study_days d ON d.day = n.day " +
        "LEFT JOIN weekly_reflections w ON n.kind = 'weekly' AND w.id = n.video AND w.deleted_at IS NULL " +
        "WHERE n.created_at > ?1 AND ((n.kind IN ('message', 'book') AND ?2 = 1) OR " +
        "(n.kind = 'weekly' AND ?2 = 1 AND w.id IS NOT NULL) OR " +
        "(n.kind = 'notes' AND ?2 = 1 AND COALESCE(d.shared, 1) != 0) OR " +
        "(n.kind = 'video' AND d.shared != 0 AND d.video IS NOT NULL AND d.video <> '')) " +
        "ORDER BY n.created_at DESC LIMIT 15",
    )
    .bind(since, withMessages ? 1 : 0)
    .all<Row>();
  const { author } = await getSettings(db);
  if (latest) {
    const reach = await memberReach(db, member.id);
    const recent = results.map((r) => toNotice(r, author));
    // recent: several posted close together each get their own alert.
    return Response.json({ notice: recent[0] ?? null, recent: recent.slice(0, 5), next: planDay(reach).n }, { headers: noStore });
  }
  const row = await db
    .prepare("SELECT notices_seen_at, created_at FROM members WHERE id = ?1")
    .bind(member.id)
    .first<{ notices_seen_at: number | null; created_at: number }>();
  // New to them: since they last opened the bell (or a week before joining).
  const seenAt = row?.notices_seen_at ?? (row?.created_at ?? Date.now()) - 7 * 86_400_000;
  const notices = [
    ...results.map((r) => toNotice(r, author)),
    ...SITE_NOTES.filter((n) => n.at > since).map((n) => ({ id: n.id, kind: "message" as const, text: n.text, at: n.at })),
  ].sort((a, b) => b.at - a.at);
  return Response.json({ notices, unseen: notices.filter((n) => n.at > seenAt).length }, { headers: noStore });
}

export async function POST(req: Request) {
  const db = await getDb();
  if (!db) return Response.json({ error: "Not available right now." }, { status: 503 });
  const member = await getMember(req, db).catch(() => null);
  if (!member) return Response.json({ error: "Log in first." }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { seen?: unknown };
  if (body.seen !== true) return Response.json({ error: "Nothing to do." }, { status: 400 });
  await db.prepare("UPDATE members SET notices_seen_at = ?2 WHERE id = ?1").bind(member.id, Date.now()).run();
  return Response.json({ ok: true }, { headers: noStore });
}
