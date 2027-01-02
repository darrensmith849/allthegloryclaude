// Builds two small files for Bible names, kept beside the site (the Worker is
// near its size limit):
//   public/study/library/v1/line.json  - the line from Adam to Jesus, each
//     name with its meaning (src/components/study/adam-to-jesus.tsx)
//   public/study/library/v1/order.json - where each name in the names
//     dictionary first appears, to put saved names in Bible order
//
//   node scripts/build-name-line.mjs
//
// The order of the line is checked against the Bible text (BSB) every time:
// Genesis 5 and 11, Matthew 1 and Luke 3.
//
// c - how sure the meaning is:
//   bible   the Bible itself says what the name means, or plays on it (r)
//   clear   plain Hebrew (or Greek), widely agreed
//   likely  the usual reading, but not certain
//   unsure  scholars don't agree, or don't know
// Meanings follow the standard Hebrew lexicons, not the 1869 dictionary used
// by "Look up a name", which mixes people and places that share a name.
import { readFileSync, writeFileSync } from "node:fs";

const P = (n, m, c, x = {}) => ({ n, m, c, ...x });
const OUT = "public/study/library/v1";

const TO_ABRAHAM = [
  P("Adam", "man; from the ground", "clear", { r: "Genesis 2:7", t: "Adam is the Hebrew word for man. It sounds like adamah, the ground he was made from.", w: P("Eve", "life", "bible", { r: "Genesis 3:20", p: ["Genesis 3:15", "Her offspring will crush the serpent's head."] }) }),
  P("Seth", "given; put in place", "bible", { r: "Genesis 4:25", t: "Eve said God had granted her another child in place of Abel." }),
  P("Enosh", "man; mortal man", "clear", { a: ["Enos"], r: "Genesis 4:26", t: "Another word for man, often used where people are shown as weak and short-lived (Psalm 103:15)." }),
  P("Kenan", "not certain - perhaps possession, or metalworker", "unsure", { a: ["Cainan"], r: "Genesis 5:9", t: "Some lists say \"sorrow\". That comes from a different Hebrew word that sounds alike." }),
  P("Mahalalel", "praise of God", "clear", { a: ["Mahalaleel", "Maleleel"], r: "Genesis 5:12" }),
  P("Jared", "going down; descent", "likely", { a: ["Jered"], r: "Genesis 5:15" }),
  P("Enoch", "dedicated; begun", "likely", { a: ["Henoch"], r: "Genesis 5:24", t: "He walked with God. Not the same man as Enoch the son of Cain (Genesis 4:17)." }),
  P("Methuselah", "not certain - perhaps man of the spear", "unsure", { a: ["Mathusala"], r: "Genesis 5:27", t: "Some teachers read it as \"his death shall bring\". The Hebrew doesn't clearly say that, but by the ages in Genesis he did die in the year of the flood." }),
  P("Lamech", "not known", "unsure", { r: "Genesis 5:28", t: "\"Despairing\" is a guess you'll see in some lists. Not the same man as Lamech in Cain's family (Genesis 4:18)." }),
  P("Noah", "rest; comfort", "bible", { a: ["Noe"], r: "Genesis 5:29", t: "His father hoped he would bring comfort from the curse on the ground." }),
  P("Shem", "name; a good name", "clear", { a: ["Sem"], r: "Genesis 9:26" }),
  P("Arphaxad", "not known", "unsure", { a: ["Arpachshad"], r: "Genesis 11:10" }),
  P("Cainan", "not certain", "unsure", { only: "luke", s: 1, r: "Luke 3:36", t: "Only in Luke's list and the old Greek Bible. Genesis 11 goes straight from Arphaxad to Shelah." }),
  P("Shelah", "sent out; a shoot", "likely", { a: ["Salah", "Sala"], r: "Genesis 11:12" }),
  P("Eber", "the other side; one who crosses over", "likely", { a: ["Heber"], r: "Genesis 11:14", t: "The word Hebrew may come from his name." }),
  P("Peleg", "division", "bible", { a: ["Phalec"], r: "Genesis 10:25", t: "In his days the earth was divided." }),
  P("Reu", "friend", "likely", { a: ["Ragau"], r: "Genesis 11:18" }),
  P("Serug", "branch", "likely", { a: ["Saruch"], r: "Genesis 11:20" }),
  P("Nahor", "not certain - perhaps snorting", "unsure", { a: ["Nachor"], r: "Genesis 11:22" }),
  P("Terah", "not known", "unsure", { a: ["Thara"], r: "Genesis 11:24" }),
];
const TO_DAVID = [
  P("Abraham", "father of many", "bible", { a: ["Abram"], r: "Genesis 17:5", t: "He was Abram, \"exalted father\", until God changed his name.", p: ["Genesis 22:18", "All nations will be blessed through his offspring."], w: P("Sarah", "princess", "clear", { a: ["Sarai"], r: "Genesis 17:15" }) }),
  P("Isaac", "he laughs", "bible", { r: "Genesis 21:6", t: "Sarah said, God has made me laugh.", p: ["Genesis 26:4", "The same promise, given again to Isaac."], w: P("Rebekah", "not certain", "unsure", { a: ["Rebecca"], r: "Genesis 24:67" }) }),
  P("Jacob", "he grasps the heel", "bible", { a: ["Israel"], r: "Genesis 25:26", t: "God later named him Israel (Genesis 32:28).", p: ["Genesis 28:14", "The same promise, given again to Jacob."], w: P("Leah", "not certain - perhaps weary", "unsure", { r: "Genesis 29:35" }) }),
  P("Judah", "praise", "bible", { a: ["Juda", "Judas"], r: "Genesis 29:35", t: "Leah said, this time I will praise the LORD.", p: ["Genesis 49:10", "The ruler will come from Judah."], w: P("Tamar", "date palm", "clear", { a: ["Thamar"], r: "Genesis 38:6" }) }),
  P("Perez", "breaking through", "bible", { a: ["Pharez", "Phares"], r: "Genesis 38:29" }),
  P("Hezron", "walled in; enclosed", "likely", { a: ["Esrom"], r: "Ruth 4:18" }),
  P("Ram", "lifted up; high", "clear", { a: ["Aram"], r: "Ruth 4:19", luke: [P("Arni", "another form of Ram", "likely", { r: "Luke 3:33", t: "Luke's spelling. Ruth 4:19 and Matthew 1:3 call him Ram: lifted up." }), P("Admin", "not known", "unsure", { r: "Luke 3:33", t: "In some old copies of Luke and not in others." })] }),
  P("Amminadab", "my people are generous", "likely", { a: ["Aminadab"], r: "Ruth 4:19" }),
  P("Nahshon", "little serpent", "likely", { a: ["Naasson", "Naashon"], r: "Numbers 1:7", t: "Leader of the tribe of Judah in the wilderness." }),
  P("Salmon", "not certain", "unsure", { a: ["Salma", "Sala"], r: "Ruth 4:20", w: P("Rahab", "wide; spacious", "clear", { a: ["Rachab"], r: "Joshua 2:1", t: "From Jericho. She hid the spies." }) }),
  P("Boaz", "not certain - perhaps strength is in him", "unsure", { a: ["Booz"], r: "Ruth 2:1", w: P("Ruth", "not certain - perhaps friend", "unsure", { r: "Ruth 1:16", t: "From Moab." }) }),
  P("Obed", "servant; one who worships", "clear", { r: "Ruth 4:17" }),
  P("Jesse", "not certain", "unsure", { r: "Isaiah 11:1", t: "Isaiah said a shoot would come up from the stump of Jesse." }),
  P("David", "beloved", "likely", { r: "1 Samuel 16:13", p: ["2 Samuel 7:12-13", "God will build a house for David and establish the throne of his son forever."], w: P("Bathsheba", "daughter of an oath", "likely", { a: ["Bath-sheba"], r: "2 Samuel 12:24" }) }),
];
const ZERUBBABEL = [
  P("Shealtiel", "I have asked God", "clear", { a: ["Salathiel"], r: "Ezra 3:2" }),
  P("Zerubbabel", "seed of Babylon", "likely", { a: ["Zorobabel"], r: "Haggai 2:23", t: "He led the people home from exile and began to rebuild the temple." }),
];
const JOSEPH = P("Joseph", "may He add", "bible", { r: "Genesis 30:24", t: "Rachel gave the first Joseph this name. This is Mary's husband.", w: P("Mary", "not certain", "unsure", { a: ["Miriam"], r: "Luke 1:38", t: "The same name as Miriam." }) });
const JESUS = P("Jesus", "the LORD saves", "bible", { r: "Matthew 1:21", t: "The same name as Joshua. He will save His people from their sins.", p: ["Luke 1:32-33", "He is given the throne of David, and His kingdom never ends."] });

const MATTHEW = [
  P("Solomon", "peace", "bible", { r: "1 Chronicles 22:9" }),
  P("Rehoboam", "he enlarges the people", "likely", { a: ["Roboam"], r: "1 Kings 12:1" }),
  P("Abijah", "my father is the LORD", "clear", { a: ["Abia", "Abijam"], r: "2 Chronicles 13:1" }),
  P("Asa", "not certain - perhaps healer", "unsure", { r: "1 Kings 15:11" }),
  P("Jehoshaphat", "the LORD has judged", "clear", { a: ["Josaphat"], r: "2 Chronicles 17:3" }),
  P("Joram", "the LORD is lifted high", "clear", { a: ["Jehoram"], r: "2 Kings 8:16", t: "Matthew leaves out three kings after him: Ahaziah, Joash and Amaziah (1 Chronicles 3:11-12)." }),
  P("Uzziah", "the LORD is my strength", "clear", { a: ["Ozias", "Azariah"], r: "Isaiah 6:1" }),
  P("Jotham", "the LORD is perfect", "likely", { a: ["Joatham"], r: "2 Kings 15:32" }),
  P("Ahaz", "he has taken hold", "clear", { a: ["Achaz"], r: "Isaiah 7:12" }),
  P("Hezekiah", "the LORD strengthens", "clear", { a: ["Ezekias"], r: "2 Kings 18:5" }),
  P("Manasseh", "making forget", "bible", { a: ["Manasses"], r: "Genesis 41:51", t: "Joseph gave his own son this name first." }),
  P("Amon", "faithful", "likely", { r: "2 Kings 21:19" }),
  P("Josiah", "the LORD supports", "likely", { a: ["Josias"], r: "2 Kings 23:25" }),
  P("Jeconiah", "the LORD will establish", "clear", { a: ["Jechonias", "Jehoiachin", "Coniah"], r: "Jeremiah 24:1", t: "Taken to Babylon. Matthew leaves out his father Jehoiakim (1 Chronicles 3:15-16)." }),
  ...ZERUBBABEL,
  P("Abiud", "my father is majesty", "likely", { a: ["Abihud"], r: "Matthew 1:13" }),
  P("Eliakim", "God raises up", "clear", { r: "Matthew 1:13" }),
  P("Azor", "helper", "likely", { r: "Matthew 1:13" }),
  P("Zadok", "righteous", "clear", { a: ["Sadoc"], r: "Matthew 1:14" }),
  P("Achim", "not certain", "unsure", { r: "Matthew 1:14" }),
  P("Eliud", "God is majesty", "likely", { r: "Matthew 1:14" }),
  P("Eleazar", "God has helped", "clear", { r: "Matthew 1:15" }),
  P("Matthan", "gift", "clear", { r: "Matthew 1:15" }),
  P("Jacob", "he grasps the heel", "clear", { r: "Matthew 1:15" }),
  JOSEPH,
  JESUS,
];
const GIFT = (n, r, a) => P(n, "gift", "likely", { r, ...(a ? { a } : {}) });
const LUKE = [
  P("Nathan", "He gave", "clear", { r: "2 Samuel 5:14", t: "David's son, not Nathan the prophet." }),
  GIFT("Mattatha", "Luke 3:31"),
  P("Menna", "not known", "unsure", { a: ["Menan"], r: "Luke 3:31" }),
  P("Melea", "not known", "unsure", { r: "Luke 3:31" }),
  P("Eliakim", "God raises up", "clear", { r: "Luke 3:30" }),
  P("Jonam", "not certain", "unsure", { a: ["Jonan"], r: "Luke 3:30" }),
  P("Joseph", "may He add", "clear", { r: "Luke 3:30" }),
  P("Judah", "praise", "clear", { a: ["Juda"], r: "Luke 3:30" }),
  P("Simeon", "He has heard", "bible", { r: "Genesis 29:33", t: "Leah gave the first Simeon this name." }),
  P("Levi", "joined", "bible", { r: "Genesis 29:34", t: "Leah gave the first Levi this name." }),
  GIFT("Matthat", "Luke 3:29"),
  P("Jorim", "the LORD is lifted high", "likely", { r: "Luke 3:29" }),
  P("Eliezer", "my God is help", "bible", { r: "Exodus 18:4", t: "Moses gave his son this name first." }),
  P("Joshua", "the LORD saves", "clear", { a: ["Jose"], r: "Luke 3:29", t: "The same name as Jesus." }),
  P("Er", "awake; watchful", "likely", { r: "Luke 3:28" }),
  P("Elmadam", "not known", "unsure", { a: ["Elmodam"], r: "Luke 3:28" }),
  P("Cosam", "not known", "unsure", { r: "Luke 3:28" }),
  P("Addi", "not known", "unsure", { r: "Luke 3:28" }),
  P("Melchi", "my king", "likely", { r: "Luke 3:28" }),
  P("Neri", "my lamp", "likely", { r: "Luke 3:27" }),
  ...ZERUBBABEL,
  P("Rhesa", "not known", "unsure", { r: "Luke 3:27" }),
  P("Joanan", "the LORD is gracious", "clear", { a: ["Joanna"], r: "Luke 3:27" }),
  P("Joda", "not certain", "unsure", { r: "Luke 3:26" }),
  P("Josech", "not certain - perhaps a form of Joseph", "unsure", { r: "Luke 3:26" }),
  P("Semein", "heard", "likely", { a: ["Semei"], r: "Luke 3:26" }),
  P("Mattathias", "gift of the LORD", "clear", { r: "Luke 3:26" }),
  P("Maath", "not known", "unsure", { r: "Luke 3:26" }),
  P("Naggai", "not certain - perhaps brightness", "unsure", { a: ["Nagge"], r: "Luke 3:25" }),
  P("Esli", "not known", "unsure", { r: "Luke 3:25" }),
  P("Nahum", "comfort", "clear", { a: ["Naum"], r: "Luke 3:25" }),
  P("Amos", "carried", "likely", { r: "Luke 3:25" }),
  P("Mattathias", "gift of the LORD", "clear", { r: "Luke 3:25" }),
  P("Joseph", "may He add", "clear", { r: "Luke 3:24" }),
  P("Jannai", "not known", "unsure", { a: ["Janna"], r: "Luke 3:24" }),
  P("Melchi", "my king", "likely", { r: "Luke 3:24" }),
  P("Levi", "joined", "clear", { r: "Luke 3:24" }),
  GIFT("Matthat", "Luke 3:24"),
  P("Heli", "high; going up", "likely", { a: ["Eli"], r: "Luke 3:23" }),
  JOSEPH,
  JESUS,
];
// Others in Genesis 4 - 9, whose dictionary meanings are wrong or doubtful.
const OTHERS = [
  P("Cain", "gained; brought forth", "bible", { r: "Genesis 4:1", t: "Eve's words when he was born sound like his name." }),
  P("Abel", "breath; vapour", "clear", { r: "Genesis 4:2", t: "The same Hebrew word as \"vanity\" in Ecclesiastes: here, and gone. (The dictionary's \"a city; mourning\" is a place called Abel.)" }),
  P("Irad", "not known", "unsure", { r: "Genesis 4:18" }),
  P("Mehujael", "not certain - perhaps God gives life, or struck by God", "unsure", { r: "Genesis 4:18" }),
  P("Methusael", "not certain - perhaps man of God", "unsure", { a: ["Methushael"], r: "Genesis 4:18" }),
  P("Adah", "ornament", "likely", { r: "Genesis 4:19" }),
  P("Zillah", "shade", "likely", { r: "Genesis 4:19" }),
  P("Jabal", "not certain - perhaps a stream", "unsure", { r: "Genesis 4:20" }),
  P("Jubal", "not certain - like the word for a ram's horn trumpet", "unsure", { r: "Genesis 4:21" }),
  P("Tubal-cain", "not certain - Cain can mean metalworker", "unsure", { a: ["Tubal-Cain", "Tubalcain"], r: "Genesis 4:22" }),
  P("Naamah", "pleasant", "clear", { r: "Genesis 4:22" }),
  P("Ham", "not certain - perhaps hot", "unsure", { r: "Genesis 5:32" }),
  P("Japheth", "may he enlarge", "bible", { r: "Genesis 9:27" }),
];

// ── Check the order against the text ──
const bible = JSON.parse(readFileSync(`${OUT}/bible.json`, "utf8"));
const text = (b, c, from, to) => bible[b - 1][c - 1].slice(from - 1, to).join(" ");
const forLuke = (list) => list.flatMap((x) => x.luke ?? [x]);
const matthewAll = [...TO_ABRAHAM.filter((x) => x.only !== "luke"), ...TO_DAVID, ...MATTHEW];
const lukeAll = [...TO_ABRAHAM, ...forLuke(TO_DAVID), ...LUKE];
const same = (label, got, want) => {
  const g = got.join(" "), w = want.join(" ");
  if (g !== w) throw new Error(`${label}:\n text ${w}\n mine ${g}`);
  console.log(`${label}: ${got.length} names, in the Bible's order`);
};
const names = (l) => l.map((x) => x.n);
same("Genesis 5", names(TO_ABRAHAM.slice(0, 10)), [...new Set([...text(1, 5, 1, 32).matchAll(/(?:When|Noah was|named him|father of|and he named him) ?([A-Z][a-z]+)/g)].map((m) => m[1]).filter((n) => names(TO_ABRAHAM.slice(0, 10)).includes(n)))]);
same("Genesis 11", names(matthewAll.slice(10, 19)), [...new Set([...text(1, 11, 10, 26).matchAll(/(?:when|When) ([A-Z][a-z]+) was/g)].map((m) => m[1]))]);
const mt = [...text(40, 1, 2, 16).matchAll(/([A-Z][a-z]+)(?: was)? the father of/g)].map((m) => m[1]);
same("Matthew 1", names(matthewAll.slice(19)), [...mt, "Joseph", "Jesus"]);
const lk = [...text(42, 3, 23, 38).matchAll(/son of ([A-Z][a-z]+)/g)].map((m) => m[1]).filter((n) => n !== "God").reverse();
const spelled = { Salmon: "Sala", Kenan: "Cainan" };
same("Luke 3", names(lukeAll).map((n) => spelled[n] ?? n), [...lk, "Jesus"]);

const refs = new Set();
const walk = (x) => { if (x.r) refs.add(x.r); if (x.p) refs.add(x.p[0]); if (x.w) walk(x.w); };
[...matchAll(), ...OTHERS].forEach(walk);
function matchAll() { return [...matthewAll, ...lukeAll]; }
// s: another man of the same name is the one people study (Joseph in Egypt,
// Judah Jacob's son), so a saved name doesn't tick this one.
const SHARED_NAMES = new Set("Jacob Joseph Judah Simeon Levi Eliezer Joshua Eliakim Eleazar Zadok Nathan Manasseh Amos Nahum Er Mattathias Matthat Melchi".split(" "));
const davidAt = (l) => l.findIndex((x) => x.n === "David");
const out = (l) => l.map(({ luke, only, ...x }, i) => (i > davidAt(l) && SHARED_NAMES.has(x.n) ? { ...x, s: 1 } : x));
writeFileSync(`${OUT}/line.json`, JSON.stringify({ matthew: out(matthewAll), luke: out(lukeAll), others: OTHERS }));

// ── Where each name in the dictionary first appears ──
const BOOKS = bible.length;
const first = new Map(); // word -> [index, inside a sentence?]
const lower = new Set();
let i = 0;
for (let b = 0; b < BOOKS; b++)
  for (const c of bible[b])
    for (const v of c) {
      i++;
      for (const m of v.matchAll(/(^|[.?!:;“‘"—-]\s*|\s)([A-Z][A-Za-z’]*(?:-[A-Z]?[a-z]+)*)/g)) {
        const w = m[2].replace(/’s?$/, "").toLowerCase();
        const mid = /^\s$/.test(m[1]) && m.index > 0;
        const key = mid ? w : `^${w}`;
        if (!first.has(key)) first.set(key, i * 1000 + Math.min(999, m.index));
      }
      for (const m of v.matchAll(/\b[a-z]+\b/g)) lower.add(m[0]);
    }
const alts = new Map(); // an older spelling -> the BSB's
for (const x of [...matthewAll, ...lukeAll, ...OTHERS].flatMap((x) => [x, ...(x.w ? [x.w] : [])])) for (const a of x.a ?? []) if (!alts.has(a.toLowerCase())) alts.set(a.toLowerCase(), x.n.toLowerCase());
const sure = new Map(alts); // the line's own: whichever spelling comes first
const lex = JSON.parse(readFileSync("src/lib/dashboard/data/strongs-lex.json", "utf8"));
for (const e of [...Object.values(lex.hebrew), ...Object.values(lex.greek)]) {
  // "Enosh, a son of Seth" | "Enos." - the KJV's spelling, and Strong's own.
  const own = (e.d.match(/^([A-Z][a-z]+(?:-[A-Z][a-z]+)?)/) ?? [])[1]?.toLowerCase();
  const kjv = e.k.split(/[,;.(]/).map((s) => s.trim().toLowerCase()).filter((s) => /^[a-z-]{3,}$/.test(s));
  for (const k of kjv) for (const o of [own, ...kjv]) if (o && o !== k && !alts.has(k)) if (first.has(o) || first.has(`^${o}`)) alts.set(k, o);
}
const at = (name) => {
  const w = name.toLowerCase();
  const mid = first.get(w), start = lower.has(w) ? undefined : first.get(`^${w}`);
  return mid === undefined ? start : start === undefined ? mid : Math.min(mid, start);
};
const order = {};
let found = 0, all = 0;
const dict = {};
for (const l of "abcdefghijklmnopqrstuvwyz") for (const [name] of JSON.parse(readFileSync(`public/study/dict/${l}.json`, "utf8"))) dict[name] = 1;
for (const name of Object.keys(dict)) {
  if (!/^[A-Z][A-Za-z-]+$/.test(name)) continue;
  all++;
  const low = name.toLowerCase();
  const both = sure.has(low) ? [at(name), at(sure.get(low))].filter((x) => x !== undefined) : [];
  const n = both.length ? Math.min(...both) : at(name) ?? (alts.has(name.toLowerCase()) ? at(alts.get(name.toLowerCase())) : undefined);
  if (n !== undefined) { order[name] = n; found++; }
}
writeFileSync(`${OUT}/order.json`, JSON.stringify(order));
console.log(`order: ${found} of ${all} names placed`);
const missing = [...new Set([...matthewAll, ...lukeAll, ...OTHERS].flatMap((x) => [x, ...(x.w ? [x.w] : [])]).filter((x) => ![x.n, ...(x.a ?? [])].some((n) => dict[n])).map((x) => x.n))];
console.log("not in the dictionary:", missing.join(", ") || "none");
console.log("refs:", [...refs].length);
console.log(["Adam","Eve","Cain","Abel","Enoch","Irad","Mehujael","Methusael","Lamech","Adah","Zillah","Jabal","Jubal","Tubal-cain","Naamah","Seth","Enos","Cainan","Mahalaleel","Jared","Methuselah","Noah","Shem","Ham","Japheth"].map((n) => [n, order[n]]).sort((a, b) => (a[1] ?? 9e9) - (b[1] ?? 9e9)).map(([n, o]) => `${n}${o ? "" : "?"}`).join(" > "));
