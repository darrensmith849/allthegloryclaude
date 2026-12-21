"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { ARTWORKS, CHAPTERS, HEDERA_TOKEN_ID, type Artwork } from "./data";

const EASE = [0.22, 1, 0.36, 1] as const;

/* Deterministic starfield coordinates so SSR and client match identically */
const STARS = [
  { x: 6, y: 8, r: 0.9, o: 0.5 }, { x: 14, y: 19, r: 1.2, o: 0.35 }, { x: 22, y: 6, r: 0.8, o: 0.45 },
  { x: 31, y: 14, r: 1.1, o: 0.6 }, { x: 42, y: 9, r: 0.8, o: 0.3 }, { x: 54, y: 18, r: 1.0, o: 0.4 },
  { x: 66, y: 7, r: 1.3, o: 0.55 }, { x: 74, y: 15, r: 0.9, o: 0.4 }, { x: 83, y: 11, r: 1.1, o: 0.65 },
  { x: 92, y: 20, r: 0.8, o: 0.45 }, { x: 8, y: 34, r: 1.1, o: 0.4 }, { x: 19, y: 42, r: 0.8, o: 0.5 },
  { x: 29, y: 31, r: 1.0, o: 0.35 }, { x: 38, y: 48, r: 1.2, o: 0.5 }, { x: 51, y: 37, r: 0.8, o: 0.3 },
  { x: 63, y: 28, r: 1.1, o: 0.55 }, { x: 71, y: 41, r: 0.9, o: 0.45 }, { x: 85, y: 33, r: 1.3, o: 0.6 },
  { x: 94, y: 46, r: 0.9, o: 0.4 }, { x: 11, y: 61, r: 0.8, o: 0.5 }, { x: 24, y: 57, r: 1.2, o: 0.45 },
  { x: 35, y: 68, r: 0.9, o: 0.35 }, { x: 47, y: 62, r: 1.1, o: 0.55 }, { x: 58, y: 71, r: 0.8, o: 0.4 },
  { x: 69, y: 59, r: 1.2, o: 0.6 }, { x: 79, y: 66, r: 0.9, o: 0.45 }, { x: 89, y: 58, r: 1.0, o: 0.5 },
  { x: 7, y: 82, r: 1.0, o: 0.45 }, { x: 18, y: 89, r: 1.2, o: 0.55 }, { x: 33, y: 84, r: 0.8, o: 0.35 },
  { x: 46, y: 91, r: 1.1, o: 0.5 }, { x: 61, y: 83, r: 0.9, o: 0.45 }, { x: 73, y: 92, r: 1.3, o: 0.6 },
  { x: 86, y: 85, r: 0.8, o: 0.4 }, { x: 95, y: 79, r: 1.1, o: 0.55 },
  /* Subtle constellation cluster upper-right (weareheroes.one motif) */
  { x: 67, y: 18, r: 1.4, o: 0.55 }, { x: 70, y: 21, r: 1.1, o: 0.4 }, { x: 65, y: 23, r: 1.2, o: 0.5 },
  { x: 72, y: 17, r: 0.9, o: 0.45 }, { x: 75, y: 22, r: 1.3, o: 0.55 }, { x: 68, y: 26, r: 1.0, o: 0.35 },
];

const GLINTS = [
  { x: 37, y: 16 },
  { x: 76, y: 14 },
  { x: 16, y: 64 },
  { x: 84, y: 74 },
];

/* ==========================================================================
   GALLERY BACKDROP — Living midnight starfield + gentle scroll parallax
   ========================================================================== */
export function GalleryBackdrop() {
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const starY = useTransform(scrollYProgress, [0, 1], ["0%", "-6%"]);

  return (
    <div className="jpfp-backdrop" aria-hidden="true">
      <motion.svg
        style={reduce ? undefined : { y: starY }}
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
        className="jpfp-stars-svg"
      >
        {STARS.map((s, i) => (
          <circle
            key={i}
            cx={s.x}
            cy={s.y}
            r={s.r * 0.085}
            fill={i % 5 === 0 ? "#d9b678" : "#f3efe6"}
            opacity={s.o}
          />
        ))}
        {GLINTS.map((g, i) => (
          <g key={`glint-${i}`} opacity={0.35} stroke="#f3efe6" strokeWidth={0.055}>
            <line x1={g.x - 0.55} y1={g.y} x2={g.x + 0.55} y2={g.y} />
            <line x1={g.x} y1={g.y - 0.55} x2={g.x} y2={g.y + 0.55} />
          </g>
        ))}
      </motion.svg>
      <div className="jpfp-backdrop-vignette" />
    </div>
  );
}

/* ==========================================================================
   JOURNEY SPINE — Scroll-drawn dotted S-curve with glowing traveller dot
   ========================================================================== */
export function JourneySpine({
  containerRef,
  waves = 5,
}: {
  containerRef: React.RefObject<HTMLElement | null>;
  waves?: number;
}) {
  const reduce = useReducedMotion();
  const pathRef = useRef<SVGPathElement>(null);
  const [dotPos, setDotPos] = useState({ x: 48, y: 0 });
  const [clipHeight, setClipHeight] = useState(0);

  const viewHeight = waves * 320;
  const pathD = useMemo(() => {
    let d = "M 48 0";
    for (let i = 0; i < waves; i++) {
      const y0 = i * 320;
      const dir = i % 2 === 0 ? 1 : -1;
      const cx1 = 48 + dir * 30;
      const cx2 = 48 - dir * 30;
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
      setDotPos({ x: pt.x, y: pt.y });
      setClipHeight(pt.y);
    } catch {
      /* SVG not yet measured */
    }
  });

  useEffect(() => {
    if (reduce) {
      setClipHeight(viewHeight);
      setDotPos({ x: 48, y: viewHeight * 0.5 });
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
          <radialGradient id="jpfp-dot-halo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="35%" stopColor="#f3efe6" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#d9b678" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Faint full dotted guide curve */}
        <path
          ref={pathRef}
          d={pathD}
          fill="none"
          stroke="rgba(243, 239, 230, 0.16)"
          strokeWidth="1.25"
          strokeDasharray="2 7"
          strokeLinecap="round"
        />

        {/* Scroll-illuminated active dotted curve */}
        <path
          d={pathD}
          fill="none"
          stroke="rgba(243, 239, 230, 0.72)"
          strokeWidth="1.35"
          strokeDasharray="2 7"
          strokeLinecap="round"
          clipPath={`url(#${clipId})`}
        />

        {/* Luminous traveller dot */}
        <circle cx={dotPos.x} cy={dotPos.y} r="13" fill="url(#jpfp-dot-halo)" />
        <circle cx={dotPos.x} cy={dotPos.y} r="3.4" fill="#ffffff" />
      </svg>
    </div>
  );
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
      <div className="jpfp-entrance-glow" aria-hidden="true" />

      <div className="jpfp-entrance-card jpfp-bracket">
        <div className="jpfp-bracket-inner">
          <div className="flex flex-col items-center">
            <div className="jpfp-mono text-[10px] uppercase tracking-[0.34em] text-[#989288] mb-5">
              HEDERA · {HEDERA_TOKEN_ID}
            </div>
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
              <span>ENTER THE GALLERY</span>
              <span aria-hidden="true">↗</span>
            </button>
          </div>
        </div>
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
      className={`jpfp-plate jpfp-bracket group ${className}`}
    >
      <div className="jpfp-bracket-inner flex flex-col flex-1">
        <div className="jpfp-plate-media">
          {artwork.videoSrc && !reduce ? (
            <video autoPlay loop muted playsInline poster={artwork.src}>
              <source src={artwork.videoSrc} type="video/mp4" />
            </video>
          ) : (
            <img src={artwork.src} alt={artwork.title} loading="lazy" />
          )}
        </div>
        <div className="mt-3.5 flex items-baseline justify-between gap-3 px-0.5">
          <div>
            <div className="jpfp-serif text-lg text-[#f3efe6] leading-snug">
              {caption ?? artwork.serial}
            </div>
            {subcaption && (
              <div className="jpfp-mono text-[10px] uppercase tracking-[0.2em] text-[#989288] mt-1">
                {subcaption}
              </div>
            )}
          </div>
          <span className="jpfp-mono text-[10px] uppercase tracking-[0.2em] text-[#5e5a53] group-hover:text-[#d9b678] transition-colors">
            View ↗
          </span>
        </div>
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

  useEffect(() => {
    if (!artwork) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [artwork, onClose]);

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
            {/* Top bar */}
            <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/[0.08]">
              <div className="jpfp-mono text-[10px] uppercase tracking-[0.26em] text-[#989288]">
                The JPFP Collection / Artwork Catalogue
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={pickRandom}
                  className="jpfp-cmd-btn"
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
