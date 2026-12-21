"use client";

import { useEffect, useRef, useState } from "react";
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
  GalleryBackdrop,
  HeroSpecimen,
  JourneySpine,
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
  const [discoveryPair, setDiscoveryPair] = useState<[Artwork, Artwork]>([
    ARTWORK_MAP["652"],
    ARTWORK_MAP["918"],
  ]);

  const storyJourneyRef = useRef<HTMLDivElement>(null);
  const hederaJourneyRef = useRef<HTMLDivElement>(null);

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
      {/* Living midnight starfield & gallery atmosphere */}
      <GalleryBackdrop />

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
              className="md:hidden border-t border-white/[0.08] bg-[#080b10]/95 backdrop-blur-xl overflow-hidden"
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
                  className="mt-9 flex flex-wrap items-center gap-4"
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

                {/* Provenance metadata strip */}
                <motion.div
                  initial={reduce ? false : { opacity: 0 }}
                  animate={entranceOpen ? {} : { opacity: 1 }}
                  transition={{ duration: 1, delay: 0.65 }}
                  className="mt-12 pt-6 border-t border-white/[0.08] grid grid-cols-3 gap-4 max-w-md"
                >
                  <div>
                    <div className="jpfp-mono text-[10px] uppercase tracking-[0.22em] text-[#59616c]">
                      Network
                    </div>
                    <div className="jpfp-mono text-xs text-[#f3efe6]/85 mt-1">Hedera</div>
                  </div>
                  <div>
                    <div className="jpfp-mono text-[10px] uppercase tracking-[0.22em] text-[#59616c]">
                      Token ID
                    </div>
                    <div className="jpfp-mono text-xs text-[#f3efe6]/85 mt-1">{HEDERA_TOKEN_ID}</div>
                  </div>
                  <div>
                    <div className="jpfp-mono text-[10px] uppercase tracking-[0.22em] text-[#59616c]">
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

            {/* Quiet vertical dotted scroll thread leading into the gallery */}
            <div className="jpfp-scroll-cue" aria-hidden="true">
              <div className="jpfp-scroll-thread">
                <span className="jpfp-scroll-dot" />
              </div>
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
            SECTION 4 — THE COLLECTION STORY
            1) Seamless auto-scrolling 7-Chapter Exhibition Carousel
            2) weareheroes.one Sticky-Left + Dotted S-Curve Scroll Journey
            ================================================================ */}
        <section id="story" className="jpfp-section">
          <div className="jpfp-wrap">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-12">
              <div className="lg:col-span-6">
                <Reveal>
                  <div className="jpfp-eyebrow">
                    <span className="jpfp-eyebrow-rule" aria-hidden="true" />
                    <span>The Collection Story</span>
                  </div>
                  <h2 className="jpfp-h2 mt-5">Every chapter leaves a mark.</h2>
                </Reveal>
              </div>
              <div className="lg:col-span-6 lg:flex lg:justify-end">
                <Reveal delay={0.1}>
                  <p className="jpfp-body">
                    A collection shaped by years of creation, experimentation and refinement. Each chapter captures a different moment in our artistic journey.
                  </p>
                </Reveal>
              </div>
            </div>
          </div>

          {/* Full-bleed auto-scrolling 7-Chapter Exhibition Carousel */}
          <div className="jpfp-carousel-mask mb-20 lg:mb-28">
            <div className="jpfp-carousel-track">
              {[...CHAPTERS, ...CHAPTERS].map((ch, idx) => (
                <button
                  key={`${ch.id}-slide-${idx}`}
                  type="button"
                  onClick={() => jumpTo(ch.id)}
                  className="jpfp-carousel-card group"
                >
                  <div className="jpfp-carousel-media">
                    {ch.coverVideoSrc && !reduce ? (
                      <video autoPlay loop muted playsInline poster={ch.coverSrc}>
                        <source src={ch.coverVideoSrc} type="video/mp4" />
                      </video>
                    ) : (
                      <img src={ch.coverSrc} alt={`${ch.title} ${ch.coverSerial}`} />
                    )}
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <span className="jpfp-mono text-[10px] uppercase tracking-[0.26em] text-[#939aa4]">
                      {ch.label}
                    </span>
                    <span
                      aria-hidden="true"
                      className="text-xs text-[#939aa4] group-hover:text-[#d9b678] transition-colors"
                    >
                      ↗
                    </span>
                  </div>
                  <h3 className="jpfp-serif text-2xl sm:text-[1.7rem] text-[#f3efe6] mt-1 leading-snug">
                    {ch.title}
                  </h3>
                  <p className="text-sm text-[#939aa4] leading-relaxed mt-1.5 line-clamp-2">
                    {ch.cardSummary}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="jpfp-wrap">
            <div ref={storyJourneyRef} className="jpfp-journey">
              {/* Left sticky editorial anchor */}
              <div className="jpfp-journey-sticky">
                <Reveal>
                  <div className="jpfp-eyebrow">
                    <span className="jpfp-eyebrow-rule" aria-hidden="true" />
                    <span>7 MAJOR CHAPTERS · ONE EVOLVING COLLECTION</span>
                  </div>
                  <h3 className="jpfp-h2 mt-5">The story continues.</h3>
                  <p className="jpfp-body mt-6">
                    From the first OG to the Two-Year Anniversary, every chapter has helped define what JPFP is today.
                  </p>
                  <p className="jpfp-body mt-4">
                    Different styles. Different eras. One community.
                  </p>
                  <p className="jpfp-serif italic text-xl text-[#d9b678] mt-4">
                    We’re nowhere near the final chapter.
                  </p>

                  <div className="mt-9">
                    <a
                      href={LINKS.originalArchive}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="jpfp-pill"
                    >
                      <span>Explore the collection</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  </div>

                  {/* Quick chapter index jump */}
                  <div className="mt-10 pt-6 border-t border-white/[0.08] hidden lg:flex flex-col gap-2">
                    {CHAPTERS.map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => jumpTo(ch.id)}
                        className="group flex items-center gap-3 text-left py-1 text-xs jpfp-mono text-[#939aa4] hover:text-[#f3efe6] transition-colors"
                      >
                        <span style={{ color: ch.accent }}>{ch.number}</span>
                        <span className="tracking-[0.14em] uppercase">{ch.title}</span>
                      </button>
                    ))}
                  </div>
                </Reveal>
              </div>

              {/* Center scroll-drawn dotted S-curve spine */}
              <JourneySpine containerRef={storyJourneyRef} waves={7} />

              {/* Right flowing 7-Chapter vertical exhibition */}
              <div className="space-y-20 lg:space-y-28">
                {CHAPTERS.map((ch) => (
                  <article key={ch.id} id={ch.id} className="scroll-mt-28">
                    <Reveal>
                      <div className="flex items-center gap-3.5">
                        <span
                          className="jpfp-node-dot"
                          style={{
                            boxShadow: `0 0 12px 2px rgba(243,239,230,0.85), 0 0 24px 5px ${ch.accent}55`,
                          }}
                          aria-hidden="true"
                        />
                        <span
                          className="jpfp-mono text-[11px] uppercase tracking-[0.28em]"
                          style={{ color: ch.accent }}
                        >
                          {ch.label} / {ch.title}
                        </span>
                      </div>

                      <h3 className="jpfp-h3 mt-4">{ch.storyHeading}</h3>
                      <p className="jpfp-serif italic text-xl text-[#939aa4] mt-2">
                        {ch.cardSummary}
                      </p>

                      <div className="mt-5 space-y-4 jpfp-body text-[0.98rem]">
                        {ch.paragraphs.map((p, idx) => (
                          <p key={idx}>{p}</p>
                        ))}
                      </div>

                      <div
                        className="mt-6 jpfp-mono text-[10px] uppercase tracking-[0.26em]"
                        style={{ color: ch.accent }}
                      >
                        {ch.closing}
                      </div>

                      {/* Chapter artworks */}
                      <div className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {ch.artworkIds.map((id) => {
                          const art = ARTWORK_MAP[id];
                          if (!art) return null;
                          return (
                            <ArtworkPlate
                              key={art.id}
                              artwork={art}
                              caption={art.serial}
                              onSelect={setSelectedArtwork}
                            />
                          );
                        })}
                      </div>
                    </Reveal>
                  </article>
                ))}
              </div>
            </div>

            {/* Post-story bridge + Beyond the Drops (100% Verbatim) */}
            <div className="mt-24 grid grid-cols-1 md:grid-cols-2 gap-12 pt-14 border-t border-white/[0.08]">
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
                    <div className="jpfp-mono text-[10px] uppercase tracking-[0.24em] text-[#939aa4] mt-1">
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
            SECTION 12 — NEW TO HEDERA? (Basics + weareheroes.one Scroll Spine Guide)
            ================================================================ */}
        <section id="hedera" className="jpfp-section">
          <div className="jpfp-wrap">
            {/* Plain-English Primer: What is Hedera? / What is an NFT? / Why we have them */}
            <div className="mb-20 lg:mb-24">
              <Reveal>
                <div className="jpfp-eyebrow">
                  <span className="jpfp-eyebrow-rule" aria-hidden="true" />
                  <span>The Essentials · Hedera &amp; Digital Art</span>
                </div>
                <h2 className="jpfp-h2 mt-5">New to Hedera &amp; NFTs?</h2>
              </Reveal>

              <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
                <Reveal delay={0.06}>
                  <div className="jpfp-bracket h-full rounded-xl border border-white/[0.08] bg-[#0d1219]/75 backdrop-blur-md p-7">
                    <div className="jpfp-bracket-inner">
                      <div className="jpfp-mono text-[10px] uppercase tracking-[0.26em] text-[#d9b678]">
                        01 · The Network
                      </div>
                      <h3 className="jpfp-h3 mt-3">What is Hedera?</h3>
                      <p className="mt-4 text-sm leading-relaxed text-[#939aa4]">
                        Hedera is a fast, carbon-negative public network governed by leading global organizations. Unlike older blockchains, transactions settle in seconds with predictable, fraction-of-a-cent fees — making it effortless and sustainable for artists and collectors.
                      </p>
                    </div>
                  </div>
                </Reveal>

                <Reveal delay={0.12}>
                  <div className="jpfp-bracket h-full rounded-xl border border-white/[0.08] bg-[#0d1219]/75 backdrop-blur-md p-7">
                    <div className="jpfp-bracket-inner">
                      <div className="jpfp-mono text-[10px] uppercase tracking-[0.26em] text-[#d9b678]">
                        02 · Digital Provenance
                      </div>
                      <h3 className="jpfp-h3 mt-3">What is an NFT?</h3>
                      <p className="mt-4 text-sm leading-relaxed text-[#939aa4]">
                        An NFT (Non-Fungible Token) is a permanent, verifiable certificate of authenticity and ownership recorded on Hedera (Token {HEDERA_TOKEN_ID}). Anyone can view an image online, but the NFT proves you own the original edition directly in your personal wallet.
                      </p>
                    </div>
                  </div>
                </Reveal>

                <Reveal delay={0.18}>
                  <div className="jpfp-bracket h-full rounded-xl border border-white/[0.08] bg-[#0d1219]/75 backdrop-blur-md p-7">
                    <div className="jpfp-bracket-inner">
                      <div className="jpfp-mono text-[10px] uppercase tracking-[0.26em] text-[#d9b678]">
                        03 · Why Collect
                      </div>
                      <h3 className="jpfp-h3 mt-3">Why we have them</h3>
                      <p className="mt-4 text-sm leading-relaxed text-[#939aa4]">
                        NFTs let digital art be truly owned, preserved, and passed on — just like physical fine art. They support independent artists directly, record every piece’s story and rarity permanently, and bring collectors together around work that means something to them.
                      </p>
                    </div>
                  </div>
                </Reveal>
              </div>
            </div>

            <div ref={hederaJourneyRef} className="jpfp-journey">
              {/* Left sticky intro */}
              <div className="jpfp-journey-sticky">
                <Reveal>
                  <div className="jpfp-eyebrow">
                    <span className="jpfp-eyebrow-rule" aria-hidden="true" />
                    <span>A collector’s beginning / Just PFP Art</span>
                  </div>
                  <h2 className="jpfp-h2 mt-5">Your journey into collecting.</h2>
                  <p className="jpfp-body mt-6">
                    Art is for everyone. Collecting it should be simple. New to Hedera? Here&apos;s everything you need to begin your Just PFP Art collection.
                  </p>
                  <div className="mt-9">
                    <a
                      href={LINKS.sentx}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="jpfp-pill jpfp-pill-primary"
                    >
                      <span>Discover on SentX</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                </Reveal>
              </div>

              {/* Center scroll-drawn dotted S-curve spine */}
              <JourneySpine containerRef={hederaJourneyRef} waves={4} />

              {/* Right 4-step glowing node milestones */}
              <div className="space-y-16">
                {HEDERA_STEPS.map((step, idx) => (
                  <Reveal key={step.number} delay={idx * 0.06}>
                    <div className="flex items-center gap-3.5">
                      <span className="jpfp-node-dot" aria-hidden="true" />
                      <span className="jpfp-mono text-xs tracking-[0.28em] text-[#d9b678]">
                        {step.number}
                      </span>
                    </div>
                    <h3 className="jpfp-h3 mt-3">{step.title}</h3>
                    <div className="mt-4 space-y-4 jpfp-body text-[0.98rem]">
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
                  </Reveal>
                ))}

                <Reveal>
                  <div className="pt-8 border-t border-white/[0.08]">
                    <div className="jpfp-mono text-[10px] uppercase tracking-[0.28em] text-[#939aa4]">
                      The next chapter is yours
                    </div>
                    <div className="jpfp-serif text-2xl sm:text-3xl text-[#f3efe6] mt-2">
                      Welcome to Just PFP Art.
                    </div>
                    <p className="text-sm text-[#939aa4] mt-2">
                      Created with intention. Collected with pride. Built to last.
                    </p>
                  </div>
                </Reveal>
              </div>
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

              <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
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
              <div className="jpfp-serif italic text-lg text-[#939aa4]">
                Stay grounded.
              </div>
              <button
                type="button"
                onClick={() => {
                  window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
                  setEntranceOpen(true);
                }}
                className="mt-3 jpfp-mono text-[10px] uppercase tracking-[0.26em] text-[#59616c] hover:text-[#d9b678] transition-colors cursor-pointer"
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
