// Searching the full Strong's lexicon, over whichever copy of the data is to
// hand: the server's own (full-strongs.ts), or the one kept on a device for
// no internet (lib/study/offline-words.ts).

import type { StrongsEntry } from "./strongs";

interface LexEntry {
  l: string; // lemma - the original script
  t: string; // transliteration
  d: string; // Strong's definition
  k: string; // KJV translation glosses
}

export interface LexData {
  greek: Record<string, LexEntry>;
  hebrew: Record<string, LexEntry>;
}

// Close or drop unmatched brackets left behind by trimming, so
// "compassion (human or divine, especially active" reads properly.
function balanceParens(s: string): string {
  let depth = 0;
  let out = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") {
      if (depth === 0) continue;
      depth--;
    }
    out += ch;
  }
  return out + ")".repeat(depth);
}

function toEntry(num: string, e: LexEntry, lang: "greek" | "hebrew"): StrongsEntry {
  // Strong's definitions arrive with quirky whitespace and a habit of starting
  // with "{ ... }" for cross-references. Strip those wrappers up front.
  const rawDef = balanceParens((e.d ?? "").trim().replace(/^[{(]+|[}.]+$/g, "").trim());

  // KJV translations clean-up: split on common separators, drop punctuation-
  // only fragments, strip stray dashes ("-uously" -> "uously"), keep at most 6.
  const english = (e.k ?? "")
    .split(/[,;()[\]/]/)
    .map((s) =>
      s
        .trim()
        .replace(/^[-\s]+|[-\s.]+$/g, "")
        .replace(/^\[?idiom\]?\s*/i, ""),
    )
    .filter((s) => s.length > 1 && /[a-zA-Z]/.test(s) && !/^\W+$/.test(s))
    .slice(0, 6);

  // First sense becomes the gloss; the rest (if substantively different)
  // becomes the pastoral usage note. If the def is one short phrase, we
  // skip the usage entirely so we don't render the same sentence twice.
  let gloss = "";
  let usage = "";
  if (rawDef) {
    const firstSep = rawDef.search(/[;.](\s|$)/);
    if (firstSep > 4 && firstSep < rawDef.length - 4) {
      gloss = rawDef.slice(0, firstSep).trim();
      usage = rawDef.slice(firstSep + 1).trim().replace(/^[,.;\s]+/, "");
    } else {
      gloss = rawDef;
    }
  } else if (english.length) {
    // No definition available (cross-reference entry like G1848). Build a
    // human-readable gloss from the KJV glosses so the card isn't empty.
    gloss = `To ${english[0]}`;
    if (english.length > 1) usage = `Also rendered: ${english.slice(1).join(", ")}.`;
  }
  if (gloss) gloss = gloss.charAt(0).toUpperCase() + gloss.slice(1);

  return {
    number: num,
    language: lang,
    translit: e.t,
    original: e.l,
    gloss,
    usage,
    english,
    examples: [],
  };
}

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

// How a Hebrew or Greek word sounds, however it's spelled in English letters:
// "elohim" and "ʼĕlôhîym", "ruach" and "rûwach", "chesed" and "hesed".
export function soundOf(s: string): string {
  return norm(s)
    .replace(/[^a-z]/g, "")
    .replace(/iy|ey/g, "i")
    .replace(/ow/g, "o")
    .replace(/uw/g, "u")
    .replace(/ph/g, "f")
    .replace(/kh|ch/g, "h")
    .replace(/tz/g, "ts")
    .replace(/[qc]/g, "k")
    .replace(/w/g, "v")
    .replace(/y/g, "i")
    .replace(/(.)\1+/g, "$1")
    .replace(/h$/, "");
}

export function makeLexicon({ greek, hebrew }: LexData) {
  function searchFullLexicon(query: string, limit = 16): StrongsEntry[] {
    const raw = (query ?? "").trim();
    if (!raw) return [];
    const q = norm(raw);
    const QU = raw.toUpperCase().replace(/\s+/g, "");

    // Direct hit on Strong's number - G26, H2617, etc.
    if (/^G\d+$/.test(QU) && greek[QU]) return [toEntry(QU, greek[QU], "greek")];
    if (/^H\d+$/.test(QU) && hebrew[QU]) return [toEntry(QU, hebrew[QU], "hebrew")];
    if (/^\d+$/.test(QU)) {
      const both: StrongsEntry[] = [];
      if (greek["G" + QU]) both.push(toEntry("G" + QU, greek["G" + QU], "greek"));
      if (hebrew["H" + QU]) both.push(toEntry("H" + QU, hebrew["H" + QU], "hebrew"));
      if (both.length) return both;
    }

    // Substring scan across translit, lemma, kjv glosses, and definition.
    // Exact translit/gloss hits float to the top.
    const exact: StrongsEntry[] = [];
    const partial: StrongsEntry[] = [];
    const scan = (
      dict: Record<string, LexEntry>,
      prefix: "G" | "H",
      lang: "greek" | "hebrew",
    ) => {
      for (const num in dict) {
        const e = dict[num];
        const tr = norm(e.t || "");
        const ks = norm(e.k || "");
        const lm = norm(e.l || "");
        const df = norm(e.d || "");

        // Skip the literal alphabet entry (G1 = "Alpha", H1 doesn't apply).
        if (prefix === "G" && num === "G1") continue;

        const isExact =
          tr === q ||
          ks.split(/[,;]/).map((s) => s.trim()).includes(q) ||
          lm === q;
        const isPartial =
          tr.includes(q) || ks.includes(q) || lm.includes(q) || df.includes(q);

        if (isExact) exact.push(toEntry(num, e, lang));
        else if (isPartial) partial.push(toEntry(num, e, lang));
      }
    };
    scan(greek, "G", "greek");
    scan(hebrew, "H", "hebrew");

    // De-prioritise overly noisy partial matches: prefer translit-matches first,
    // then gloss-matches, then anywhere-matches.
    partial.sort((a, b) => {
      const tA = norm(a.translit).startsWith(q) ? 0 : 1;
      const tB = norm(b.translit).startsWith(q) ? 0 : 1;
      return tA - tB;
    });

    return [...exact, ...partial].slice(0, limit);
  }

  // Words typed as they sound ("seraphim", "torah"), Hebrew plurals too.
  let sounds: Map<string, string[]> | null = null;
  function searchBySound(query: string): StrongsEntry[] {
    if (!sounds) {
      sounds = new Map();
      for (const dict of [hebrew, greek])
        for (const num in dict) {
          const k = soundOf(dict[num].t || "");
          if (k.length > 2) sounds.set(k, [...(sounds.get(k) ?? []), num]);
        }
    }
    const k = soundOf(query);
    const keys = [k, k.replace(/(?:im|ot)$/, ""), k.replace(/s$/, "")].filter((x, i, a) => x.length > 2 && a.indexOf(x) === i);
    for (const x of keys) {
      const nums = sounds.get(x);
      if (nums) return nums.map((n) => toEntry(n, lookup(n)!, n.startsWith("G") ? "greek" : "hebrew"));
    }
    return [];
  }

  function lookup(number: string): LexEntry | undefined {
    const n = number.toUpperCase();
    return n.startsWith("G") ? greek[n] : n.startsWith("H") ? hebrew[n] : undefined;
  }

  // How the KJV renders a word, qualifiers stripped:
  // "(+ tender) mercy" -> ["mercy"]; "holy, mercy, shalt be" -> ["holy", "mercy", "shalt be"].
  function kjvRenderings(number: string): string[] {
    const e = lookup(number);
    if (!e?.k) return [];
    const out: string[] = [];
    for (const raw of e.k
      .replace(/\([^)]*\)/g, " ")
      .replace(/\[[^\]]*\]/g, " ")
      .split(/[,;]/)) {
      const s = raw
        .replace(/[+.×()]/g, " ")
        .replace(/^\s*x\s+/i, "")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
      if (s.length > 1 && /[a-z]/.test(s) && !out.includes(s)) out.push(s);
    }
    return out;
  }

  // Strong's definition made readable: the derivation clause before "i.e."
  // (full of cross-reference numbers) is dropped, stray numbers removed,
  // brackets balanced, and it ends as a sentence.
  function lexiconDefinition(number: string): string {
    const e = lookup(number);
    if (!e?.d) return "";
    let d = e.d.trim().replace(/^[{]+|[}]+$/g, "");
    const ie = d.indexOf("i.e.");
    if (ie > 0 && /[GH]\d+/.test(d.slice(0, ie))) d = d.slice(ie + 4);
    d = d
      .replace(/\b[GH]\d+\b\s*(\([^)]*\))?/g, "")
      .replace(/\(\s*\)/g, "")
      .replace(/\s+([,;.)])/g, "$1")
      .replace(/^[\s,;:.)-]+/, "")
      .replace(/\s+/g, " ")
      .trim();
    d = balanceParens(d).replace(/[,;:\s]+$/, "");
    if (!d) return "";
    d = d.charAt(0).toUpperCase() + d.slice(1);
    return /[.!?]$/.test(d) ? d : `${d}.`;
  }

  return { searchFullLexicon, searchBySound, kjvRenderings, lexiconDefinition };
}
export type Lexicon = ReturnType<typeof makeLexicon>;
