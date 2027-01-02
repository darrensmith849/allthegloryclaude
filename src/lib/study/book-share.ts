// The commentary book as members read it: only the chapters Daniel has
// approved, without the marks that say which note a line came from, his list
// of things to check, or his own comments on words. Days he keeps out of the
// shared study stay out. (His side: /api/commentary.)
import type { D1Db } from "@/lib/analytics/store";

export async function sharedBook(db: D1Db) {
  const { results: chapters } = await db
    .prepare(
      "SELECT c.day, c.title, c.body, d.video FROM commentary_chapters c LEFT JOIN study_days d ON d.day = c.day " +
        "WHERE c.approved_at IS NOT NULL AND COALESCE(d.shared, 1) != 0 ORDER BY c.day",
    )
    .all<{ day: string; title: string; body: string; video: string | null }>()
    .catch(() => ({ results: [] })); // no chapters written yet
  if (!chapters.length) return [];
  const here = "IN (SELECT day FROM commentary_chapters WHERE approved_at IS NOT NULL)";
  const [{ results: refs }, { results: words }, { results: names }] = await Promise.all([
    db
      .prepare(`SELECT DISTINCT day, book, chapter FROM study_notes WHERE deleted_at IS NULL AND private = 0 AND day ${here}`)
      .all<{ day: string; book: number | null; chapter: number | null }>(),
    db.prepare(`SELECT day, json FROM study_words WHERE deleted_at IS NULL AND day ${here} ORDER BY created_at`).all<{ day: string; json: string }>(),
    db
      .prepare(`SELECT id, day, name, meaning FROM study_names WHERE deleted_at IS NULL AND purged_at IS NULL AND day ${here} ORDER BY created_at`)
      .all<{ id: string; day: string; name: string; meaning: string | null }>(),
  ]);
  const word = (json: string) => {
    try {
      const w = JSON.parse(json) as Record<string, unknown>;
      return { id: w.id, word: w.word, original: w.original, translit: w.translit, reference: w.reference, originalMeaning: w.originalMeaning, englishMeaning: w.englishMeaning };
    } catch {
      return null;
    }
  };
  return chapters.map((c) => ({
    ...c,
    body: c.body.replace(/ ?\{n[^}]*\}/g, ""),
    refs: refs.filter((r) => r.day === c.day),
    words: words.filter((w) => w.day === c.day).map((w) => word(w.json)).filter(Boolean),
    names: names.filter((n) => n.day === c.day).map((n) => ({ id: n.id, name: n.name, meaning: n.meaning ?? "" })),
  }));
}
