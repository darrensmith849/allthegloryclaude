"use client";

// "Look up a verse": a reference (John 3:16), or the words of a verse as you
// remember them (any translation - the closest verse comes first),
// with each verse ready to add to today's notes or open in the NIV. For a
// chapter that's part of the chronological reading, it says which day of
// the plan it belongs to, so it's read in its place in the story.

import { bibleFetch } from "@/lib/study/library";
import { useState } from "react";
import { dayLabel, planDay } from "@/lib/dashboard/notes";
import { bibleAppVerse } from "@/lib/study/plan";

// Where a chapter sits in the chronological plan: "book:chapter" -> days.
export type PlanIndex = Map<string, { day: string; label: string }[]>;

interface Hit {
  ref: string;
  book: number;
  chapter: number;
  verse: number;
  text: string;
}
interface Result {
  kind: "passage" | "words";
  label: string;
  total: number;
  results: Hit[];
}

// Render the search's <mark>…</mark> highlights without injecting HTML.
export function Marked({ text }: { text: string }) {
  const parts = text.split(/(<mark>.*?<\/mark>)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("<mark>") ? <mark key={i}>{p.slice(6, -7)}</mark> : <span key={i}>{p}</span>,
      )}
    </>
  );
}

export function BibleLookup({
  onAdd,
  addLabel = "my notes",
  planNote = true,
  plan,
  planName = "your notes",
  onOpenDay,
}: {
  onAdd?: (ref: string, text: string) => void; // text: the verse as shown (Berean Standard Bible)
  addLabel?: string; // "+ Add to <addLabel>"
  planNote?: boolean; // false: leave out where the chapter sits in the reading plan (e.g. on Sermons)
  plan?: PlanIndex; // days already studied that include each chapter
  planName?: string; // e.g. "Daniel's notes"
  onOpenDay?: (day: string) => void;
}) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);

  async function search(e?: React.FormEvent, override?: string) {
    e?.preventDefault();
    const query = (override ?? q).trim();
    if (override) setQ(override);
    if (!query || busy) return;
    setBusy(true);
    setError(null);
    setAdded(null);
    try {
      const r = await bibleFetch(query);
      const data = (await r.json().catch(() => ({}))) as Result & { error?: string };
      if (!r.ok) throw new Error(data.error ?? "Couldn't search just now.");
      setRes(data);
    } catch (err) {
      setRes(null);
      setError(err instanceof Error ? err.message : "Couldn't search just now.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dash-bible">
      <form onSubmit={search} className="dash-bible-form">
        <input
          className="dash-input"
          type="search"
          placeholder="John 3:16 · Psalm 23 · or type the words you remember"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Look up a verse or words"
        />
        <button type="submit" className="dash-btn dash-btn-primary" disabled={busy || !q.trim()}>
          {busy ? "…" : "Look up"}
        </button>
      </form>
      {error && <p className="dash-word-hint mt-2">{error}</p>}
      {res && (
        <div className="dash-bible-results">
          <div className="dash-bible-head">
            <span>
              {res.kind === "words" ? `${res.total} ${res.total === 1 ? "verse" : "verses"} with those words · best match first` : res.label}
            </span>
            <span className="dash-bible-version">Berean Standard Bible</span>
          </div>
          {res.results.length === 0 && <p className="dash-word-hint">No verses use those words.</p>}
          {res.kind === "passage" && res.results[0] && (() => {
            const first = res.results[0];
            const chapterName = first.ref.replace(/:\d+$/, "");
            const days = plan?.get(`${first.book}:${first.chapter}`) ?? [];
            const partial = res.results.length < 2 || res.label.includes(":");
            return (
              <div className="dash-bible-context">
                {!planNote ? null : days.length > 0 ? (
                  <span>
                    📅 In the chronological order, {chapterName} is read on{" "}
                    {days.map((d, i) => (
                      <span key={d.day}>
                        {i > 0 && " and "}
                        <button type="button" className="dash-word-link" onClick={() => onOpenDay?.(d.day)}>
                          Day {planDay(d.day).n} · {dayLabel(d.day, { weekday: false })}
                        </button>
                      </span>
                    ))}{" "}
                    - read it there with {planName}.
                  </span>
                ) : (
                  <span>
                    📅 {chapterName} hasn&apos;t come up in {planName} yet - in the chronological plan it&apos;s read on
                    its own day, in its place in the story.
                  </span>
                )}
                {partial && (
                  <button type="button" className="dash-word-link" onClick={() => search(undefined, chapterName)}>
                    Read all of {chapterName}
                  </button>
                )}
              </div>
            );
          })()}
          {res.kind === "passage" && onAdd && res.results.length > 1 && (() => {
            // The whole passage as one entry: "Hebrews 13:20-21" with both verses' text.
            const first = res.results[0];
            const last = res.results[res.results.length - 1];
            const book = first.ref.replace(/\s+\d+:\d+$/, "");
            const ref =
              first.chapter === last.chapter
                ? `${book} ${first.chapter}:${first.verse}-${last.verse}`
                : `${book} ${first.chapter}:${first.verse}-${last.chapter}:${last.verse}`;
            const text = res.results.map((v) => `${v.verse} ${v.text.replace(/<\/?mark>/g, "")}`).join(" ");
            return (
              <button
                type="button"
                className="dash-btn dash-bible-addall"
                onClick={() => {
                  onAdd(ref, text);
                  setAdded(ref);
                }}
              >
                {added === ref ? `✓ ${ref} added to ${addLabel.replace(/^my /, "your ")}` : `+ Add ${ref} to ${addLabel}`}
              </button>
            );
          })()}
          {res.results.map((v, i) => (
            <div key={v.ref} className={`dash-bible-verse ${res.kind === "words" && i === 0 ? "is-best" : ""}`}>
              {res.kind === "words" && i === 0 && <span className="dash-bible-best">Best match</span>}
              <p>
                <strong>{res.kind === "passage" ? v.verse : v.ref}</strong> <Marked text={v.text} />
              </p>
              <div className="dash-bible-actions">
                {onAdd && (
                  <button
                    type="button"
                    className="dash-word-link"
                    onClick={() => {
                      onAdd(v.ref, v.text.replace(/<\/?mark>/g, ""));
                      setAdded(v.ref);
                    }}
                  >
                    {added === v.ref ? `✓ Added to ${addLabel.replace(/^my /, "your ")}` : `+ Add to ${addLabel}`}
                  </button>
                )}
                <a className="dash-word-link" href={bibleAppVerse(v.book, v.chapter, v.verse)} target="_blank" rel="noreferrer">
                  NIV ↗
                </a>
              </div>
            </div>
          ))}
          {res.kind === "words" && res.total > res.results.length && (
            <p className="dash-word-hint">Showing the first {res.results.length} - add a word to narrow it.</p>
          )}
        </div>
      )}
    </div>
  );
}
