"use client";

// "Fill it in" with no internet: the Hebrew and Greek word, its meaning from
// Strong's, and verses that use it - chosen exactly as the server does
// (lib/dashboard/word-pick.ts), from the copy kept on the device
// (./library.ts). What needs the internet is left out: Thayer's and
// Brown-Driver-Briggs, the English dictionary, and the written reflection.

import { formatRef, isOldTestament, parseRef } from "@/lib/dashboard/bible-books";
import { makeLexicon, type LexData, type Lexicon } from "@/lib/dashboard/lexicon";
import type { StrongsEntry } from "@/lib/dashboard/strongs";
import type { WordLanguage } from "@/lib/dashboard/types";
import { isCurated, makePicker, NO_MODERN, termMeaning, toCandidate, type ModernData, type UsageData } from "@/lib/dashboard/word-pick";
import { repeatedIn, repeatedNote, repeatedWord, type LanguageFill, type WordFill } from "@/lib/dashboard/words";
import { libraryFile, verseText } from "./library";

export interface FillAsk {
  word: string;
  reference?: string;
  pick?: string;
  only?: string;
  quick?: boolean;
}
type Answer = WordFill & { pending?: boolean };

let tools: { lexicon: Lexicon; picker: ReturnType<typeof makePicker> } | null = null;
async function open() {
  if (!tools) {
    const [lex, usage, modern] = await Promise.all([
      libraryFile<LexData>("lex"),
      libraryFile<UsageData>("usage"),
      libraryFile<ModernData>("modern").catch(() => NO_MODERN), // not kept here yet
    ]);
    const lexicon = makeLexicon(lex);
    tools = { lexicon, picker: makePicker(usage, lexicon, modern) };
  }
  return tools;
}

const LANGS: WordLanguage[] = ["hebrew", "greek"];

async function fillHere(ask: FillAsk): Promise<Answer> {
  const { lexicon, picker } = await open();
  const word = ask.word.trim().slice(0, 80);
  const pick = (ask.pick ?? "").trim().toUpperCase();
  const typedRepeat = repeatedWord(word);
  const lookup = typedRepeat?.word ?? word;
  const ranked = picker.rankCandidates(lookup);
  const lists: Record<WordLanguage, StrongsEntry[]> = { hebrew: ranked.hebrew, greek: ranked.greek };
  const picked = pick
    ? (lists.hebrew.find((e) => e.number === pick) ??
      lists.greek.find((e) => e.number === pick) ??
      lexicon.searchFullLexicon(pick, 1).find((e) => e.number === pick))
    : undefined;
  const only: WordLanguage | null = picked?.language ?? (ask.only === "hebrew" || ask.only === "greek" ? ask.only : null);
  const userRef = parseRef((ask.reference ?? "").trim().slice(0, 80));

  const fillFor = async (lang: WordLanguage): Promise<LanguageFill | null> => {
    if (only && lang !== only) return null;
    const entry = picked?.language === lang ? picked : lists[lang][0];
    if (!entry) return null;
    const verses = await Promise.all(
      picker.verseCandidates(lang, entry, lookup, userRef, ranked.refs).map(async (r) => ({
        ref: formatRef(r.book, r.chapter, r.verses),
        text: await verseText(r.book, r.chapter, r.verses).catch(() => ""),
      })),
    );
    const parts = picked ? undefined : ranked.parts?.[lang];
    return {
      entry: toCandidate(entry),
      meaning: parts
        ? termMeaning(parts, (e) => (isCurated(e) ? e.gloss : lexicon.lexiconDefinition(e.number) || e.gloss))
        : isCurated(entry)
        ? [entry.gloss?.replace(/[.;\s]+$/, ""), entry.usage?.trim()].filter(Boolean).join(". ")
        : lexicon.lexiconDefinition(entry.number) || entry.gloss,
      meaningSource: !parts && isCurated(entry) ? "Study note" : "Strong's Concordance",
      keyVerses: verses.filter((v) => v.text).slice(0, 2),
      application: "",
      alternatives: lists[lang]
        .filter((e) => e.number !== entry.number)
        .slice(0, 5)
        .map(toCandidate),
    };
  };
  const [hebrew, greek] = await Promise.all(LANGS.map(fillFor));

  const uses = (f: LanguageFill | null) => (f ? (ranked.usage.get(f.entry.number) ?? 0) : -1);
  let primary: WordLanguage =
    only ?? (userRef ? (isOldTestament(userRef.book) ? "hebrew" : "greek") : uses(greek) > uses(hebrew) ? "greek" : "hebrew");
  if (!(primary === "hebrew" ? hebrew : greek)) primary = primary === "hebrew" ? "greek" : "hebrew";

  const here = userRef ? await verseText(userRef.book, userRef.chapter, userRef.verses).catch(() => "") : "";
  const repeat = typedRepeat ?? repeatedIn(here, lookup);
  return {
    primary,
    hebrew,
    greek,
    englishMeaning: "",
    repeated: repeat ? repeatedNote(repeat.times) : undefined,
    ai: false,
    note:
      hebrew || greek
        ? "No internet, so this is from Strong's on your device. Write your own reflection below, or fill it in again when you're back online."
        : `Couldn't find “${word}” in the Bible's words. Check the spelling, or try a Strong's number like H2617.`,
  };
}

// Asks the site to fill a word in, or works it out here when there's no internet.
export async function askFill(api: string, ask: FillAsk): Promise<Answer> {
  let r: Response;
  try {
    if (navigator.onLine === false) throw new TypeError("offline");
    r = await fetch(api, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(ask) });
  } catch {
    try {
      return await fillHere(ask);
    } catch {
      throw new Error(
        "No internet, and word research isn't saved on this device yet. Open the app online for a minute, and after that it works offline too.",
      );
    }
  }
  if (!r.ok) {
    const err = (await r.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error ?? String(r.status));
  }
  return (await r.json()) as Answer;
}
