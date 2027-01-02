"use client";

// "Adam to Jesus", a tab on Daniel's Names page: the family line in the
// Bible's own order, each name with its meaning and how sure that meaning is,
// to look for a pattern. Matthew's list (through Solomon) or Luke's (through
// Nathan), or every name he's saved in his notes, in Bible order. The data,
// and where it's checked, is scripts/build-name-line.mjs.

import { useEffect, useMemo, useState } from "react";
import { Panel } from "@/components/dashboard/panel";
import { libraryFile } from "@/lib/study/library";
import { useInBibleOrder } from "@/lib/study/name-order";
import type { SavedName } from "@/lib/study/names-api";
import { KeyVerse } from "./names-page";
import { SayIt } from "./say-it";

type Sure = "bible" | "clear" | "likely" | "unsure";
interface Person {
  n: string;
  m: string;
  c: Sure;
  r?: string; // a verse
  t?: string; // a note
  a?: string[]; // other spellings
  w?: Person; // the mother, where the Bible names her
  p?: [string, string]; // God's promise about this family: where, and what
  s?: 1; // another man with the same name is the one people study
}
interface Line {
  matthew: Person[];
  luke: Person[];
  others: Person[];
}
interface Row extends Person {
  key: string;
  no?: number;
  wife?: boolean;
  saved?: SavedName;
}

const SURE: Record<Sure, string> = {
  bible: "The Bible says",
  clear: "Clear",
  likely: "Likely",
  unsure: "Not certain",
};
const LISTS = [
  ["matthew", "Matthew's list"],
  ["luke", "Luke's list"],
  ["mine", "All my names"],
] as const;
type List = (typeof LISTS)[number][0];

const fold = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
// "not certain - perhaps friend" -> "friend?"
const short = (x: Person) => {
  if (x.c !== "unsure") return x.m;
  const maybe = x.m.match(/perhaps (.+)$/)?.[1];
  return maybe ? `${maybe}?` : "?";
};

function NameLine({ x, open, onToggle }: { x: Row; open: boolean; onToggle: () => void }) {
  // The old dictionary's meaning, when his notes have a different one.
  const old = x.saved?.meaning && fold(x.saved.meaning) !== fold(x.m) ? x.saved.meaning : "";
  return (
    <li className={`line-row ${open ? "is-open" : ""} ${x.wife ? "is-wife" : ""} ${x.c === "unsure" ? "is-unsure" : ""}`}>
      <div className="line-top">
        <button type="button" className="line-head" onClick={onToggle} aria-expanded={open}>
          <span className="line-no" aria-hidden>
            {x.no ?? ""}
          </span>
          <span className="line-main">
            <span className="line-name">
              {x.wife && <em>with </em>}
              {x.n}
              {x.saved && (
                <span className="line-studied" title="In your notes">
                  ✓
                </span>
              )}
            </span>
            <span className="line-means">{x.m}</span>
          </span>
          <span className={`line-sure is-${x.c}`}>{SURE[x.c]}</span>
        </button>
        <SayIt text={x.n} label={`Say ${x.n}`} className="is-small" />
      </div>
      {open && (
        <div className="line-more">
          {x.t && <p>{x.t}</p>}
          {x.p && (
            <p className="line-promise">
              <strong>God&apos;s promise:</strong> {x.p[1]}
            </p>
          )}
          {old && (
            <p className="line-old">
              Your notes have &ldquo;{old}&rdquo;, from an 1869 dictionary.
            </p>
          )}
          <ul className="names-verses">
            {x.r && <KeyVerse refText={x.r} />}
            {x.p && <KeyVerse refText={x.p[0]} />}
          </ul>
        </div>
      )}
    </li>
  );
}

export function AdamToJesus() {
  const [line, setLine] = useState<Line | null>(null);
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState<SavedName[]>([]);
  const [list, setList] = useState<List>("matthew");
  const [flow, setFlow] = useState(false); // just the meanings, one after another
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    libraryFile<Line>("line")
      .then((l) => live && setLine(l))
      .catch(() => live && setFailed(true));
    fetch("/api/study-names", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { names?: SavedName[] } | null) => live && d?.names && setSaved(d.names.filter((n) => !n.deletedAt)))
      .catch(() => {
        // no internet: this device's copy
        try {
          const kept = JSON.parse(window.localStorage.getItem("atg:notes:names") ?? "[]") as SavedName[];
          if (live) setSaved(kept.filter((n) => !n.deletedAt));
        } catch {
          // none kept
        }
      });
    return () => {
      live = false;
    };
  }, []);

  // Each name once, though it may be saved on several days.
  const once = useMemo(() => saved.filter((n, i) => saved.findIndex((x) => x.name === n.name) === i), [saved]);
  const mine = useInBibleOrder(once);

  const rows = useMemo((): Row[] => {
    if (!line) return [];
    const has = new Map(once.map((n) => [fold(n.name), n]));
    const savedAs = (x: Person) => (x.s ? undefined : [x.n, ...(x.a ?? [])].map((n) => has.get(fold(n))).find(Boolean));
    if (list === "mine") {
      // The checked meaning where there is one, else what his notes have.
      const known = new Map<string, Person>();
      for (const x of [...line.others, ...line.matthew, ...line.luke].flatMap((p) => [p, ...(p.w ? [p.w] : [])]))
        if (!x.s) for (const n of [x.n, ...(x.a ?? [])]) if (!known.has(fold(n))) known.set(fold(n), x);
      return mine.map((n, i) => {
        const x = known.get(fold(n.name));
        return x ? { ...x, n: n.name, saved: n, key: n.id, no: i + 1 } : { n: n.name, m: n.meaning || "no meaning in the dictionary", c: n.meaning ? "likely" : "unsure", saved: n, key: n.id, no: i + 1 };
      });
    }
    return line[list].flatMap((x, i): Row[] => [
      { ...x, key: `${list}-${i}`, no: i + 1, saved: savedAs(x) },
      ...(x.w ? [{ ...x.w, key: `${list}-${i}-w`, wife: true, saved: savedAs(x.w) }] : []),
    ]);
  }, [line, list, once, mine]);

  // How far he's got: the last name on the line that's in his notes.
  const upTo = list === "mine" ? -1 : rows.reduce((last, x, i) => (x.saved ? i : last), -1);
  const studied = rows.filter((x) => x.saved).length;

  return (
    <Panel eyebrow="The family line" title="Adam to Jesus" className="line-panel">
      <div className="line-tools">
        <div className="names-order" role="group" aria-label="Which list">
          {LISTS.map(([id, text]) => (
            <button key={id} type="button" className={list === id ? "is-on" : ""} aria-pressed={list === id} onClick={() => (setList(id), setOpen(null))}>
              {text}
            </button>
          ))}
        </div>
        <label className="line-flow-pick">
          <input type="checkbox" checked={flow} onChange={(e) => setFlow(e.target.checked)} /> Just the meanings, in a row
        </label>
      </div>
      {failed ? (
        <p className="dash-word-hint">Couldn&apos;t load the names - check your connection and refresh.</p>
      ) : !line ? (
        <p className="dash-word-hint">Opening…</p>
      ) : (
        <>
          <p className="dash-word-hint line-intro">
            {list === "mine"
              ? rows.length
                ? `The ${rows.length} names in your notes, in the order the Bible first mentions them.`
                : "No names saved yet. Use \u201cLook up a name\u201d in your notes, and they show here."
              : `${list === "matthew" ? "Genesis 5 and 11, then Matthew 1 - through David\u2019s son Solomon." : "Luke 3, turned round to start with Adam - through David\u2019s son Nathan."} ${studied} ${studied === 1 ? "is" : "are"} in your notes (✓). Tap a name for more.`}
          </p>
          {flow ? (
            <p className="line-flow">
              {rows.map((x, i) => (
                <span key={x.key} className={`${x.c === "unsure" ? "is-unsure" : ""} ${i === upTo ? "is-here" : ""}`}>
                  <b>{short(x)}</b>
                  <small>{x.n}</small>
                </span>
              ))}
            </p>
          ) : (
            <ol className="line-list">
              {rows.map((x, i) => [
                <NameLine key={x.key} x={x} open={open === x.key} onToggle={() => setOpen(open === x.key ? null : x.key)} />,
                i === upTo && i < rows.length - 1 ? (
                  <li key="here" className="line-here">
                    You&apos;ve studied up to here
                  </li>
                ) : null,
              ])}
            </ol>
          )}
          {list !== "mine" && (
            <div className="line-note">
              <strong>Looking for the pattern</strong>
              <p>
                Start with the names marked &ldquo;The Bible says&rdquo; - there, Scripture gives the meaning itself. God&apos;s promise also runs down this line: Eve, Abraham, Isaac, Jacob, Judah, David, Jesus.
              </p>
              <p>
                You may see the ten names of Genesis 5 read as one gospel sentence. Man, given, mortal, praise of God, coming down and comfort stand up well. &ldquo;Sorrow&rdquo; for Kenan, &ldquo;his death shall bring&rdquo; for Methuselah and &ldquo;despairing&rdquo; for Lamech don&apos;t have good support in the Hebrew.
              </p>
            </div>
          )}
        </>
      )}
    </Panel>
  );
}
