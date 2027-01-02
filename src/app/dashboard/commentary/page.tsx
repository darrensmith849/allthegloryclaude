"use client";

// Daniel's side of the commentary book: he checks and approves each chapter
// before members can read it (src/components/study/commentary-book.tsx).
// Loaded in the browser only: it keeps the server under its size limit.
import dynamic from "next/dynamic";
import { useDashUser } from "@/lib/dashboard/who";

const CommentaryBook = dynamic(() => import("@/components/study/commentary-book").then((m) => m.CommentaryBook), {
  ssr: false,
  loading: () => <p className="dash-word-hint">Opening the book…</p>,
});

export default function CommentaryPage() {
  const user = useDashUser();
  if (user === undefined) return <p className="dash-word-hint">Opening…</p>;
  if (user?.role !== "owner") return <p className="dash-word-hint">This page is just for Daniel.</p>;
  return <CommentaryBook />;
}
