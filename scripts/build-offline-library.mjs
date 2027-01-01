// Builds public/study/library/v1/ - what word research and the Bible need to
// work with no internet (src/lib/study/library.ts). Kept on members' devices,
// so if anything here changes, make a new version folder (v2) and change
// LIBRARY in src/lib/study/library.ts and public/offline-sw.js.
//
//   node scripts/build-offline-library.mjs <BSB.json>
//
// BSB.json: the Berean Standard Bible (public domain), from
// github.com/scrollmapper/bible_databases, formats/json/BSB.json.
//   bible.json - [book][chapter][verse] text, all counted from 0
//   lex.json, usage.json - Strong's and the KJV word counts, as the server uses
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const out = "public/study/library/v1";
mkdirSync(out, { recursive: true });
const { books } = JSON.parse(readFileSync(process.argv[2], "utf8"));
if (books.length !== 66) throw new Error(`Expected 66 books, got ${books.length}`);
const bible = books.map((b) =>
  b.chapters.map((c) => {
    const verses = [];
    for (const v of c.verses) verses[v.verse - 1] = v.text.replace(/\s+/g, " ").trim();
    return Array.from(verses, (t) => t ?? "");
  }),
);
writeFileSync(`${out}/bible.json`, JSON.stringify(bible));
copyFileSync("src/lib/dashboard/data/strongs-lex.json", `${out}/lex.json`);
copyFileSync("src/lib/dashboard/data/strongs-usage.json", `${out}/usage.json`);
