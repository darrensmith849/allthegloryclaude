// Choosing the Hebrew and Greek words behind an English word, and verses that
// use them - the part of word research that needs no internet. Used by the
// server (word-fill.ts) and, with the copy of the data kept on a device, by
// lib/study/offline-words.ts.

import { isOldTestament, parseRef, type VerseRef } from "./bible-books";
import { soundOf, type Lexicon } from "./lexicon";
import { LITTLE_WORDS } from "./little-words";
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

// Words the KJV doesn't use ("Nephilim"), and terms of two words or more
// ("sons of God") - from a modern Bible tagged with Strong's numbers
// (scripts/build-modern-words.mjs).
export interface ModernData {
  words: Record<string, [string, number][]>;
  phrases: Record<string, [string, number, string][]>; // "H1121+H430", times, "1.6.2 1.6.4"
}
export const NO_MODERN: ModernData = { words: {}, phrases: {} };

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
  // The KJV's spelling: favor - favour, honored - honoured.
  for (const f of [...forms]) if (/[a-z]{2}or(?:$|s$|ed$|ing$|able$)/.test(f)) forms.add(f.replace(/or(?=$|s$|ed$|ing$|able$)/, "our"));
  return [...forms];
}

// Further off, for when none of those are found: reply - replied - replying.
function looserForms(word: string): string[] {
  const w = word.trim().toLowerCase();
  const stems = new Set([w, w.replace(/ied$|ies$/, "y"), w.replace(/(?:ed|ing|es|er|ly|ness)$/, ""), w.replace(/(.)\1(?:ed|ing)$/, "$1")]);
  const out = new Set<string>();
  for (const s of stems) {
    if (s.length < 3) continue;
    const y = s.replace(/y$/, "i");
    const e = s.replace(/e$/, "");
    for (const f of [s, `${s}s`, `${s}e`, `${e}ed`, `${e}ing`, `${y}ed`, `${y}es`, `${s}${s.slice(-1)}ed`]) out.add(f);
  }
  return [...out];
}

// What's left of a term once the little words are out: ["sons", "god"].
export function mainWords(text: string): string[] {
  const all = (text.replace(/[’‘]/g, "'").toLowerCase().match(/[\p{L}]+(?:[-'][\p{L}]+)*/gu) ?? []).map((w) => w.replace(/'s$|'$/g, "")).filter(Boolean);
  const main = all.filter((w) => !LITTLE_WORDS.has(w));
  return main.length ? main : all;
}

// One word of a term, with the Hebrew or Greek word behind it.
export interface TermPart {
  word: string;
  entry: StrongsEntry;
}

export interface Ranked {
  hebrew: StrongsEntry[];
  greek: StrongsEntry[];
  usage: Map<string, number>;
  // A term that's more than one word in the original: each of them, in order.
  parts?: Partial<Record<WordLanguage, TermPart[]>>;
  refs?: VerseRef[]; // verses that say the whole term
}

const toRefs = (s: string): VerseRef[] =>
  s.split(" ").filter(Boolean).map((x) => {
    const [book, chapter, verse] = x.split(".").map(Number);
    return { book, chapter, verses: [verse] };
  });

export function makePicker(USAGE: UsageData, { searchFullLexicon, searchBySound, kjvRenderings }: Lexicon, MODERN: ModernData = NO_MODERN) {
  const byNumber = (n: string) => CURATED.find((e) => e.number === n) ?? searchFullLexicon(n, 1).find((e) => e.number === n);

  // The same from the modern Bible, for words the KJV doesn't have.
  function modernUsage(word: string): Map<string, number> {
    for (const forms of [wordForms(word), looserForms(word)]) {
      const out = new Map<string, number>();
      for (const f of forms) for (const [num, times] of MODERN.words[f] ?? []) out.set(num, (out.get(num) ?? 0) + times);
      if (out.size) return out;
      if (forms.length > 3) for (const f of forms) for (const [num, times] of USAGE.words[f] ?? []) out.set(num, (out.get(num) ?? 0) + times);
      if (out.size) return out;
    }
    return new Map();
  }

  // Strong's number -> times the KJV renders it as this word (or its plural).
  function kjvUsage(word: string): Map<string, number> {
    const out = new Map<string, number>();
    for (const f of wordForms(word)) {
      for (const [num, times] of USAGE.words[f] ?? []) out.set(num, (out.get(num) ?? 0) + times);
    }
    return out;
  }

  function rankCandidates(word: string): Ranked {
    const main = mainWords(word);
    if (main.length > 1 && !/^[GH]?\d+$/i.test(word.trim())) return rankTerm(word, main);
    return rankWord(main.length === 1 && /\s/.test(word.trim()) ? main[0] : word);
  }

  // A term of two words or more: as the Bible says it if it does, else word by word.
  function rankTerm(term: string, main: string[]): Ranked {
    const forms = (w: string) => wordForms(w);
    const keys = new Set<string>([main.join(" ")]);
    for (const a of forms(main[0])) for (const z of forms(main[main.length - 1])) keys.add([a, ...main.slice(1, -1), z].join(" "));
    const whole = rankWord(term.trim());
    const each = main.slice(0, 3).map((w) => ({ word: w, r: rankWord(w) }));
    const usage = new Map<string, number>();
    const parts: Ranked["parts"] = {};
    const refs: VerseRef[] = [];
    const list = (lang: WordLanguage): StrongsEntry[] => {
      const L = lang === "hebrew" ? "H" : "G";
      // As typed; or another form of it ("son of God" for "sons of God") when
      // that's the same word - "images of gods" isn't "image of God".
      const exact = (MODERN.phrases[main.join(" ")] ?? []).filter(([n]) => n.startsWith(L));
      const first = each[0].r[lang][0]?.number;
      const said = exact.length
        ? [...exact]
        : [...keys].flatMap((k) => MODERN.phrases[k] ?? []).filter(([n]) => n.startsWith(L) && (!n.includes("+") || n.split("+")[0] === first));
      const best = said.sort((a, b) => b[1] - a[1])[0];
      let found: TermPart[] = [];
      if (best) {
        const nums = best[0].split("+");
        // Which English word goes with which: the one that's used for it, else by place.
        const entries = nums.map(byNumber).filter((e): e is StrongsEntry => Boolean(e));
        const left = [...main];
        found = entries.map((entry, i) => {
          if (entries.length === 1) return { word: main.join(" "), entry };
          const at = left.findIndex((w) => each.find((x) => x.word === w)?.r[lang].some((e) => e.number === entry.number));
          const word = left.splice(at >= 0 ? at : 0, 1)[0] ?? main[Math.min(i, main.length - 1)];
          return { word, entry };
        });
        refs.push(...toRefs(best[2]));
        if (found[0]) usage.set(found[0].entry.number, best[1]);
      }
      // Strong's itself gives some terms in full ("burnt offering").
      const given = whole[lang].find((e) => kjvRenderings(e.number).map(foldText).includes(foldText(term.trim())));
      if (!found.length && given) found = [{ word: main.join(" "), entry: given }];
      if (!found.length) found = each.flatMap(({ word, r }) => (r[lang][0] ? [{ word, entry: r[lang][0] }] : []));
      // The same Hebrew or Greek word twice is one word.
      found = found.filter((p, i, a) => a.findIndex((x) => x.entry.number === p.entry.number) === i);
      if (found.length > 1) parts[lang] = found;
      const pool = [...found.map((p) => p.entry), ...(given ? [given] : []), ...each.flatMap(({ r }) => r[lang].slice(0, 3))];
      return pool.filter((e, i) => pool.findIndex((x) => x.number === e.number) === i).slice(0, PER_LANGUAGE);
    };
    return { hebrew: list("hebrew"), greek: list("greek"), usage, parts, refs };
  }

  function rankWord(word: string): Ranked {
    const q = foldText(word).trim();
    const primary = primaryWordsFor(word);
    let usage = kjvUsage(word);
    if (!usage.size && !primary.length) usage = modernUsage(word);

    const pool = new Map<string, StrongsEntry>();
    const add = (e: StrongsEntry | undefined) => {
      if (e?.number && !pool.has(e.number)) pool.set(e.number, e);
    };
    primary.forEach((n) => add(byNumber(n)));
    [...usage.keys()].forEach((n) => add(byNumber(n)));
    searchStrongs(word).forEach(add);
    searchFullLexicon(word, 60).forEach(add);
    // Typed as it sounds in Hebrew or Greek.
    const sounds = usage.size || primary.length ? [] : [...CURATED.filter((e) => soundOf(e.translit) === soundOf(word)), ...searchBySound(word)];
    sounds.forEach(add);
    const sounded = new Set(sounds.map((e) => e.number));

    // Lower is better.
    const score = (e: StrongsEntry): number => {
      // By number, or a Hebrew / Greek word typed as it is ("men" is English
      // first, though there's a Hebrew mên).
      if (e.number.toLowerCase() === q || (foldText(e.translit) === q && (isCurated(e) || !usage.size))) return -100_000;
      const main = primary.indexOf(e.number);
      if (main >= 0) return -50_000 + main;
      const times = usage.get(e.number) ?? 0;
      if (times > 0) return -times;
      const renderings = (isCurated(e) ? e.english : kjvRenderings(e.number)).map(foldText);
      if (sounded.has(e.number)) return -1;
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
    termRefs: VerseRef[] = [], // verses that say the whole term
  ): VerseRef[] {
    const out: VerseRef[] = [];
    const push = (r: VerseRef | null) => {
      if (!r || isOldTestament(r.book) !== (lang === "hebrew")) return;
      if (out.some((o) => o.book === r.book && o.chapter === r.chapter && o.verses[0] === r.verses[0])) return;
      out.push(r);
    };
    push(userRef);
    termRefs.forEach(push);
    if (isCurated(entry)) entry.examples.forEach((ex) => push(parseRef(ex.ref)));
    const forms = wordForms(mainWords(word)[0] ?? word);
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

// A term's meaning, word by word: "Two words together. Sons - bên: A son …"
export function termMeaning(parts: TermPart[], define: (e: StrongsEntry) => string): string {
  const count = ["", "", "Two", "Three"][parts.length] ?? String(parts.length);
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const end = (s: string) => (/[.!?…]$/.test(s) ? s : `${s}.`);
  return [`${count} words together.`, ...parts.map((p) => `${cap(p.word)} - ${p.entry.translit} (${p.entry.number}): ${end(define(p.entry))}`)].join(" ");
}
