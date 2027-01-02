"use client";

// "The book is here": shown big, once on each device, when a member opens
// The Study. After that the book is in the menu and on the home page.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const SEEN = "atg:book-prompt";
export const BOOK_URL = "/study/commentary";

const seen = () => {
  try {
    return Boolean(window.localStorage.getItem(SEEN));
  } catch {
    return true; // can't remember it here, so don't ask every time
  }
};
const remember = () => {
  try {
    window.localStorage.setItem(SEEN, "1");
  } catch {
    // private window
  }
};

export function BookPrompt() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const go = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (pathname?.startsWith(BOOK_URL)) {
      remember();
      setOpen(false);
      return;
    }
    // Not over something they're in the middle of.
    if (!["/study", "/study/journal"].includes(pathname ?? "") || seen()) return;
    const t = window.setTimeout(() => setOpen(true), 900);
    return () => window.clearTimeout(t);
  }, [pathname]);
  useEffect(() => {
    if (!open) return;
    go.current?.focus({ preventScroll: true });
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = was;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  function close() {
    remember();
    setOpen(false);
  }
  if (!open) return null;
  return (
    <div className="book-prompt" role="dialog" aria-modal="true" aria-labelledby="book-prompt-title" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="book-prompt-card">
        <button type="button" className="book-prompt-x" onClick={close} aria-label="Close">
          ×
        </button>
        <BookCover />
        <div className="book-prompt-text">
          <div className="book-prompt-new">New in The Study</div>
          <h2 id="book-prompt-title">Our Bible commentary is here</h2>
          <p>Daniel and Reggie&apos;s notes and calls, written up as a book. It follows the Bible in the order it happened, one day at a time.</p>
          <ul>
            <li>Read the first chapters now, free</li>
            <li>Tap a minute to watch that part of the call</li>
            <li>Download it as a PDF to keep</li>
          </ul>
          <Link ref={go} href={BOOK_URL} className="dash-btn dash-btn-primary" onClick={close}>
            Open the book
          </Link>
          <button type="button" className="book-prompt-later" onClick={close}>
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
}

/** The book's cover, small. */
export function BookCover() {
  return (
    <div className="book-mini" aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/media/dove-light.webp" alt="" width={120} height={144} />
      <span>All The Glory</span>
      <strong>The Study</strong>
      <em>A Commentary Through the Bible</em>
    </div>
  );
}

/** On the home page. */
export function BookCard() {
  return (
    <Link href={BOOK_URL} className="study-weekly study-book-card">
      <BookCover />
      <span className="study-book-text">
        <span className="eyebrow eyebrow-amber">New · The commentary</span>
        <span className="study-weekly-title">Read the book of our study</span>
        <span className="study-weekly-text">Daniel and Reggie&apos;s notes and calls, a chapter for each day, in the order it happened.</span>
        <span className="study-weekly-go">Open the book →</span>
      </span>
    </Link>
  );
}
