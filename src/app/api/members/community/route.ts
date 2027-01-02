/**
 * The owner's side of members-only sharing and the weekly check-in
 * (/dashboard/community). Admin session required (middleware).
 *
 *   GET [?count=1]                            -> { posts, reports, weekly, replies } | { pending, unread }
 *   PATCH { post: id, status: "approved" | "declined" } -> { ok }
 *   POST  { weekly: { title, body, question?, memoryVerse? } } -> { weekly, devices }   publish this week's reflection and tell members
 *   POST  { tell: id }                  -> { ok, devices }   tell members about one they weren't told about
 *   PATCH { weekly: id, title?, body?, question?, memoryVerse? } -> { ok }   edit it ("" memoryVerse clears it)
 *   DELETE ?weekly=id                                    -> { ok }       take it down (kept)
 *   PATCH { reply: id | "all", read: true }             -> { ok }
 *   PATCH { question: id, answer?, publish? }           -> { ok }   answer a member's question / share it as a Q&A
 *   DELETE ?question=id                                  -> { ok }   remove a question
 *   PATCH { suggestion: id, seen?, done?, reply? }       -> { ok }   members' private suggestions
 */
import { getSettings } from "@/lib/study/members";
import { getDb } from "@/lib/analytics/store";
import { cleanVerseRef } from "@/lib/study/memory";
import { addWeeklyNotice, alertPhones } from "@/lib/study/notices";
import { localNow } from "@/lib/study/push";
import { dashboardUser, firstName } from "@/lib/team";

export const dynamic = "force-dynamic";

const noStore = { "cache-control": "no-store" };
const unavailable = () => Response.json({ error: "Storage isn't available here." }, { status: 503 });

export async function GET(req: Request) {
  const db = await getDb();
  if (!db) return unavailable();
  if (new URL(req.url).searchParams.get("count")) {
    const row = await db
      .prepare(
        "SELECT (SELECT COUNT(*) FROM community_posts WHERE status = 'pending') AS pending, " +
          "(SELECT COUNT(*) FROM checkin_replies WHERE read_at IS NULL) AS unread, " +
          "(SELECT COUNT(*) FROM community_questions WHERE status = 'open') AS questions, " +
          "(SELECT COUNT(*) FROM member_suggestions WHERE seen_at IS NULL AND deleted_at IS NULL) AS suggestions, " +
          "(SELECT COUNT(DISTINCT post_id) FROM community_reports r JOIN community_posts p ON p.id = r.post_id WHERE p.status = 'approved') AS reported",
      )
      .first<{ pending: number; unread: number; reported: number; questions: number; suggestions: number }>()
      .catch(() => null);
    return Response.json(
      {
        pending: Number(row?.pending ?? 0) + Number(row?.questions ?? 0),
        unread: Number(row?.unread ?? 0) + Number(row?.suggestions ?? 0),
        reported: Number(row?.reported ?? 0),
      },
      { headers: noStore },
    );
  }
  const [{ results: posts }, { results: reports }, { results: weekly }, { results: replies }, { results: questions }, { results: suggestions }] = await Promise.all([
    db
      .prepare(
        "SELECT p.*, m.name AS member_name, m.email AS member_email FROM community_posts p " +
          "LEFT JOIN members m ON m.id = p.member_id ORDER BY (p.status = 'pending') DESC, p.created_at DESC LIMIT 300",
      )
      .all<Record<string, unknown>>(),
    db
      .prepare("SELECT post_id, COUNT(*) AS n, GROUP_CONCAT(reason, ' · ') AS reasons FROM community_reports GROUP BY post_id")
      .all<{ post_id: string; n: number; reasons: string | null }>(),
    db
      .prepare(
        "SELECT w.*, (SELECT COUNT(*) FROM checkin_replies c WHERE c.reflection_id = w.id) AS replies, " +
          "(SELECT MAX(created_at) FROM study_notices n WHERE n.kind = 'weekly' AND n.video = w.id) AS told_at " +
          "FROM weekly_reflections w WHERE w.deleted_at IS NULL ORDER BY w.published_at DESC LIMIT 52",
      )
      .all<Record<string, unknown>>(),
    db
      .prepare(
        "SELECT c.id, c.reflection_id, c.text, c.created_at, c.read_at, m.name AS member_name, m.email AS member_email " +
          "FROM checkin_replies c LEFT JOIN members m ON m.id = c.member_id ORDER BY c.created_at DESC LIMIT 300",
      )
      .all<Record<string, unknown>>(),
    db
      .prepare(
        "SELECT q.*, m.name AS member_name, m.email AS member_email FROM community_questions q " +
          "LEFT JOIN members m ON m.id = q.member_id ORDER BY (q.status = 'open') DESC, q.created_at DESC LIMIT 300",
      )
      .all<Record<string, unknown>>(),
    db
      .prepare(
        "SELECT s.*, m.name AS current_name, m.email AS member_email FROM member_suggestions s " +
          "LEFT JOIN members m ON m.id = s.member_id WHERE s.deleted_at IS NULL ORDER BY (s.done_at IS NULL) DESC, s.created_at DESC LIMIT 300",
      )
      .all<Record<string, unknown>>()
      .catch(() => ({ results: [] as Record<string, unknown>[] })),
  ]);
  const reported = new Map(reports.map((r) => [r.post_id, r]));
  return Response.json(
    {
      posts: posts.map((p) => ({
        id: p.id,
        kind: p.kind,
        status: p.status,
        shownAs: p.author_name ?? "Anonymous",
        member: p.member_name ?? "(account deleted)",
        email: p.member_email ?? "",
        day: p.day,
        ref: p.ref,
        title: p.title,
        text: p.text,
        createdAt: p.created_at,
        reports: Number(reported.get(String(p.id))?.n ?? 0),
        reportReasons: reported.get(String(p.id))?.reasons ?? "",
      })),
      weekly: weekly.map((w) => ({
        id: w.id,
        title: w.title,
        body: w.body,
        question: w.question,
        memoryVerse: w.memory_verse ?? null,
        authorName: w.author_name ?? null,
        publishedAt: w.published_at,
        replies: Number(w.replies ?? 0),
        toldAt: w.told_at ?? null,
      })),
      questions: questions.map((q) => ({
        id: q.id,
        text: q.text,
        ref: q.ref,
        status: q.status,
        answer: q.answer,
        answeredBy: q.answerer_name,
        answeredAt: q.answered_at,
        published: Boolean(q.published),
        member: q.member_name ?? "(account deleted)",
        email: q.member_email ?? "",
        createdAt: q.created_at,
      })),
      suggestions: suggestions.map((x) => ({
        id: x.id,
        kind: x.kind ?? "other",
        text: x.text,
        createdAt: x.created_at,
        seen: Boolean(x.seen_at),
        done: Boolean(x.done_at),
        reply: x.reply ?? null,
        repliedBy: x.replied_by ?? null,
        member: x.current_name ?? x.member_name ?? "(account deleted)",
        email: x.member_email ?? "",
      })),
      replies: replies.map((r) => ({
        id: r.id,
        reflectionId: r.reflection_id,
        text: r.text,
        createdAt: r.created_at,
        read: Boolean(r.read_at),
        member: r.member_name ?? "(account deleted)",
        email: r.member_email ?? "",
      })),
    },
    { headers: noStore },
  );
}

export async function PATCH(req: Request) {
  const db = await getDb();
  if (!db) return unavailable();
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const now = Date.now();
  // A member's suggestion: seen, done (or not), and an optional reply they'll see.
  if (typeof body.suggestion === "string") {
    const who = await dashboardUser(req);
    const by = who?.role === "team" ? firstName(who.member.name) : (await getSettings(db)).author;
    const reply = typeof body.reply === "string" ? body.reply.trim().slice(0, 1000) : null;
    await db
      .prepare(
        "UPDATE member_suggestions SET seen_at = COALESCE(seen_at, ?2), " +
          "done_at = CASE WHEN ?3 = 1 THEN ?2 WHEN ?3 = 0 THEN NULL ELSE done_at END, " +
          "reply = CASE WHEN ?4 IS NULL THEN reply ELSE NULLIF(?4, '') END, " +
          "replied_by = CASE WHEN ?4 IS NULL THEN replied_by WHEN ?4 = '' THEN NULL ELSE ?5 END WHERE id = ?1",
      )
      .bind(body.suggestion, now, body.done === true ? 1 : body.done === false ? 0 : null, reply, by)
      .run();
    return Response.json({ ok: true });
  }
  if (typeof body.post === "string" && (body.status === "approved" || body.status === "declined")) {
    await db.batch([
      db.prepare("UPDATE community_posts SET status = ?2, reviewed_at = ?3 WHERE id = ?1").bind(body.post, body.status, now),
      // Re-approving after a review clears the old reports.
      ...(body.status === "approved" ? [db.prepare("DELETE FROM community_reports WHERE post_id = ?1").bind(body.post)] : []),
    ]);
    return Response.json({ ok: true });
  }
  if (typeof body.weekly === "string") {
    const title = typeof body.title === "string" ? body.title.trim().slice(0, 160) : null;
    const text = typeof body.body === "string" ? body.body.trim().slice(0, 8000) : null;
    const question = typeof body.question === "string" ? body.question.trim().slice(0, 300) : null;
    // Check the memory verse first, so nothing half-saves.
    const rawVerse = "memoryVerse" in body ? String(body.memoryVerse ?? "").trim() : null;
    const verse = rawVerse ? cleanVerseRef(rawVerse) : null;
    if (rawVerse && !verse) {
      return Response.json({ error: "Write the memory verse like John 4:14 or Hebrews 12:1-13 (one chapter, up to 40 verses)." }, { status: 400 });
    }
    if (("title" in body && !title) || ("body" in body && !text)) {
      return Response.json({ error: "Keep a title and the reflection itself." }, { status: 400 });
    }
    await db
      .prepare(
        "UPDATE weekly_reflections SET title = COALESCE(?2, title), body = COALESCE(?3, body), question = COALESCE(?4, question), " +
          "memory_verse = CASE WHEN ?6 = 1 THEN ?5 ELSE memory_verse END, updated_at = ?7 WHERE id = ?1",
      )
      .bind(body.weekly, title || null, text || null, question, verse, rawVerse === null ? 0 : 1, now)
      .run();
    return Response.json({ ok: true, memoryVerse: verse });
  }
  if (typeof body.question === "string") {
    const answer = typeof body.answer === "string" ? body.answer.trim().slice(0, 6000) : null;
    const publish = typeof body.publish === "boolean" ? (body.publish ? 1 : 0) : null;
    if (answer) {
      // Signed by whoever answers: the owner, or a team member by name.
      const who = await dashboardUser(req);
      const byId = who?.role === "team" ? who.member.id : "owner";
      const byName = who?.role === "team" ? firstName(who.member.name) : (await getSettings(db)).author;
      await db
        .prepare(
          "UPDATE community_questions SET answer = ?2, status = 'answered', answered_by = ?6, answerer_name = ?3, " +
            "answered_at = ?4, published = COALESCE(?5, published) WHERE id = ?1",
        )
        .bind(body.question, answer, byName, now, publish, byId)
        .run();
    } else if (publish !== null) {
      await db.prepare("UPDATE community_questions SET published = ?2 WHERE id = ?1 AND status = 'answered'").bind(body.question, publish).run();
    } else {
      return Response.json({ error: "Write the answer first." }, { status: 400 });
    }
    return Response.json({ ok: true });
  }
  if (body.read === true && typeof body.reply === "string") {
    if (body.reply === "all") await db.prepare("UPDATE checkin_replies SET read_at = ?1 WHERE read_at IS NULL").bind(now).run();
    else await db.prepare("UPDATE checkin_replies SET read_at = ?2 WHERE id = ?1").bind(body.reply, now).run();
    return Response.json({ ok: true });
  }
  return Response.json({ error: "Nothing to change." }, { status: 400 });
}

export async function POST(req: Request) {
  const db = await getDb();
  if (!db) return unavailable();
  const body = (await req.json().catch(() => ({}))) as {
    weekly?: { title?: unknown; body?: unknown; question?: unknown; memoryVerse?: unknown };
    tell?: unknown;
  };
  // The bell, and an alert on phones that have them on - once for each reflection.
  const tell = async (id: string) => ((await addWeeklyNotice(db, id, localNow("Africa/Johannesburg").day)) ? alertPhones(db) : 0);
  if (typeof body.tell === "string") return Response.json({ ok: true, devices: await tell(body.tell) });
  const title = String(body.weekly?.title ?? "").trim().slice(0, 160);
  const text = String(body.weekly?.body ?? "").trim().slice(0, 8000);
  const question = String(body.weekly?.question ?? "").trim().slice(0, 300) || null;
  if (!title || !text) return Response.json({ error: "Add a title and your reflection." }, { status: 400 });
  const rawVerse = String(body.weekly?.memoryVerse ?? "").trim();
  const memoryVerse = rawVerse ? cleanVerseRef(rawVerse) : null;
  if (rawVerse && !memoryVerse) {
    return Response.json({ error: "Write the memory verse like John 4:14 or Hebrews 12:1-13 (one chapter, up to 40 verses)." }, { status: 400 });
  }
  const id = crypto.randomUUID();
  const now = Date.now();
  // Signed by whoever posts it (members see "from Daniel" / "from Reggie").
  const who = await dashboardUser(req);
  const authorName = who?.role === "team" ? firstName(who.member.name) : (await getSettings(db)).author;
  await db
    .prepare(
      "INSERT INTO weekly_reflections (id, title, body, question, memory_verse, author_name, published_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7)",
    )
    .bind(id, title, text, question, memoryVerse, authorName, now)
    .run();
  // It's posted either way; "Tell members" stays there if this part fails.
  const devices = await tell(id).catch((e) => (console.error("weekly notice:", e), null));
  return Response.json({
    weekly: { id, title, body: text, question, memoryVerse, authorName, publishedAt: now, replies: 0, toldAt: devices === null ? null : now },
    devices: devices ?? 0,
  });
}

export async function DELETE(req: Request) {
  const db = await getDb();
  if (!db) return unavailable();
  const url = new URL(req.url);
  const question = url.searchParams.get("question");
  if (question) {
    await db.prepare("DELETE FROM community_questions WHERE id = ?1").bind(question).run();
    return Response.json({ ok: true });
  }
  const id = url.searchParams.get("weekly") ?? "";
  await db.prepare("UPDATE weekly_reflections SET deleted_at = ?2 WHERE id = ?1").bind(id, Date.now()).run();
  return Response.json({ ok: true });
}
