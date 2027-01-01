"use client";

// Reading and writing with no internet, for the journal's apps (The Study
// and the dashboard). Keeps the pages on the device (lib/study/offline.ts),
// sends what was written offline once the internet is back
// (lib/study/outbox.ts), and shows a small line at the bottom while there's
// no internet or something is still waiting. Nothing shows otherwise.

import { useCallback, useEffect, useState } from "react";
import { flushWords } from "@/lib/dashboard/words-store";
import type { StudyClient } from "@/lib/study/client";
import { keepOffline, type OfflineApp } from "@/lib/study/offline";
import { flush, OUTBOX_EVENT, turnedDown, waiting } from "@/lib/study/outbox";

export function OfflineKit({ app, client }: { app: OfflineApp; client: StudyClient }) {
  const [online, setOnline] = useState(true);
  const [count, setCount] = useState(0);
  const [refused, setRefused] = useState(0);
  const [stuck, setStuck] = useState(false); // waiting a while with internet on

  const send = useCallback(async () => {
    if (navigator.onLine === false) return;
    await flush(client);
    await flushWords(client);
  }, [client]);

  useEffect(() => {
    const look = () => {
      setOnline(navigator.onLine !== false);
      setCount(waiting(client));
      setRefused(turnedDown(client));
    };
    const back = () => {
      look();
      void send().then(look);
    };
    const seen = () => document.visibilityState === "visible" && back();
    back();
    const t = window.setTimeout(() => void keepOffline(app), 3000); // after the page has settled
    const every = window.setInterval(() => waiting(client) && back(), 30_000);
    window.addEventListener(OUTBOX_EVENT, look);
    window.addEventListener("offline", look);
    window.addEventListener("online", back);
    document.addEventListener("visibilitychange", seen);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(every);
      window.removeEventListener(OUTBOX_EVENT, look);
      window.removeEventListener("offline", look);
      window.removeEventListener("online", back);
      document.removeEventListener("visibilitychange", seen);
    };
  }, [app, client, send]);

  useEffect(() => {
    setStuck(false);
    if (!count || !online) return;
    const t = window.setTimeout(() => setStuck(true), 4000);
    return () => window.clearTimeout(t);
  }, [count, online]);

  const changes = `${count} ${count === 1 ? "change" : "changes"}`;
  const text = !online
    ? count
      ? `No internet · ${changes} saved here, and will send when you're back online`
      : "No internet · you can still read and write your notes"
    : count && stuck
      ? `${changes} saved here, waiting to send`
      : refused
        ? `${refused} ${refused === 1 ? "change" : "changes"} couldn't be saved online - still kept on this device`
        : null;
  if (!text) return null;
  return (
    <div className="offline-bar" role="status">
      <span>{text}</span>
      {online && count > 0 && (
        <button type="button" onClick={() => void send()}>
          Send now
        </button>
      )}
    </div>
  );
}
