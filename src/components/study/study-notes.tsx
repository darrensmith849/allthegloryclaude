"use client";

// Study Notes: notes by reading day of the One Year Chronological Bible,
// with a calendar, the day's words and a writing box. Used for the owner's
// study (/dashboard/notes) and each member's journal (/study/journal) -
// which one comes from useStudyClient().

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Panel } from "@/components/dashboard/panel";
import { GrowingTextarea } from "@/components/dashboard/growing-textarea";
import { NoteText } from "@/components/dashboard/note-text";
import { StudyPeek } from "@/components/study/study-peek";
import { NoteStarter } from "@/components/study/note-starter";
import { ShareNote } from "@/components/study/share-note";
import { ReflectionBody, reflectionDay, type Reflection } from "@/components/study/reflection";
import { BibleLookup, type PlanIndex } from "@/components/study/bible-lookup";
import { QuickWord } from "@/components/dashboard/quick-word";
import { JournalSearch } from "@/components/study/journal-search";
import { NamesInReading } from "@/components/study/names-in-reading";
import { NameLookup, type NameToSave } from "@/components/study/name-lookup";
import { NameRow } from "@/components/study/name-row";
import { RecycleBin, type BinItem, type BinKind } from "@/components/study/recycle-bin";
import { BIN_DAYS } from "@/lib/study/bin-erase";
import type { Prayer } from "@/lib/study/types";
import type { SavedName } from "@/lib/study/names-api";
import { WhyNiv } from "@/components/study/why-niv";
import { DayVideo } from "@/components/study/day-video";
import { DayJump } from "@/components/study/day-jump";
import { SessionVideo } from "@/components/study/session-video";
import { ReadHere } from "@/components/study/read-here";
import { verseFetch } from "@/lib/study/library";
import { FoldToggle } from "@/components/study/fold-toggle";
import { FoldPanel } from "@/components/dashboard/fold-panel";
import { inHold, type Hold } from "@/lib/study/hold";
import { useInBibleOrder, useNamesOrder } from "@/lib/study/name-order";
import { WordRow } from "@/components/dashboard/word-entry";
import { useWords } from "@/lib/dashboard/words-store";
import { useStudyClient, type StudyClient } from "@/lib/study/client";
import {
  applyDay,
  applyName,
  applyNote,
  change,
  draftNotes,
  newId,
  SENT_EVENT,
  withKeptDays,
  withKeptNames,
  withKeptNotes,
  type Change,
} from "@/lib/study/outbox";
import { bibleAppDay, bookDate, HUMAN_NOTE, inPlan, nextPage, PLAN, PLAN_END, STUDY_START } from "@/lib/study/plan";
import { shownByDay, shownDay, shownDays, storedDay } from "@/lib/study/year";
import { matchesWord } from "@/lib/dashboard/words";
import { isSameMonth, monthGrid, shiftMonth, startOfMonth } from "@/lib/dashboard/dates";
import {
  chapterLabel,
  dayLabel,
  exportText,
  formatPassage,
  isDay,
  latestNote,
  matchesNote,
  mergeNotes,
  planDay,
  parseImport,
  parsePassage,
  passageOf,
  orderedByVerse,
  readingOrder,
  shiftDay,
  todayDay,
  type NoteInput,
  type Passage,
  type StudyDay,
  type StudyNote,
} from "@/lib/dashboard/notes";

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const UNDATED = "undated";
const TRASH = "deleted"; // the Recycle bin view
const STARRED = "starred"; // starred days and notes, newest star first
const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// What ticking a day did about telling members (src/lib/study/days-api.ts).
interface Told {
  told?: "sent" | "already" | "none" | "private" | "held" | "closed";
  devices?: number;
}

interface Verse {
  chapter: number;
  verse: number;
  text: string;
}
interface VerseView {
  loading: boolean;
  label?: string;
  verses?: Verse[];
  error?: string;
}
interface Editing {
  id: string;
  day: string;
  page: string;
  passage: string;
  text: string;
}

function readStore<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeStore(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // private window / storage full - the server copy is what counts
  }
}

async function request<T>(client: StudyClient, method: string, body?: unknown, query = ""): Promise<T> {
  const r = await fetch(`${client.notesApi}${query}`, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 401) {
    window.location.assign(`${client.loginUrl}?next=${encodeURIComponent(client.notesUrl)}`);
    throw new Error("Please log in again.");
  }
  if (r.status === 204) return undefined as T;
  const data = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error(data.error ?? `Request failed (${r.status})`);
  return data;
}

export function StudyNotes() {
  const client = useStudyClient();
  const CACHE_KEY = client.key("notes"); // last copy from the server, for instant load
  const SYNCED_KEY = client.key("notesSynced"); // server time of the last fetch
  const DAYS_KEY = client.key("days"); // day titles / takeaways
  const DRAFT_KEY = client.key("drafts"); // unsaved writing, per day
  const SECTIONS_KEY = client.key("sections"); // which day sections are open
  const send = <T,>(method: string, body?: unknown, query = "") => request<T>(client, method, body, query);
  // The owner's days show in his current year (lib/study/year.ts); members
  // keep to the plan's own pages.
  const own = client.kind === "owner";
  const onCal = (d: string) => (own ? shownDay(d) : d);
  const calToday = () => onCal(todayDay());
  const ownStart = shownDay(STUDY_START); // his calendar's first page
  const { words: allWords, remove: removeWordById, deleted: deletedWords, restore: restoreWord } = useWords();
  const [openWord, setOpenWord] = useState<string | null>(null);
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [offline, setOffline] = useState<string | null>(null);

  // Members' pages only render in the browser, so they can open straight on
  // ?day= (the owner's page is pre-rendered, so it settles on it after load).
  const [day, setDay] = useState<string>(() => {
    if (client.kind === "member" && typeof window !== "undefined") {
      const asked = new URLSearchParams(window.location.search).get("day");
      if (isDay(asked) || asked === STARRED || asked === TRASH) return asked;
      // Members go at their own pace: open where they're up to (from this
      // device's last copy; checked again once their days load).
      return nextPage(Object.values(readStore<Record<string, StudyDay>>(DAYS_KEY, {})).filter((d) => d.readAt).map((d) => d.day));
    }
    return calToday();
  });
  const [month, setMonth] = useState<string>(() => startOfMonth(isDay(day) ? day : calToday()));
  const [calView, setCalView] = useState<"month" | "year">("month");
  const [sections, setSections] = useState<{ notes: boolean; words: boolean; names?: boolean; study?: boolean; weekly?: boolean }>({
    notes: true,
    words: true,
    study: true,
  });
  const studyOpen = sections.study !== false; // the owner's study in a member's day - open unless minimised
  const weeklyOpen = sections.weekly !== false; // the owner's weekly reflection, on the day he posted it
  // Members: the owner's weekly reflections, by the day each was posted.
  const [reflections, setReflections] = useState<{ byDay: Map<string, Reflection>; latest: string | null; author: string | null }>(
    () => ({ byDay: new Map(), latest: null, author: null }),
  );
  const [openNotes, setOpenNotes] = useState<Set<string>>(() => new Set());
  const [days, setDays] = useState<Record<string, StudyDay>>({});
  const [daysLoaded, setDaysLoaded] = useState(false);
  // Members go at their own pace through the plan's pages (Day 1-365): their
  // place is the day after the furthest one they've marked as read. The
  // owner's journal stays on real dates (his own reading this year).
  const planMode = client.kind === "member";
  const nextDay = useMemo(() => nextPage(Object.values(days).filter((d) => d.readAt).map((d) => d.day)), [days]);
  const started = useMemo(() => Object.values(days).some((d) => d.readAt && inPlan(d.day)), [days]);
  // "Day 5" on a member's plan page; the date elsewhere.
  const label = (d: string, o?: { weekday?: boolean }) => (planMode && isDay(d) && inPlan(d) ? `Day ${planDay(d).n}` : dayLabel(d, o));
  const dayWithDate = (d: string) => (planMode && inPlan(d) ? `Day ${planDay(d).n} · ${bookDate(d)}` : `Day ${planDay(d).n} · ${dayLabel(d)}`);
  const [dayEdit, setDayEdit] = useState<{ title: string; takeaway: string; shared: boolean } | null>(null);
  // Owner: his 2026 New Testament days, kept for members until they reach them.
  const [hold, setHold] = useState<Hold | null>(null);
  const [holdReaders, setHoldReaders] = useState<string[]>([]);
  // Owner: the days members have been told are ready, and what happened just now.
  const [told, setTold] = useState<Record<string, number>>({});
  const [toldSay, setToldSay] = useState<{ day: string; text: string } | null>(null);
  const [telling, setTelling] = useState(false);
  // Members: the dates (MM-DD) the owner's study has notes for, with a label.
  const [studyOn, setStudyOn] = useState<Map<string, string>>(() => new Map());
  const [studyChapters, setStudyChapters] = useState<Map<string, string[]>>(() => new Map());
  const [studyIndex, setStudyIndex] = useState<PlanIndex>(() => new Map());
  // Members: the owner's session video for each date (MM-DD), latest year.
  const [studyVideo, setStudyVideo] = useState<Map<string, string>>(() => new Map());
  // Bible names saved to days from "Look up a name".
  const [savedNames, setSavedNames] = useState<SavedName[]>([]);
  const [openName, setOpenName] = useState<string | null>(null);
  useEffect(() => {
    const key = client.key("names"); // this device's copy, for no internet
    const load = () =>
      fetch(client.namesApi, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { names?: SavedName[] } | null) => {
          if (!d?.names) return;
          const names = withKeptNames(client, d.names);
          setSavedNames(names);
          writeStore(key, names);
        })
        .catch(() => {});
    setSavedNames(withKeptNames(client, readStore<SavedName[]>(key, [])));
    void load();
    window.addEventListener(SENT_EVENT, load);
    return () => window.removeEventListener(SENT_EVENT, load);
  }, [client]);
  const putNames = (f: (list: SavedName[]) => SavedName[]) =>
    setSavedNames((list) => {
      const next = f(list);
      writeStore(client.key("names"), next);
      return next;
    });
  async function saveName(n: NameToSave): Promise<boolean> {
    if (!isDay(day)) return false;
    try {
      const x: Change = { api: "names", method: "POST", body: { day, ...n, id: newId() } };
      const data = await change<{ name?: SavedName }>(client, x);
      const saved = data?.name;
      putNames((list) => (saved ? [...list.filter((o) => o.id !== saved.id), saved] : applyName(list, x)));
      setSections((x) => ({ ...x, names: true }));
      return true;
    } catch (err) {
      alert(err instanceof Error ? err.message : "Couldn't save that name.");
      return false;
    }
  }
  async function removeName(n: SavedName) {
    if (!confirm(`Move “${n.name}” to the Recycle bin? You can restore it for 30 days.`)) return;
    const x: Change = { api: "names", method: "DELETE", id: n.id };
    try {
      await change(client, x);
      putNames((list) => applyName(list, x));
    } catch {
      alert("Couldn't remove it - try again in a moment.");
    }
  }
  // "Where we start": the owner only (his way into the group's Genesis
  // days); members have theirs on their home page.
  const showStart = !planMode;
  const toggleNote = (id: string) =>
    setOpenNotes((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const openNote = (...ids: string[]) => setOpenNotes((s) => new Set([...s, ...ids]));
  const [query, setQuery] = useState("");
  const [flash, setFlash] = useState<string | null>(null);

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [verses, setVerses] = useState<Record<string, VerseView>>({});

  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importing, setImporting] = useState(false);
  const writeBox = useRef<HTMLTextAreaElement>(null);
  const sideRef = useRef<HTMLDivElement>(null);

  // Pin the calendar column below any sticky top bar; when it's taller than
  // the window, let it scroll with the page until its bottom shows.
  useEffect(() => {
    const el = sideRef.current;
    if (!el) return;
    const update = () => {
      const bar = document.querySelector<HTMLElement>(".study-top");
      const base = bar && getComputedStyle(bar).position === "sticky" ? bar.offsetHeight + 16 : 24;
      el.style.setProperty("--side-top", `${Math.min(base, window.innerHeight - el.offsetHeight - 16)}px`);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  // Instant load from the last copy, then the server. Opens on ?day= when
  // given (e.g. back from the reader view), else the latest note's day.
  useEffect(() => {
    const linked = new URLSearchParams(window.location.search).get("day");
    const asked = linked && onCal(linked);
    const open = (list: StudyNote[]) => {
      const d = isDay(asked) || asked === STARRED || asked === TRASH ? asked : latestNote(list)?.day;
      if (d) {
        setDay(d);
        if (isDay(d)) setMonth(startOfMonth(d));
      }
    };
    const keptNotes = readStore<StudyNote[]>(CACHE_KEY, []);
    const cachedNotes = withKeptNotes(client, own ? shownDays(keptNotes) : keptNotes);
    setNotes(cachedNotes);
    open(cachedNotes);
    const keptDrafts = readStore<Record<string, string>>(DRAFT_KEY, {});
    setDrafts(own ? shownByDay(keptDrafts, (a, b) => `${a}\n${b}`) : keptDrafts);
    setSections(readStore(SECTIONS_KEY, { notes: true, words: true }));
    // After the first load only what changed is fetched (with a minute of
    // overlap) and merged into the copy on this device.
    const since = cachedNotes.length ? readStore<number>(SYNCED_KEY, 0) : 0;
    send<{ notes: StudyNote[]; syncedAt?: number }>("GET", undefined, since ? `?since=${since - 60_000}` : "")
      .then(({ notes: fresh, syncedAt }) => {
        const next = withKeptNotes(client, since ? mergeNotes(cachedNotes, fresh) : fresh);
        setNotes(next);
        writeStore(CACHE_KEY, next);
        if (syncedAt) writeStore(SYNCED_KEY, syncedAt);
        setOffline(null);
        if (!cachedNotes.length) open(next);
      })
      .catch((e: Error) =>
        setOffline(
          navigator.onLine === false || e instanceof TypeError
            ? "You're offline - these are the notes saved on this device. Write as usual: it's kept here, and sent when you're back online."
            : `${e.message} Showing the copy saved on this device.`,
        ),
      )
      .finally(() => setLoaded(true));

    const keptDays = readStore<Record<string, StudyDay>>(DAYS_KEY, {});
    const cachedDays = withKeptDays(client, own ? shownByDay(keptDays) : keptDays);
    setDays(cachedDays);
    fetch(client.daysApi, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { days?: StudyDay[]; hold?: Hold | null; holdReaders?: string[]; told?: { day: string; at: number }[] } | null) => {
        if (!data?.days) return;
        setHold(data.hold ?? null);
        setHoldReaders(data.holdReaders ?? []);
        setTold(Object.fromEntries((data.told ?? []).map((t) => [t.day, t.at])));
        const map = withKeptDays(client, Object.fromEntries(data.days.map((d) => [d.day, d])));
        setDays(map);
        writeStore(DAYS_KEY, map);
      })
      .catch(() => {})
      .finally(() => setDaysLoaded(true));
  }, []);

  // Back online, or what was written offline has gone: bring in the server's
  // copy (and anything changed on other devices), with nothing waiting lost.
  useEffect(() => {
    const refresh = () => {
      const since = readStore<number>(SYNCED_KEY, 0);
      send<{ notes: StudyNote[]; syncedAt?: number }>("GET", undefined, since ? `?since=${since - 60_000}` : "")
        .then(({ notes: fresh, syncedAt }) => {
          setNotes((list) => {
            const next = withKeptNotes(client, mergeNotes(list, fresh));
            writeStore(CACHE_KEY, next);
            return next;
          });
          if (syncedAt) writeStore(SYNCED_KEY, syncedAt);
          setOffline(null);
        })
        .catch(() => {});
      fetch(client.daysApi, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { days?: StudyDay[] } | null) => {
          if (!data?.days) return;
          const map = withKeptDays(client, Object.fromEntries(data.days.map((d) => [d.day, d])));
          setDays(map);
          writeStore(DAYS_KEY, map);
        })
        .catch(() => {});
    };
    window.addEventListener("online", refresh);
    window.addEventListener(SENT_EVENT, refresh);
    return () => {
      window.removeEventListener("online", refresh);
      window.removeEventListener(SENT_EVENT, refresh);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client]);

  // Open the owner's study in this day and bring it into view.
  function showStudy(scroll = true) {
    if (!isDay(day)) openDay(planMode ? nextDay : calToday());
    setSections((s) => {
      const next = { ...s, study: true };
      writeStore(SECTIONS_KEY, next);
      return next;
    });
    if (scroll) {
      window.setTimeout(() => document.getElementById("daniel-study")?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    }
  }
  // ?daniel=1 (from the menu or home page) opens it straight away. On wide
  // screens it scrolls to it; on phones / tablets the page stays at the top
  // like every other menu link (the panel is just below, open).
  useEffect(() => {
    if (client.kind !== "member" || !new URLSearchParams(window.location.search).get("daniel")) return;
    const t = window.setTimeout(() => showStudy(!window.matchMedia("(max-width: 1100px)").matches), 600);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client.kind, studyOn.size]);

  // The guide's steps swipe sideways on phones; which one is showing.
  const guideRef = useRef<HTMLOListElement>(null);
  const [guideStep, setGuideStep] = useState(0);
  const guideCount = 4;
  const onGuideScroll = () => {
    const el = guideRef.current;
    if (!el || !el.clientWidth) return;
    setGuideStep(Math.max(0, Math.min(guideCount - 1, Math.round(el.scrollLeft / el.clientWidth))));
  };
  const goGuide = (i: number) => {
    const el = guideRef.current;
    if (!el) return;
    const step = Math.max(0, Math.min(guideCount - 1, i));
    el.scrollTo({ left: step * el.clientWidth, behavior: "smooth" });
    setGuideStep(step);
  };

  // Members: a short how-it-works guide - open until they've seen it, then
  // folded down to its title (tap to open it again).
  const [guide, setGuide] = useState(false);
  const [guideFolded, setGuideFolded] = useState(false);
  useEffect(() => {
    if (client.kind !== "member") return;
    setGuide(true);
    setGuideFolded(readStore<boolean>(client.key("guide"), false) === true);
  }, [client]);
  const closeGuide = () => {
    setGuideFolded(true);
    writeStore(client.key("guide"), true);
  };
  const toggleGuide = () => {
    setGuideFolded((f) => !f);
    writeStore(client.key("guide"), !guideFolded);
  };

  // Members: which dates the shared study covers (to link each day to it),
  // and the owner's session videos. Loaded again whenever they come back to
  // the page, so a new day or video shows up without reloading.
  useEffect(() => {
    if (!client.studyUrl) return;
    let last = 0;
    const load = () => {
      if (Date.now() - last < 15_000) return;
      last = Date.now();
      fetch("/api/study/read?only=contents", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then(
          (
            data: {
              contents?: { day: string; title: string; chapters: string[]; passages?: string[] }[];
              videos?: { day: string; video: string }[];
            } | null,
          ) => {
            if (!data?.contents) return;
            setStudyOn(new Map(data.contents.map((c) => [c.day.slice(5), c.title || c.chapters.join(" · ")])));
            setStudyChapters(new Map(data.contents.map((c) => [c.day.slice(5), c.chapters])));
            setStudyVideo(new Map((data.videos ?? []).map((v) => [v.day.slice(5), v.video])));
            const index: PlanIndex = new Map();
            for (const c of data.contents)
              for (const key of c.passages ?? [])
                index.set(key, [...(index.get(key) ?? []), { day: c.day, label: c.title || c.chapters.join(" · ") }]);
            setStudyIndex(index);
          },
        )
        .catch(() => {});
    };
    load();
    const onBack = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onBack);
    window.addEventListener("focus", onBack);
    return () => {
      document.removeEventListener("visibilitychange", onBack);
      window.removeEventListener("focus", onBack);
    };
  }, [client.studyUrl]);

  useEffect(() => {
    if (client.kind !== "member") return;
    fetch("/api/study/weekly", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { reflection?: Reflection | null; past?: Reflection[]; author?: string | null } | null) => {
        if (!d) return;
        const all = [...(d.reflection ? [d.reflection] : []), ...(d.past ?? [])];
        const byDay = new Map<string, Reflection>();
        for (const r of all) if (!byDay.has(reflectionDay(r.publishedAt))) byDay.set(reflectionDay(r.publishedAt), r);
        setReflections({ byDay, latest: d.reflection?.id ?? null, author: d.author ?? null });
      })
      .catch(() => {});
  }, [client.kind]);

  // ← → step through the days when not typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        setDay((d) => {
          if (!isDay(d)) return d;
          const next = shiftDay(d, e.key === "ArrowLeft" ? -1 : 1);
          if (own && next < ownStart) return d;
          setMonth(startOfMonth(next));
          return next;
        });
        setEditing(null);
        setDayEdit(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const commit = (next: StudyNote[]) => {
    setNotes(next);
    writeStore(CACHE_KEY, next);
  };
  // Change one note on the latest list (safe when several changes overlap).
  const patchNote = (id: string, change: (n: StudyNote) => StudyNote) =>
    setNotes((list) => {
      const next = list.map((x) => (x.id === id ? change(x) : x));
      writeStore(CACHE_KEY, next);
      return next;
    });
  // A change to the notes, sent now or (with no internet) kept to send later.
  // Either way the page shows it straight away.
  const changeNotes = (f: (list: StudyNote[]) => StudyNote[]) =>
    setNotes((list) => {
      const next = f(list);
      writeStore(CACHE_KEY, next);
      return next;
    });
  async function addNotes(inputs: NoteInput[]): Promise<StudyNote[]> {
    const withIds = inputs.map((n) => ({ ...n, id: newId() }));
    const data = await change<{ notes: StudyNote[] }>(client, { api: "notes", method: "POST", body: { import: withIds } });
    const made = data?.notes ?? draftNotes(notes, withIds);
    changeNotes((list) => mergeNotes(list, made));
    return made;
  }
  async function editNotes(x: Omit<Change, "api">) {
    const c: Change = { api: "notes", ...x };
    const data = await change<{ note?: StudyNote }>(client, c);
    const note = data?.note;
    changeNotes((list) => (note ? mergeNotes(list, [note]) : applyNote(list, c)));
  }
  const setDraft = (d: string, text: string) => {
    setDrafts((all) => {
      const next = { ...all };
      if (text) next[d] = text;
      else delete next[d];
      writeStore(DRAFT_KEY, next);
      return next;
    });
  };

  function toggleSection(key: "notes" | "words" | "names" | "study" | "weekly") {
    setSections((s) => {
      const next = { ...s, [key]: key === "study" || key === "weekly" || key === "names" ? s[key] === false : !s[key] };
      writeStore(SECTIONS_KEY, next);
      return next;
    });
  }

  function openDay(to: string) {
    const d = onCal(to);
    setDay(d);
    setDayEdit(null);
    if (isDay(d)) setMonth(startOfMonth(d));
    setEditing(null);
    setError(null);
  }
  // From the calendar: open the day, and on phones / tablets (where the day
  // sits above the calendar) bring it into view.
  function pickDay(d: string) {
    openDay(d);
    if (window.matchMedia("(max-width: 1100px)").matches) {
      window.setTimeout(() => document.getElementById("journal-day")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    }
  }
  // Open a day and scroll to it on every screen (buttons away from the calendar).
  function goToDay(d: string) {
    openDay(d);
    window.setTimeout(() => document.getElementById("journal-day")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  }

  // ── The open day ──────────────────────────────────────────────
  const liveNotes = useMemo(() => notes.filter((n) => !n.deletedAt), [notes]);
  // ── The Recycle bin: everything deleted in the last 30 days ──
  const [prayers, setPrayers] = useState<Prayer[]>([]);
  const [purgedWords, setPurgedWords] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    if (client.kind !== "member") return;
    fetch("/api/study/prayers", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { prayers?: Prayer[] } | null) => d?.prayers && setPrayers(d.prayers))
      .catch(() => {});
  }, [client.kind, day === TRASH]);
  const binItems = useMemo<BinItem[]>(() => {
    const since = Date.now() - BIN_DAYS * 86_400_000;
    const out: BinItem[] = [];
    for (const n of notes) {
      if (!n.deletedAt || n.purgedAt || n.deletedAt < since) continue;
      const p = passageOf(n);
      out.push({ kind: "note", id: n.id, day: n.day, title: p ? formatPassage(p) : "Note", text: n.text.replace(/\s+/g, " ").slice(0, 240), deletedAt: n.deletedAt });
    }
    for (const w of deletedWords) {
      const at = w.deletedAt ? Date.parse(w.deletedAt) : 0;
      if (!at || at < since || purgedWords.has(w.id)) continue;
      out.push({ kind: "word", id: w.id, day: w.day ?? null, title: w.word, text: w.originalMeaning || w.englishMeaning || "", deletedAt: at });
    }
    for (const n of savedNames) {
      if (!n.deletedAt || n.deletedAt < since) continue;
      out.push({ kind: "name", id: n.id, day: n.day, title: n.name, text: n.meaning ? `Means: ${n.meaning}` : "", deletedAt: n.deletedAt });
    }
    for (const p of prayers) {
      if (!p.deletedAt || p.purgedAt || p.deletedAt < since) continue;
      out.push({ kind: "prayer", id: p.id, day: null, title: p.ref || "Prayer", text: p.text.replace(/\s+/g, " ").slice(0, 240), deletedAt: p.deletedAt });
    }
    return out.sort((a, b) => b.deletedAt - a.deletedAt);
  }, [notes, deletedWords, purgedWords, savedNames, prayers]);

  async function binCall(action: "restore" | "purge", items: BinItem[]): Promise<boolean> {
    if (!items.length) return true;
    const r = await fetch(client.binApi, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, items: items.map(({ kind, id }) => ({ kind, id })) }),
    }).catch(() => null);
    if (!r?.ok) {
      const err = (await r?.json().catch(() => null)) as { error?: string } | null;
      alert(err?.error ?? "Couldn't do that - check your connection and try again.");
      return false;
    }
    return true;
  }
  // Back on their day, in their place.
  async function restoreItems(items: BinItem[]): Promise<boolean> {
    const words = items.filter((i) => i.kind === "word");
    const rest = items.filter((i) => i.kind !== "word");
    if (!(await binCall("restore", rest))) return false;
    for (const w of words) restoreWord(w.id); // the word store keeps itself in step
    const ids = (k: BinKind) => new Set(rest.filter((i) => i.kind === k).map((i) => i.id));
    const noteIds = ids("note");
    const nameIds = ids("name");
    const prayerIds = ids("prayer");
    if (noteIds.size) commit(notes.map((n) => (noteIds.has(n.id) ? { ...n, deletedAt: null } : n)));
    if (nameIds.size) setSavedNames((list) => list.map((n) => (nameIds.has(n.id) ? { ...n, deletedAt: null } : n)));
    if (prayerIds.size) setPrayers((list) => list.map((p) => (prayerIds.has(p.id) ? { ...p, deletedAt: null } : p)));
    return true;
  }
  // Emptied from the bin (members' are erased overnight; the owner's kept).
  async function purgeItems(items: BinItem[]): Promise<boolean> {
    if (!(await binCall("purge", items))) return false;
    const now = Date.now();
    const ids = (k: BinKind) => new Set(items.filter((i) => i.kind === k).map((i) => i.id));
    const noteIds = ids("note");
    const nameIds = ids("name");
    const prayerIds = ids("prayer");
    const wordIds = ids("word");
    if (noteIds.size) commit(notes.map((n) => (noteIds.has(n.id) ? { ...n, purgedAt: now } : n)));
    if (nameIds.size) setSavedNames((list) => list.filter((n) => !nameIds.has(n.id)));
    if (prayerIds.size) setPrayers((list) => list.map((p) => (prayerIds.has(p.id) ? { ...p, purgedAt: now } : p)));
    if (wordIds.size) setPurgedWords((set) => new Set([...set, ...wordIds]));
    return true;
  }
  const ordered = useMemo(() => readingOrder(liveNotes), [liveNotes]);

  // The owner: the furthest group day he's written (Genesis on, before his
  // held New Testament days) - for "Next · Day N".
  const startLatest = useMemo(
    () => liveNotes.map((n) => n.day).filter((d): d is string => Boolean(d && inPlan(storedDay(d)) && !inHold(d, hold))).sort().pop() ?? null,
    [liveNotes, hold],
  );
  // Members open on where they're up to (once, unless a day was asked for).
  const autoDay = useRef(
    client.kind === "member" && typeof window !== "undefined" && !new URLSearchParams(window.location.search).get("day"),
  );
  useEffect(() => {
    if (!loaded || !daysLoaded || !autoDay.current) return;
    autoDay.current = false;
    if (nextDay !== day) openDay(nextDay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, daysLoaded]);
  const starred = useMemo(
    () => liveNotes.filter((n) => n.starredAt).sort((a, b) => (b.starredAt ?? 0) - (a.starredAt ?? 0)),
    [liveNotes],
  );
  const starredDays = useMemo(
    () => Object.values(days).filter((d) => d.starredAt).sort((a, b) => (b.starredAt ?? 0) - (a.starredAt ?? 0)),
    [days],
  );
  const starCount = starred.length + starredDays.length;
  const dayChaptersOf = (d: string) =>
    [...new Set(liveNotes.filter((n) => n.day === d).map(passageOf).filter((p): p is Passage => Boolean(p)).map(chapterLabel))].join(
      " · ",
    );
  const special = day === TRASH || day === STARRED; // a list, not a day
  const dayNotes = useMemo(
    () => ordered.filter((n) => (day === UNDATED ? !n.day : n.day === day)),
    [ordered, day],
  );
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const n of liveNotes) if (n.day) m.set(n.day, (m.get(n.day) ?? 0) + 1);
    return m;
  }, [liveNotes]);
  const dayWords = useMemo(
    () =>
      day === UNDATED || day === TRASH || day === STARRED
        ? []
        : allWords.filter((w) => w.day === day).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [allWords, day],
  );
  const wordDays = useMemo(() => new Set(allWords.map((w) => w.day).filter(Boolean)), [allWords]);
  const [namesBy, setNamesBy] = useNamesOrder();
  const namesAdded = useMemo(() => savedNames.filter((n) => n.day === day && !n.deletedAt), [savedNames, day]);
  const dayNames = useInBibleOrder(namesAdded, namesBy === "bible");
  const undatedCount = liveNotes.length - [...counts.values()].reduce((a, b) => a + b, 0);

  // The same calendar day in other years - the One Year Bible comes round
  // again each year, so this is what you saw on this reading before.
  const otherYears = useMemo(() => {
    if (!isDay(day)) return [];
    const md = day.slice(5);
    const byYear = new Map<string, { notes: number; words: number }>();
    for (const n of liveNotes) {
      if (n.day && n.day !== day && n.day.slice(5) === md) {
        const e = byYear.get(n.day) ?? { notes: 0, words: 0 };
        e.notes++;
        byYear.set(n.day, e);
      }
    }
    for (const w of allWords) {
      if (w.day && w.day !== day && w.day.slice(5) === md) {
        const e = byYear.get(w.day) ?? { notes: 0, words: 0 };
        e.words++;
        byYear.set(w.day, e);
      }
    }
    return [...byYear.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [liveNotes, allWords, day]);
  const dayChapters = [...new Set(dayNotes.map(passageOf).filter((p): p is Passage => Boolean(p)).map(chapterLabel))];
  const dayPages = [...new Set(dayNotes.map((n) => n.page).filter((p): p is number => p != null))];

  // What new writing carries on from: this day's last note, or the last
  // note before this day.
  const context = useMemo(() => {
    const before = day === UNDATED ? ordered : ordered.filter((n) => n.day && n.day <= day);
    const last = before[before.length - 1];
    const lastPassage = [...before].reverse().map(passageOf).find(Boolean) ?? null;
    return { page: last?.day === day ? (last?.page ?? null) : null, prev: lastPassage };
  }, [ordered, day]);

  const verseHint = useMemo(() => {
    const own = [...dayNotes].reverse().map(passageOf).find(Boolean);
    return formatPassage(own ?? context.prev ?? null);
  }, [dayNotes, context]);

  function removeWord(id: string, name: string) {
    if (!confirm(`Move “${name}” to the Recycle bin? You can restore it for 30 days.`)) return;
    removeWordById(id);
  }

  const draft = drafts[day] ?? "";

  // "Start a note": the day's chapters to pick from - this day's own notes,
  // then the shared study's chapters for the same date.
  const starterChapters = [
    ...new Set([...dayChapters, ...(isDay(day) ? (studyChapters.get(day.slice(5)) ?? []) : [])]),
  ].slice(0, 12);
  // The grey examples in Start a note and the writing box follow the day: its
  // own chapter when we know it (Day 1 is Genesis 1, on page 1), otherwise
  // the chapter and page written on last.
  const firstDay = isDay(day) && planDay(day).n === 1;
  const hintPassage = starterChapters[0] ?? (firstDay || !context.prev ? "Genesis 1" : chapterLabel(context.prev));
  const lastPage = [...ordered].reverse().find((n) => n.page != null && (!isDay(day) || (n.day != null && n.day <= day)))?.page;
  const hintPage = firstDay ? "1" : lastPage != null ? String(lastPage) : "";
  function startLine(line: string) {
    const current = draft.replace(/\s+$/, "");
    const next = current ? `${current}\n${line}` : line;
    setDraft(day, next);
    window.setTimeout(() => {
      const box = writeBox.current;
      if (!box) return;
      box.focus();
      box.setSelectionRange(next.length, next.length);
    }, 0);
  }
  const preview = useMemo(
    () =>
      parseImport(draft, { day: day === UNDATED ? null : day, page: context.page, prev: context.prev }, { blankStartsNote: false }),
    [draft, day, context],
  );

  async function saveWriting() {
    if (saving) return;
    if (!preview.length) {
      setError("Write your note first - or fill in Start a note above.");
      writeBox.current?.focus();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const made = await addNotes(preview);
      openNote(...made.map((n) => n.id));
      setDraft(day, "");
      const lastMade = made[made.length - 1];
      if (lastMade?.day && lastMade.day !== day) openDay(lastMade.day);
      if (lastMade) {
        setFlash(lastMade.id);
        window.setTimeout(() => {
          document.getElementById(`note-${lastMade.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 60);
        window.setTimeout(() => setFlash((id) => (id === lastMade.id ? null : id)), 4000);
      }
    } catch (err) {
      setError(`${err instanceof Error ? err.message : "Couldn't save."} Your writing is still here - try again.`);
    } finally {
      setSaving(false);
    }
  }

  async function saveEdit() {
    if (!editing) return;
    const original = notes.find((n) => n.id === editing.id);
    const passage = editing.passage.trim()
      ? parsePassage(editing.passage, original ? passageOf(original) : null)
      : null;
    const input: NoteInput & { id: string } = {
      id: editing.id,
      day: isDay(editing.day) ? editing.day : null,
      page: editing.page.trim() ? Number(editing.page) : null,
      book: passage?.book ?? null,
      chapter: passage?.chapter ?? null,
      verse: passage?.verse ?? null,
      verseEnd: passage?.verseEnd ?? null,
      text: editing.text,
    };
    try {
      await editNotes({ method: "PATCH", body: { ...input } });
      setEditing(null);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Couldn't save that note.");
    }
  }

  // Swap a note with its neighbour, then renumber the day so the order sticks.
  async function move(n: StudyNote, dir: -1 | 1) {
    const i = dayNotes.findIndex((x) => x.id === n.id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= dayNotes.length) return;
    const order = [...dayNotes];
    [order[i], order[j]] = [order[j], order[i]];
    const moves = order.map((x, k) => ({ id: x.id, position: k + 1 }));
    const pos = new Map(moves.map((m) => [m.id, m.position]));
    commit(notes.map((x) => (pos.has(x.id) ? { ...x, position: pos.get(x.id)! } : x)));
    try {
      await editNotes({ method: "PATCH", body: { moves } });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Couldn't move that note.");
    }
  }

  async function remove(n: StudyNote) {
    if (!confirm("Move this note to the Recycle bin? You can restore it for 30 days.")) return;
    try {
      await editNotes({ method: "DELETE", id: n.id });
      patchNote(n.id, (x) => ({ ...x, deletedAt: x.deletedAt ?? Date.now() }));
      setEditing(null);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Couldn't delete that note.");
    }
  }

  async function toggleStar(n: StudyNote) {
    const star = !n.starredAt;
    patchNote(n.id, (x) => ({ ...x, starredAt: star ? Date.now() : null }));
    try {
      await editNotes({ method: "PATCH", body: { id: n.id, star } });
    } catch (err) {
      patchNote(n.id, (x) => ({ ...x, starredAt: n.starredAt ?? null }));
      alert(err instanceof Error ? err.message : "Couldn't change that.");
    }
  }

  async function togglePrivate(n: StudyNote) {
    try {
      await editNotes({ method: "PATCH", body: { id: n.id, private: !n.private } });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Couldn't change that.");
    }
  }

  async function saveDayDetails() {
    if (!dayEdit || !isDay(day)) return;
    try {
      const x: Change = { api: "days", method: "PUT", body: { day, ...dayEdit } };
      const data = await change<{ day?: StudyDay }>(client, x);
      const next = data?.day ? { ...days, [day]: data.day } : applyDay(days, x);
      setDays(next);
      writeStore(DAYS_KEY, next);
      setDayEdit(null);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Couldn't save that.");
    }
  }

  // The owner's session video for the open day (a YouTube link, or "" to take it off).
  async function saveVideo(url: string, toDay?: number): Promise<"notified" | "saved" | false> {
    if (!isDay(day)) return false;
    const d = days[day];
    // The call covered up to Day toDay: the same video on each of those days.
    const videoTo = toDay ? shiftDay(day, toDay - planDay(day).n) : undefined;
    try {
      const r = await fetch(client.daysApi, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ day, title: d?.title ?? "", takeaway: d?.takeaway ?? "", shared: d?.shared ?? true, video: url, videoTo }),
      });
      const data = (await r.json().catch(() => ({}))) as { day?: StudyDay; also?: StudyDay[]; notified?: boolean; error?: string };
      if (!r.ok || !data.day) throw new Error(data.error ?? "Couldn't save that.");
      const next = { ...days, [day]: data.day, ...Object.fromEntries((data.also ?? []).map((x) => [x.day, x])) };
      setDays(next);
      writeStore(DAYS_KEY, next);
      return data.notified ? "notified" : "saved";
    } catch (err) {
      alert(err instanceof TypeError ? "Sharing a video with members needs the internet - try again when you're back online." : err instanceof Error ? err.message : "Couldn't save that.");
      return false;
    }
  }

  // "Notify members" under a day's video: tell them about it (again).
  async function notifyVideo(): Promise<string> {
    const r = await fetch("/api/owner-videos", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ notify: day }),
    }).catch(() => null);
    const data = r ? ((await r.json().catch(() => ({}))) as { devices?: number; private?: boolean; error?: string }) : null;
    if (!r?.ok || !data) throw new Error(data?.error ?? "Couldn't tell members - check your connection.");
    if (data.private) return "Members were told, but this day is set to private - they won't see the video until it's shared.";
    return `✓ Members told - it's under the 🔔 in their study${data.devices ? `, and ${data.devices} ${data.devices === 1 ? "phone gets" : "phones get"} an alert` : ""}.`;
  }

  // What ticking a day (or "Tell members") did, in a line under the button.
  function noteTold(d: string, x: Told) {
    if (x.told === "sent" || x.told === "already") setTold((all) => ({ ...all, [d]: all[d] ?? Date.now() }));
    const phones = x.devices ? `, and ${x.devices} ${x.devices === 1 ? "phone gets" : "phones get"} an alert` : "";
    const text =
      x.told === "sent"
        ? `✓ Members told your notes are ready - it's under the 🔔 in their study${phones}.`
        : x.told === "private"
          ? "Members weren't told - this day is set to private."
          : x.told === "held"
            ? "Members weren't told - these notes are kept until their own reading gets here."
            : x.told === "closed"
              ? "Members weren't told - your study isn't open to them yet."
              : "";
    setToldSay(text ? { day: d, text } : null);
  }
  async function tellMembers(d: string) {
    setTelling(true);
    try {
      const r = await fetch(client.daysApi, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ day: d, tell: true }) });
      const data = (await r.json().catch(() => ({}))) as Told & { error?: string };
      if (!r.ok) throw new Error(data.error);
      if (data.told === "none") setToldSay({ day: d, text: "There are no notes on this day for members to read yet." });
      else noteTold(d, data);
    } catch (e) {
      setToldSay({ day: d, text: (e instanceof Error && e.message) || "Couldn't tell members - check your connection." });
    } finally {
      setTelling(false);
    }
  }

  // Tick a day's reading as done (or not). Saved per day, kept for good.
  async function toggleRead(d: string) {
    const was = days[d]?.readAt ?? null;
    const optimistic = { ...days, [d]: { ...(days[d] ?? { day: d, title: "", takeaway: "", shared: true, updatedAt: Date.now() }), readAt: was ? null : Date.now() } };
    setDays(optimistic);
    try {
      const data = await change<{ day?: StudyDay } & Told>(client, { api: "days", method: "PATCH", body: { day: d, read: !was } });
      if (client.kind === "owner") {
        if (was) setToldSay(null);
        else if (!data) setToldSay({ day: d, text: "Saved here. Members are told when you're back online." });
        else noteTold(d, data);
      }
      const next = data?.day ? { ...optimistic, [d]: data.day } : optimistic;
      setDays(next);
      writeStore(DAYS_KEY, next);
    } catch (err) {
      setDays(days);
      alert(err instanceof Error ? err.message : "Couldn't save that.");
    }
  }

  // Star a whole day as a favourite (or take the star off). Saved to the
  // account, so it shows on every device.
  async function toggleStarDay(d: string) {
    const was = days[d]?.starredAt ?? null;
    const base = days[d] ?? { day: d, title: "", takeaway: "", shared: true, updatedAt: Date.now() };
    setDays((all) => ({ ...all, [d]: { ...base, starredAt: was ? null : Date.now() } }));
    try {
      const data = await change<{ day?: StudyDay }>(client, { api: "days", method: "PATCH", body: { day: d, star: !was } });
      setDays((all) => {
        const next = data?.day ? { ...all, [d]: data.day } : all;
        writeStore(DAYS_KEY, next);
        return next;
      });
    } catch (err) {
      setDays((all) => ({ ...all, [d]: { ...base, starredAt: was } }));
      alert(err instanceof Error ? err.message : "Couldn't save that.");
    }
  }

  async function restore(n: StudyNote) {
    try {
      await editNotes({ method: "PATCH", body: { id: n.id, restore: true } });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Couldn't restore that note.");
    }
  }

  async function toggleVerse(n: StudyNote) {
    const ref = formatPassage(passageOf(n));
    if (!ref) return;
    if (verses[n.id]) {
      setVerses((v) => {
        const next = { ...v };
        delete next[n.id];
        return next;
      });
      return;
    }
    setVerses((v) => ({ ...v, [n.id]: { loading: true } }));
    try {
      const r = await verseFetch(ref);
      const data = await r.json();
      setVerses((v) => ({
        ...v,
        [n.id]: data.error
          ? { loading: false, error: data.error }
          : { loading: false, label: `${data.reference} · ${data.translation}`, verses: data.verses },
      }));
    } catch {
      setVerses((v) => ({ ...v, [n.id]: { loading: false, error: "Couldn't load that passage." } }));
    }
  }

  // ── Paste in many days ────────────────────────────────────────
  const importPreview = useMemo(
    () => parseImport(importText, { day: day === UNDATED ? null : day }),
    [importText, day],
  );
  const importDays = [...new Set(importPreview.map((n) => n.day))];
  async function runImport() {
    if (!importPreview.length) return;
    setImporting(true);
    try {
      const made = await addNotes(importPreview);
      setImportText("");
      setImportOpen(false);
      const first = made.find((n) => n.day);
      if (first?.day) openDay(first.day);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Couldn't import those notes.");
    } finally {
      setImporting(false);
    }
  }

  function download() {
    const blob = new Blob([exportText(liveNotes)], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `study-notes-${todayDay()}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // ── Search ────────────────────────────────────────────────────
  const results = useMemo(
    () => (query.trim() ? ordered.filter((n) => matchesNote(n, query)) : []),
    [ordered, query],
  );
  function openResult(n: StudyNote) {
    openDay(n.day ?? UNDATED);
    setQuery("");
    openNote(n.id);
    setFlash(n.id);
    window.setTimeout(() => {
      document.getElementById(`note-${n.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
    window.setTimeout(() => setFlash((id) => (id === n.id ? null : id)), 4000);
  }

  // Which days each chapter was read on: the owner's own notes, or (members)
  // the owner's study - so a looked-up chapter shows its place in the plan.
  const planIndex = useMemo<PlanIndex>(() => {
    if (client.kind === "member") return studyIndex;
    const index: PlanIndex = new Map();
    for (const n of liveNotes) {
      if (!n.day || !n.book || !n.chapter) continue;
      const key = `${n.book}:${n.chapter}`;
      const list = index.get(key) ?? [];
      if (!list.some((x) => x.day === n.day)) list.push({ day: n.day, label: days[n.day]?.title ?? "" });
      index.set(key, list);
    }
    return index;
  }, [client.kind, studyIndex, liveNotes, days]);

  const wordResults = useMemo(
    () => (query.trim() ? allWords.filter((w) => matchesWord(w, query)) : []),
    [allWords, query],
  );
  function openWordResult(id: string, d: string | undefined) {
    setQuery("");
    if (!d) {
      window.location.assign(`${client.wordsUrl}?edit=${encodeURIComponent(id)}`);
      return;
    }
    openDay(d);
    setOpenWord(id);
    setSections((s) => ({ ...s, words: true }));
    window.setTimeout(() => {
      document.getElementById(`word-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
  }

  const grid = useMemo(() => monthGrid(month), [month]);
  // Members: "today" is their next reading.
  const today = planMode ? nextDay : calToday();
  // Members' calendar stays on the plan's pages; the owner's starts at his first page.
  const keepInPlan = (m: string) => (!planMode ? (m < ownStart ? ownStart : m) : m < STUDY_START ? STUDY_START : m > startOfMonth(PLAN_END) ? startOfMonth(PLAN_END) : m);

  // Reading progress: days ticked as read this year, and the run of days
  // read up to today (or yesterday, so it isn't lost before today's reading).
  const readDays = useMemo(
    () => new Set(Object.values(days).filter((d) => d.readAt).map((d) => d.day)),
    [days],
  );
  const progressYear = month.slice(0, 4);
  const readThisYear = useMemo(
    () => [...readDays].filter((d) => (planMode ? inPlan(d) : d.startsWith(progressYear))).length,
    [readDays, progressYear, planMode],
  );
  const streak = useMemo(() => {
    let d = readDays.has(today) ? today : shiftDay(today, -1);
    let n = 0;
    while (readDays.has(d)) {
      n++;
      d = shiftDay(d, -1);
    }
    return n;
  }, [readDays, today]);
  const monthName = planMode
    ? `${new Date(`${month}T00:00:00`).toLocaleDateString("en-GB", { month: "long" })} · Days ${planDay(month).n}-${planDay(shiftDay(shiftMonth(month, 1), -1)).n}`
    : new Date(`${month}T00:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  return (
    <>
      <div className="dash-pagehead">
        <div>
          <div className="eyebrow eyebrow-amber">{planMode ? "Private to you" : "The One Year Chronological Bible · NIV"}</div>
          <h1 className="dash-title mt-1">{client.kind === "member" ? "My journal" : "Study Notes"}</h1>
          <div className="dash-subtitle">
            {planMode
              ? `One page for each day of the plan: write what stands out${client.studyUrl ? `, with ${client.studyAuthor ?? "the study"}'s notes for the day right there` : ""}.`
              : liveNotes.length
                ? `${liveNotes.length} ${liveNotes.length === 1 ? "note" : "notes"} across ${counts.size} ${counts.size === 1 ? "day" : "days"}. Every note is kept - tap a day to read or add to it.`
                : "Pick the day you're reading and write your notes the way you always do."}
          </div>
          {client.kind !== "member" && <p className="study-human">{HUMAN_NOTE}</p>}
        </div>
        {/* The journal's tools - easy to spot, each with its sign. */}
        <div className="journal-tools">
          <button
            type="button"
            className={`journal-tool ${day === STARRED ? "is-on" : ""}`}
            onClick={() => goToDay(STARRED)}
            title="Your starred days and notes"
          >
            <span className="journal-tool-icon" aria-hidden>★</span>
            Starred{starCount ? <span className="journal-tool-count">{starCount}</span> : null}
          </button>
          <button
            type="button"
            className={`journal-tool ${day === TRASH ? "is-on" : ""}`}
            onClick={() => goToDay(TRASH)}
            title="Deleted notes, words and names - restore them for 30 days"
          >
            <span className="journal-tool-icon" aria-hidden>🗑&#xFE0E;</span>
            Recycle bin{binItems.length ? <span className="journal-tool-count">{binItems.length}</span> : null}
          </button>
          {!planMode && (
            <a className="journal-tool" href={client.wordsUrl} title="Every word you've studied">
              <span className="journal-tool-icon" aria-hidden>α</span>
              All words
            </a>
          )}
          <a
            className="journal-tool"
            href={`${client.printUrl}?month=${(isDay(day) ? day : calToday()).slice(0, 7)}`}
            title="Lay out a month or a year of your journal to print or save as PDF"
          >
            <span className="journal-tool-icon" aria-hidden>⎙</span>
            Print
          </a>
          {!planMode && (
            <button type="button" className={`journal-tool dash-hide-phone ${importOpen ? "is-on" : ""}`} onClick={() => setImportOpen((v) => !v)}>
              <span className="journal-tool-icon" aria-hidden>⧉</span>
              {importOpen ? "Close" : "Paste many days"}
            </button>
          )}
          {/* Members download theirs from Account. */}
          {!planMode && liveNotes.length > 0 && (
            <button type="button" className="journal-tool dash-hide-phone" onClick={download}>
              <span className="journal-tool-icon" aria-hidden>⤓</span>
              Download
            </button>
          )}
        </div>
      </div>

      {offline && <div className="dash-word-note mb-4">{offline}</div>}

      {showStart && (
        <div className="journal-start">
          <div className="journal-start-text">
            <span className="eyebrow eyebrow-amber">Where we start</span>
            <p>
              <strong>Genesis with the group goes on Day 1 onwards - the 1 January page.</strong> Members go at their own pace
              and see each day as it&apos;s written. Your New Testament stays on its own dates, kept for members until their
              reading reaches those days.
            </p>
          </div>
          <div className="journal-start-actions">
            <button type="button" className="dash-btn dash-btn-primary dash-note-nav" onClick={() => goToDay(ownStart)}>
              Open Day 1
            </button>
            {startLatest && (
              <button type="button" className="dash-btn dash-btn-ghost dash-note-nav" onClick={() => goToDay(shiftDay(startLatest, 1))}>
                Next · Day {planDay(shiftDay(startLatest, 1)).n}
              </button>
            )}
          </div>
        </div>
      )}


      <Suspense fallback={null}>
        <LinkParams
          onDay={(d) => goToDay(d)}
          onPlain={() => {
            // "My journal" from the bin or starred: back to the reading day.
            if (day === TRASH || day === STARRED) openDay(planMode ? nextDay : calToday());
          }}
          onDaniel={() => {
            if (client.studyUrl) showStudy(!window.matchMedia("(max-width: 1100px)").matches);
          }}
        />
      </Suspense>

      <div className="dash-grid">
        {guide && (
          <div className="dash-col-12">
            <Panel
              eyebrow="Welcome"
              title="How your journal works"
              className={guideFolded ? "is-folded" : ""}
              action={<FoldToggle folded={guideFolded} onToggle={toggleGuide} what="how your journal works" inline />}
            >
              {!guideFolded && (
                <>
                  <ol className="dash-guide" ref={guideRef} onScroll={onGuideScroll}>
                    <li>
                      <strong>Your day is open.</strong> The day you&apos;re up to opens by itself. On the calendar, gold
                      means read.
                    </li>
                    <li>
                      <strong>Read the passage.</strong> Type it in the box to read it right here, or use the Bible App link (NIV) or your book.
                    </li>
                    <li>
                      <strong>Write what stands out.</strong> Type in the box and tap Save note.
                      {client.studyUrl ? ` ${client.studyAuthor ?? "The study"}'s notes for the day are right there too.` : ""}
                    </li>
                    <li>
                      <strong>Tap &ldquo;Mark as read&rdquo;.</strong> The day turns gold and the next one is ready. Everything
                      here is private to you.
                    </li>
                  </ol>
                  {/* Phones: one step at a time - swipe, or Back / Next. */}
                  <div className="dash-guide-nav">
                    <button
                      type="button"
                      className="dash-btn dash-btn-ghost dash-note-nav"
                      onClick={() => goGuide(guideStep - 1)}
                      disabled={guideStep === 0}
                      aria-label="Previous step"
                    >
                      ‹ Back
                    </button>
                    <span className="dash-guide-dots" aria-label={`Step ${guideStep + 1} of ${guideCount}`}>
                      {Array.from({ length: guideCount }, (_, i) => (
                        <button
                          key={i}
                          type="button"
                          className={i === guideStep ? "is-on" : ""}
                          onClick={() => goGuide(i)}
                          aria-label={`Step ${i + 1}`}
                        />
                      ))}
                    </span>
                    {guideStep < guideCount - 1 ? (
                      <button type="button" className="dash-btn dash-btn-primary dash-note-nav" onClick={() => goGuide(guideStep + 1)}>
                        Next ›
                      </button>
                    ) : (
                      <button type="button" className="dash-btn dash-btn-primary dash-note-nav" onClick={closeGuide}>
                        Got it ✓
                      </button>
                    )}
                  </div>
                </>
              )}
            </Panel>
          </div>
        )}
        {importOpen && (
          <div className="dash-col-12">
            <Panel eyebrow="Bring notes across" title="Paste many days at once">
              <p className="text-[13px] text-[var(--colour-ink-soft)] leading-relaxed mb-3">
                Paste straight from your Google Doc. A line like <code>Sept 26</code> starts that day;
                anything before the first date goes on {day === UNDATED ? "no day" : dayLabel(day)}.
              </p>
              <GrowingTextarea
                className="dash-textarea dash-word-field"
                minRows={8}
                placeholder={"Sept 26\n1257 - Matt 2 vs 7 - Herod says...\nVs 12 - Magi warned in a dream...\n\nSept 27\nMatt 4 vs 1-11 - ..."}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
              />
              <div className="flex items-center gap-3 mt-3 flex-wrap">
                <button
                  type="button"
                  className="dash-btn dash-btn-primary"
                  onClick={runImport}
                  disabled={!importPreview.length || importing}
                >
                  {importing
                    ? "Saving…"
                    : `Save ${importPreview.length || ""} ${importPreview.length === 1 ? "note" : "notes"}`}
                </button>
                {importPreview.length > 0 && (
                  <span className="text-[12.5px] text-[var(--colour-ink-quiet)]">
                    {importDays.map((d) => (d ? dayLabel(d, { weekday: false }) : "No day")).join(" · ")}
                  </span>
                )}
              </div>
            </Panel>
          </div>
        )}

        {/* ── The calendar and the open day ─────────────────────── */}
        <div className="dash-col-12">
          <div className="dash-grid dash-journal-row">
            {/* ── Calendar + search ───────────────────────────────────── */}
            <div className="dash-col-5 dash-note-side" ref={sideRef}>
              <FoldPanel
                id="calendar"
                eyebrow="Reading plan"
                title={calView === "year" ? (planMode ? "The whole plan" : month.slice(0, 4)) : monthName}
              >
                <div className="dash-note-calbar">
                  <div className="dash-toggle" role="group" aria-label="Calendar view">
                    <button type="button" className={calView === "month" ? "is-on" : ""} onClick={() => setCalView("month")}>
                      Month
                    </button>
                    <button type="button" className={calView === "year" ? "is-on" : ""} onClick={() => setCalView("year")}>
                      Year
                    </button>
                  </div>
                  <div className="dash-note-calnav">
                    <button
                      type="button"
                      className="dash-btn dash-btn-ghost dash-note-nav"
                      onClick={() => setMonth((m) => keepInPlan(shiftMonth(m, calView === "year" ? -12 : -1)))}
                      aria-label={calView === "year" ? "Previous year" : "Previous month"}
                    >
                      ‹
                    </button>
                    <button type="button" className="dash-btn dash-btn-ghost dash-note-nav" onClick={() => pickDay(today)}>
                      {planMode ? "My next day" : "Today"}
                    </button>
                    <button
                      type="button"
                      className="dash-btn dash-btn-ghost dash-note-nav"
                      onClick={() => setMonth((m) => keepInPlan(shiftMonth(m, calView === "year" ? 12 : 1)))}
                      aria-label={calView === "year" ? "Next year" : "Next month"}
                    >
                      ›
                    </button>
                  </div>
                </div>
                <div className="dash-read-progress">
                  <span>
                    <strong>{readThisYear}</strong> of 365 days read{planMode ? " · at your own pace" : ` in ${progressYear}`}
                  </span>
                  {!planMode && streak > 1 && <span className="dash-read-streak">{streak}-day streak</span>}
                  <span className="dash-read-bar" aria-hidden>
                    <span style={{ width: `${Math.min(100, (readThisYear / 365) * 100)}%` }} />
                  </span>
                </div>
                {calView === "year" && (
                  <div className={`dash-note-year ${planMode ? "is-plan" : ""}`}>
                    {Array.from({ length: 12 }, (_, i) => `${month.slice(0, 4)}-${String(i + 1).padStart(2, "0")}-01`).map((m) => (
                      <div key={m} className="dash-note-mini">
                        <button
                          type="button"
                          className="dash-note-mini-name"
                          onClick={() => {
                            setMonth(m);
                            setCalView("month");
                          }}
                        >
                          {MONTH_SHORT[Number(m.slice(5, 7)) - 1]}
                        </button>
                        <div className="dash-note-mini-grid">
                          {monthGrid(m).map((d) =>
                            isSameMonth(d, m) ? (
                              <button
                                key={d}
                                type="button"
                                onClick={() => pickDay(d)}
                                title={`${planMode ? dayWithDate(d) : dayLabel(d)}${counts.get(d) ? ` · ${counts.get(d)} notes` : ""}`}
                                className={`${counts.has(d) || wordDays.has(d) ? "has-notes" : ""} ${readDays.has(d) ? "is-read" : ""} ${days[d]?.starredAt ? "is-starred" : ""} ${
                                  d === day ? "is-selected" : ""
                                } ${d === today ? "is-today" : ""}`}
                              />
                            ) : (
                              <span key={d} />
                            ),
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {calView === "month" && (
                <div className={`dash-note-cal ${planMode ? "is-plan" : ""}`}>
                  {/* Members: the plan's days in order (no weekdays - it's not a date),
                      each with its page in the book underneath. */}
                  {!planMode &&
                    WEEK.map((w) => (
                      <div key={w} className="dash-note-cal-head">
                        {w}
                      </div>
                    ))}
                  {(planMode ? grid.filter((d) => isSameMonth(d, month)) : grid).map((d) => {
                    const count = counts.get(d) ?? 0;
                    const hasWords = wordDays.has(d);
                    const read = readDays.has(d);
                    const starredDay = Boolean(days[d]?.starredAt);
                    const reflected = !planMode && reflections.byDay.has(d);
                    const study = studyOn.has(d.slice(5));
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => pickDay(d)}
                        disabled={own && d < ownStart}
                        className={`dash-note-cal-day ${isSameMonth(d, month) ? "" : "is-other"} ${d === today ? "is-today" : ""} ${
                          d === day ? "is-selected" : ""
                        } ${count || hasWords ? "has-notes" : ""} ${read ? "is-read" : ""} ${study ? "has-study" : ""} ${starredDay ? "is-starred" : ""}`}
                        aria-label={`${planMode ? dayWithDate(d) : dayLabel(d)}${count ? `, ${count} notes` : ""}${hasWords ? ", words studied" : ""}${read ? ", read" : ""}`}
                      >
                        <span>{planMode ? planDay(d).n : Number(d.slice(8))}</span>
                        {planMode && (
                          <small className="dash-cal-book">
                            {Number(d.slice(8))} {MONTH_SHORT[Number(d.slice(5, 7)) - 1]}
                          </small>
                        )}
                        {starredDay && <b className="dash-cal-star" aria-label="Starred">★</b>}
                        {study && <i className="dash-cal-study-dot" title={`${client.studyName}: ${studyOn.get(d.slice(5))}`} />}
                        {(count > 0 || hasWords || read || reflected) && (
                          <em>
                            {read ? "✓ " : ""}
                            {count > 0 ? count : ""}
                            {hasWords ? " α" : ""}
                            {reflected ? " ❧" : ""}
                          </em>
                        )}
                      </button>
                    );
                  })}
                </div>
                )}
                {planMode && (
                  <>
                  <p className="dash-cal-key dash-cal-key-plan">
                    <span className="dash-cal-key-item">
                      <span className="dash-cal-key-read" aria-hidden /> Read
                    </span>
                    <span className="dash-cal-key-item">
                      <span className="dash-cal-key-upto" aria-hidden /> Where you&apos;re up to
                    </span>
                    <span className="dash-cal-key-item">
                      <span className="dash-cal-key-open" aria-hidden /> The day that&apos;s open
                    </span>
                    {client.studyUrl && studyOn.size > 0 && (
                      <span className="dash-cal-key-item">
                        <i className="dash-cal-study-dot" aria-hidden /> {client.studyAuthor ?? "The study"}&apos;s notes
                      </span>
                    )}
                  </p>
                  </>
                )}
                {!planMode && reflections.byDay.size > 0 && (
                  <p className="dash-cal-key">
                    <span aria-hidden>❧</span> Weekly reflection - open the day to read it
                  </p>
                )}
                {!planMode && client.studyUrl && studyOn.size > 0 && (
                  <p className="dash-cal-key">
                    <i className="dash-cal-study-dot" /> {client.studyAuthor ? `${client.studyAuthor} wrote on these days` : "The study has notes on these days"} -
                    open a day to read them
                  </p>
                )}
                {undatedCount > 0 && (
                  <button type="button" className="dash-word-link mt-3" onClick={() => openDay(UNDATED)}>
                    {undatedCount} {undatedCount === 1 ? "note" : "notes"} without a day →
                  </button>
                )}
                {starCount > 0 && (
                  <button type="button" className="dash-word-link mt-3 block" onClick={() => pickDay(STARRED)}>
                    ★ Starred days and notes · {starCount} →
                  </button>
                )}
                <DayJump onGo={goToDay} />
                {!planMode && (
                  <>
                <button type="button" className="dash-word-link mt-3 block" onClick={() => goToDay(TRASH)}>
                  🗑 Recycle bin{binItems.length ? ` · ${binItems.length}` : ""} →
                </button>

                <p className="dash-plan-foot">
                  Following <em>{PLAN.name}</em> ({PLAN.edition}) ·{" "}
                  <a href={PLAN.bibleApp} target="_blank" rel="noreferrer">
                    free in the Bible App
                  </a>{" "}
                  · the NIV book:{" "}
                  <a href={PLAN.takealot} target="_blank" rel="noreferrer">
                    Takealot
                  </a>{" "}
                  ·{" "}
                  <a href={PLAN.amazon} target="_blank" rel="noreferrer">
                    Amazon
                  </a>{" "}
                  ·{" "}
                  <a href={PLAN.kindle} target="_blank" rel="noreferrer">
                    Kindle eBook
                  </a>
                </p>
                <WhyNiv />
                  </>
                )}

              </FoldPanel>
            </div>

            {/* ── The open day ────────────────────────────────────────── */}
            <div className="dash-col-7 dash-note-main" id="journal-day">
              <Panel
                eyebrow={
                  day === TRASH
                    ? `Kept for ${BIN_DAYS} days`
                    : day === STARRED
                    ? "Your highlights"
                    : day === UNDATED
                    ? "Notes without a day"
                    : [
                        planMode && inPlan(day) ? `In the book: ${bookDate(day)}` : `Day ${planDay(day).n} of ${planDay(day).of}`,
                        dayPages.length ? `Page ${dayPages.join(", ")}` : "",
                        dayChapters.join(" · "),
                      ]
                        .filter(Boolean)
                        .join(" · ")
                }
                title={
                  day === TRASH
                    ? "Recycle bin"
                    : day === STARRED
                      ? "Starred"
                      : day === UNDATED
                        ? "No day set"
                        : planMode && inPlan(day)
                          ? `Day ${planDay(day).n} of 365`
                          : dayLabel(day)
                }
                action={
                  isDay(day) ? (
                    <div className="flex gap-1">
                      {client.readerUrl && (
                        <a
                          className="dash-btn dash-btn-ghost dash-note-nav"
                          href={`${client.readerUrl}?day=${day}`}
                          title="See this day the way a reader would"
                        >
                          Reader view
                        </a>
                      )}
                      <button
                        type="button"
                        className="dash-btn dash-btn-ghost dash-note-nav dash-only-stacked"
                        onClick={() =>
                          document.querySelector(".dash-note-side > *")?.scrollIntoView({ behavior: "smooth", block: "start" })
                        }
                        aria-label="Calendar"
                        title="Calendar"
                      >
                        📅
                      </button>
                      <button
                        type="button"
                        className="dash-btn dash-btn-ghost dash-note-nav"
                        onClick={() => openDay(shiftDay(day, -1))}
                        disabled={day <= (planMode ? STUDY_START : ownStart)}
                        aria-label="Previous day"
                      >
                        ‹
                      </button>
                      <button
                        type="button"
                        className="dash-btn dash-btn-ghost dash-note-nav"
                        onClick={() => openDay(shiftDay(day, 1))}
                        disabled={planMode && day >= PLAN_END}
                        aria-label="Next day"
                      >
                        ›
                      </button>
                    </div>
                  ) : null
                }
              >
                <JournalSearch
                  query={query}
                  setQuery={setQuery}
                  notes={results}
                  words={wordResults}
                  onOpenNote={openResult}
                  onOpenWord={(w) => openWordResult(w.id, w.day)}
                  studyName={client.studyUrl ? client.studyName : undefined}
                  onOpenStudyDay={(d) => {
                    // The same page in the plan (members) or this year, where the study sits next to their own notes.
                    setQuery("");
                    openDay(`${(planMode ? STUDY_START : calToday()).slice(0, 4)}-${d.slice(5)}`);
                    showStudy();
                  }}
                  onAddVerse={(ref) => {
                    const target = isDay(day) ? day : calToday();
                    if (target !== day) openDay(target);
                    const current = drafts[target] ?? "";
                    setDraft(target, `${current ? `${current.replace(/\s*$/, "")}\n` : ""}${ref} - `);
                    setQuery("");
                    window.setTimeout(() => {
                      writeBox.current?.focus();
                      writeBox.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                    }, 80);
                  }}
                />
                {day === TRASH && (
                  <RecycleBin
                    items={binItems}
                    owner={client.kind === "owner"}
                    onRestore={restoreItems}
                    onPurge={purgeItems}
                    onOpenDay={goToDay}
                  />
                )}

                {day === STARRED && starredDays.length > 0 && (
                  <div className="dash-star-days">
                    <div className="dash-note-section-label">Starred days · {starredDays.length}</div>
                    {starredDays.map((d) => (
                      <div key={d.day} className="dash-star-day">
                        <button type="button" className="dash-star-day-open" onClick={() => pickDay(d.day)}>
                          <span className="dash-star-day-when">
                            ★ {dayWithDate(d.day)}
                          </span>
                          <span className="dash-star-day-title">
                            {d.title ||
                              dayChaptersOf(d.day) ||
                              (studyChapters.get(d.day.slice(5)) ?? []).join(" · ") ||
                              `Day ${planDay(d.day).n}'s reading`}
                          </span>
                          {d.takeaway && <span className="dash-star-day-take">{d.takeaway}</span>}
                        </button>
                        <button type="button" className="dash-word-link" onClick={() => toggleStarDay(d.day)} aria-label="Take the star off this day">
                          Remove star
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {day === STARRED && (
                  <div className="dash-note-list">
                    {starred.length > 0 && <div className="dash-note-section-label">Starred notes · {starred.length}</div>}
                    {starCount === 0 && (
                      <div className="dash-word-hint">
                        Nothing starred yet. Tap ☆ Star this day on a day you love - or ☆ Star on a single note - and it&apos;s kept
                        here, on every device.
                      </div>
                    )}
                    {starred.map((n) => (
                      <article key={n.id} className="dash-note-trash dash-note-starred">
                        <div className="dash-note-ref">
                          <span className="text-[12px] text-[var(--colour-amber-soft)]">
                            {n.day ? label(n.day, { weekday: false }) : "No day"}
                            {passageOf(n) ? ` · ${formatPassage(passageOf(n))}` : ""}
                            {n.page != null ? ` · Page ${n.page}` : ""}
                          </span>
                        </div>
                        <div className="dash-note-body">
                          <NoteText text={n.text} />
                        </div>
                        <div className="dash-note-actions" style={{ opacity: 1 }}>
                          <button type="button" className="dash-word-link" onClick={() => openResult(n)}>
                            Open this day →
                          </button>
                          <span className="flex-1" />
                          <button type="button" className="dash-word-link" onClick={() => toggleStar(n)}>
                            Remove star
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                {isDay(day) && (
                  <ReadHere chapters={starterChapters} bibleAppUrl={bibleAppDay(planDay(day).n)} dayN={planDay(day).n} onVerse={startLine} />
                )}
                {isDay(day) && (
                  <div className="dash-day-tools">
                    <button
                      type="button"
                      className={`dash-btn dash-btn-ghost dash-note-nav dash-read-btn ${readDays.has(day) ? "is-read" : ""}`}
                      onClick={() => toggleRead(day)}
                      title={
                        readDays.has(day)
                          ? "Read - tap to undo"
                          : client.kind === "owner"
                            ? "Tick when you've finished this day - members are told your notes are ready"
                            : "Tick when you've read this day's passages"
                      }
                    >
                      {readDays.has(day) ? "✓ Read" : "Mark as read"}
                    </button>
                    {/* Ticked before members were told (or last year): tell them now. */}
                    {client.kind === "owner" && readDays.has(day) && !told[day] && dayNotes.length > 0 && !inHold(day, hold) && (
                      <button type="button" className="dash-btn dash-btn-ghost dash-note-nav" disabled={telling} onClick={() => void tellMembers(day)} title="Tell members this day's notes are ready to read">
                        {telling ? "Telling them…" : "🔔 Tell members"}
                      </button>
                    )}
                    <button
                      type="button"
                      className={`dash-btn dash-btn-ghost dash-note-nav dash-star-btn ${days[day]?.starredAt ? "is-starred" : ""}`}
                      onClick={() => toggleStarDay(day)}
                      title={days[day]?.starredAt ? "Starred - tap to take the star off" : "Keep this day in your starred days"}
                    >
                      {days[day]?.starredAt ? "★ Starred day" : "☆ Star this day"}
                    </button>
                  </div>
                )}

                {client.kind === "owner" && isDay(day) && toldSay?.day === day && (
                  <p className="dash-word-hint dash-told" role="status">
                    {toldSay.text}
                  </p>
                )}

                {isDay(day) && client.sharing && <SessionVideo key={day} url={days[day]?.video} dayN={planDay(day).n} onSave={saveVideo} onNotify={client.kind === "owner" ? notifyVideo : undefined} />}
                {isDay(day) && client.kind === "member" && studyVideo.get(day.slice(5)) && (
                  <DayVideo url={studyVideo.get(day.slice(5))} label={`Watch ${client.studyAuthor ?? "Daniel"}'s session for this day`} />
                )}

                {isDay(day) &&
                  (dayEdit ? (
                    <div className="dash-day-edit">
                      <input
                        className="dash-input dash-day-title-input"
                        placeholder="A title for this day, e.g. Jesus and the woman at the well"
                        value={dayEdit.title}
                        onChange={(e) => setDayEdit({ ...dayEdit, title: e.target.value })}
                        autoFocus
                      />
                      <GrowingTextarea
                        className="dash-textarea dash-word-field"
                        placeholder="Key takeaway - the one thing to remember from today's reading."
                        value={dayEdit.takeaway}
                        onChange={(e) => setDayEdit({ ...dayEdit, takeaway: e.target.value })}
                      />
                      {client.sharing && (
                        <label className="dash-day-share">
                          <input
                            type="checkbox"
                            checked={dayEdit.shared}
                            onChange={(e) => setDayEdit({ ...dayEdit, shared: e.target.checked })}
                          />
                          Include this day when I share my study
                        </label>
                      )}
                      <div className="flex gap-2">
                        <button type="button" className="dash-btn dash-btn-primary" onClick={saveDayDetails}>
                          Save
                        </button>
                        <button type="button" className="dash-btn dash-btn-ghost" onClick={() => setDayEdit(null)}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : days[day]?.title || days[day]?.takeaway ? (
                    <button
                      type="button"
                      className="dash-day-head"
                      onClick={() =>
                        setDayEdit({ title: days[day].title, takeaway: days[day].takeaway, shared: days[day].shared })
                      }
                      title="Edit the title and takeaway"
                    >
                      {days[day].title && <span className="dash-day-title">{days[day].title}</span>}
                      {days[day].takeaway && <span className="dash-day-takeaway">{days[day].takeaway}</span>}
                      {client.sharing && !days[day].shared && (
                        <span className="dash-day-private">🔒 Not included when shared</span>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="dash-word-link mb-3"
                      onClick={() =>
                        setDayEdit({ title: days[day]?.title ?? "", takeaway: days[day]?.takeaway ?? "", shared: days[day]?.shared ?? true })
                      }
                    >
                      + Add a title and key takeaway for this day
                    </button>
                  ))}

                {isDay(day) && client.sharing && inHold(day, hold) && (
                  <p className="dash-day-held">
                    🔒 Members see your notes on this day when their own reading reaches Day {planDay(day).n}
                    {holdReaders.length ? ` - ${holdReaders.join(", ")} can read them now` : ""}
                    {days[day]?.video ? " (the video shows to everyone now)" : ""}. You can change this on Members.
                  </p>
                )}

                {client.studyUrl && isDay(day) && studyOn.size > 0 && (
                  <div className={`dash-daniel ${studyOpen ? "is-open" : ""}`} id="daniel-study">
                    <button
                      type="button"
                      className="dash-daniel-head"
                      onClick={() => toggleSection("study")}
                      aria-expanded={studyOpen}
                    >
                      <span className="dash-daniel-label">
                        <span className="eyebrow eyebrow-amber">{client.studyName}</span>
                        <span className="dash-daniel-sub">
                          {studyOn.has(day.slice(5))
                            ? studyOn.get(day.slice(5)) || `For ${label(day, { weekday: false })}`
                            : "Not written for this day yet"}
                        </span>
                      </span>
                      <span className="dash-daniel-toggle">{studyOpen ? "Minimise ▴" : "Open ▾"}</span>
                    </button>
                    {studyOpen && (
                      <StudyPeek
                        key={day}
                        on={studyOn.has(day.slice(5)) ? day.slice(5) : undefined}
                        author={client.studyAuthor}
                        onOpenDay={(d) => openDay(`${(planMode ? STUDY_START : calToday()).slice(0, 4)}-${d.slice(5)}`)}
                      />
                    )}
                  </div>
                )}

                {isDay(day) && reflections.byDay.get(day) && (() => {
                  const r = reflections.byDay.get(day) as Reflection;
                  const writer = r.author ?? client.studyAuthor ?? reflections.author ?? "Daniel";
                  const current = r.id === reflections.latest;
                  return (
                    <div className={`dash-daniel dash-weekly-panel ${weeklyOpen ? "is-open" : ""}`}>
                      <button type="button" className="dash-daniel-head" onClick={() => toggleSection("weekly")} aria-expanded={weeklyOpen}>
                        <span className="dash-daniel-label">
                          <span className="eyebrow eyebrow-amber">❧ Weekly reflection · from {writer}</span>
                          <span className="dash-daniel-sub">{r.title}</span>
                        </span>
                        <span className="dash-daniel-toggle">{weeklyOpen ? "Minimise ▴" : "Open ▾"}</span>
                      </button>
                      {weeklyOpen && (
                        <div className="dash-daniel-body">
                          <ReflectionBody r={r} author={writer} current={current} />
                          {current && r.question && (
                            <a href="/study/community" className="dash-word-link dash-daniel-all">
                              Check in with {writer} →
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {otherYears.length > 0 && (
                  <div className="dash-note-years">
                    <span className="eyebrow">This day in other years</span>
                    {otherYears.map(([d, c]) => (
                      <button key={d} type="button" className="dash-word-alt" onClick={() => openDay(d)}>
                        {d.slice(0, 4)} · {c.notes ? `${c.notes} ${c.notes === 1 ? "note" : "notes"}` : ""}
                        {c.notes && c.words ? ", " : ""}
                        {c.words ? `${c.words} ${c.words === 1 ? "word" : "words"}` : ""}
                      </button>
                    ))}
                  </div>
                )}

                {!special && loaded && dayNotes.length === 0 && (
                  <div className="dash-word-hint mb-4">No notes on this day yet - write them below.</div>
                )}

                {!special && dayNotes.length > 0 && (
                  <div className="dash-note-section-row">
                    <button type="button" className="dash-note-section" onClick={() => toggleSection("notes")} aria-expanded={sections.notes}>
                      <span className="eyebrow eyebrow-amber">Notes · {dayNotes.length}</span>
                      <span className="dash-note-section-chev" aria-hidden>
                        {sections.notes ? "▾" : "▸"}
                      </span>
                    </button>
                    {sections.notes && (
                      <button
                        type="button"
                        className="dash-word-link"
                        onClick={() =>
                          setOpenNotes(
                            dayNotes.every((n) => openNotes.has(n.id)) ? new Set() : new Set(dayNotes.map((n) => n.id)),
                          )
                        }
                      >
                        {dayNotes.every((n) => openNotes.has(n.id)) ? "Close all" : "Open all"}
                      </button>
                    )}
                  </div>
                )}

                {!special && sections.notes && (
                <div className="dash-note-list">
                  {dayNotes.map((n, i) => {
                    const p = passageOf(n);
                    const v = verses[n.id];
                    const isEditing = editing?.id === n.id;
                    const open = isEditing || openNotes.has(n.id);
                    const showPage = n.page != null && n.page !== dayNotes[i - 1]?.page;
                    const preview = n.text
                      .replace(/^\s*(?:[•●▪◦*]|-(?=\s))\s*/gm, "")
                      .replace(/\s+/g, " ")
                      .trim();
                    return (
                      <div key={n.id}>
                        {showPage && <div className="dash-note-pagebreak">Page {n.page}</div>}
                        <article
                          id={`note-${n.id}`}
                          className={`dash-note ${open ? "is-open" : ""} ${flash === n.id ? "is-new" : ""}`}
                        >
                          <button
                            type="button"
                            className="dash-note-head"
                            onClick={() => !isEditing && toggleNote(n.id)}
                            aria-expanded={open}
                          >
                            <span className="dash-note-head-ref">
                              {p ? formatPassage(p) : "Note"}
                              {n.starredAt ? <span className="dash-note-star" aria-label="Starred"> ★</span> : null}
                              {client.sharing && n.private ? " 🔒" : ""}
                            </span>
                            <span className="dash-note-head-text">{open ? "" : preview}</span>
                            <span className="dash-note-chev" aria-hidden>
                              ›
                            </span>
                          </button>

                          {open && (
                            <div className="dash-note-open">
                              {isEditing ? (
                                <div className="flex flex-col gap-2">
                                  <div className="dash-note-edit-row">
                                    <input
                                      type="date"
                                      className="dash-input"
                                      aria-label="Day"
                                      value={editing.day}
                                      onChange={(e) => setEditing({ ...editing, day: e.target.value })}
                                    />
                                    <input
                                      className="dash-input"
                                      inputMode="numeric"
                                      aria-label="Page"
                                      placeholder="Page"
                                      value={editing.page}
                                      onChange={(e) => setEditing({ ...editing, page: e.target.value.replace(/[^\d]/g, "") })}
                                    />
                                    <input
                                      className="dash-input"
                                      aria-label="Passage"
                                      placeholder="Passage, e.g. Matt 4 vs 1"
                                      value={editing.passage}
                                      onChange={(e) => setEditing({ ...editing, passage: e.target.value })}
                                    />
                                  </div>
                                  <GrowingTextarea
                                    className="dash-textarea dash-word-field"
                                    value={editing.text}
                                    onChange={(e) => setEditing({ ...editing, text: e.target.value })}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) saveEdit();
                                      if (e.key === "Escape") setEditing(null);
                                    }}
                                    autoFocus
                                  />
                                  <div className="flex gap-2 flex-wrap">
                                    <button type="button" className="dash-btn dash-btn-primary" onClick={saveEdit}>
                                      Save
                                    </button>
                                    <button type="button" className="dash-btn dash-btn-ghost" onClick={() => setEditing(null)}>
                                      Cancel
                                    </button>
                                    <button type="button" className="dash-btn dash-btn-danger ml-auto" onClick={() => remove(n)}>
                                      Delete
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <NoteText text={n.text} />
                              )}

                              {v && (
                                <div className="dash-word-verse">
                                  {v.loading && <span className="dash-word-hint">Opening the passage…</span>}
                                  {v.error && <span className="text-[12.5px] text-[#f1a07d]">{v.error}</span>}
                                  {v.verses && (
                                    <>
                                      <div className="eyebrow eyebrow-amber mb-1.5">{v.label}</div>
                                      <div className="dash-verse">
                                        {v.verses.map((x) => (
                                          <p key={`${x.chapter}-${x.verse}`} className="mb-1.5">
                                            <span className="dash-verse-num">{x.verse}</span>
                                            {x.text}
                                          </p>
                                        ))}
                                      </div>
                                    </>
                                  )}
                                </div>
                              )}

                              {!isEditing && (
                                <div className="dash-note-actions">
                                  {p && (
                                    <button type="button" className="dash-word-link" onClick={() => toggleVerse(n)}>
                                      {v ? "Hide verse" : "Read verse"}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className={`dash-word-link ${n.starredAt ? "is-starred" : ""}`}
                                    onClick={() => toggleStar(n)}
                                    title={n.starredAt ? "Take the star off" : "Keep this note in your starred notes"}
                                  >
                                    {n.starredAt ? "★ Starred" : "☆ Star"}
                                  </button>
                                  {client.memberId && <ShareNote note={n} memberId={client.memberId} />}
                                  {client.sharing && (
                                    <button
                                      type="button"
                                      className="dash-word-link"
                                      onClick={() => togglePrivate(n)}
                                      title={
                                        n.private
                                          ? "Include this note when you share your study"
                                          : "Never include this note when you share your study"
                                      }
                                    >
                                      {n.private ? "🔒 Private" : "Make private"}
                                    </button>
                                  )}
                                  <span className="flex-1" />
                                  <button
                                    type="button"
                                    className="dash-note-move"
                                    onClick={() => move(n, -1)}
                                    disabled={i === 0 || orderedByVerse(n, dayNotes[i - 1])}
                                    aria-label="Move up"
                                    title="Move up"
                                  >
                                    ↑
                                  </button>
                                  <button
                                    type="button"
                                    className="dash-note-move"
                                    onClick={() => move(n, 1)}
                                    disabled={i === dayNotes.length - 1 || orderedByVerse(n, dayNotes[i + 1])}
                                    aria-label="Move down"
                                    title="Move down"
                                  >
                                    ↓
                                  </button>
                                  <button
                                    type="button"
                                    className="dash-word-link"
                                    onClick={() =>
                                      setEditing({
                                        id: n.id,
                                        day: n.day ?? "",
                                        page: n.page != null ? String(n.page) : "",
                                        passage: formatPassage(p),
                                        text: n.text,
                                      })
                                    }
                                  >
                                    Edit
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </article>
                      </div>
                    );
                  })}
                </div>
                )}

                {dayWords.length > 0 && (
                  <div className="dash-note-words">
                    <button type="button" className="dash-note-section" onClick={() => toggleSection("words")} aria-expanded={sections.words}>
                      <span className="eyebrow eyebrow-amber">Words studied · {dayWords.length}</span>
                      <span className="dash-note-section-chev" aria-hidden>
                        {sections.words ? "▾" : "▸"}
                      </span>
                    </button>
                    {sections.words && dayWords.map((w) => (
                      <WordRow
                        key={w.id}
                        w={w}
                        showDay={false}
                        open={openWord === w.id}
                        onToggle={() => setOpenWord((id) => (id === w.id ? null : w.id))}
                        onEdit={() => window.location.assign(`${client.wordsUrl}?edit=${encodeURIComponent(w.id)}`)}
                        onDelete={() => removeWord(w.id, w.word)}
                      />
                    ))}
                  </div>
                )}

                {dayNames.length > 0 && (
                  <div className="dash-note-words">
                    <button
                      type="button"
                      className="dash-note-section"
                      onClick={() => toggleSection("names")}
                      aria-expanded={sections.names !== false}
                    >
                      <span className="eyebrow eyebrow-amber">Names studied · {dayNames.length}</span>
                      <span className="dash-note-section-chev" aria-hidden>
                        {sections.names !== false ? "▾" : "▸"}
                      </span>
                    </button>
                    {sections.names !== false && dayNames.length > 1 && (
                      <div className="names-order" role="group" aria-label="Order of the names">
                        {(
                          [
                            ["bible", "Bible order"],
                            ["added", "As I added them"],
                          ] as const
                        ).map(([v, text]) => (
                          <button key={v} type="button" className={namesBy === v ? "is-on" : ""} aria-pressed={namesBy === v} onClick={() => setNamesBy(v)}>
                            {text}
                          </button>
                        ))}
                        {client.kind === "owner" && <a href="/dashboard/names#line">Adam to Jesus →</a>}
                      </div>
                    )}
                    {sections.names !== false &&
                      dayNames.map((n) => (
                        <NameRow
                          key={n.id}
                          n={n}
                          open={openName === n.id}
                          onToggle={() => setOpenName((id) => (id === n.id ? null : n.id))}
                          onRemove={() => void removeName(n)}
                        />
                      ))}
                  </div>
                )}

                {/* ── Write for this day ─────────────────────────────── */}
                {!special && (
                <div className="dash-note-write">
                  <NoteStarter
                    key={`${day}:${loaded ? 1 : 0}`}
                    dayText={day === UNDATED ? "No day set" : dayWithDate(day)}
                    chapters={starterChapters}
                    page={context.page}
                    passage={dayChapters[dayChapters.length - 1] ?? ""}
                    prev={[...dayNotes].reverse().map(passageOf).find(Boolean) ?? context.prev}
                    hint={{ passage: hintPassage, page: hintPage }}
                    onStart={startLine}
                  />
                  <label className="dash-label" htmlFor="sn-write">
                    {day === UNDATED ? "Write notes" : `Write for ${label(day, { weekday: false })}`}
                  </label>
                  <GrowingTextarea
                    id="sn-write"
                    ref={writeBox}
                    className="dash-textarea dash-word-field"
                    minRows={5}
                    placeholder={`What stands out to you in ${hintPassage}?\n${hintPassage} vs 1 - …\nVs 3 - …\n* a question or thought`}
                    value={draft}
                    onChange={(e) => {
                      setDraft(day, e.target.value);
                      if (error) setError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) saveWriting();
                    }}
                  />
                  {preview.length > 0 && (
                    <div className="dash-note-preview">
                      <span className="eyebrow">Will save as {preview.length} {preview.length === 1 ? "note" : "notes"}</span>
                      {preview.map((n, k) => (
                        <div key={k} className="dash-note-preview-row">
                          <span>{formatPassage(passageOf(n)) || "·"}</span>
                          <span>{n.text.replace(/\n/g, " ").slice(0, 90)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-3 flex-wrap mt-3">
                    <button
                      type="button"
                      className="dash-btn dash-btn-primary"
                      onClick={saveWriting}
                      disabled={saving}
                    >
                      {saving ? "Saving…" : preview.length > 1 ? `Save ${preview.length} notes` : "Save note"}
                    </button>
                    <span className="text-[11.5px] text-[var(--colour-ink-faint)]"><span className="hide-touch">⌘ / Ctrl + Enter to save · </span>Drafts are kept on this device</span>
                    {error && <span className="text-[12.5px] text-[#f1a07d]">{error}</span>}
                  </div>
                </div>
                )}
              </Panel>
            </div>
          </div>
        </div>

        {/* ── Study tools, side by side ─────────────────────────── */}
        <div className="dash-col-12 dash-tools-row">
          <div className="dash-tools">
            {isDay(day) && (
              <FoldPanel id="word-study" eyebrow={`Word study · ${label(day, { weekday: false })}`} title="Study a word">
                <QuickWord
                  day={day}
                  verseHint={verseHint}
                  onSaved={(w) => {
                    setOpenWord(w.id);
                    window.setTimeout(() => {
                      document.getElementById(`word-${w.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
                    }, 80);
                  }}
                />
                <div className="dash-divider" />
                <div className="eyebrow eyebrow-amber mb-1">Look up a name</div>
                <p className="dash-word-hint mb-2">Who a person or place was, and what the name means.</p>
                <NameLookup onSave={saveName} saved={dayNames.map((n) => n.name)} />
              </FoldPanel>
            )}

            {isDay(day) && (
              <FoldPanel id="names-in-reading" eyebrow={`Names of God · ${label(day, { weekday: false })}`} title="In this reading">
                <NamesInReading
                  chapters={starterChapters}
                  namesUrl={client.kind === "member" ? "/study/names" : "/dashboard/names"}
                />
              </FoldPanel>
            )}

            {!special && (
              <FoldPanel id="look-up" eyebrow="The Bible" title="Look up a verse">
                <BibleLookup
                  plan={planIndex}
                  planName={client.kind === "member" ? `${client.studyAuthor ?? "the study"}'s notes` : "your notes"}
                  onOpenDay={(d) => {
                    // Members open the same date in their own year, where the owner's notes sit too.
                    const target = client.kind === "member" ? `${STUDY_START.slice(0, 4)}-${d.slice(5)}` : d;
                    openDay(target);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  onAdd={(ref) => {
                    const current = drafts[day] ?? "";
                    setDraft(day, `${current ? `${current.replace(/\s*$/, "")}\n` : ""}${ref} - `);
                    window.setTimeout(() => {
                      writeBox.current?.focus();
                      writeBox.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                    }, 60);
                  }}
                />
              </FoldPanel>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

// The menu's links into the journal (?day=deleted for the Recycle bin,
// ?daniel=1 for the study) when the journal is already open: the page stays
// put, so follow the link's change here. The first load is handled above.
function LinkParams({ onDay, onDaniel, onPlain }: { onDay: (day: string) => void; onDaniel: () => void; onPlain: () => void }) {
  const params = useSearchParams();
  const first = useRef(true);
  const day = params.get("day");
  const daniel = params.get("daniel");
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (day && (isDay(day) || day === STARRED || day === TRASH)) onDay(day);
    else if (daniel) onDaniel();
    else onPlain();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, daniel]);
  return null;
}
