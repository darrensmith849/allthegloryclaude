// Full Strong's lexicon search. The curated lexicon in strongs.ts gives
// rich, pastoral results for ~40 of the most-studied words. This file is
// the fallback that ensures EVERY word lookup returns at least something -
// it searches 5,523 Greek + 8,674 Hebrew entries from the openscriptures
// Strong's dictionary (CC-BY-SA, derived from public-domain 1890 text).
//
// The JSON is 1.7 MB and is imported once at module-load on the server.
// Never import this file in the browser: with no internet, the same search
// (./lexicon.ts) runs over the copy kept on the device instead.

import { makeLexicon, type LexData } from "./lexicon";
import lex from "./data/strongs-lex.json";

export const LEXICON = makeLexicon(lex as unknown as LexData);
export const { searchFullLexicon, kjvRenderings, lexiconDefinition } = LEXICON;
