"use client";

// "Ask Yourself", at the end of a chapter of the commentary book: a box under
// each question. An answer is saved as a private note on that day, in the
// reader's own journal (Daniel's: kept out of the shared study), and it comes
// back here the next time. With no internet it's kept and sent later.

import { useEffect, useRef, useState } from "react";
import type { StudyNote } from "@/lib/dashboard/notes";
import type { StudyClient } from "@/lib/study/client";
import { change, newId } from "@/lib/study/outbox";

const START = "Ask Yourself: ";

export function AskYourself({ questions, day, client, notes, onChange }: { questions: string[]; day: string; client: StudyClient; notes: StudyNote[]; onChange: (n: StudyNote) => void }) {
  return (
    <ol className="book-asks">
      {questions.map((q) => (
        <li key={q}>
          {q}
          <Answer q={q} day={day} client={client} note={notes.find((n) => n.day === day && !n.deletedAt && n.text.startsWith(`${START}${q}\n`))} onChange={onChange} />
        </li>
      ))}
    </ol>
  );
}

function Answer({ q, day, client, note, onChange }: { q: string; day: string; client: StudyClient; note?: StudyNote; onChange: (n: StudyNote) => void }) {
  const head = `${START}${q}\n`;
  const saved = note ? note.text.slice(head.length).trim() : "";
  const [text, setText] = useState(saved);
  const [state, setState] = useState<"" | "busy" | "saved" | "kept" | "failed">("");
  const box = useRef<HTMLTextAreaElement>(null);
  const working = useRef(false);
  // Saved somewhere else since, and nothing half-written here.
  const last = useRef(saved);
  useEffect(() => {
    setText((t) => (t.trim() === last.current ? saved : t));
    last.current = saved;
  }, [saved]);
  // The box grows with the answer.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    if (el.scrollHeight) el.style.height = `${el.scrollHeight + 2}px`;
  }, [text]);

  const dirty = text.trim() !== saved;
  async function save() {
    if (!dirty || working.current) return;
    working.current = true;
    setState("busy");
    const answer = text.trim();
    const now = Date.now();
    try {
      let sent: unknown;
      if (!answer && note) {
        sent = await change(client, { api: "notes", method: "DELETE", id: note.id }); // to the Recycle bin
        onChange({ ...note, deletedAt: now });
      } else if (note) {
        const { page, book, chapter, verse, verseEnd } = note;
        sent = await change(client, { api: "notes", method: "PATCH", body: { id: note.id, day, page, book, chapter, verse, verseEnd, text: head + answer } });
        onChange({ ...note, text: head + answer, updatedAt: now });
      } else {
        const n = { id: newId(), day, page: null, book: null, chapter: null, verse: null, verseEnd: null, text: head + answer, private: true };
        sent = await change(client, { api: "notes", method: "POST", body: { import: [n] } });
        onChange({ ...n, seq: 0, position: 0, deletedAt: null, starredAt: null, createdAt: now, updatedAt: now });
      }
      setState(sent === null ? "kept" : "saved");
    } catch {
      setState("failed");
    } finally {
      working.current = false;
    }
  }

  return (
    <div className="book-answer no-print">
      <textarea
        ref={box}
        rows={2}
        value={text}
        placeholder="Write your answer…"
        aria-label={`Your answer: ${q}`}
        onChange={(e) => {
          setText(e.target.value);
          setState("");
        }}
        onBlur={() => void save()}
      />
      {(dirty || state) && (
        <div className="book-answer-row">
          {dirty && state !== "busy" && (
            <button type="button" className="dash-btn dash-btn-primary" onClick={() => void save()}>
              Save
            </button>
          )}
          <span role="status">
            {state === "busy" && "Saving…"}
            {state === "saved" && !dirty && "✓ Saved in your private notes"}
            {state === "kept" && !dirty && "✓ Kept on this device. It saves when you're back online."}
            {state === "failed" && "Couldn't save that. Check your connection and press Save."}
          </span>
        </div>
      )}
    </div>
  );
}
