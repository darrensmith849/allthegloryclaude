"use client";

// The commentary book, for members (src/components/study/commentary-book.tsx).
// Loaded in the browser only: it keeps the server under its size limit.
import dynamic from "next/dynamic";
import { MemberOnly } from "@/components/study/shell";

const CommentaryBook = dynamic(() => import("@/components/study/commentary-book").then((m) => m.CommentaryBook), {
  ssr: false,
  loading: () => <p className="dash-word-hint">Opening the book…</p>,
});

export default function StudyCommentaryPage() {
  return (
    <MemberOnly>
      <CommentaryBook member />
    </MemberOnly>
  );
}
