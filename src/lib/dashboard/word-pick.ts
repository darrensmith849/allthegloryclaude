// Choosing the Hebrew and Greek words behind an English word, and verses that
// use them - the part of word research that needs no internet. Used by the
// server (word-fill.ts) and, with the copy of the data kept on a device, by
// lib/study/offline-words.ts.

import { isOldTestament, parseRef, type VerseRef } from "./bible-books";
import type { Lexicon } from "./lexicon";
import { primaryWordsFor } from "./primary-words";
import { getAllStrongs, searchStrongs, type StrongsEntry } from "./strongs";
import type { WordLanguage } from "./types";
import { foldText, type WordCandidate } from "./words";

const PER_LANGUAGE = 6;
const VERSE_CANDIDATES = 4;

export interface UsageData {
  words: Record<string, [string, number][]>;
  refs: Record<string, string>;
}

const CURATED = getAllStrongs();
export const isCurated = (e: StrongsEntry) => CURATED.includes(e);

export function toCandidate(e: StrongsEntry): WordCandidate {
  return {
    number: e.number,
    language: e.language,
    translit: e.translit,
    original: e.original,
    gloss: e.gloss,
  };
}

function wordForms(word: string): string[] {
  const w = word.trim().toLowerCase();
  const forms = new Set([w]);
  if (w.endsWith("ies")) forms.add(`${w.slice(0, -3)}y`);
  else if (w.endsWith("y")) forms.add(`${w.slice(0, -1)}ies`);
  if (w.endsWith("s")) forms.add(w.slice(0, -1));
  else forms.add(`${w}s`);
  return [...forms];
}

export interface Ranked {
  hebrew: StrongsEntry[];
  greek: StrongsEntry[];
  usage: Map<string, number>;
}

export function makePicker(USAGE: UsageData, { searchFullLexicon, kjvRenderings }: Lexicon) {
  // Strong's number -> times the KJV renders it as this word (or its plural).
  function kjvUsage(word: string): Map<string, number> {
    const out = new Map<string, number>();
    for (const f of wordForms(word)) {
      for (const [num, times] of USAGE.words[f] ?? []) out.set(num, (out.get(num) ?? 0) + times);
    }
    return out;
  }

  function rankCandidates(word: string): Ranked {
    const q = foldText(word).trim();
    const primary = primaryWordsFor(word);
    const usage = kjvUsage(word);
    const byNumber = (n: string) =>
      CURATED.find((e) => e.number === n) ?? searchFullLexicon(n, 1).find((e) => e.number === n);

    const pool = new Map<string, StrongsEntry>();
    const add = (e: StrongsEntry | undefined) => {
      if (e?.number && !pool.has(e.number)) pool.set(e.number, e);
    };
    primary.forEach((n) => add(byNumber(n)));
    [...usage.keys()].forEach((n) => add(byNumber(n)));
    searchStrongs(word).forEach(add);
    searchFullLexicon(word, 60).forEach(add);

    // Lower is better.
    const score = (e: StrongsEntry): number => {
      if (e.number.toLowerCase() === q || foldText(e.translit) === q) return -100_000;
      const main = primary.indexOf(e.number);
      if (main >= 0) return -50_000 + main;
      const times = usage.get(e.number) ?? 0;
      if (times > 0) return -times;
      const renderings = (isCurated(e) ? e.english : kjvRenderings(e.number)).map(foldText);
      const exact = renderings.indexOf(q);
      if (exact >= 0) return (isCurated(e) ? 1 : 10) + exact;
      return 60;
    };

    const sorted = [...pool.values()]
      .map((e, i) => ({ e, s: score(e) + i * 1e-6 }))
      .sort((a, b) => a.s - b.s)
      .map((x) => x.e);
    return {
      hebrew: sorted.filter((e) => e.language === "hebrew").slice(0, PER_LANGUAGE),
      greek: sorted.filter((e) => e.language === "greek").slice(0, PER_LANGUAGE),
      usage,
    };
  }

  // Verses to choose key verses from: the user's own verse, the curated
  // examples, then KJV occurrences - preferring ones where the KJV shows
  // this English word - all in the testament of the language.
  function verseCandidates(
    lang: WordLanguage,
    entry: StrongsEntry,
    word: string,
    userRef: VerseRef | null,
  ): VerseRef[] {
    const out: VerseRef[] = [];
    const push = (r: VerseRef | null) => {
      if (!r || isOldTestament(r.book) !== (lang === "hebrew")) return;
      if (out.some((o) => o.book === r.book && o.chapter === r.chapter && o.verses[0] === r.verses[0])) return;
      out.push(r);
    };
    push(userRef);
    if (isCurated(entry)) entry.examples.forEach((ex) => push(parseRef(ex.ref)));
    const forms = wordForms(word);
    const occurrences = (USAGE.refs[entry.number] ?? "")
      .split(" ")
      .filter(Boolean)
      .map((s) => {
        const [loc, english] = s.split(":");
        const [book, chapter, verse] = loc.split(".").map(Number);
        return { ref: { book, chapter, verses: [verse] }, matches: forms.includes(english) };
      })
      .sort((a, b) => Number(b.matches) - Number(a.matches));
    occurrences.forEach((o) => push(o.ref));
    return out.slice(0, VERSE_CANDIDATES);
  }

  return { rankCandidates, verseCandidates };
}
