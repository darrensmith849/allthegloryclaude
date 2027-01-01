"use client";

// Water, on Daniel's Money page: one tap for each 650 ml bottle, the day's
// count against the guidance for men, and the last seven days (tap one to fix
// it). His page only - not family's, and not the friends' Money tracker.
//
// The range: about 2 L a day from drinks (EFSA, 2.5 L with food) to about 3 L
// (US National Academies, 3.7 L with food) = 3 to 5 bottles. The kidneys clear
// roughly 0.7 - 1 L an hour, so more than one bottle in an hour gets a nudge.

import { useEffect, useState } from "react";
import type { DashboardState } from "@/lib/dashboard/types";
import { localDate } from "@/lib/dashboard/money";

const BOTTLE_ML = 650;
const LOW = 3;
const HIGH = 5;
const MOST = 20; // a day - a stuck finger, not a real count

const litres = (n: number) => `${Math.round(n * BOTTLE_ML) / 1000} L`;
const back = (from: string, by: number) => {
  const d = new Date(`${from}T12:00:00`);
  d.setDate(d.getDate() - by);
  return localDate(d);
};
const weekday = (d: string, weekday: "short" | "long") => new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", { weekday });

export function WaterCard({
  water,
  update,
  fold,
  folded = false,
}: {
  water: DashboardState["water"];
  update: (fn: (d: DashboardState) => void) => void;
  fold?: React.ReactNode;
  folded?: boolean;
}) {
  const [picked, setPicked] = useState<string | null>(null); // an earlier day, else today
  // Left open overnight: a new day starts at nothing when he comes back to it.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const t = window.setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  const today = localDate(new Date(now));
  const week = Array.from({ length: 7 }, (_, i) => back(today, 6 - i));
  const day = picked && week.includes(picked) ? picked : today;
  const count = (d: string) => water?.[d]?.length ?? 0;
  const n = count(day);
  const lastHour = day === today ? (water?.[today] ?? []).filter((t) => Math.abs(now - Date.parse(t)) < 3_600_000).length : 0;

  function change(by: 1 | -1) {
    const to = day === today ? localDate() : day;
    setNow(Date.now());
    update((d) => {
      const list = ((d.water ??= {})[to] ??= []);
      if (by < 0) list.pop();
      else if (list.length < MOST) list.push(new Date().toISOString());
    });
  }

  const word =
    lastHour > 1
      ? `${lastHour} logged in the last hour. One an hour is plenty.`
      : n > HIGH
        ? "More than most men need, unless it's hot or you've been training."
        : n >= LOW
          ? "In the usual range."
          : `About ${LOW} to ${HIGH} a day suits most men, other drinks included.`;

  return (
    <section className={`money-card money-water ${folded ? "is-folded" : ""}`} aria-labelledby="money-water-title">
      {fold}
      <header className="money-card-head">
        <div>
          <h2 id="money-water-title" className="money-card-title">
            Water
          </h2>
          <p className="money-card-sub">
            {day === today ? "Today" : weekday(day, "long")} · {litres(n)}
          </p>
        </div>
      </header>

      <div className="water-row">
        <button type="button" className="water-less" onClick={() => change(-1)} disabled={n === 0} aria-label="Take one bottle off">
          −
        </button>
        <div className="water-count" aria-live="polite">
          <strong>{n}</strong>
          <span>{n === 1 ? "bottle" : "bottles"}</span>
        </div>
        <button type="button" className="money-btn is-primary water-add" onClick={() => change(1)} disabled={n >= MOST}>
          + 1 bottle
        </button>
      </div>
      <p className={`water-word ${n > HIGH || lastHour > 1 ? "is-over" : ""}`}>{word}</p>

      <div className="water-week" role="group" aria-label="The last seven days">
        {week.map((d) => (
          <button
            key={d}
            type="button"
            className={`${d === day ? "is-on" : ""} ${count(d) > HIGH ? "is-over" : ""}`}
            aria-pressed={d === day}
            aria-label={`${d === today ? "Today" : weekday(d, "long")}, ${count(d)} ${count(d) === 1 ? "bottle" : "bottles"}`}
            onClick={() => setPicked(d === today ? null : d)}
          >
            <span>{weekday(d, "short")}</span>
            <strong>{water?.[d] ? count(d) : "–"}</strong>
          </button>
        ))}
      </div>
    </section>
  );
}
