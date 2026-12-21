export type Trait = {
  category: string;
  value: string;
  rarity: "Common" | "Rare" | "Epic" | "Legendary" | "Mythic";
  meta: string;
};

export type Artwork = {
  id: string;
  serial: string;
  title: string;
  chapter: string;
  chapterId: string;
  src: string;
  videoSrc?: string;
  classification?: string;
  rarityRank?: string;
  rarityPct?: string;
  collector?: string;
  note?: string;
  traits?: Trait[];
  sentxUrl: string;
};

export type Chapter = {
  id: string;
  number: string;
  label: string;
  title: string;
  cardSummary: string;
  storyHeading: string;
  storySubtitle?: string;
  paragraphs: string[];
  closing: string;
  accent: string;
  coverSrc: string;
  coverVideoSrc?: string;
  coverSerial: string;
  artworkIds: string[];
};

export const LINKS = {
  sentx: "https://sentx.io/nft-marketplace/just-pfp-art",
  discord: "https://discord.gg/B29VUxhuw",
  x: "https://x.com/justPFPart",
  hashpack: "https://www.hashpack.app/",
  youtube: "https://www.youtube.com/@MarkRiseCommunity",
  markRiseX: "https://x.com/markrise_art",
  originalForever: "https://jpfpa.nftshowcase.xyz/forever",
  originalRareWorks: "https://jpfpa.nftshowcase.xyz/rare-works",
  originalCollectors: "https://jpfpa.nftshowcase.xyz/collectors",
  originalArchive: "https://jpfpa.nftshowcase.xyz/explore?q=",
  originalMyGallery: "https://jpfpa.nftshowcase.xyz/you?account=",
} as const;

export const HEDERA_TOKEN_ID = "0.0.7864631";

export const ARTWORKS: Artwork[] = [
  {
    id: "1195",
    serial: "No. 1195",
    title: "Just PFP Art No. 1195",
    chapter: "Forever Mint",
    chapterId: "chapter-02",
    src: "/jpfpa/artworks/no-1195-poster.jpg",
    videoSrc: "/jpfpa/artworks/no-1195.mp4",
    classification: "Ultra Rare",
    note: "Animated Exhibition Piece · The Rare Works",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "288",
    serial: "No. 288",
    title: "Just PFP Art No. 288",
    chapter: "The Originals",
    chapterId: "chapter-01",
    src: "/jpfpa/artworks/no-288.png",
    classification: "Semi Rare",
    rarityRank: "Rank #884 / 1,996",
    rarityPct: "Top 44.29%",
    collector: "0.0.4109620",
    traits: [
      { category: "Background", value: "Zen Blosom", rarity: "Rare", meta: "1.72% · 29 pieces" },
      { category: "Skin", value: "Cosmic Spirit", rarity: "Common", meta: "25.58% · 11 pieces" },
      { category: "Clothing", value: "Aura", rarity: "Common", meta: "4.65% · 2 pieces" },
      { category: "Head", value: "Cosmic Crown", rarity: "Epic", meta: "0.96% · 15 pieces" },
      { category: "Mouth", value: "Serene Smile", rarity: "Common", meta: "3.58% · 48 pieces" },
      { category: "Eyes", value: "Cosmic Vision", rarity: "Epic", meta: "0.61% · 9 pieces" },
    ],
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "45",
    serial: "No. 45",
    title: "The Originals No. 45",
    chapter: "The Originals",
    chapterId: "chapter-01",
    src: "/jpfpa/artworks/no-45.png",
    classification: "Original",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "10",
    serial: "No. 10",
    title: "The Originals No. 10",
    chapter: "The Originals",
    chapterId: "chapter-01",
    src: "/jpfpa/artworks/no-10.png",
    classification: "Original",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "696",
    serial: "No. 696",
    title: "Just PFP Legend No. 696",
    chapter: "Forever Mint",
    chapterId: "chapter-02",
    src: "/jpfpa/artworks/no-696.png",
    classification: "Ultra Rare · Legend",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "2342",
    serial: "No. 2342",
    title: "Forever Mint No. 2342",
    chapter: "Forever Mint",
    chapterId: "chapter-02",
    src: "/jpfpa/artworks/no-2342.png",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "2352",
    serial: "No. 2352",
    title: "The Wizards No. 2352",
    chapter: "The Wizards",
    chapterId: "chapter-03",
    src: "/jpfpa/artworks/no-2352.png",
    classification: "Rare",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "2349",
    serial: "No. 2349",
    title: "The Wizards No. 2349",
    chapter: "The Wizards",
    chapterId: "chapter-03",
    src: "/jpfpa/artworks/no-2349.png",
    classification: "Rare",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "1141",
    serial: "No. 1141",
    title: "The Wizards No. 1141",
    chapter: "The Wizards",
    chapterId: "chapter-03",
    src: "/jpfpa/artworks/no-1141.png",
    classification: "Rare",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "1252",
    serial: "No. 1252",
    title: "Pixel Edition No. 1252",
    chapter: "Pixel Edition",
    chapterId: "chapter-04",
    src: "/jpfpa/artworks/no-1252.png",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "1254",
    serial: "No. 1254",
    title: "Pixel Edition No. 1254",
    chapter: "Pixel Edition",
    chapterId: "chapter-04",
    src: "/jpfpa/artworks/no-1254.png",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "1255",
    serial: "No. 1255",
    title: "Pixel Edition No. 1255",
    chapter: "Pixel Edition",
    chapterId: "chapter-04",
    src: "/jpfpa/artworks/no-1255.png",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "2098",
    serial: "No. 2098",
    title: "Just PFPop Art No. 2098",
    chapter: "Just PFPop Art",
    chapterId: "chapter-05",
    src: "/jpfpa/artworks/no-2098.png",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "2099",
    serial: "No. 2099",
    title: "Just PFPop Art No. 2099",
    chapter: "Just PFPop Art",
    chapterId: "chapter-05",
    src: "/jpfpa/artworks/no-2099.png",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "2415",
    serial: "No. 2415",
    title: "Cyber Edition No. 2415",
    chapter: "Cyber Edition",
    chapterId: "chapter-06",
    src: "/jpfpa/artworks/no-2415.png",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "2416",
    serial: "No. 2416",
    title: "Cyber Edition No. 2416",
    chapter: "Cyber Edition",
    chapterId: "chapter-06",
    src: "/jpfpa/artworks/no-2416.png",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "2417",
    serial: "No. 2417",
    title: "Cyber Edition No. 2417",
    chapter: "Cyber Edition",
    chapterId: "chapter-06",
    src: "/jpfpa/artworks/no-2417.png",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "2907",
    serial: "No. 2907",
    title: "2YA No. 2907",
    chapter: "Two-Year Anniversary",
    chapterId: "chapter-07",
    src: "/jpfpa/artworks/no-2907.png",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "2761",
    serial: "No. 2761",
    title: "2YA No. 2761",
    chapter: "Two-Year Anniversary",
    chapterId: "chapter-07",
    src: "/jpfpa/artworks/no-2761.png",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "2911",
    serial: "No. 2911",
    title: "2YA No. 2911",
    chapter: "Two-Year Anniversary",
    chapterId: "chapter-07",
    src: "/jpfpa/artworks/no-2911.png",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "1659",
    serial: "No. 1659",
    title: "Just PFP Art No. 1659",
    chapter: "Selected Works",
    chapterId: "selected",
    src: "/jpfpa/artworks/no-1659.png",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "1681",
    serial: "No. 1681",
    title: "Just PFP Art No. 1681",
    chapter: "Selected Works",
    chapterId: "selected",
    src: "/jpfpa/artworks/no-1681.png",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "1720",
    serial: "No. 1720",
    title: "Just PFP Art No. 1720",
    chapter: "Selected Works",
    chapterId: "selected",
    src: "/jpfpa/artworks/no-1720.png",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "1964",
    serial: "No. 1964",
    title: "Forever Mint No. 1964",
    chapter: "Forever Mint",
    chapterId: "chapter-02",
    src: "/jpfpa/artworks/no-1964.png",
    rarityRank: "Rarity rank No. 192",
    note: "The Rarest Available",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "1895",
    serial: "No. 1895",
    title: "Forever Mint No. 1895",
    chapter: "Forever Mint",
    chapterId: "chapter-02",
    src: "/jpfpa/artworks/no-1895.png",
    note: "The Latest Acquisition · Recently collected",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "652",
    serial: "No. 652",
    title: "Just PFP Art No. 652",
    chapter: "Discovery",
    chapterId: "discovery",
    src: "/jpfpa/artworks/no-652.png",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
  {
    id: "918",
    serial: "No. 918",
    title: "Just PFP Art No. 918",
    chapter: "Discovery",
    chapterId: "discovery",
    src: "/jpfpa/artworks/no-918.png",
    sentxUrl: "https://sentx.io/nft-marketplace/just-pfp-art",
  },
];

export const ARTWORK_MAP: Record<string, Artwork> = Object.fromEntries(
  ARTWORKS.map((a) => [a.id, a])
);

export const CHAPTERS: Chapter[] = [
  {
    id: "chapter-01",
    number: "01",
    label: "CHAPTER 01",
    title: "The Originals",
    cardSummary: "The foundation of everything that followed.",
    storyHeading: "History Begins With Just.",
    storySubtitle: "The foundation of everything that followed.",
    paragraphs: [
      "Every collection has a beginning.",
      "Ours began with a simple idea: to create characters worth collecting and build something that could grow alongside the people who believed in it.",
      "The first characters laid the foundation for everything that followed. Styles evolved. Details became more refined. New personalities emerged.",
      "But the intention remained the same.",
    ],
    closing: "Art worth keeping.",
    accent: "#d8cdb8",
    coverSrc: "/jpfpa/artworks/no-45.png",
    coverSerial: "No. 45",
    artworkIds: ["45", "10", "288"],
  },
  {
    id: "chapter-02",
    number: "02",
    label: "CHAPTER 02",
    title: "Forever Mint",
    cardSummary: "A new way to experience collecting.",
    storyHeading: "Always evolving.",
    paragraphs: [
      "Forever Mint introduced another important chapter in the JPFP journey.",
      "Rather than treating the collection as something static, the project continued to grow, introducing new opportunities for collectors to participate and discover artwork.",
      "The universe was expanding, and the journey was only getting started.",
    ],
    closing: "ALWAYS EVOLVING. ALWAYS CREATING.",
    accent: "#e8569c",
    coverSrc: "/jpfpa/artworks/no-1195-poster.jpg",
    coverVideoSrc: "/jpfpa/artworks/no-1195.mp4",
    coverSerial: "No. 1195",
    artworkIds: ["1195", "696", "2342"],
  },
  {
    id: "chapter-03",
    number: "03",
    label: "CHAPTER 03",
    title: "The Wizards",
    cardSummary: "An exploration of magic and character.",
    storyHeading: "A little magic. A lot of character.",
    paragraphs: [
      "Then came the Wizards.",
      "One of the most distinctive drops in JPFP history, the Wizards brought a new identity into the collection and quickly became some of its most appreciated pieces.",
      "Their rarity, unmistakable appearance, and special place in the project's history have made them highly sought-after among collectors.",
    ],
    closing: "RARE BY NATURE. LEGENDARY BY REPUTATION.",
    accent: "#9f7aea",
    coverSrc: "/jpfpa/artworks/no-2352.png",
    coverSerial: "No. 2352",
    artworkIds: ["2352", "2349", "1141"],
  },
  {
    id: "chapter-04",
    number: "04",
    label: "CHAPTER 04",
    title: "Pixel Edition",
    cardSummary: "A different language. The same soul.",
    storyHeading: "Small pixels. Big personalities.",
    paragraphs: [
      "The Pixel Edition took JPFP in a completely different artistic direction.",
      "Familiar characters were reimagined through the charm and simplicity of pixel art, proving that personality doesn't depend on resolution.",
      "The response from collectors was special. Many fell in love with the aesthetic and chose to hold on to their pieces.",
    ],
    closing: "DIFFERENT PIXELS. SAME JPFP SOUL.",
    accent: "#6ec6ff",
    coverSrc: "/jpfpa/artworks/no-1252.png",
    coverSerial: "No. 1252",
    artworkIds: ["1252", "1254", "1255"],
  },
  {
    id: "chapter-05",
    number: "05",
    label: "CHAPTER 05",
    title: "Just PFPop Art",
    cardSummary: "Exploring character through a different artistic lens.",
    storyHeading: "When characters become art.",
    paragraphs: [
      "Just PFPop Art pushed the creative boundaries even further.",
      "Moving beyond traditional character portraits, this chapter explored abstract interpretations, expressive compositions, and new ways of presenting familiar identities.",
      "It was another reminder that JPFP isn't limited to a single visual style.",
    ],
    closing: "ART WITHOUT BOUNDARIES. PERSONALITY WITHOUT LIMITS.",
    accent: "#f59e42",
    coverSrc: "/jpfpa/artworks/no-2098.png",
    coverSerial: "No. 2098",
    artworkIds: ["2098", "2099"],
  },
  {
    id: "chapter-06",
    number: "06",
    label: "CHAPTER 06",
    title: "Cyber Edition",
    cardSummary: "A glimpse into a possible future.",
    storyHeading: "The future looks green.",
    paragraphs: [
      "The sixth major chapter introduced the Cyber Edition.",
      "Bold green tones, futuristic energy, and a striking visual identity brought a fresh dimension to the JPFP universe.",
      "With 288 new Cyber Green pieces joining the collection, this drop marked another milestone in the project's ongoing evolution.",
    ],
    closing: "THE FUTURE LOOKS GREEN.",
    accent: "#4ade80",
    coverSrc: "/jpfpa/artworks/no-2415.png",
    coverSerial: "No. 2415",
    artworkIds: ["2415", "2416", "2417"],
  },
  {
    id: "chapter-07",
    number: "07",
    label: "CHAPTER 07",
    title: "Two-Year Anniversary",
    cardSummary:
      "Two years of refinement, expressed through 188 characters. One artistic journey. And we are still at the beginning.",
    storyHeading: "Two years. 188 expressions.",
    paragraphs: [
      "On December 18, 2026, Just PFP Art celebrated its second anniversary with 188 individual characters, each shaped by two years of artistic growth, experimentation, and refinement.",
      "For Mark Rise, this release was a celebration of the craft itself. Every character was created with intention, designed to stand on its own and to feel like the piece a collector had hoped to discover.",
      "More than a milestone, 2YA is a reflection of the artist's gratitude for the community that has grown alongside the collection — and a reminder that the feeling behind a piece is what makes it timeless.",
    ],
    closing: "TWO YEARS OF EVOLUTION. ART MADE TO LAST.",
    accent: "#e6b97a",
    coverSrc: "/jpfpa/artworks/no-2907.png",
    coverSerial: "No. 2907",
    artworkIds: ["2907", "2761", "2911"],
  },
];

export const HEDERA_STEPS = [
  {
    number: "01",
    title: "Create your wallet",
    paragraphs: [
      "Start with HashPack, a wallet made for Hedera. Create your Hedera wallet and keep your account ID somewhere you can find it.",
      "Securely store your recovery phrase privately offline. Never share it with anyone, including anyone claiming to offer support. Your recovery phrase gives access to your wallet.",
    ],
    ctaLabel: "Visit HashPack",
    ctaHref: LINKS.hashpack,
  },
  {
    number: "02",
    title: "Add HBAR",
    paragraphs: [
      "Buy HBAR through a supported exchange or provider available in your region. HBAR pays for your artwork purchases and Hedera network fees, so leave a little available for fees.",
      "Send it to the Hedera account ID shown in HashPack. Before sending, verify the Hedera network and the full account ID, and make a small test transfer where appropriate. Follow any additional instructions from your provider.",
    ],
  },
  {
    number: "03",
    title: "Discover the collection",
    paragraphs: [
      "Explore Just PFP Art on SentX. Take your time with the characters, the details and the artworks that speak to you.",
      "Use the collection link below and verify the collection, artwork details and listing before you decide to collect.",
    ],
    ctaLabel: "Discover on SentX",
    ctaHref: LINKS.sentx,
  },
  {
    number: "04",
    title: "Collect your first artwork",
    paragraphs: [
      "Connect HashPack to SentX. Review the artwork, price and transaction details, then confirm your purchase in HashPack only when everything looks right.",
      "Once the purchase is complete, your newly collected art becomes available through your wallet. In JPFP, use the My Gallery wallet lookup with your Hedera account ID to view your collection. No wallet connection is needed here.",
    ],
  },
];
