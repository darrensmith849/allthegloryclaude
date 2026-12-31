// The year Daniel's study shows.
//
// The plan's 365 pages are stored under 2026 dates (see ./plan.ts): his
// notes, words, names, read ticks and videos, and every member's journal.
// He moved his calendar on to 2027 with everything still on it, so his
// stored days stay exactly as they are and are only SHOWN a year later:
//   - what his own APIs send out is shown in 2027, and what they take in is
//     filed back under 2026 (ownerYear, below);
//   - copies kept on his devices are read the same way (shownDays);
//   - dayLabel (lib/dashboard/notes.ts) writes plan days as 2027 dates.
// Members see "Day 12", not a date, so nothing changes for them.
// 2026 and 2027 have the same 365 dates, so every day matches one to one.
// To undo it, set SHOWN_YEAR back to "2026".

export const PLAN_YEAR = "2026";
export const SHOWN_YEAR = "2027";

const swap = (d: string, from: string, to: string) => (d.startsWith(`${from}-`) ? `${to}${d.slice(4)}` : d);

// "2026-10-17" -> "2027-10-17" (months, "2026-10", too). Anything else is left alone.
export const shownDay = (d: string) => swap(d, PLAN_YEAR, SHOWN_YEAR);
// "2027-10-17" -> "2026-10-17", as it's stored.
export const storedDay = (d: string) => swap(d, SHOWN_YEAR, PLAN_YEAR);

// The fields that hold a reading day. Nothing else - not a note's text, not
// when it was written - is ever changed.
const DAY_FIELDS = new Set(["day", "videoTo"]);

function mapDays(value: unknown, change: (d: string) => string): unknown {
  if (Array.isArray(value)) return value.map((v) => mapDays(v, change));
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => {
      if (typeof v === "string") return [k, DAY_FIELDS.has(k) ? change(v) : v];
      // The held days (./hold.ts): { from, to }.
      if (k === "hold" && v && typeof v === "object") {
        const h = v as { from?: unknown; to?: unknown };
        return [k, { ...h, from: typeof h.from === "string" ? change(h.from) : h.from, to: typeof h.to === "string" ? change(h.to) : h.to }];
      }
      return [k, mapDays(v, change)];
    }),
  );
}

// Days in a copy kept on the device (notes, words, unsent words).
export const shownDays = <T,>(value: T): T => mapDays(value, shownDay) as T;

// A copy kept by day ({ "2026-10-17": ... }): day details, unsaved writing.
export function shownByDay<T>(map: Record<string, T>, join?: (a: T, b: T) => T): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [k, v] of Object.entries(map)) {
    const d = shownDay(k);
    const next = shownDays(v);
    out[d] = d in out && join ? join(out[d], next) : next;
  }
  return out;
}

type Handler = (req: Request) => Promise<Response>;

// Wraps one of the owner's study API handlers: 2027 days in are filed under
// 2026, 2026 days out are shown in 2027. The handlers themselves, shared
// with members' journals, only ever see stored days.
export const ownerYear =
  (handler: Handler): Handler =>
  async (req) => {
    let inner = req;
    if (req.method !== "GET" && req.method !== "DELETE") {
      const text = await req.text();
      let body = text;
      try {
        body = JSON.stringify(mapDays(JSON.parse(text), storedDay));
      } catch {
        // not JSON - the handler says so
      }
      inner = new Request(req.url, { method: req.method, headers: { "content-type": "application/json" }, body });
    }
    const res = await handler(inner);
    if (!res.headers.get("content-type")?.includes("json")) return res;
    const raw = (await res.json()) as { days?: { day: string }[] };
    // Each day has one set of details: the 2026 one it's saved under.
    if (Array.isArray(raw.days)) {
      const kept = new Set(raw.days.map((d) => d.day));
      raw.days = raw.days.filter((d) => storedDay(d.day) === d.day || !kept.has(storedDay(d.day)));
    }
    const data = mapDays(raw, shownDay);
    const cache = res.headers.get("cache-control");
    return Response.json(data, { status: res.status, headers: cache ? { "cache-control": cache } : undefined });
  };
