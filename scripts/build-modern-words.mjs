// Builds public/study/library/v1/modern.json (read by the server as a file,
// not built into it - the Worker is near its size limit - and kept on
// devices for no internet): what word research needs to find words the King James Version doesn't use ("Nephilim", "Sheol") and
// terms of two words or more ("sons of God", "burnt offering").
//
//   node scripts/build-modern-words.mjs <bsb-interlinear>/public/bsb-data/display
//
// From the Berean Standard Bible with Strong's numbers (CC0), in
// github.com/BSB-publishing/bsb-interlinear.
//   words:   { nephilim: [["H5303", 3]] } - only words the KJV counts
//            (strongs-usage.json) don't already have; most used first
//   phrases: { "sons god": [["H1121+H430", 11, "1.6.2 1.6.4"]] } - the little
//            words left out (see phraseKey in word-pick.ts); said twice or more
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const dir = process.argv[2];
const USFM = "GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV".split(" ");
const LITTLE = new Set(readFileSync("src/lib/dashboard/little-words.ts", "utf8").match(/new Set\(\s*"([^"]+)"/)[1].split(" "));
const usage = JSON.parse(readFileSync("src/lib/dashboard/data/strongs-usage.json", "utf8")).words;
const lex = JSON.parse(readFileSync("src/lib/dashboard/data/strongs-lex.json", "utf8"));
// The hand-written entries (strongs.ts) aren't all in the lexicon: H430, God.
const curated = new Set(readFileSync("src/lib/dashboard/strongs.ts", "utf8").match(/\b[GH]\d+\b/g));

const tokens = (s) =>
  (s.replace(/[’‘]/g, "'").toLowerCase().match(/[a-z]+(?:[-'][a-z]+)*/g) ?? []).map((w) => w.replace(/'s$|'$/g, "")).filter(Boolean);
const words = new Map();
const phrases = new Map();
const add = (map, key, num, ref, close = false) => {
  const m = map.get(key) ?? new Map();
  const x = m.get(num) ?? { n: 0, refs: [] };
  x.n++;
  // Verses that join the words ("sons of God") before ones where they only
  // stand side by side ("my sons, whom God has given me").
  if (ref && close) x.close = [...new Set([...(x.close ?? []), ref])].slice(0, 3);
  else if (ref && x.refs.length < 3 && !x.refs.includes(ref)) x.refs.push(ref);
  m.set(num, x);
  map.set(key, m);
};

let verses = 0;
USFM.forEach((code, b) => {
  for (const f of readdirSync(`${dir}/${code}`)) {
    const chapter = Number(f.match(/(\d+)\.json$/)[1]);
    const { eng } = JSON.parse(readFileSync(`${dir}/${code}/${f}`, "utf8"));
    for (const [v, segs] of Object.entries(eng)) {
      verses++;
      const ref = `${b + 1}.${chapter}.${v}`;
      // The tagged pieces that say something, in order; punctuation that ends
      // a phrase breaks the run.
      let prev = null;
      for (const [text, tag] of segs) {
        if (!tag) {
          if (/[.,;:!?—“”]/.test(text)) prev = null;
          continue;
        }
        const num = tag.replace(/[a-z]$/, "");
        const known = curated.has(num) || (num[0] === "H" ? lex.hebrew[num] : lex.greek[num]);
        const all = tokens(text).filter((w) => w !== "vvv");
        const said = all.filter((w) => !LITTLE.has(w));
        if (!said.length || !known) continue;
        for (const w of said) for (const p of new Set([w, ...w.split("-")])) if (p.length > 2 && !LITTLE.has(p)) add(words, p, num);
        if (said.length >= 2 && said.length <= 3) add(phrases, said.join(" "), num, ref);
        if (prev && prev.said.length + said.length <= 3) add(phrases, [...prev.said, ...said].join(" "), `${prev.num}+${num}`, ref, /^\W*of\b/i.test(text) || /[’']s?\W*$/.test(prev.text));
        prev = { said, num, text };
      }
    }
  }
});

const has = (w) => usage[w] || usage[`${w}s`] || (w.endsWith("s") && usage[w.slice(0, -1)]);
const top = (m, k) => [...m.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, k);
const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
const outWords = {};
for (const [w, m] of words) if (!has(w)) outWords[w] = top(m, 4).map(([num, x]) => [num, x.n]);
const outPhrases = {};
for (const [p, m] of phrases) {
  // The main one in each language.
  const best = top(m, 9).filter(([, x]) => x.n >= 2);
  const list = ["H", "G"].map((l) => best.find(([num]) => num[0] === l)).filter(Boolean);
  if (list.length) outPhrases[p] = list.map(([num, x]) => [num, x.n, [...new Set([...(x.close ?? []), ...x.refs])].slice(0, 3).join(" ")]);
}
const json = JSON.stringify({ words: sorted(outWords), phrases: sorted(outPhrases) });
writeFileSync("public/study/library/v1/modern.json", json);
console.log(`${verses} verses; ${Object.keys(outWords).length} words, ${Object.keys(outPhrases).length} phrases, ${(json.length / 1024).toFixed(0)} KB`);
