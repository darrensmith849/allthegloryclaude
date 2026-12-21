"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
} from "framer-motion";
import { ARTWORKS, ARTWORK_MAP, CHAPTERS, HEDERA_TOKEN_ID, type Artwork, type Chapter } from "./data";

const EASE = [0.22, 1, 0.36, 1] as const;

/* ==========================================================================
   GALLERY BACKDROP — Clean No. 1195 cobalt-blue vignette (NO lines, NO stars)
   ========================================================================== */
export function GalleryBackdrop() {
  return (
    <div className="jpfp-backdrop" aria-hidden="true">
      <div className="jpfp-backdrop-vignette" />
    </div>
  );
}

/* ==========================================================================
   JOURNEY SPINE — Scroll-drawn dotted S-curve with crisp circular traveller dot
   ========================================================================== */
export function JourneySpine({
  containerRef,
  waves = 4,
}: {
  containerRef: React.RefObject<HTMLElement | null>;
  waves?: number;
}) {
  const reduce = useReducedMotion();
  const pathRef = useRef<SVGPathElement>(null);
  const [dotPct, setDotPct] = useState({ x: 50, y: 0 });
  const [clipHeight, setClipHeight] = useState(0);

  const viewHeight = waves * 320;
  const pathD = useMemo(() => {
    let d = "M 48 0";
    for (let i = 0; i < waves; i++) {
      const y0 = i * 320;
      const dir = i % 2 === 0 ? 1 : -1;
      const cx1 = 48 + dir * 28;
      const cx2 = 48 - dir * 28;
      d += ` C ${cx1} ${y0 + 105}, ${cx2} ${y0 + 215}, 48 ${y0 + 320}`;
    }
    return d;
  }, [waves]);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start 65%", "end 70%"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    mass: 0.5,
  });

  useMotionValueEvent(smoothProgress, "change", (latest) => {
    const p = Math.max(0, Math.min(1, latest));
    const el = pathRef.current;
    if (!el) return;
    try {
      const len = el.getTotalLength();
      const pt = el.getPointAtLength(p * len);
      setDotPct({ x: (pt.x / 96) * 100, y: (pt.y / viewHeight) * 100 });
      setClipHeight(pt.y);
    } catch {
      /* SVG not yet measured */
    }
  });

  useEffect(() => {
    if (reduce) {
      setClipHeight(viewHeight);
      setDotPct({ x: 50, y: 50 });
    }
  }, [reduce, viewHeight]);

  const clipId = `jpfp-spine-clip-${waves}`;

  return (
    <div className="jpfp-spine-col" aria-hidden="true">
      <svg
        viewBox={`0 0 96 ${viewHeight}`}
        preserveAspectRatio="none"
        className="w-24 h-full overflow-visible"
      >
        <defs>
          <clipPath id={clipId}>
            <rect x="0" y="0" width="96" height={Math.max(0, clipHeight)} />
          </clipPath>
        </defs>

        {/* Faint full dotted guide curve */}
        <path
          ref={pathRef}
          d={pathD}
          fill="none"
          stroke="rgba(244, 240, 232, 0.18)"
          strokeWidth="1.25"
          strokeDasharray="2 7"
          strokeLinecap="round"
        />

        {/* Scroll-illuminated active dotted curve */}
        <path
          d={pathD}
          fill="none"
          stroke="rgba(244, 240, 232, 0.78)"
          strokeWidth="1.35"
          strokeDasharray="2 7"
          strokeLinecap="round"
          clipPath={`url(#${clipId})`}
        />
      </svg>

      {/* Crisp circular traveller dot (never stretched by SVG aspect ratio) */}
      <span
        className="jpfp-traveller-dot"
        style={{ left: `${dotPct.x}%`, top: `${dotPct.y}%` }}
      />
    </div>
  );
}

/* ==========================================================================
   SCROLL PROGRESS BAR — Whisper-thin gold hairline along fixed header bottom
   ========================================================================== */
export function ScrollProgressBar() {
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 160,
    damping: 30,
    restDelta: 0.001,
  });

  if (reduce) return null;
  return <motion.div className="jpfp-progress-bar" style={{ scaleX }} aria-hidden="true" />;
}

/* ==========================================================================
   REVEAL — smooth viewport-triggered editorial entrance
   ========================================================================== */
export function Reveal({
  children,
  delay = 0,
  y = 22,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? { opacity: 1 } : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.16 }}
      transition={{ duration: reduce ? 0.01 : 0.85, delay, ease: EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* ==========================================================================
   PRIVATE ENTRANCE — Split-curtain obsidian gallery doors
   ========================================================================== */
export function PrivateEntrance({
  open,
  onEnter,
}: {
  open: boolean;
  onEnter: () => void;
}) {
  const [opening, setOpening] = useState(false);
  const [done, setDone] = useState(!open);

  useEffect(() => {
    if (open) {
      setDone(false);
      setOpening(false);
    }
  }, [open]);

  const handleEnter = () => {
    if (opening) return;
    setOpening(true);
    window.setTimeout(() => {
      setDone(true);
      onEnter();
    }, 1150);
  };

  useEffect(() => {
    if (!open || done) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleEnter();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, done, opening]);

  if (done) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="private-title"
      className={`jpfp-entrance ${opening ? "is-opening" : ""}`}
    >
      <div className="jpfp-curtain jpfp-curtain-left" />
      <div className="jpfp-curtain jpfp-curtain-right" />

      <div className="jpfp-entrance-card">
        <h2 id="private-title" className="jpfp-entrance-title">
          JUST PFP ART
        </h2>
        <p className="jpfp-entrance-sub">A PRIVATE ART EXPERIENCE</p>
        <button
          type="button"
          onClick={handleEnter}
          aria-label="Enter the gallery"
          className="jpfp-entrance-btn"
        >
          <span className="jpfp-entrance-btn-label">ENTER THE GALLERY</span>
          <span aria-hidden="true">↗</span>
        </button>
      </div>
    </div>
  );
}

/* ==========================================================================
   HERO SPECIMEN — Animated No. 1195 with 3D pointer tilt & ambient aura
   ========================================================================== */
export function HeroSpecimen({
  artwork,
  onSelect,
}: {
  artwork: Artwork;
  onSelect: (a: Artwork) => void;
}) {
  const reduce = useReducedMotion();
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const stageRef = useRef<HTMLDivElement>(null);

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduce || e.pointerType !== "mouse") return;
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: -py * 8, y: px * 10 });
  };

  const handleLeave = () => setTilt({ x: 0, y: 0 });

  return (
    <div
      ref={stageRef}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className="jpfp-hero-stage"
    >
      <div className="jpfp-hero-aura" aria-hidden="true" />

      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelect(artwork)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect(artwork);
          }
        }}
        aria-label={`Inspect ${artwork.title}`}
        className="jpfp-hero-plinth jpfp-bracket"
        style={{
          transform: reduce
            ? undefined
            : `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
          transition:
            tilt.x === 0 && tilt.y === 0
              ? "transform 0.7s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.4s, box-shadow 0.4s"
              : "transform 0.12s linear, border-color 0.4s, box-shadow 0.4s",
        }}
      >
        <div className="jpfp-bracket-inner">
          <div className="jpfp-hero-media">
            {artwork.videoSrc && !reduce ? (
              <video
                autoPlay
                loop
                muted
                playsInline
                poster={artwork.src}
                aria-label={artwork.title}
              >
                <source src={artwork.videoSrc} type="video/mp4" />
              </video>
            ) : (
              <img src={artwork.src} alt={artwork.title} />
            )}
            <div className="jpfp-scanline" aria-hidden="true" />
          </div>

          <div className="mt-4 flex items-center justify-between gap-4 px-1">
            <div>
              <div className="jpfp-mono text-[10px] uppercase tracking-[0.26em] text-[#989288]">
                {artwork.chapter}
              </div>
              <div className="jpfp-serif text-xl text-[#f3efe6] mt-0.5">
                {artwork.serial}
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#e8569c] shadow-[0_0_10px_#e8569c]" />
              <span className="jpfp-mono text-[10px] uppercase tracking-[0.22em] text-[#d9b678]">
                Inspect ↗
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
   ARTWORK PLATE — Museum-framed gallery specimen card
   ========================================================================== */
export function ArtworkPlate({
  artwork,
  caption,
  subcaption,
  onSelect,
  className = "",
}: {
  artwork: Artwork;
  caption?: string;
  subcaption?: string;
  onSelect: (a: Artwork) => void;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <button
      type="button"
      onClick={() => onSelect(artwork)}
      className={`jpfp-plate group ${className}`}
    >
      <div className="jpfp-plate-media w-full">
        {artwork.videoSrc && !reduce ? (
          <video autoPlay loop muted playsInline poster={artwork.src}>
            <source src={artwork.videoSrc} type="video/mp4" />
          </video>
        ) : (
          <img src={artwork.src} alt={artwork.title} loading="lazy" />
        )}
      </div>
      <div className="mt-4 flex items-baseline justify-between gap-3 w-full">
        <div>
          <div className="jpfp-serif text-xl sm:text-2xl text-[#f4f0e8] leading-snug">
            {caption ?? artwork.serial}
          </div>
          {subcaption && (
            <div className="jpfp-mono text-[10px] uppercase tracking-[0.2em] text-[#d4e0ec]/65 mt-1">
              {subcaption}
            </div>
          )}
        </div>
        <span className="jpfp-mono text-[10px] uppercase tracking-[0.2em] text-[#d4e0ec]/45 group-hover:text-[#e4c48a] transition-colors">
          View ↗
        </span>
      </div>
    </button>
  );
}

/* ==========================================================================
   ARTWORK MODAL — Full Artwork Catalogue Lightbox
   ========================================================================== */
const RARITY_COLOR: Record<string, string> = {
  Common: "#989288",
  Rare: "#4da3ff",
  Epic: "#b46cff",
  Legendary: "#ff9e2c",
  Mythic: "#ff4d5e",
};

export function ArtworkModal({
  artwork,
  onClose,
  onSelect,
}: {
  artwork: Artwork | null;
  onClose: () => void;
  onSelect: (a: Artwork) => void;
}) {
  const reduce = useReducedMotion();

  const currentIdx = artwork ? ARTWORKS.findIndex((a) => a.id === artwork.id) : -1;

  const stepArtwork = (dir: -1 | 1) => {
    if (currentIdx === -1) return;
    const nextIdx = (currentIdx + dir + ARTWORKS.length) % ARTWORKS.length;
    onSelect(ARTWORKS[nextIdx]);
  };

  useEffect(() => {
    if (!artwork) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") stepArtwork(-1);
      if (e.key === "ArrowRight") stepArtwork(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [artwork, currentIdx, onClose]);

  const pickRandom = () => {
    if (!artwork) return;
    const pool = ARTWORKS.filter((a) => a.id !== artwork.id);
    const next = pool[Math.floor(Math.random() * pool.length)];
    if (next) onSelect(next);
  };

  return (
    <AnimatePresence>
      {artwork && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={artwork.title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onClose}
          className="jpfp-modal-backdrop"
        >
          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.98 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.35, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            className="jpfp-modal-panel"
          >
            {/* Sticky top bar */}
            <div className="sticky top-0 z-10 bg-[#0a1b2d]/95 backdrop-blur-md flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-b border-white/[0.1]">
              <div className="jpfp-mono text-[10px] uppercase tracking-[0.22em] text-[#d4e0ec]/70 truncate">
                {currentIdx >= 0 ? `${currentIdx + 1} / ${ARTWORKS.length} · ` : ""}
                Artwork Catalogue
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => stepArtwork(-1)}
                  aria-label="Previous artwork"
                  className="jpfp-cmd-btn px-2.5"
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={() => stepArtwork(1)}
                  aria-label="Next artwork"
                  className="jpfp-cmd-btn px-2.5"
                >
                  →
                </button>
                <button
                  type="button"
                  onClick={pickRandom}
                  className="jpfp-cmd-btn hidden sm:inline-flex"
                >
                  Surprise me again
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="jpfp-cmd-btn px-2.5"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-6 md:p-8">
              <div className="jpfp-bracket rounded-xl border border-white/[0.08] bg-[#09090b] p-3">
                <div className="jpfp-bracket-inner">
                  <div className="aspect-square rounded-lg overflow-hidden bg-[#0b0b0e]">
                    {artwork.videoSrc && !reduce ? (
                      <video autoPlay loop muted playsInline poster={artwork.src} className="w-full h-full object-cover">
                        <source src={artwork.videoSrc} type="video/mp4" />
                      </video>
                    ) : (
                      <img src={artwork.src} alt={artwork.title} className="w-full h-full object-cover" />
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-6">
                <div>
                  <div className="jpfp-mono text-[10px] uppercase tracking-[0.26em] text-[#d9b678]">
                    {artwork.chapter}
                  </div>
                  <h3 className="jpfp-h3 mt-2">{artwork.title}</h3>

                  <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs jpfp-mono text-[#989288]">
                    <span>Token {HEDERA_TOKEN_ID}</span>
                    {artwork.collector && <span>Collected by {artwork.collector}</span>}
                  </div>

                  {(artwork.classification || artwork.rarityRank || artwork.note) && (
                    <div className="mt-6 grid grid-cols-2 gap-3">
                      {artwork.classification && (
                        <div className="rounded-lg border border-white/[0.08] bg-white/[0.02] p-3.5">
                          <div className="jpfp-mono text-[10px] uppercase tracking-[0.22em] text-[#989288]">
                            Classification
                          </div>
                          <div className="jpfp-serif text-xl text-[#f3efe6] mt-1">
                            {artwork.classification}
                          </div>
                        </div>
                      )}
                      {artwork.rarityRank && (
                        <div className="rounded-lg border border-white/[0.08] bg-white/[0.02] p-3.5">
                          <div className="jpfp-mono text-[10px] uppercase tracking-[0.22em] text-[#989288]">
                            Rarity rank
                          </div>
                          <div className="jpfp-serif text-xl text-[#f3efe6] mt-1">
                            {artwork.rarityRank}
                          </div>
                          {artwork.rarityPct && (
                            <div className="jpfp-mono text-[10px] text-[#d9b678] mt-0.5">
                              {artwork.rarityPct}
                            </div>
                          )}
                        </div>
                      )}
                      {artwork.note && !artwork.rarityRank && (
                        <div className="col-span-2 rounded-lg border border-white/[0.08] bg-white/[0.02] p-3.5">
                          <div className="jpfp-mono text-[10px] uppercase tracking-[0.22em] text-[#989288]">
                            Exhibition Note
                          </div>
                          <div className="text-sm text-[#f3efe6]/85 mt-1">
                            {artwork.note}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {artwork.traits && artwork.traits.length > 0 && (
                    <div className="mt-6">
                      <div className="flex items-center justify-between mb-3">
                        <span className="jpfp-mono text-[10px] uppercase tracking-[0.24em] text-[#989288]">
                          Artwork Details
                        </span>
                        <span className="jpfp-mono text-[10px] text-[#5e5a53]">
                          {artwork.traits.length} traits
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        {artwork.traits.map((t) => (
                          <div
                            key={t.category}
                            className="rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="jpfp-mono text-[9px] uppercase tracking-[0.2em] text-[#989288]">
                                {t.category}
                              </span>
                              <span
                                className="jpfp-mono text-[9px] uppercase tracking-[0.16em]"
                                style={{ color: RARITY_COLOR[t.rarity] ?? "#989288" }}
                              >
                                {t.rarity}
                              </span>
                            </div>
                            <div className="text-sm text-[#f3efe6] mt-1">{t.value}</div>
                            <div className="jpfp-mono text-[10px] text-[#5e5a53] mt-0.5">
                              {t.meta}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-white/[0.08]">
                  <a
                    href={artwork.sentxUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="jpfp-pill jpfp-pill-primary"
                  >
                    <span>View on SentX</span>
                    <span aria-hidden="true">↗</span>
                  </a>
                  <a
                    href={artwork.src}
                    download={`just-pfp-art-${artwork.id}.png`}
                    className="jpfp-pill"
                  >
                    Download artwork
                  </a>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ==========================================================================
   QUERY TERMINAL — ⌘K Specimen & Section Index (Slabhead craft cue)
   ========================================================================== */
export function QueryModal({
  open,
  onClose,
  onSelectArtwork,
  onJumpSection,
}: {
  open: boolean;
  onClose: () => void;
  onSelectArtwork: (a: Artwork) => void;
  onJumpSection: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      const id = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
    setQuery("");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const sections = useMemo(
    () => [
      { id: "manifesto", label: "Art makes us more human.", tag: "Philosophy" },
      { id: "originals", label: "History Begins With Just.", tag: "Chapter 01" },
      { id: "story", label: "The Collection Story (7 Chapters)", tag: "Chapters" },
      { id: "selected-works", label: "Selected Works", tag: "Gallery" },
      { id: "forever-mint", label: "Forever Mint", tag: "Exhibition" },
      { id: "rare-works", label: "The Rare Works", tag: "Exhibition" },
      { id: "artist", label: "Words from the Artist — Mark Rise", tag: "Artist" },
      { id: "discovery", label: "Discovery", tag: "Explore" },
      { id: "collectors", label: "The Collectors", tag: "Community" },
      { id: "hedera", label: "New to Hedera? Collector Guide", tag: "Onboarding" },
    ],
    []
  );

  const q = query.trim().toLowerCase();

  const matchedArtworks = useMemo(() => {
    if (!q) return ARTWORKS.slice(0, 8);
    return ARTWORKS.filter(
      (a) =>
        a.serial.toLowerCase().includes(q) ||
        a.title.toLowerCase().includes(q) ||
        a.chapter.toLowerCase().includes(q) ||
        a.id.includes(q)
    ).slice(0, 8);
  }, [q]);

  const matchedSections = useMemo(() => {
    if (!q) return sections.slice(0, 5);
    return sections.filter(
      (s) => s.label.toLowerCase().includes(q) || s.tag.toLowerCase().includes(q)
    );
  }, [q, sections]);

  const matchedChapters = useMemo(() => {
    if (!q) return [];
    return CHAPTERS.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.label.toLowerCase().includes(q) ||
        c.storyHeading.toLowerCase().includes(q)
    );
  }, [q]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Gallery Index"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="jpfp-modal-backdrop items-start pt-[11vh]"
        >
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.25, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            className="jpfp-modal-panel max-w-xl overflow-hidden"
          >
            <div className="flex items-center gap-3 px-5 py-4 border-b border-white/[0.08]">
              <span className="jpfp-mono text-xs text-[#d9b678]">//</span>
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search serial, chapter or section… (e.g. 1195, Wizards, Hedera)"
                className="flex-1 bg-transparent text-sm text-[#f3efe6] placeholder:text-[#5e5a53] focus:outline-none"
              />
              <kbd className="jpfp-mono text-[10px] uppercase tracking-[0.2em] text-[#5e5a53] border border-white/[0.12] rounded px-2 py-0.5">
                ESC
              </kbd>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
              {matchedArtworks.length > 0 && (
                <div>
                  <div className="jpfp-mono text-[10px] uppercase tracking-[0.24em] text-[#5e5a53] px-2.5 pb-2">
                    Specimens
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {matchedArtworks.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectArtwork(a);
                        }}
                        className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/[0.05] text-left transition-colors"
                      >
                        <img
                          src={a.src}
                          alt={a.serial}
                          className="w-10 h-10 rounded object-cover border border-white/[0.08]"
                        />
                        <div className="min-w-0">
                          <div className="text-sm text-[#f3efe6] truncate">{a.serial}</div>
                          <div className="jpfp-mono text-[10px] text-[#989288] truncate">
                            {a.chapter}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(matchedSections.length > 0 || matchedChapters.length > 0) && (
                <div>
                  <div className="jpfp-mono text-[10px] uppercase tracking-[0.24em] text-[#5e5a53] px-2.5 pb-2">
                    Sections
                  </div>
                  <div className="space-y-1">
                    {matchedSections.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onJumpSection(s.id);
                        }}
                        className="w-full flex items-center justify-between gap-4 px-3 py-2.5 rounded-lg hover:bg-white/[0.05] text-left transition-colors"
                      >
                        <span className="text-sm text-[#f3efe6]">{s.label}</span>
                        <span className="jpfp-mono text-[10px] uppercase tracking-[0.2em] text-[#989288]">
                          {s.tag}
                        </span>
                      </button>
                    ))}
                    {matchedChapters.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onJumpSection("story");
                        }}
                        className="w-full flex items-center justify-between gap-4 px-3 py-2.5 rounded-lg hover:bg-white/[0.05] text-left transition-colors"
                      >
                        <span className="text-sm text-[#f3efe6]">
                          {c.label} — {c.title}
                        </span>
                        <span className="jpfp-mono text-[10px] uppercase tracking-[0.2em] text-[#d9b678]">
                          Story
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matchedArtworks.length === 0 &&
                matchedSections.length === 0 &&
                matchedChapters.length === 0 && (
                  <div className="px-4 py-8 text-center text-sm text-[#989288]">
                    No matching specimens or sections.
                  </div>
                )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ==========================================================================
   CHAPTER MODAL — Full verbatim chapter story + large artworks on click
   ========================================================================== */
export function ChapterModal({
  chapter,
  onClose,
  onSelectArtwork,
}: {
  chapter: Chapter | null;
  onClose: () => void;
  onSelectArtwork: (a: Artwork) => void;
}) {
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!chapter) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chapter, onClose]);

  return (
    <AnimatePresence>
      {chapter && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={chapter.title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onClose}
          className="jpfp-modal-backdrop"
        >
          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.98 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.35, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            className="jpfp-modal-panel"
          >
            <div className="sticky top-0 z-10 bg-[#0a1b2d]/95 backdrop-blur-md flex items-center justify-between gap-4 px-6 sm:px-10 py-4 border-b border-white/[0.1]">
              <div
                className="jpfp-mono text-[11px] uppercase tracking-[0.28em]"
                style={{ color: chapter.accent }}
              >
                {chapter.label} / {chapter.title}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="jpfp-cmd-btn px-3"
              >
                Close ✕
              </button>
            </div>

            <div className="p-6 sm:p-10">
            <div className="max-w-2xl">
              <h3 className="jpfp-h2">{chapter.storyHeading}</h3>
              {chapter.storySubtitle && (
                <p className="jpfp-serif italic text-2xl text-[#d4e0ec]/70 mt-2">
                  {chapter.storySubtitle}
                </p>
              )}
              <div className="mt-6 space-y-4 jpfp-body">
                {chapter.paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
              <div
                className="mt-6 jpfp-mono text-[11px] uppercase tracking-[0.26em]"
                style={{ color: chapter.accent }}
              >
                {chapter.closing}
              </div>
            </div>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-6">
              {chapter.artworkIds.map((id) => {
                const art = ARTWORK_MAP[id];
                if (!art) return null;
                return (
                  <ArtworkPlate
                    key={art.id}
                    artwork={art}
                    caption={art.title}
                    onSelect={(a) => {
                      onClose();
                      onSelectArtwork(a);
                    }}
                  />
                );
              })}
            </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ==========================================================================
   ARCHIVE MODAL — In-page Collection Archive (opens right here, no new tab)
   ========================================================================== */
const ARCHIVE_CHAPTERS = [
  "All",
  "The Originals",
  "Forever Mint",
  "The Wizards",
  "Pixel Edition",
  "Just PFPop Art",
  "Cyber Edition",
  "Two-Year Anniversary",
  "Selected Works",
];

export function ArchiveModal({
  open,
  onClose,
  onSelectArtwork,
}: {
  open: boolean;
  onClose: () => void;
  onSelectArtwork: (a: Artwork) => void;
}) {
  const reduce = useReducedMotion();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ARTWORKS.filter((a) => {
      const matchChapter = filter === "All" || a.chapter === filter;
      const matchQuery =
        !q ||
        a.serial.toLowerCase().includes(q) ||
        a.title.toLowerCase().includes(q) ||
        a.chapter.toLowerCase().includes(q) ||
        a.id.includes(q);
      return matchChapter && matchQuery;
    });
  }, [search, filter]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="The Collection Archive"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onClose}
          className="jpfp-modal-backdrop"
        >
          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.98 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.35, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            className="jpfp-modal-panel max-w-5xl"
          >
            {/* Sticky header so mobile users can always close easily */}
            <div className="sticky top-0 z-10 bg-[#0a1b2d]/95 backdrop-blur-md px-5 sm:px-8 py-4 border-b border-white/[0.1] flex items-center justify-between gap-4">
              <div className="jpfp-mono text-[10px] uppercase tracking-[0.26em] text-[#e4c48a]">
                The Collection Archive · {filtered.length} Works
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close archive"
                className="jpfp-cmd-btn px-3"
              >
                Close ✕
              </button>
            </div>

            <div className="p-5 sm:p-8">
              <h3 className="jpfp-h2">Explore the art.</h3>
              <p className="jpfp-body mt-2">
                Every character. Every detail. The complete collection.
              </p>

              {/* Search + chapter filters */}
              <div className="mt-6 flex flex-col gap-4">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Name, serial or chapter… (e.g. 1195, Wizards, Cyber)"
                  className="w-full rounded-lg border border-white/[0.14] bg-white/[0.04] px-4 py-3 text-sm text-[#f4f0e8] placeholder:text-[#d4e0ec]/45 focus:outline-none focus:border-[#e4c48a]/60"
                />
                <div className="flex flex-wrap gap-2">
                  {ARCHIVE_CHAPTERS.map((ch) => {
                    const active = filter === ch;
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => setFilter(ch)}
                        className={`jpfp-mono text-[10px] uppercase tracking-[0.18em] px-3 py-1.5 rounded-full border transition-colors cursor-pointer ${
                          active
                            ? "border-[#e4c48a] bg-[#e4c48a]/15 text-[#faf0da]"
                            : "border-white/[0.12] bg-white/[0.03] text-[#d4e0ec]/70 hover:text-[#f4f0e8]"
                        }`}
                      >
                        {ch}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Responsive artwork grid */}
              <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 gap-5 sm:gap-6">
                {filtered.map((art) => (
                  <ArtworkPlate
                    key={art.id}
                    artwork={art}
                    caption={art.serial}
                    subcaption={art.chapter}
                    onSelect={(a) => {
                      onClose();
                      onSelectArtwork(a);
                    }}
                  />
                ))}
              </div>

              {filtered.length === 0 && (
                <div className="py-12 text-center text-sm text-[#d4e0ec]/65">
                  No matching artworks in this view.
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
