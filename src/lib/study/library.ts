"use client";

// The Bible on the device, for no internet: the whole Berean Standard Bible
// (public domain - the same text /api/bible gives), with Strong's lexicon
// beside it for word research (./offline-words.ts). About 3 MB, fetched once
// in the background by the service worker (public/offline-sw.js) from
// public/study/library/. With internet, the site's own answers always come
// first; this steps in only when they can't be reached.

import { BOOKS } from "@/lib/dashboard/bible-books";
import { parsePassage } from "@/lib/dashboard/notes";

const LIBRARY = "/study/library/v1"; // also in public/offline-sw.js

const files = new Map<string, Promise<unknown>>();
// A library file from the device; throws if it isn't there and there's no internet.
export function libraryFile<T>(name: "bible" | "lex" | "usage" | "modern" | "line" | "order"): Promise<T> {
  let p = files.get(name);
  if (!p) {
    p = fetch(`${LIBRARY}/${name}.json`).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    });
    p.catch(() => files.delete(name));
    files.set(name, p);
  }
  return p as Promise<T>;
}

type Bible = string[][][]; // [book - 1][chapter - 1][verse - 1]
const label = (book: number, chapter: number, verse?: number) => `${BOOKS[book - 1]} ${chapter}${verse ? `:${verse}` : ""}`;

export async function verseText(book: number, chapter: number, verses: number[]): Promise<string> {
  const ch = (await libraryFile<Bible>("bible"))[book - 1]?.[chapter - 1] ?? [];
  return verses
    .map((v) => ch[v - 1] ?? "")
    .filter(Boolean)
    .join(" ");
}

const answer = (body: unknown, status = 200) => Response.json(body, { status });

// The same answers as GET /api/bible?q=, from the device.
async function lookUp(q: string): Promise<Response> {
  const bible = await libraryFile<Bible>("bible");
  const p = /\d/.test(q) ? parsePassage(q) : null;
  if (p) {
    const from = p.verse ?? 1;
    const to = p.verse ? (p.verseEnd ?? p.verse) : Infinity;
    const results = (bible[p.book - 1]?.[p.chapter - 1] ?? [])
      .map((text, i) => ({ ref: label(p.book, p.chapter, i + 1), book: p.book, chapter: p.chapter, verse: i + 1, text }))
      .filter((v) => v.text && v.verse >= from && v.verse <= to)
      .slice(0, p.verse ? 60 : 200);
    if (!results.length) return answer({ error: `Couldn't find ${q}.` }, 404);
    const range = p.verse ? `${label(p.book, p.chapter, from)}${to > from ? `-${to}` : ""}` : label(p.book, p.chapter);
    return answer({ kind: "passage", label: range, total: results.length, results });
  }
  if (q.length < 3) return answer({ error: "Type at least three letters." }, 400);
  const find = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"), "gi");
  const results = [];
  let total = 0;
  for (let b = 0; b < bible.length; b++)
    for (let c = 0; c < bible[b].length; c++)
      for (let v = 0; v < bible[b][c].length; v++) {
        const text = bible[b][c][v];
        if (text.search(find) < 0) continue;
        total++;
        if (results.length < 30)
          results.push({ ref: label(b + 1, c + 1, v + 1), book: b + 1, chapter: c + 1, verse: v + 1, text: text.replace(find, "<mark>$&</mark>") });
      }
  return answer({ kind: "words", label: `“${q}”`, total, results });
}

// fetch("/api/bible?q=…"), or the device's own copy when that can't be reached.
export async function bibleFetch(query: string, init?: RequestInit): Promise<Response> {
  const q = query.trim().slice(0, 80);
  let failed: unknown = null;
  let r: Response | null = null;
  try {
    r = await fetch(`/api/bible?q=${encodeURIComponent(q)}`, init);
    if (r.status < 500) return r;
  } catch (e) {
    if (init?.signal?.aborted) throw e;
    failed = e;
  }
  try {
    return await lookUp(q);
  } catch {
    if (r) return r;
    throw failed;
  }
}

// fetch("/api/verse?ref=…") ("Read verse" on a note), the same way.
export async function verseFetch(ref: string): Promise<Response> {
  let failed: unknown = null;
  let r: Response | null = null;
  try {
    r = await fetch(`/api/verse?ref=${encodeURIComponent(ref)}`);
    if (r.status < 500) return r;
  } catch (e) {
    failed = e;
  }
  try {
    const d = (await (await lookUp(ref)).json()) as { label?: string; results?: { ref: string; chapter: number; verse: number; text: string }[]; error?: string };
    if (!d.results) return answer({ error: d.error });
    return answer({ reference: d.label, translation: "Berean Standard Bible", verses: d.results });
  } catch {
    if (r) return r;
    throw failed;
  }
}
