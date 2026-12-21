"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ARTWORKS,
  ARTWORK_MAP,
  CHAPTERS,
  HEDERA_STEPS,
  HEDERA_TOKEN_ID,
  LINKS,
  type Artwork,
} from "./data";
import {
  ArtworkModal,
  ArtworkPlate,
  HeroSpecimen,
  PrivateEntrance,
  QueryModal,
  Reveal,
} from "./components";

const EASE = [0.22, 1, 0.36, 1] as const;

export default function JustPfpPage() {
  const reduce = useReducedMotion();
  const [entranceOpen, setEntranceOpen] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [selectedArtwork, setSelectedArtwork] = useState<Artwork | null>(null);
  const [queryOpen, setQueryOpen] = useState(false);
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [discoveryPair, setDiscoveryPair] = useState<[Artwork, Artwork]>([
    ARTWORK_MAP["652"],
    ARTWORK_MAP["918"],
  ]);

  // Sticky frosted header state
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Global ⌘K / Ctrl+K shortcut for the gallery index
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQueryOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const jumpTo = (id: string) => {
    setMobileMenu(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const shuffleDiscovery = () => {
    const shuffled = [...ARTWORKS].sort(() => Math.random() - 0.5);
    setDiscoveryPair([shuffled[0], shuffled[1]]);
  };

  const activeChapter = CHAPTERS[activeChapterIdx] ?? CHAPTERS[0];
  const hero1195 = ARTWORK_MAP["1195"];
  const no288 = ARTWORK_MAP["288"];
  const no45 = ARTWORK_MAP["45"];
  const no1659 = ARTWORK_MAP["1659"];
  const no1681 = ARTWORK_MAP["1681"];
  const no1720 = ARTWORK_MAP["1720"];
  const no1964 = ARTWORK_MAP["1964"];
  const no1895 = ARTWORK_MAP["1895"];
  const no696 = ARTWORK_MAP["696"];

  return (
    <>
      <div className="jpfp-atmosphere" aria-hidden="true" />

      {/* 1. Split-Curtain Private Entrance */}
      <PrivateEntrance open={entranceOpen} onEnter={() => setEntranceOpen(false)} />

      {/* 2. Fixed Frosted Header */}
      <header className={`jpfp-header ${scrolled ? "is-scrolled" : ""}`}>
        <div className="jpfp-wrap jpfp-header-inner">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            aria-label="Just PFP Art home"
            className="jpfp-brand text-left"
          >
            <span className="jpfp-brand-mark">
              <img src="/jpfpa/logo.jpg" alt="Just PFP Art" />
            </span>
            <span className="jpfp-brand-text">Just PFP Art</span>
          </button>

          <nav className="jpfp-nav jpfp-nav-desktop" aria-label="Gallery navigation">
            <button type="button" onClick={() => jumpTo("selected-works")} className="jpfp-nav-link">
              Gallery
            </button>
            <a
              href={LINKS.originalArchive}
              target="_blank"
              rel="noopener noreferrer"
              className="jpfp-nav-link"
            >
              Archive
            </a>
            <a
              href={LINKS.originalMyGallery}
              target="_blank"
              rel="noopener noreferrer"
              className="jpfp-nav-link"
            >
              My Gallery
            </a>
            <button type="button" onClick={() => jumpTo("story")} className="jpfp-nav-link">
              Story
            </button>
            <button type="button" onClick={() => jumpTo("hedera")} className="jpfp-nav-link">
              Hedera?
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setQueryOpen(true)}
              className="jpfp-cmd-btn"
              aria-label="Search gallery index"
            >
              <span>Index</span>
              <kbd className="text-[10px] opacity-60">⌘K</kbd>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenu((v) => !v)}
              aria-label="Toggle menu"
              aria-expanded={mobileMenu}
              className="md:hidden jpfp-cmd-btn px-3"
            >
              {mobileMenu ? "Close" : "Menu"}
            </button>
          </div>
        </div>

        {/* Mobile drawer */}
        <AnimatePresence>
          {mobileMenu && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: EASE }}
              className="md:hidden border-t border-white/[0.08] bg-[#070709]/95 backdrop-blur-xl overflow-hidden"
            >
              <div className="jpfp-wrap py-6 flex flex-col gap-4">
                <button type="button" onClick={() => jumpTo("selected-works")} className="jpfp-serif text-2xl text-left">
                  Gallery
                </button>
                <a href={LINKS.originalArchive} target="_blank" rel="noopener noreferrer" className="jpfp-serif text-2xl">
                  Archive ↗
                </a>
                <a href={LINKS.originalMyGallery} target="_blank" rel="noopener noreferrer" className="jpfp-serif text-2xl">
                  My Gallery ↗
                </a>
                <button type="button" onClick={() => jumpTo("story")} className="jpfp-serif text-2xl text-left">
                  Story
                </button>
                <button type="button" onClick={() => jumpTo("hedera")} className="jpfp-serif text-2xl text-left">
                  Hedera?
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="relative z-10">
        {/* ================================================================
            SECTION 1 — HERO (Animated No. 1195 Centerpiece)
            ================================================================ */}
        <section aria-labelledby="gallery-hero-title" className="jpfp-hero">
          <div className="jpfp-wrap">
            <div className="jpfp-hero-grid">
              {/* Left editorial column */}
              <div>
                <motion.div
                  initial={reduce ? false : { opacity: 0, y: 14 }}
                  animate={entranceOpen ? {} : { opacity: 1, y: 0 }}
                  transition={{ duration: 0.8, delay: 0.1, ease: EASE }}
                  className="jpfp-eyebrow"
                >
                  <span className="jpfp-eyebrow-rule" aria-hidden="true" />
                  <span>The JPFP Collection</span>
                </motion.div>

                <motion.h1
                  id="gallery-hero-title"
                  initial={reduce ? false : { opacity: 0, y: 24 }}
                  animate={entranceOpen ? {} : { opacity: 1, y: 0 }}
                  transition={{ duration: 0.95, delay: 0.22, ease: EASE }}
                  className="jpfp-h1 mt-6"
                >
                  Art That
                  <br />
                  <span className="italic font-light text-[#e6d5b8]">Grounds</span> You.
                </motion.h1>

                <motion.p
                  initial={reduce ? false : { opacity: 0, y: 18 }}
                  animate={entranceOpen ? {} : { opacity: 1, y: 0 }}
                  transition={{ duration: 0.9, delay: 0.36, ease: EASE }}
                  className="jpfp-body mt-7"
                >
                  An evolving collection of characters, crafted with intention and collected with meaning.
                </motion.p>

                <motion.div
                  initial={reduce ? false : { opacity: 0, y: 16 }}
                  animate={entranceOpen ? {} : { opacity: 1, y: 0 }}
                  transition={{ duration: 0.85, delay: 0.48, ease: EASE }}
                  className="mt-9 flex flex-wrap items-center gap-3.5"
                >
                  <a
                    href={LINKS.sentx}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="jpfp-pill jpfp-pill-primary"
                  >
                    <span>Collect on SentX</span>
                    <span aria-hidden="true">↗</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => jumpTo("story")}
                    className="jpfp-pill"
                  >
                    <span>The Collection Story</span>
                  </button>
                </motion.div>

                {/* Provenance metadata strip (Slabhead discipline) */}
                <motion.div
                  initial={reduce ? false : { opacity: 0 }}
                  animate={entranceOpen ? {} : { opacity: 1 }}
                  transition={{ duration: 1, delay: 0.65 }}
                  className="mt-12 pt-6 border-t border-white/[0.08] grid grid-cols-3 gap-4 max-w-md"
                >
                  <div>
                    <div className="jpfp-mono text-[10px] uppercase tracking-[0.22em] text-[#5e5a53]">
                      Network
                    </div>
                    <div className="jpfp-mono text-xs text-[#f3efe6]/85 mt-1">Hedera</div>
                  </div>
                  <div>
                    <div className="jpfp-mono text-[10px] uppercase tracking-[0.22em] text-[#5e5a53]">
                      Token ID
                    </div>
                    <div className="jpfp-mono text-xs text-[#f3efe6]/85 mt-1">{HEDERA_TOKEN_ID}</div>
                  </div>
                  <div>
                    <div className="jpfp-mono text-[10px] uppercase tracking-[0.22em] text-[#5e5a53]">
                      Vision
                    </div>
                    <div className="jpfp-mono text-xs text-[#d9b678] mt-1">8,888 Works</div>
                  </div>
                </motion.div>
              </div>

              {/* Right visual centerpiece: Animated Forever Mint No. 1195 */}
              <motion.div
                initial={reduce ? false : { opacity: 0, scale: 0.96, y: 20 }}
                animate={entranceOpen ? {} : { opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 1.05, delay: 0.25, ease: EASE }}
              >
                <HeroSpecimen artwork={hero1195} onSelect={setSelectedArtwork} />
              </motion.div>
            </div>
          </div>

          {/* Hairline Chapter Ticker */}
          <div className="jpfp-ticker" aria-hidden="true">
            <div className="jpfp-ticker-track">
              {[...CHAPTERS, ...CHAPTERS].map((ch, idx) => (
                <div
                  key={`${ch.id}-${idx}`}
                  className="flex items-center gap-6 jpfp-mono text-[11px] uppercase tracking-[0.26em] text-[#989288]"
                >
                  <span className="text-[#d9b678]">{ch.number}</span>
                  <span>{ch.title}</span>
                  <span className="text-[#5e5a53]">·</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ================================================================
            SECTION 2 — MANIFESTO / PHILOSOPHY
            ================================================================ */}
        <section id="manifesto" className="jpfp-section">
          <div className="jpfp-wrap">
            <div className="jpfp-narrow text-center">
              <Reveal>
                <div className="jpfp-eyebrow justify-center">
                  <span>01</span>
                  <span className="jpfp-eyebrow-rule" aria-hidden="true" />
                  <span>Philosophy</span>
                </div>
                <h2 className="jpfp-h2 mt-6">Art makes us more human.</h2>
              </Reveal>

              <div className="mt-10 space-y-6 text-left sm:text-center">
                <Reveal delay={0.1}>
                  <p className="jpfp-lead mx-auto">
                    In a world that never stops moving, art gives us a reason to slow down, look closer and reconnect with what matters.
                  </p>
                </Reveal>
                <Reveal delay={0.18}>
                  <p className="jpfp-body mx-auto">
                    Just PFP Art is an independent art collection built around character, craftsmanship and the timeless joy of collecting.
                  </p>
                </Reveal>
                <Reveal delay={0.26}>
                  <p className="jpfp-body mx-auto text-[#f3efe6]/90">
                    Created with intention. Refined over time. Collected by people who see something of themselves in art.
                  </p>
                </Reveal>
              </div>
            </div>
          </div>
        </section>

        <div className="jpfp-divider" />

        {/* ================================================================
            SECTION 3 — CHAPTER 01 SPOTLIGHT (THE ORIGINALS)
            ================================================================ */}
        <section id="originals" className="jpfp-section">
          <div className="jpfp-wrap">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
              <div className="lg:col-span-5">
                <Reveal>
                  <ArtworkPlate
                    artwork={no45}
                    caption="No. 45"
                    subcaption="CHAPTER 01 / THE ORIGINALS"
                    onSelect={setSelectedArtwork}
                  />
                </Reveal>
              </div>

              <div className="lg:col-span-7">
                <Reveal>
                  <div className="jpfp-eyebrow">
                    <span className="jpfp-eyebrow-rule" aria-hidden="true" />
                    <span>CHAPTER 01 / THE ORIGINALS</span>
                  </div>
                  <h2 className="jpfp-h2 mt-5">History Begins With Just.</h2>
                  <p className="jpfp-serif italic text-2xl text-[#d9b678] mt-3">
                    The foundation of everything that followed.
                  </p>
                </Reveal>

                <Reveal delay={0.14}>
                  <div className="mt-8 space-y-5 jpfp-body">
                    <p>Every collection has a beginning.</p>
                    <p>
                      Ours began with a simple idea: to create characters worth collecting and build something that could grow alongside the people who believed in it.
                    </p>
                    <p>
                      The first characters laid the foundation for everything that followed. Styles evolved. Details became more refined. New personalities emerged.
                    </p>
                    <p>But the intention remained the same.</p>
                    <p className="jpfp-serif text-2xl text-[#f3efe6] pt-2">
                      Art worth keeping.
                    </p>
                  </div>
                </Reveal>
              </div>
            </div>
          </div>
        </section>

        <div className="jpfp-divider" />

        {/* ================================================================
            SECTION 4 — THE COLLECTION STORY (7 CHAPTERS + INTERACTIVE READER)
            ================================================================ */}
        <section id="story" className="jpfp-section">
          <div className="jpfp-wrap">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-12">
              <div className="lg:col-span-7">
                <Reveal>
                  <div className="jpfp-eyebrow">
                    <span className="jpfp-eyebrow-rule" aria-hidden="true" />
                    <span>The Collection Story</span>
                  </div>
                  <h2 className="jpfp-h2 mt-5">Every chapter leaves a mark.</h2>
                </Reveal>
              </div>
              <div className="lg:col-span-5">
                <Reveal delay={0.1}>
                  <p className="jpfp-body">
                    A collection shaped by years of creation, experimentation and refinement. Each chapter captures a different moment in our artistic journey.
                  </p>
                </Reveal>
              </div>
            </div>

            {/* 7-Chapter Horizontal Gallery Rail */}
            <div className="jpfp-chapters-rail" role="tablist" aria-label="Collection chapters">
              {CHAPTERS.map((ch, idx) => {
                const isActive = idx === activeChapterIdx;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveChapterIdx(idx)}
                    className={`jpfp-chapter-card ${isActive ? "is-active" : ""}`}
                  >
                    <div className="jpfp-plate-media">
                      {ch.coverVideoSrc && !reduce ? (
                        <video autoPlay loop muted playsInline poster={ch.coverSrc}>
                          <source src={ch.coverVideoSrc} type="video/mp4" />
                        </video>
                      ) : (
                        <img src={ch.coverSrc} alt={`${ch.title} ${ch.coverSerial}`} loading="lazy" />
                      )}
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-2">
                      <span
                        className="jpfp-mono text-[10px] uppercase tracking-[0.26em]"
                        style={{ color: isActive ? ch.accent : "#989288" }}
                      >
                        {ch.label}
                      </span>
                      <span className="jpfp-mono text-[10px] text-[#5e5a53]">
                        {ch.coverSerial}
                      </span>
                    </div>
                    <h3 className="jpfp-serif text-2xl text-[#f3efe6] mt-1.5">{ch.title}</h3>
                    <p className="text-sm text-[#989288] leading-relaxed mt-2 line-clamp-3">
                      {ch.cardSummary}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Expanded Active Chapter Exhibition Panel (Verbatim from /jpfpa) */}
            <AnimatePresence mode="wait">
              <motion.div
                key={activeChapter.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.4, ease: EASE }}
                className="mt-10 rounded-2xl border border-white/[0.09] bg-[#0d0d11] p-6 sm:p-10"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                  <div className="lg:col-span-5">
                    <div
                      className="jpfp-mono text-[11px] uppercase tracking-[0.28em]"
                      style={{ color: activeChapter.accent }}
                    >
                      {activeChapter.number} · {activeChapter.label} / {activeChapter.title}
                    </div>
                    <h3 className="jpfp-h3 mt-3">{activeChapter.storyHeading}</h3>
                    {activeChapter.storySubtitle && (
                      <p className="jpfp-serif italic text-xl text-[#989288] mt-2">
                        {activeChapter.storySubtitle}
                      </p>
                    )}

                    <div className="mt-6 space-y-4 jpfp-body text-[0.98rem]">
                      {activeChapter.paragraphs.map((p, i) => (
                        <p key={i}>{p}</p>
                      ))}
                    </div>

                    <div
                      className="mt-7 pt-5 border-t border-white/[0.08] jpfp-mono text-[11px] uppercase tracking-[0.26em]"
                      style={{ color: activeChapter.accent }}
                    >
                      {activeChapter.closing}
                    </div>
                  </div>

                  <div className="lg:col-span-7">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {activeChapter.artworkIds.map((id) => {
                        const art = ARTWORK_MAP[id];
                        if (!art) return null;
                        return (
                          <ArtworkPlate
                            key={art.id}
                            artwork={art}
                            caption={art.title}
                            onSelect={setSelectedArtwork}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Post-carousel narrative + Beyond the Drops (100% Verbatim) */}
            <div className="mt-16 grid grid-cols-1 md:grid-cols-2 gap-10 pt-12 border-t border-white/[0.08]">
              <Reveal>
                <div className="jpfp-eyebrow">
                  <span className="jpfp-eyebrow-rule" aria-hidden="true" />
                  <span>The story continues.</span>
                </div>
                <div className="mt-5 space-y-4 jpfp-body">
                  <p>
                    From the first OG to the Two-Year Anniversary, every chapter has helped define what JPFP is today.
                  </p>
                  <p>Different styles. Different eras. One community.</p>
                  <p>And the best part?</p>
                  <p className="jpfp-serif text-2xl text-[#f3efe6]">
                    We’re nowhere near the final chapter.
                  </p>
                </div>
              </Reveal>

              <Reveal delay={0.12}>
                <div className="jpfp-eyebrow">
                  <span className="jpfp-eyebrow-rule" aria-hidden="true" />
                  <span>BEYOND THE DROPS</span>
                </div>
                <h3 className="jpfp-h3 mt-4">Burns. Upgrades. Evolution.</h3>
                <div className="mt-5 space-y-4 jpfp-body">
                  <p>
                    Between these milestones, countless burns, upgrades, and transformations have continued to reshape the JPFP universe.
                  </p>
                  <p>
                    Just PFP Art is a long-term artistic journey with a vision of 8,888 characters, created and refined over the years to come.
                  </p>
                  <p className="jpfp-serif italic text-xl text-[#d9b678]">
                    The future is still being drawn.
                  </p>
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        <div className="jpfp-divider" />

        {/* ================================================================
            SECTION 5 — SELECTED WORKS
            ================================================================ */}
        <section id="selected-works" className="jpfp-section">
          <div className="jpfp-wrap">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-14">
              <div className="lg:col-span-6">
                <Reveal>
                  <div className="jpfp-eyebrow">
                    <span className="jpfp-eyebrow-rule" aria-hidden="true" />
                    <span>Selected Works</span>
                  </div>
                  <h2 className="jpfp-h2 mt-5">Take a closer look.</h2>
                </Reveal>
              </div>
              <div className="lg:col-span-6 lg:flex lg:justify-end">
                <Reveal delay={0.1}>
                  <p className="jpfp-body">
                    Every character has its own presence. A different expression, a different energy, a different reason to be collected.
                  </p>
                </Reveal>
              </div>
            </div>

            {/* Museum 4-up grid including original hero No. 288 (with full 6-trait modal) + Selected Works triptych */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[no1659, no1681, no1720, no288].map((art, i) => (
                <Reveal
                  key={art.id}
                  delay={i * 0.08}
                  className={i % 2 === 1 ? "lg:translate-y-8" : ""}
                >
                  <ArtworkPlate
                    artwork={art}
                    caption={art.serial}
                    subcaption={art.id === "288" ? "6 Traits · Semi Rare" : art.chapter}
                    onSelect={setSelectedArtwork}
                  />
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <div className="jpfp-divider" />

        {/* ================================================================
            SECTION 6 — THE ART OF COLLECTING (Orbital Ring Geometry)
            ================================================================ */}
        <section className="jpfp-section overflow-hidden">
          <div className="jpfp-wrap">
            <div className="jpfp-orbital py-10 sm:py-16">
              <div className="jpfp-orbital-rings" aria-hidden="true">
                <div className="jpfp-orbital-ring" />
                <div className="jpfp-orbital-ring r2" />
                <div className="jpfp-orbital-ring r3" />
              </div>

              <div className="relative z-10 jpfp-narrow">
                <Reveal>
                  <div className="jpfp-eyebrow justify-center">
                    <span>THE ART OF COLLECTING</span>
                  </div>
                  <h2 className="jpfp-h2 mt-6">
                    Minting takes seconds.
                    <br />
                    <span className="italic font-light text-[#e6d5b8]">
                      Collecting lasts a lifetime.
                    </span>
                  </h2>
                </Reveal>

                <div className="mt-10 space-y-5 jpfp-body mx-auto">
                  <Reveal delay={0.1}>
                    <p>
                      Collecting is more than ownership. It is the joy of discovery, the connection to a character and the memories we create along the way.
                    </p>
                  </Reveal>
                  <Reveal delay={0.18}>
                    <p>
                      Some pieces remind us of who we are. Others remind us of who we want to become.
                    </p>
                  </Reveal>
                  <Reveal delay={0.26}>
                    <p className="text-[#f3efe6]/90">
                      The most meaningful collections are not simply acquired. They are built over time.
                    </p>
                  </Reveal>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="jpfp-divider" />

        {/* ================================================================
            SECTION 7 — FOREVER MINT
            ================================================================ */}
        <section id="forever-mint" className="jpfp-section">
          <div className="jpfp-wrap">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              <div className="lg:col-span-5">
                <Reveal>
                  <div className="jpfp-eyebrow">
                    <span className="jpfp-eyebrow-rule" aria-hidden="true" />
                    <span>FOREVER MINT</span>
                  </div>
                  <h2 className="jpfp-h2 mt-5">The joy of discovery.</h2>
                  <div className="mt-7 space-y-5 jpfp-body">
                    <p>
                      An ongoing collecting experience where characters find new homes and every discovery becomes part of the collection’s history.
                    </p>
                    <p>
                      The collection never stands still. Neither does the journey of collecting it.
                    </p>
                  </div>
                  <div className="mt-9">
                    <a
                      href={LINKS.originalForever}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="jpfp-pill jpfp-pill-primary"
                    >
                      <span>Enter the exhibition</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                </Reveal>
              </div>

              <div className="lg:col-span-7">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <Reveal>
                    <ArtworkPlate
                      artwork={no1964}
                      caption="The Rarest Available"
                      subcaption="Rarity rank No. 192 · No. 1964"
                      onSelect={setSelectedArtwork}
                    />
                  </Reveal>
                  <Reveal delay={0.12} className="sm:translate-y-10">
                    <ArtworkPlate
                      artwork={no1895}
                      caption="The Latest Acquisition"
                      subcaption="Recently collected · No. 1895"
                      onSelect={setSelectedArtwork}
                    />
                  </Reveal>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="jpfp-divider" />

        {/* ================================================================
            SECTION 8 — CURATED EXHIBITION / THE RARE WORKS
            ================================================================ */}
        <section id="rare-works" className="jpfp-section">
          <div className="jpfp-wrap">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-14">
              <div className="lg:col-span-6">
                <Reveal>
                  <div className="jpfp-eyebrow">
                    <span className="jpfp-eyebrow-rule" aria-hidden="true" />
                    <span>Curated Exhibition</span>
                  </div>
                  <h2 className="jpfp-h2 mt-5">The Rare Works.</h2>
                </Reveal>
              </div>
              <div className="lg:col-span-6">
                <Reveal delay={0.1}>
                  <p className="jpfp-body">
                    An exhibition of the collection’s most distinctive characters. Rare expressions, unusual combinations and individual artistic explorations that stand apart within the Just PFP universe.
                  </p>
                </Reveal>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <Reveal>
                <ArtworkPlate
                  artwork={hero1195}
                  caption="Just PFP Art No. 1195"
                  subcaption="Ultra Rare · Animated Specimen"
                  onSelect={setSelectedArtwork}
                />
              </Reveal>
              <Reveal delay={0.12}>
                <ArtworkPlate
                  artwork={no696}
                  caption="Just PFP Legend No. 696"
                  subcaption="Ultra Rare · Legend"
                  onSelect={setSelectedArtwork}
                />
              </Reveal>
            </div>

            <div className="mt-12 text-center">
              <a
                href={LINKS.originalRareWorks}
                target="_blank"
                rel="noopener noreferrer"
                className="jpfp-pill"
              >
                <span>Enter the exhibition</span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
        </section>

        <div className="jpfp-divider" />

        {/* ================================================================
            SECTION 9 — WORDS FROM THE ARTIST (MARK RISE)
            ================================================================ */}
        <section id="artist" className="jpfp-section">
          <div className="jpfp-wrap">
            <div className="jpfp-narrow">
              <Reveal>
                <div className="jpfp-eyebrow">
                  <span className="jpfp-eyebrow-rule" aria-hidden="true" />
                  <span>Words from the Artist</span>
                </div>
                <h2 className="jpfp-h2 mt-5">A lifetime of refinement.</h2>
              </Reveal>

              <Reveal delay={0.12}>
                <blockquote className="mt-10 space-y-6 border-l border-[#d9b678]/35 pl-6 sm:pl-9">
                  <p className="jpfp-lead">
                    I never wanted Just PFP Art to be defined by a single release.
                  </p>
                  <p className="jpfp-body">
                    I wanted to create something I could return to every day, something that would evolve as I evolved, both as an artist and as a human being.
                  </p>
                  <p className="jpfp-body">
                    Every new character is an opportunity to refine my craft. Every chapter is a reflection of what I have learned along the way.
                  </p>
                  <p className="jpfp-body">
                    Like a samurai refining his katana, I believe mastery is found in the quiet discipline of returning to the work.
                  </p>
                  <p className="jpfp-serif italic text-2xl text-[#f3efe6] pt-1">
                    This is my life’s work in progress.
                  </p>
                </blockquote>
              </Reveal>

              <Reveal delay={0.2}>
                <div className="mt-10 pl-6 sm:pl-9 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
                  <div>
                    <img
                      src="/jpfpa/mark-rise-signature.webp"
                      alt="Signature of Mark Rise"
                      className="h-14 w-auto object-contain opacity-90"
                    />
                    <div className="jpfp-serif text-2xl text-[#f3efe6] mt-3">Mark Rise</div>
                    <div className="jpfp-mono text-[10px] uppercase tracking-[0.24em] text-[#989288] mt-1">
                      Artist &amp; Founder of Just PFP Art
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href={LINKS.youtube}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="jpfp-cmd-btn"
                    >
                      <span>YouTube · 230K</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                    <a
                      href={LINKS.markRiseX}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="jpfp-cmd-btn"
                    >
                      <span>@markrise_art</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        <div className="jpfp-divider" />

        {/* ================================================================
            SECTION 10 — DISCOVERY
            ================================================================ */}
        <section id="discovery" className="jpfp-section">
          <div className="jpfp-wrap">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-12">
              <Reveal>
                <div className="jpfp-eyebrow">
                  <span className="jpfp-eyebrow-rule" aria-hidden="true" />
                  <span>Discovery</span>
                </div>
                <h2 className="jpfp-h2 mt-5">Find your next favorite.</h2>
              </Reveal>
              <button type="button" onClick={shuffleDiscovery} className="jpfp-pill self-start sm:self-auto">
                <span>Surprise me again</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {discoveryPair.map((art) => (
                <ArtworkPlate
                  key={art.id}
                  artwork={art}
                  caption={art.serial}
                  subcaption={art.chapter}
                  onSelect={setSelectedArtwork}
                />
              ))}
            </div>
          </div>
        </section>

        <div className="jpfp-divider" />

        {/* ================================================================
            SECTION 11 — THE COLLECTORS
            ================================================================ */}
        <section id="collectors" className="jpfp-section">
          <div className="jpfp-wrap">
            <div className="jpfp-narrow text-center">
              <Reveal>
                <div className="jpfp-eyebrow justify-center">
                  <span>THE COLLECTORS</span>
                </div>
                <h2 className="jpfp-h2 mt-6">Art brought us together.</h2>
              </Reveal>

              <div className="mt-9 space-y-5 jpfp-body mx-auto">
                <Reveal delay={0.1}>
                  <p>
                    What began as a collection of characters became a meeting place for people who share an appreciation for art, creativity and the joy of collecting.
                  </p>
                </Reveal>
                <Reveal delay={0.16}>
                  <p>
                    Behind every collected character is a person. Behind every collection is a story.
                  </p>
                </Reveal>
                <Reveal delay={0.22}>
                  <p>
                    Together, we are building something that extends beyond the artwork itself.
                  </p>
                </Reveal>
                <Reveal delay={0.28}>
                  <p className="jpfp-serif text-2xl text-[#f3efe6] pt-2">
                    Just PFP Art. Just us.
                  </p>
                </Reveal>
              </div>

              <Reveal delay={0.34}>
                <div className="mt-10">
                  <a
                    href={LINKS.originalCollectors}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="jpfp-pill"
                  >
                    <span>Meet the collectors→</span>
                  </a>
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        <div className="jpfp-divider" />

        {/* ================================================================
            SECTION 12 — NEW TO HEDERA? (100% Verbatim 4-Step Guide)
            ================================================================ */}
        <section id="hedera" className="jpfp-section">
          <div className="jpfp-wrap">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-14">
              <div className="lg:col-span-6">
                <Reveal>
                  <div className="jpfp-eyebrow">
                    <span className="jpfp-eyebrow-rule" aria-hidden="true" />
                    <span>A collector’s beginning / Just PFP Art</span>
                  </div>
                  <h2 className="jpfp-h2 mt-5">Your journey into collecting.</h2>
                </Reveal>
              </div>
              <div className="lg:col-span-6">
                <Reveal delay={0.1}>
                  <p className="jpfp-body">
                    Art is for everyone. Collecting it should be simple. New to Hedera? Here&apos;s everything you need to begin your Just PFP Art collection.
                  </p>
                </Reveal>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {HEDERA_STEPS.map((step, idx) => (
                <Reveal key={step.number} delay={idx * 0.08}>
                  <div className="jpfp-bracket h-full rounded-xl border border-white/[0.08] bg-[#0d0d11] p-7 flex flex-col justify-between">
                    <div className="jpfp-bracket-inner">
                      <div className="jpfp-mono text-xs tracking-[0.28em] text-[#d9b678]">
                        {step.number}
                      </div>
                      <h3 className="jpfp-h3 mt-3">{step.title}</h3>
                      <div className="mt-4 space-y-3.5 text-sm leading-relaxed text-[#989288]">
                        {step.paragraphs.map((p, i) => (
                          <p key={i}>{p}</p>
                        ))}
                      </div>
                      {step.ctaHref && step.ctaLabel && (
                        <div className="mt-6">
                          <a
                            href={step.ctaHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="jpfp-cmd-btn"
                          >
                            <span>{step.ctaLabel}</span>
                            <span aria-hidden="true">↗</span>
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>

            <div className="mt-12 text-center">
              <div className="jpfp-mono text-[10px] uppercase tracking-[0.28em] text-[#989288]">
                The next chapter is yours
              </div>
              <div className="jpfp-serif text-2xl sm:text-3xl text-[#f3efe6] mt-2">
                Welcome to Just PFP Art.
              </div>
              <p className="text-sm text-[#989288] mt-2">
                Created with intention. Collected with pride. Built to last.
              </p>
            </div>
          </div>
        </section>

        <div className="jpfp-divider" />

        {/* ================================================================
            SECTION 13 — BEYOND THE GALLERY & FOOTER
            ================================================================ */}
        <footer className="jpfp-section">
          <div className="jpfp-wrap text-center">
            <Reveal>
              <div className="jpfp-eyebrow justify-center">
                <span>BEYOND THE GALLERY</span>
              </div>
              <h2 className="jpfp-h2 mt-5">The art brings us together.</h2>
              <p className="jpfp-body mx-auto mt-5">
                Follow the journey. Meet the collectors. Be part of what comes next.
              </p>

              <div className="mt-10 flex flex-wrap items-center justify-center gap-3.5">
                <a
                  href={LINKS.sentx}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="jpfp-pill jpfp-pill-primary"
                >
                  <span>Collect</span>
                  <span aria-hidden="true">↗</span>
                </a>
                <a
                  href={LINKS.discord}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="jpfp-pill"
                >
                  <span>Discord</span>
                  <span aria-hidden="true">↗</span>
                </a>
                <a
                  href={LINKS.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="jpfp-pill"
                >
                  <span>X</span>
                  <span aria-hidden="true">↗</span>
                </a>
                <button
                  type="button"
                  onClick={() => jumpTo("hedera")}
                  className="jpfp-pill"
                >
                  <span>Hedera?</span>
                </button>
              </div>
            </Reveal>

            <div className="mt-20 pt-10 border-t border-white/[0.08] flex flex-col items-center gap-4">
              <div className="jpfp-serif text-xl sm:text-2xl tracking-[0.2em] uppercase text-[#f3efe6]/90">
                JUST PFP ART BY MARK RISE
              </div>
              <div className="jpfp-serif italic text-lg text-[#989288]">
                Stay grounded.
              </div>
              <button
                type="button"
                onClick={() => {
                  window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
                  setEntranceOpen(true);
                }}
                className="mt-3 jpfp-mono text-[10px] uppercase tracking-[0.26em] text-[#5e5a53] hover:text-[#d9b678] transition-colors cursor-pointer"
              >
                Return to the Entrance
              </button>
            </div>
          </div>
        </footer>
      </main>

      {/* Modals */}
      <ArtworkModal
        artwork={selectedArtwork}
        onClose={() => setSelectedArtwork(null)}
        onSelect={setSelectedArtwork}
      />
      <QueryModal
        open={queryOpen}
        onClose={() => setQueryOpen(false)}
        onSelectArtwork={setSelectedArtwork}
        onJumpSection={jumpTo}
      />
    </>
  );
}
