"use client";

// The commentary book, on Daniel's private dashboard only for now - so he can
// check it before it goes to members (src/components/study/commentary-book.tsx).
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
  if (user?.role !== "owner") return <p className="dash-word-hint">This page is just for Daniel for now.</p>;
  return <CommentaryBook />;
}
