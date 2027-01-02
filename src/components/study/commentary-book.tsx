"use client";

// Members get the same book with only the chapters he has approved, already
// without his marks (/api/study/read?book=1, lib/study/book-share.ts).
//
// "The Book" - a commentary through the Bible in the order it happened, from
// Daniel's study notes and his calls with Reggie. It reads like a book: an
// opening page, a word before you read, the contents, then a chapter for each
// reading day he's written on.
//
// A chapter is either written - notes and call woven together, kept in
// /api/commentary - or, until then, his notes for the day in Bible order
// under their verses, straight from the journal. So whatever he adds to his
// notes is in the book at once; on a written chapter, notes added since are
// shown to him as new. The words he studied and the names he saved on a day
// come at the end of its chapter, with what they mean.
//
// The book starts at Day 1, January 2027: what he wrote before then (the last
// months of the plan, in 2026) stays in Study Notes only.
//
// In a written chapter's text: "## " and "### " headings, "> " Scripture,
// "| a | b |" tables, "1. " and "- " lists, **bold**, *italic*, and where each
// part came from: {n 4:6} a note (only he sees these), {v 4:15} the minute in
// that day's video.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { NoteText } from "@/components/dashboard/note-text";
import type { BibleWord } from "@/lib/dashboard/types";
import { useInBibleOrder } from "@/lib/study/name-order";
import type { SavedName } from "@/lib/study/names-api";
import { chapterLabel, formatPassage, passageOf, planDay, type StudyDay, type StudyNote } from "@/lib/dashboard/notes";
import { verseText } from "@/lib/study/library";
import { HUMAN_NOTE } from "@/lib/study/plan";
import { parseYouTube, subscribeUrl } from "@/lib/study/youtube";
import { DayVideo } from "./day-video";

interface Chapter {
  day: string;
  title: string;
  body: string;
  checks: string;
  approvedAt: number | null;
  wovenAt: number;
  updatedAt: number;
}
interface Entry {
  day: string;
  n: number;
  title: string;
  reading: string; // "Genesis 4-6"
  notes: StudyNote[];
  video: string | null; // its YouTube id
  written?: Chapter;
  fresh: StudyNote[]; // notes added or changed since it was written
  words: BibleWord[];
  names: SavedName[];
}

// Written in 2026, on the days from 24 September on.
const BOOK_STARTS = Date.parse("2027-01-01T00:00:00+02:00");
const before = (day: string, at: number) => day.slice(5) >= "09-24" && at < BOOK_STARTS;

// A verse that starts mid-sentence, or a word saved in small letters.
const capital = (s: string) => s.replace(/^([^\p{L}]*)(\p{Ll})/u, (_, a: string, b: string) => a + b.toUpperCase());

interface Shared {
  day: string;
  title: string;
  body: string;
  video: string | null;
  refs: Pick<StudyNote, "book" | "chapter">[];
  words: BibleWord[];
  names: SavedName[];
}

const json = async <T,>(url: string): Promise<T> => {
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()) as T;
};

const seconds = (t: string) => t.split(":").reduce((s, x) => s * 60 + Number(x), 0);

// "Genesis 4-6", "Genesis 4, Hebrews 11"
function readingOf(notes: Pick<StudyNote, "book" | "chapter">[]): string {
  const byBook = new Map<number, Set<number>>();
  for (const n of notes) if (n.book && n.chapter) byBook.set(n.book, (byBook.get(n.book) ?? new Set()).add(n.chapter));
  return [...byBook]
    .sort((a, b) => a[0] - b[0])
    .map(([book, set]) => {
      const list = [...set].sort((a, b) => a - b);
      const name = chapterLabel({ book, chapter: list[0], verse: null, verseEnd: null });
      const run = list[list.length - 1] - list[0] === list.length - 1;
      return list.length === 1 ? name : run ? `${name}-${list[list.length - 1]}` : [name, ...list.slice(1)].join(", ");
    })
    .join("; ");
}

// Tapping a minute plays it in the video at the top of the chapter.
const PlayAt = createContext<(at: number) => void>(() => {});

// ── A written chapter's text ─────────────────────────────────────
function Inline({ text, video }: { text: string; video: string | null }) {
  const playAt = useContext(PlayAt);
  return (
    <>
      {text.split(/(\{[nv][^}]*\}|\*\*[^*]+\*\*|\*[^*]+\*)/).map((p, i) => {
        if (p.startsWith("{v"))
          return (
            <span key={i} className="book-calls">
              {p
                .slice(2, -1)
                .split(",")
                .map((t) => t.trim())
                .filter((t) => /^[\d:]+$/.test(t))
                .map((t) =>
                  video ? (
                    <a key={t} className="book-call" href={`https://youtu.be/${video}?t=${seconds(t)}`} target="_blank" rel="noreferrer" title={`Play this part of the call (${t})`} onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey) return; // a new tab, on YouTube
                      e.preventDefault();
                      playAt(seconds(t));
                    }}>
                      ▶ {t}
                    </a>
                  ) : null,
                )}
            </span>
          );
        if (p.startsWith("{n"))
          return (
            <span key={i} className="book-src" title="From your notes - only you see this">
              note{p.slice(2, -1).trim() && ` ${p.slice(2, -1).trim()}`}
            </span>
          );
        if (p.startsWith("**")) return <strong key={i}>{p.slice(2, -2)}</strong>;
        if (p.length > 2 && p.startsWith("*") && p.endsWith("*")) return <em key={i}>{p.slice(1, -1)}</em>;
        return p;
      })}
    </>
  );
}

function Written({ text, video }: { text: string; video: string | null }) {
  return (
    <>
      {text.split(/\n{2,}/).filter((x) => x.trim()).map((block, i) => {
        const b = block.trim();
        const line = (s: string) => <Inline text={s} video={video} />;
        if (b.startsWith("### ")) return <h4 key={i}>{line(b.slice(4))}</h4>;
        if (b.startsWith("## ")) return <h3 key={i}>{line(b.slice(3))}</h3>;
        if (b.startsWith(">")) {
          const q = b.replace(/^> ?/gm, "").replace(/\n/g, " ");
          const ref = q.match(/\*([^*]+)\*\s*$/);
          return (
            <blockquote key={i}>
              {line(capital(ref ? q.slice(0, ref.index).trim() : q))}
              {ref && <cite>{ref[1]}</cite>}
            </blockquote>
          );
        }
        if (b.startsWith("|")) {
          const rows = b
            .split("\n")
            .filter((r) => !/^\|[\s:|-]+\|$/.test(r.trim()))
            .map((r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
          return (
            <table key={i}>
              <thead>
                <tr>{rows[0].map((c, k) => <th key={k}>{line(c)}</th>)}</tr>
              </thead>
              <tbody>
                {rows.slice(1).map((r, k) => (
                  <tr key={k}>{r.map((c, m) => <td key={m}>{line(c)}</td>)}</tr>
                ))}
              </tbody>
            </table>
          );
        }
        if (/^(\d+\.|-) /.test(b)) {
          const items = b.split("\n").map((s) => s.replace(/^\s*(\d+\.|-) /, ""));
          const List = /^\d/.test(b) ? "ol" : "ul";
          return <List key={i}>{items.map((s, k) => <li key={k}>{line(s)}</li>)}</List>;
        }
        return <p key={i}>{line(b.replace(/\n/g, " "))}</p>;
      })}
    </>
  );
}

// ── A day not written yet: his notes, each under its verse ───────
function FromNotes({ notes }: { notes: StudyNote[] }) {
  const [verses, setVerses] = useState<Record<string, string>>({});
  const groups = useMemo(() => {
    const out: { key: string; ref: string; book: number | null; chapter: number | null; list: number[]; notes: StudyNote[] }[] = [];
    for (const n of notes) {
      const p = passageOf(n);
      const key = p?.verse ? formatPassage(p) : "";
      const last = out[out.length - 1];
      if (last && last.key === key) last.notes.push(n);
      else
        out.push({
          key,
          ref: key,
          book: n.book,
          chapter: n.chapter,
          list: n.verse ? Array.from({ length: Math.min(8, (n.verseEnd ?? n.verse) - n.verse + 1) }, (_, i) => n.verse! + i) : [],
          notes: [n],
        });
    }
    return out;
  }, [notes]);
  useEffect(() => {
    let live = true;
    void Promise.all(
      groups.filter((g) => g.list.length && g.book && g.chapter).map(async (g) => [g.key, await verseText(g.book!, g.chapter!, g.list).catch(() => "")] as const),
    ).then((list) => live && setVerses(Object.fromEntries(list)));
    return () => {
      live = false;
    };
  }, [groups]);
  let chapter = "";
  return (
    <>
      {groups.map((g, i) => {
        const head = g.book && g.chapter ? chapterLabel({ book: g.book, chapter: g.chapter, verse: null, verseEnd: null }) : "";
        const show = head && head !== chapter;
        if (head) chapter = head;
        return (
          <div key={i}>
            {show && <h3>{head}</h3>}
            {g.ref &&
              (verses[g.key] ? (
                <blockquote>
                  {capital(verses[g.key])}
                  <cite>{g.ref}</cite>
                </blockquote>
              ) : (
                <h4>{g.ref}</h4>
              ))}
            {g.notes.map((n) => (
              <div key={n.id} className="book-note">
                <NoteText text={n.text} />
              </div>
            ))}
          </div>
        );
      })}
    </>
  );
}

// ── The words and names he saved on the day ──────────────────────
function WordsAndNames({ words, names }: { words: BibleWord[]; names: SavedName[] }) {
  const ordered = useInBibleOrder(names);
  return (
    <>
      {words.length > 0 && (
        <>
          <h3>Words</h3>
          <dl className="book-words">
            {words.map((w) => (
              <div key={w.id}>
                <dt>
                  {capital(w.word)}
                  <span>{[w.original, w.translit, w.reference].filter(Boolean).join(" · ")}</span>
                </dt>
                <dd>
                  {w.originalMeaning || w.englishMeaning}
                  {w.comment && <p>{w.comment}</p>}
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {ordered.length > 0 && (
        <>
          <h3>Names and What They Mean</h3>
          <dl className="book-names">
            {ordered.map((n) => (
              <div key={n.id}>
                <dt>{n.name}</dt>
                <dd>{n.meaning ? capital(n.meaning) : "Not certain"}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </>
  );
}

// ── The code to scan, for the printed book ───────────────────────
type Qr = (type: number, level: string) => { addData(s: string): void; make(): void; createSvgTag(o: { scalable: boolean; margin: number }): string };
let qrScript: Promise<Qr> | null = null;
const loadQr = () =>
  (qrScript ??= new Promise<Qr>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "/vendor/qrcode.js";
    s.onload = () => resolve((window as unknown as { qrcode: Qr }).qrcode);
    s.onerror = () => {
      qrScript = null;
      reject(new Error("qr"));
    };
    document.head.appendChild(s);
  }));
function Scan({ url }: { url: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let live = true;
    loadQr()
      .then((qr) => {
        const q = qr(0, "M");
        q.addData(url);
        q.make();
        if (live) setSvg(q.createSvgTag({ scalable: true, margin: 0 }));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [url]);
  return svg ? <span className="book-scan book-paper" role="img" aria-label="Scan to watch the call" dangerouslySetInnerHTML={{ __html: svg }} /> : null;
}

const PIN = "atg:book-video-pin";
const TAKE = /^(?=## Take this with you)/im;

const stateOf = (e: Entry) =>
  e.written
    ? e.written.approvedAt
      ? { text: "Ready", kind: "ready" }
      : { text: "To check", kind: "check" }
    : e.video
      ? { text: "Call to add", kind: "call" }
      : { text: "Notes", kind: "notes" };

export function CommentaryBook({ member = false }: { member?: boolean }) {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [at, setAt] = useState(0); // the page open: 0 opening, 1 before you read, 2 contents, then the chapters
  const [edit, setEdit] = useState<{ day: string; title: string; body: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [say, setSay] = useState("");
  const [making, setMaking] = useState(false);
  const [pdfSay, setPdfSay] = useState("");
  const [jump, setJump] = useState<{ at: number; n: number } | null>(null);
  // The video stays at the top while the chapter scrolls, unless it's let go (remembered on this device).
  const [pinned, setPinned] = useState(true);
  useEffect(() => {
    try {
      setPinned(window.localStorage.getItem(PIN) !== "0");
    } catch {
      // private window
    }
  }, []);
  const pin = useCallback((on: boolean) => {
    setPinned(on);
    try {
      window.localStorage.setItem(PIN, on ? "1" : "0");
    } catch {
      // not remembered
    }
  }, []);
  const playAt = useCallback(
    (sec: number) => {
      setPinned(true); // or it would play out of sight
      setJump((j) => ({ at: sec, n: (j?.n ?? 0) + 1 }));
    },
    [],
  );
  const [turn, setTurn] = useState<"next" | "back">("next");
  const top = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      if (member) {
        const { chapters = [] } = await json<{ chapters?: Shared[] }>("/api/study/read?book=1");
        setEntries(
          chapters.map((c): Entry => ({
            day: c.day,
            n: planDay(c.day).n,
            title: c.title,
            reading: readingOf(c.refs),
            notes: [],
            video: parseYouTube(c.video)?.id ?? null,
            written: { day: c.day, title: c.title, body: c.body, checks: "", approvedAt: 1, wovenAt: 0, updatedAt: 0 },
            fresh: [],
            words: c.words,
            names: c.names,
          })),
        );
        setFailed(false);
        return;
      }
      const [n, d, c, w, m] = await Promise.all([
        json<{ notes?: StudyNote[] }>("/api/study-notes"),
        json<{ days?: StudyDay[] }>("/api/study-days"),
        json<{ chapters?: Chapter[] }>("/api/commentary"),
        json<{ words?: BibleWord[] }>("/api/words").catch(() => ({ words: [] })),
        json<{ names?: SavedName[] }>("/api/study-names").catch(() => ({ names: [] })),
      ]);
      const days = new Map((d.days ?? []).map((x) => [x.day, x]));
      const written = new Map((c.chapters ?? []).map((x) => [x.day, x]));
      const byDay = new Map<string, StudyNote[]>();
      // His private notes never go in the book.
      for (const x of n.notes ?? []) if (x.day && !x.deletedAt && !x.private && !before(x.day, x.createdAt)) byDay.set(x.day, [...(byDay.get(x.day) ?? []), x]);
      const words = (w.words ?? []).filter((x) => x.day && !x.deletedAt && !before(x.day, Date.parse(x.createdAt)));
      const names = (m.names ?? []).filter((x) => !x.deletedAt && !before(x.day, x.createdAt));
      for (const day of [...written.keys(), ...words.map((x) => x.day!), ...names.map((x) => x.day)]) if (!byDay.has(day)) byDay.set(day, []);
      setEntries(
        [...byDay]
          .map(([day, list]): Entry => {
            const w = written.get(day);
            // The same note saved twice is printed once.
            const notes = [...new Map(list.map((x) => [`${x.book} ${x.chapter} ${x.verse} ${x.text.trim()}`, x])).values()].sort(
              (a, b) =>
                (a.book ?? 0) - (b.book ?? 0) || (a.chapter ?? 0) - (b.chapter ?? 0) || (a.verse ?? 0) - (b.verse ?? 0) || (a.position ?? a.seq) - (b.position ?? b.seq),
            );
            return {
              day,
              n: planDay(day).n,
              title: w?.title || days.get(day)?.title || "",
              reading: readingOf(list),
              notes,
              video: parseYouTube(days.get(day)?.video)?.id ?? null,
              written: w,
              fresh: w ? notes.filter((x) => x.updatedAt > w.wovenAt) : [],
              words: words.filter((x) => x.day === day),
              names: names.filter((x) => x.day === day),
            };
          })
          .sort((a, b) => a.n - b.n),
      );
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [member]);
  useEffect(() => void load(), [load]);

  const pages = 3 + (entries?.length ?? 0);
  const go = useCallback(
    (p: number) => {
      const next = Math.max(0, Math.min(pages - 1, p));
      if (next === at) return;
      setTurn(next > at ? "next" : "back");
      setAt(next);
      setJump(null);
      setEdit(null);
      setSay("");
      const e = entries?.[next - 3];
      window.history.replaceState(null, "", e ? `#day-${e.n}` : window.location.pathname);
      window.setTimeout(() => top.current?.scrollIntoView({ behavior: "instant", block: "start" }), 0);
    },
    [pages, entries, at],
  );

  // Turn the page with the arrow keys, or a swipe - not while he's writing.
  const editingNow = Boolean(edit);
  useEffect(() => {
    if (editingNow) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.defaultPrevented) return;
      if ((e.target as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable], [role=dialog]")) return;
      e.preventDefault();
      go(e.key === "ArrowRight" ? at + 1 : at - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, at, editingNow]);
  const from = useRef<{ x: number; y: number; t: number } | null>(null);
  const swipe = {
    onTouchStart: (e: React.TouchEvent) => {
      const t = e.touches[0];
      // The very edge is the phone's own "go back".
      const edge = t.clientX < 24 || t.clientX > window.innerWidth - 24;
      from.current = e.touches.length === 1 && !editingNow && !edge ? { x: t.clientX, y: t.clientY, t: Date.now() } : null;
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const s = from.current;
      from.current = null;
      if (!s || window.getSelection()?.toString()) return;
      const dx = e.changedTouches[0].clientX - s.x;
      const dy = e.changedTouches[0].clientY - s.y;
      if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.8 || Date.now() - s.t > 800) return;
      go(dx < 0 ? at + 1 : at - 1);
    },
  };

  // #day-2 opens that chapter, once - a refresh stays where he was.
  const opened = useRef(false);
  useEffect(() => {
    if (!entries) return;
    const open = () => {
      const n = Number(window.location.hash.match(/^#day-(\d+)$/)?.[1]);
      const i = entries.findIndex((e) => e.n === n);
      if (i >= 0) setAt(3 + i);
    };
    if (!opened.current) open();
    opened.current = true;
    // From the bell, with the book already open.
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, [entries]);

  async function save(change: Partial<{ title: string; body: string; approved: boolean }> & { day: string }, done: string) {
    setBusy(true);
    try {
      const r = await fetch("/api/commentary", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(change) });
      const d = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) throw new Error(d.error);
      await load();
      setEdit(null);
      setSay(done);
    } catch (e) {
      setSay((e instanceof Error && e.message) || "Couldn't save that - check your connection.");
    } finally {
      setBusy(false);
    }
  }

  async function tell(day: string) {
    setBusy(true);
    try {
      const r = await fetch("/api/commentary", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tell: day }) });
      const d = (await r.json().catch(() => ({}))) as { error?: string; told?: boolean; devices?: number };
      if (!r.ok) throw new Error(d.error);
      setSay(d.told ? `✓ Members told. It's under the 🔔 in their study${d.devices ? `, and ${d.devices} ${d.devices === 1 ? "phone gets" : "phones get"} an alert` : ""}.` : "Members have already been told about this chapter.");
    } catch (e) {
      setSay((e instanceof Error && e.message) || "Couldn't tell them - check your connection.");
    } finally {
      setBusy(false);
    }
  }

  if (failed && !entries) return <p className="dash-word-hint">Couldn&apos;t open the book - check your connection and refresh.</p>;
  if (!entries) return <p className="dash-word-hint">Opening the book…</p>;

  async function download() {
    if (!top.current) return;
    setMaking(true);
    setPdfSay("");
    try {
      const { bookPdf } = await import("@/lib/study/book-pdf");
      const url = URL.createObjectURL(await bookPdf(top.current));
      const a = document.createElement("a");
      a.href = url;
      a.download = "The Study - Commentary.pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setPdfSay("✓ Downloaded. Look in your Downloads for \"The Study - Commentary\".");
    } catch (e) {
      console.error("book pdf:", e);
      setPdfSay("Couldn't make the PDF. Check your connection and try again.");
    } finally {
      setMaking(false);
    }
  }

  const shown = (i: number) => `book-page ${at === i ? "" : "is-away"}`;
  const ready = entries.filter((e) => e.written?.approvedAt).length;

  return (
    <div className="book" ref={top} data-turn={turn} {...swipe}>
      <PlayAt.Provider value={playAt}>
      <div className="book-sides no-print">
        <button type="button" onClick={() => go(at - 1)} disabled={at === 0} aria-label="Turn back a page" title="Back (or press ←)">
          ‹
        </button>
        <button type="button" onClick={() => go(at + 1)} disabled={at >= pages - 1} aria-label="Turn to the next page" title="Next (or press →)">
          ›
        </button>
      </div>
      <div className="book-bar no-print">
        <button type="button" className="dash-btn dash-btn-ghost" onClick={() => go(at - 1)} disabled={at === 0} aria-label="Page before">
          ‹
        </button>
        <select className="book-pick" value={at} onChange={(e) => go(Number(e.target.value))} aria-label="Go to a day">
          <option value={0}>Cover</option>
          <option value={1}>Before You Read</option>
          <option value={2}>Contents</option>
          {entries.map((e, i) => (
            <option key={e.day} value={3 + i}>
              Day {e.n} · {e.title || e.reading || "Notes"}
            </option>
          ))}
        </select>
        <button type="button" className="dash-btn dash-btn-ghost" onClick={() => go(at + 1)} disabled={at >= pages - 1} aria-label="Next page">
          ›
        </button>
        <span className="flex-1" />
        <button type="button" className="dash-btn dash-btn-primary" onClick={() => void download()} disabled={making} aria-label="Download PDF">
          {making ? (
            "Making it…"
          ) : (
            <>
              <span className="book-wide">Download</span>PDF
            </>
          )}
        </button>
        <button type="button" className="dash-btn dash-btn-ghost book-print" onClick={() => window.print()}>
          Print
        </button>
      </div>
      <p className="dash-word-hint no-print book-private">
        {member
          ? "New chapters are added as we finish them."
          : `Members can read the chapters you've approved: ${ready} of ${entries.length}. Only you see the rest.`}
      </p>
      {pdfSay && (
        <p className="dash-word-hint no-print book-private" role="status">
          {pdfSay}
        </p>
      )}

      {/* ── The opening page ── */}
      <section className={`${shown(0)} book-cover`} aria-label="Opening page">
        {/* A book to open: its cover, pages and back (flat when printed). */}
        <div className="book-3d" onClick={() => go(1)}>
          <div className="book-3d-back no-print" aria-hidden />
          <div className="book-3d-pages no-print" aria-hidden />
        <div className="book-cover-in">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/media/dove-light.webp" alt="" width={229} height={275} />
          <div className="book-cover-brand">All The Glory</div>
          <h1>The Study</h1>
          <p className="book-cover-sub">A Commentary Through the Bible, in the Order It Happened</p>
          <p className="book-cover-by">Daniel with Reggie</p>
        </div>
        </div>
        <button type="button" className="dash-btn dash-btn-primary book-open no-print" onClick={() => go(1)}>
          Open the book
        </button>
        <p className="book-swipe no-print">Swipe to turn the pages</p>
      </section>

      {/* ── Before you read ── */}
      <section className={`${shown(1)} book-before`} aria-label="Before you read">
        <h2>Before You Read</h2>
        {HUMAN_NOTE.split(/(?<=\.) (?=We're still)/).map((p) => (
          <p key={p}>{p}</p>
        ))}
        <p className="book-before-how">
          Each chapter is one day&apos;s reading. Where you see <span className="book-call">▶ 4:15</span>, that part comes from our call.{" "}
          <span className="no-print">Tap it, and the video at the top of the chapter plays from that minute.</span>
          <span className="book-paper">Scan the code at the start of the chapter to watch it.</span>
        </p>
      </section>

      {/* ── Contents ── */}
      <section className={`${shown(2)} book-contents`} aria-label="Contents">
        <h2>Contents</h2>
        {entries.length === 0 && <p>{member ? "The first chapters are on their way." : "No notes yet. Write on a day in Study Notes, and its chapter starts here."}</p>}
        <ol>
          {entries.map((e, i) => {
            const s = stateOf(e);
            return (
              <li key={e.day}>
                <button type="button" onClick={() => go(3 + i)}>
                  <span className="book-contents-n">Day {e.n}</span>
                  <span className="book-contents-t">
                    {e.title || e.reading || "Notes"}
                    {e.title && e.reading && <em>{e.reading}</em>}
                  </span>
                  {!member && <span className={`book-state is-${s.kind} no-print`}>{e.fresh.length ? `${e.fresh.length} new` : s.text}</span>}
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      {/* ── The chapters ── */}
      {entries.map((e, i) => {
        const open = at === 3 + i;
        const editing = open && edit?.day === e.day ? edit : null;
        return (
          <section key={e.day} className={`${shown(3 + i)} book-chapter`} aria-label={`Day ${e.n}`}>
            <header className="book-chapter-head">
              <div>
                <div className="book-chapter-day">
                  Day {e.n}
                  {e.reading && ` · ${e.reading}`}
                </div>
                <h2>{e.title || e.reading || `Day ${e.n}`}</h2>
                {e.video && (
                  <a className="book-watch book-paper" href={`https://youtu.be/${e.video}`} target="_blank" rel="noreferrer">
                    ▶ Watch the Call
                  </a>
                )}
              </div>
              {e.video && <Scan url={`https://youtu.be/${e.video}`} />}
            </header>

            {open && e.video && (
              <>
                <p className="book-video-links no-print">
                  <a href={`https://youtu.be/${e.video}`} target="_blank" rel="noreferrer">
                    Open in YouTube ↗
                  </a>
                  <a href={subscribeUrl} target="_blank" rel="noreferrer">
                    Subscribe ↗
                  </a>
                </p>
                <div className={`book-video no-print ${pinned ? "is-pinned" : ""}`}>
                  <DayVideo url={`https://youtu.be/${e.video}`} label="Watch Daniel and Reggie's call" links={false} jump={jump} />
                  <button type="button" className="book-video-pin" title={pinned ? "Let the video scroll away" : "Keep the video in view"} onClick={() => pin(!pinned)}>
                    {pinned ? "Unpin" : "📌 Keep at the top"}
                  </button>
                </div>
              </>
            )}

            {open && !member && (
              <div className="book-owner no-print">
                {e.written ? (
                  <>
                    {e.written.checks && !e.written.approvedAt && (
                      <details className="book-checks">
                        <summary>Check these before you approve it</summary>
                        <Written text={e.written.checks} video={e.video} />
                      </details>
                    )}
                    {e.fresh.length > 0 && (
                      <details className="book-checks" open>
                        <summary>
                          {e.fresh.length} {e.fresh.length === 1 ? "note" : "notes"} added or changed since this was written
                        </summary>
                        <FromNotes notes={e.fresh} />
                      </details>
                    )}
                    {!editing && (
                      <div className="book-owner-row">
                        <button type="button" className={`dash-btn ${e.written.approvedAt ? "dash-btn-ghost" : "dash-btn-primary"}`} disabled={busy} onClick={() => void save({ day: e.day, approved: !e.written!.approvedAt }, e.written!.approvedAt ? "Members can't read it any more." : "✓ Approved. Members can read it now.")}>
                          {e.written.approvedAt ? "✓ Approved - undo" : "Approve this chapter"}
                        </button>
                        <button type="button" className="dash-btn dash-btn-ghost" onClick={() => setEdit({ day: e.day, title: e.written!.title, body: e.written!.body })}>
                          Edit
                        </button>
                        {e.written.approvedAt && (
                          <button type="button" className="dash-btn dash-btn-ghost" disabled={busy} onClick={() => void tell(e.day)}>
                            🔔 Tell members
                          </button>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="dash-word-hint">
                    {e.video ? "These are your notes as they stand. The call hasn't been woven in yet." : "These are your notes as they stand. Add the video on this day once the call is up."}
                  </p>
                )}
                {say && (
                  <p className="dash-word-hint" role="status">
                    {say}
                  </p>
                )}
              </div>
            )}

            {editing ? (
              <form
                className="book-edit no-print"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  void save({ day: e.day, title: editing.title, body: editing.body }, "✓ Saved.");
                }}
              >
                <input className="dash-input" value={editing.title} onChange={(ev) => setEdit({ ...editing, title: ev.target.value })} aria-label="Chapter title" />
                <textarea className="dash-textarea" rows={24} value={editing.body} onChange={(ev) => setEdit({ ...editing, body: ev.target.value })} aria-label="The chapter" />
                <p className="dash-word-hint">Leave an empty line between paragraphs. {"{v 4:15}"} links to that minute of the call.</p>
                <div className="book-owner-row">
                  <button type="submit" className="dash-btn dash-btn-primary" disabled={busy}>
                    {busy ? "Saving…" : "Save"}
                  </button>
                  <button type="button" className="dash-btn dash-btn-ghost" onClick={() => setEdit(null)}>
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="book-text">
                {/* The words and names go before "Take This with You". */}
                {e.written ? <Written text={e.written.body.split(TAKE)[0]} video={e.video} /> : <FromNotes notes={e.notes} />}
                <WordsAndNames words={e.words} names={e.names} />
                {e.written && <Written text={e.written.body.split(TAKE).slice(1).join("")} video={e.video} />}
              </div>
            )}

            {open && !editing && (
              <nav className="book-next no-print">
                <button type="button" onClick={() => go(at - 1)}>
                  ‹ {i ? `Day ${entries[i - 1].n}` : "Contents"}
                </button>
                {i > 0 && (
                  <button type="button" onClick={() => go(2)}>
                    Contents
                  </button>
                )}
                {i < entries.length - 1 && (
                  <button type="button" onClick={() => go(at + 1)}>
                    Day {entries[i + 1].n} ›
                  </button>
                )}
              </nav>
            )}
          </section>
        );
      })}

      <p className="book-credit">Scripture from the Berean Standard Bible (public domain).</p>
      </PlayAt.Provider>
    </div>
  );
}
