// Writing with no internet. A change to the journal (a note, a day's ticks,
// title or star, a saved name) is sent straight away when there's a
// connection; when there isn't, it's kept on the device, in order, and sent
// when the internet is back. Words have had the same since the start
// (lib/dashboard/words-store.ts).
//
// Sending the same change twice is harmless: new notes and names carry an
// id made here, and the server saves each id once. So when it isn't clear a
// change arrived, it's simply sent again. A change is only taken off the
// list once the server has answered for it.

import type { NoteInput, StudyDay, StudyNote } from "@/lib/dashboard/notes";
import type { StudyClient } from "./client";
import type { SavedName } from "./names-api";

export type Api = "notes" | "days" | "names";
export interface Change {
  api: Api;
  method: "POST" | "PUT" | "PATCH" | "DELETE";
  body?: Record<string, unknown>;
  id?: string; // DELETE ?id=
}
interface Kept extends Change {
  uid: string;
  at: number;
}

export const OUTBOX_EVENT = "atg:outbox"; // something was kept or sent
export const SENT_EVENT = "atg:outbox-sent"; // everything kept has now been sent

const TIMEOUT = 20_000;
export function newId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // iPhones before iOS 15.4
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
const urlOf = (c: StudyClient, api: Api) => (api === "notes" ? c.notesApi : api === "days" ? c.daysApi : c.namesApi);

function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
const say = (name: string) => window.dispatchEvent(new Event(name));

const kept = (c: StudyClient) => read<Kept[]>(c.key("outbox"), []);
export const waiting = (c: StudyClient) => kept(c).length + read<unknown[]>(c.key("wordsPending"), []).length;
export const turnedDown = (c: StudyClient) => read<unknown[]>(c.key("outboxRejected"), []).length;

// Throws if the device has no room - the page then keeps the writing in its box.
function keep(c: StudyClient, change: Change) {
  try {
    window.localStorage.setItem(c.key("outbox"), JSON.stringify([...kept(c), { ...change, uid: newId(), at: Date.now() }]));
  } catch {
    throw new Error("You're offline, and this device has no room to keep it.");
  }
  say(OUTBOX_EVENT);
}

const post = (c: StudyClient, x: Change) =>
  fetch(`${urlOf(c, x.api)}${x.id ? `?id=${encodeURIComponent(x.id)}` : ""}`, {
    method: x.method,
    headers: x.body ? { "content-type": "application/json" } : undefined,
    body: x.body ? JSON.stringify(x.body) : undefined,
    signal: typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(TIMEOUT) : undefined,
  });

// Sends a change. Returns the server's answer, or null when there's no
// internet and it's been kept to send later.
export async function change<T>(c: StudyClient, x: Change): Promise<T | null> {
  if (kept(c).length) await flush(c); // keep the order things were done in
  if (kept(c).length || navigator.onLine === false) {
    keep(c, x);
    return null;
  }
  let r: Response;
  try {
    r = await post(c, x);
  } catch {
    keep(c, x);
    return null;
  }
  if (r.status === 401) {
    window.location.assign(`${c.loginUrl}?next=${encodeURIComponent(c.notesUrl)}`);
    throw new Error("Please log in again.");
  }
  if (r.status === 204) return {} as T;
  const data = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error(data.error ?? `Request failed (${r.status})`);
  return data;
}

// Sends everything kept, oldest first. Stops at the first that can't go yet.
const running = new Map<string, Promise<void>>();
export function flush(c: StudyClient): Promise<void> {
  const key = c.key("outbox");
  const going = running.get(key);
  if (going) return going;
  const work = async () => {
    let sent = 0;
    for (;;) {
      const [op] = kept(c);
      if (!op) break;
      let r: Response;
      try {
        r = await post(c, op);
      } catch {
        break; // still no internet
      }
      const no = [400, 404, 409, 413, 422].includes(r.status);
      if (!r.ok && !no) break; // logged out, or the site is having trouble: later
      if (no) {
        // Won't ever be taken: set aside (never thrown away) so it can't hold up the rest.
        console.warn("A change was turned down by the server and set aside:", op);
        const aside = JSON.stringify([...read<Kept[]>(c.key("outboxRejected"), []), op]);
        window.localStorage.setItem(c.key("outboxRejected"), aside);
      }
      window.localStorage.setItem(key, JSON.stringify(kept(c).filter((k) => k.uid !== op.uid)));
      sent++;
      say(OUTBOX_EVENT);
    }
    if (sent && !kept(c).length) say(SENT_EVENT);
  };
  // One tab at a time.
  const locks = (navigator as Navigator & { locks?: LockManager }).locks;
  const p = (locks ? locks.request(key, work) : work())
    .then(() => undefined)
    .catch(() => undefined)
    .finally(() => running.delete(key));
  running.set(key, p);
  return p;
}

// ── What the kept changes look like on the page ─────────────────

type NewNote = NoteInput & { id: string; private?: boolean };

// A note as it will be saved, until the server's copy comes back.
export function draftNotes(list: StudyNote[], inputs: NewNote[], at = Date.now()): StudyNote[] {
  let seq = list.reduce((m, n) => Math.max(m, n.seq), 0);
  return inputs.map((n) => {
    seq++;
    return { ...n, seq, position: seq, deletedAt: null, private: Boolean(n.private), starredAt: null, createdAt: at, updatedAt: at };
  });
}

export function applyNote(list: StudyNote[], x: Change, at = Date.now()): StudyNote[] {
  const edit = (id: unknown, f: (n: StudyNote) => StudyNote) => list.map((n) => (n.id === id ? f(n) : n));
  if (x.method === "DELETE") return edit(x.id, (n) => ({ ...n, deletedAt: n.deletedAt ?? at }));
  const b = x.body ?? {};
  if (x.method === "POST") {
    const fresh = ((b.import ?? []) as NewNote[]).filter((n) => !list.some((o) => o.id === n.id));
    return fresh.length ? [...list, ...draftNotes(list, fresh, at)] : list;
  }
  if (Array.isArray(b.moves)) {
    const to = new Map((b.moves as { id: string; position: number }[]).map((m) => [m.id, m.position]));
    return list.map((n) => (to.has(n.id) ? { ...n, position: to.get(n.id) as number } : n));
  }
  if (b.restore === true) return edit(b.id, (n) => ({ ...n, deletedAt: null }));
  if ("text" in b) {
    const { id, ...rest } = b as unknown as NewNote;
    return edit(id, (n) => ({ ...n, ...rest, text: rest.text.trim(), updatedAt: at }));
  }
  if (typeof b.star === "boolean") return edit(b.id, (n) => ({ ...n, starredAt: b.star ? at : null }));
  if (typeof b.private === "boolean") return edit(b.id, (n) => ({ ...n, private: b.private as boolean }));
  return list;
}

export function applyDay(days: Record<string, StudyDay>, x: Change, at = Date.now()): Record<string, StudyDay> {
  const b = x.body ?? {};
  const day = String(b.day);
  const was = days[day] ?? { day, title: "", takeaway: "", shared: true, updatedAt: at };
  const next: StudyDay =
    typeof b.read === "boolean"
      ? { ...was, readAt: b.read ? at : null }
      : typeof b.star === "boolean"
        ? { ...was, starredAt: b.star ? at : null }
        : { ...was, title: String(b.title ?? "").trim(), takeaway: String(b.takeaway ?? "").trim(), shared: b.shared !== false };
  return { ...days, [day]: next };
}

export function applyName(list: SavedName[], x: Change, at = Date.now()): SavedName[] {
  if (x.method === "DELETE") return list.map((n) => (n.id === x.id ? { ...n, deletedAt: n.deletedAt ?? at } : n));
  const b = x.body as { id: string; day: string; name: string; meaning?: string; about?: string };
  const same = (n: SavedName) => n.id === b.id || (n.day === b.day && n.name === b.name);
  const was = list.find(same);
  return [
    ...list.filter((n) => !same(n)),
    { id: was?.id ?? b.id, day: b.day, name: b.name, meaning: b.meaning ?? "", about: b.about ?? "", createdAt: was?.createdAt ?? at, deletedAt: null },
  ];
}

// The server's copy with everything still waiting on top.
const on = <T,>(c: StudyClient, api: Api, from: T, apply: (v: T, x: Change, at: number) => T): T =>
  kept(c)
    .filter((k) => k.api === api)
    .reduce((v, k) => apply(v, k, k.at), from);
export const withKeptNotes = (c: StudyClient, list: StudyNote[]) => on(c, "notes", list, applyNote);
export const withKeptDays = (c: StudyClient, days: Record<string, StudyDay>) => on(c, "days", days, applyDay);
export const withKeptNames = (c: StudyClient, list: SavedName[]) => on(c, "names", list, applyName);

// Every day's details, from the server or (with no internet) this device's
// copy. Null only if there's neither.
export async function loadDays(c: StudyClient): Promise<StudyDay[] | null> {
  const key = c.key("days");
  const data = await fetch(c.daysApi, { cache: "no-store" })
    .then((r) => (r.ok ? (r.json() as Promise<{ days?: StudyDay[] }>) : null))
    .catch(() => null);
  const saved = read<Record<string, StudyDay> | null>(key, null);
  if (!data?.days && !saved) return null;
  const map = data?.days ? Object.fromEntries(data.days.map((d) => [d.day, d])) : (saved ?? {});
  const days = withKeptDays(c, map);
  try {
    window.localStorage.setItem(key, JSON.stringify(days));
  } catch {
    // no room - the server copy is what counts
  }
  return Object.values(days);
}
