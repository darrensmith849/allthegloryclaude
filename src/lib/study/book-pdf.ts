// The commentary book as a PDF file to keep: the same pages as on screen
// (commentary-book.tsx has every chapter in the page, hidden ones too), set
// in the book's own typefaces. Made in the browser with pdfmake (MIT,
// public/vendor), so nothing leaves the device. Loaded only when asked for.

type Node_ = Record<string, unknown> | string | Node_[];
interface PdfMake {
  fonts?: unknown;
  addFonts?: (f: unknown) => void;
  setUrlAccessPolicy?: (f: (url: string) => boolean) => void;
  createPdf(d: unknown): { getBlob(): Promise<Blob> };
}

const GOLD = "#8a6a1f";
const INK = "#2a231c";
const LINE = "#dcc993";

let loading: Promise<PdfMake> | null = null;
const library = () =>
  (loading ??= new Promise<PdfMake>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "/vendor/pdfmake.js";
    s.onload = () => resolve((window as unknown as { pdfMake: PdfMake }).pdfMake);
    s.onerror = () => {
      loading = null;
      reject(new Error("pdfmake"));
    };
    document.head.appendChild(s);
  }));

// Hebrew, and letters the reading typeface doesn't have, in their own fonts.
const PARTS = /([\u0590-\u05ff\ufb1d-\ufb4f][\u0590-\u05ff\ufb1d-\ufb4f ]*[\u0590-\u05ff\ufb1d-\ufb4f]|[\u0590-\u05ff])|(\S*[\u0100-\u02ba\u02bc-\u02ff\u0370-\u03ff\u1d00-\u1fff]\S*)/g;
function runs(text: string, style: Record<string, unknown>): Node_[] {
  const clean = text.replace(/[▶✓]\s*/g, "");
  const out: Node_[] = [];
  let at = 0;
  for (const m of clean.matchAll(PARTS)) {
    if (m.index > at) out.push({ text: clean.slice(at, m.index), ...style });
    out.push({ text: m[0], ...style, font: m[1] ? "Hebrew" : "Original", bold: false, italics: false });
    at = m.index + m[0].length;
  }
  if (at < clean.length) out.push({ text: clean.slice(at), ...style });
  return out;
}

const skip = (el: Element) => el.matches(".no-print, .book-src, .day-video, button, svg, img");

function inline(node: Node, style: Record<string, unknown> = {}): Node_[] {
  if (node.nodeType === Node.TEXT_NODE) return runs((node.textContent ?? "").replace(/[ \t\r\f]+/g, " "), style);
  if (!(node instanceof Element) || skip(node)) return [];
  const kids = (s: Record<string, unknown>) => [...node.childNodes].flatMap((c) => inline(c, s));
  if (node.matches("strong")) return kids({ ...style, bold: true });
  if (node.matches("em")) return kids({ ...style, italics: true });
  if (node.matches("a.book-call"))
    return [
      " ",
      { text: (node.textContent ?? "").replace(/[^\d:]/g, ""), link: (node as HTMLAnchorElement).href, font: "Label", fontSize: 8, color: GOLD, decoration: "underline", decorationColor: LINE },
      " ",
    ];
  if (node.matches("span.book-call")) return [{ text: (node.textContent ?? "").replace(/[^\d:]/g, ""), font: "Label", fontSize: 9, color: GOLD }];
  return kids(style);
}

// A hidden note mark leaves its space behind: one is enough.
function tidy(list: Node_[]): Node_[] {
  let space = true;
  return list.flatMap((n): Node_[] => {
    const text = typeof n === "string" ? n : Array.isArray(n) ? "" : String(n.text ?? "");
    const t = space ? text.replace(/^ +/, "") : text;
    if (!t) return [];
    space = t.endsWith(" ");
    return [typeof n === "string" ? t : { ...(n as Record<string, unknown>), text: t }];
  });
}

const rule = (space: number[]) => ({ canvas: [{ type: "line", x1: 0, y1: 0, x2: 451, y2: 0, lineWidth: 0.6, lineColor: LINE }], margin: space });

// Whatever a page is made of, top to bottom.
function blocks(el: Element): Node_[] {
  return [...el.children].flatMap((c): Node_[] => {
    if (skip(c)) return [];
    const say = (extra: Record<string, unknown>) => ({ text: inline(c), ...extra });
    if (c.matches("h3")) return [say({ fontSize: 18, color: "#1e1813", margin: [0, 20, 0, 4], headlineLevel: 1 })];
    if (c.matches("h4")) return [say({ fontSize: 12.5, color: "#5e4711", margin: [0, 12, 0, 2], headlineLevel: 1, text: inline(c, { bold: true }) })];
    if (c.matches("blockquote")) {
      const cite = c.querySelector("cite");
      const words = [...c.childNodes].filter((n) => n !== cite).flatMap((n) => inline(n, { italics: true }));
      return [
        {
          table: { widths: ["*"], dontBreakRows: true, body: [[{ stack: [{ text: words, lineHeight: 1.3 }, ...(cite ? [{ text: cite.textContent ?? "", fontSize: 9.5, color: GOLD, margin: [0, 3, 0, 0] }] : [])] }]] },
          layout: { hLineWidth: () => 0, vLineWidth: (i: number) => (i === 0 ? 1.4 : 0), vLineColor: () => "#cfae63", paddingLeft: () => 11, paddingRight: () => 0, paddingTop: () => 1, paddingBottom: () => 1 },
          margin: [0, 8, 0, 4],
        },
      ];
    }
    if (c.matches("ol, ul")) return [{ unbreakable: c.children.length < 6, [c.matches("ol") ? "ol" : "ul"]: [...c.children].map((li) => ({ text: inline(li), margin: [0, 2, 0, 2] })), margin: [0, 6, 0, 4] }];
    if (c.matches("dl.book-names"))
      return [
        {
          table: {
            widths: [104, "*"],
            dontBreakRows: true,
            body: [...c.children].map((r) => [
              { text: inline(r.querySelector("dt")!, { bold: true, color: "#5e4711" }) },
              { text: inline(r.querySelector("dd")!) },
            ]),
          },
          layout: { hLineWidth: (i: number) => (i ? 0.5 : 0), vLineWidth: () => 0, hLineColor: () => "#ebdfc5", paddingLeft: () => 0, paddingTop: () => 4, paddingBottom: () => 4 },
          margin: [0, 6, 0, 4],
        },
      ];
    if (c.matches("dl.book-words"))
      return [...c.children].map((r) => {
        const dt = r.querySelector("dt")!;
        const more = dt.querySelector("span");
        const dd = r.querySelector("dd")!;
        const own = dd.querySelector("p");
        return {
          unbreakable: true,
          stack: [
            { text: [{ text: [...dt.childNodes].filter((n) => n !== more).flatMap((n) => inline(n, { bold: true, fontSize: 12.5, color: "#5e4711" })) }, "   ", ...(more ? inline(more, { color: "#7a6c58", fontSize: 10.5 }) : [])] },
            { text: [...dd.childNodes].filter((n) => n !== own).flatMap((n) => inline(n)), margin: [0, 2, 0, 0] },
            ...(own ? [{ text: inline(own, { italics: true }), margin: [0, 2, 0, 0] }] : []),
          ],
          margin: [0, 7, 0, 5],
        };
      });
    if (c.matches("p")) {
      const text = tidy(inline(c));
      return text.length ? [{ text, margin: [0, 6, 0, 3] }] : [];
    }
    return blocks(c);
  });
}

/** The book in the page (the .book element), as a file. */
export async function bookPdf(book: Element): Promise<Blob> {
  const pdf = await library();
  const at = (f: string) => `${window.location.origin}/vendor/fonts/book-${f}.ttf`;
  const one = (f: string) => ({ normal: at(f), bold: at(f), italics: at(f), bolditalics: at(f) });
  const fonts = {
    Book: { normal: at("regular"), italics: at("italic"), bold: at("bold"), bolditalics: at("bold") },
    Original: one("original"),
    Hebrew: one("hebrew"),
    Label: one("label"),
  };
  if (pdf.addFonts) pdf.addFonts(fonts);
  else pdf.fonts = fonts;
  pdf.setUrlAccessPolicy?.((url) => url.startsWith(window.location.origin));

  const cover = book.querySelector(".book-cover")!;
  const t = (s: string, root: Element = book) => root.querySelector(s)?.textContent?.trim() ?? "";
  const dove = await fetch("/media/dove-cover.jpg").then((r) => r.blob());
  const image = await new Promise<string>((done, fail) => {
    const r = new FileReader();
    r.onload = () => done(String(r.result));
    r.onerror = fail;
    r.readAsDataURL(dove);
  });
  const chapters = [...book.querySelectorAll(".book-chapter")];

  return pdf
    .createPdf({
      info: { title: `${t("h1", cover)} - ${t(".book-cover-sub", cover)}`, author: t(".book-cover-by", cover) },
      pageSize: "A4",
      pageMargins: [72, 68, 72, 64],
      defaultStyle: { font: "Book", fontSize: 11.5, lineHeight: 1.38, color: INK, fontFeatures: ["lnum"] },
      background: (page: number) =>
        page === 1
          ? { canvas: [{ type: "rect", x: 0, y: 0, w: 595.28, h: 841.89, color: "#fbf4e6" }, { type: "rect", x: 34, y: 34, w: 527.28, h: 773.89, r: 9, lineWidth: 0.9, lineColor: "#d9c38e" }] }
          : null,
      footer: (page: number) => (page > 2 ? { text: String(page), alignment: "center", fontSize: 9.5, color: "#7a6c58", margin: [0, 22, 0, 0] } : null),
      // A heading never sits alone at the foot of a page.
      pageBreakBefore: (n: { headlineLevel?: number }, more: { getFollowingNodesOnPage(): unknown[] }) => n.headlineLevel === 1 && more.getFollowingNodesOnPage().length === 0,
      content: [
        { image, width: 190, alignment: "center", margin: [0, 120, 0, 26] },
        { text: t(".book-cover-brand", cover).toUpperCase(), font: "Label", fontSize: 10, characterSpacing: 3.2, color: GOLD, alignment: "center" },
        { text: t("h1", cover), fontSize: 50, color: "#1e1813", alignment: "center", margin: [0, 10, 0, 8], lineHeight: 1.1 },
        { text: t(".book-cover-sub", cover).replace("Through the ", "Through the\n"), fontSize: 16, italics: true, color: "#5f5240", alignment: "center" },
        { text: t(".book-cover-by", cover), fontSize: 14, color: "#3f362b", alignment: "center", margin: [0, 46, 0, 0], pageBreak: "after" },
        { text: t(".book-before h2"), fontSize: 27, color: "#1e1813", margin: [0, 170, 0, 8] },
        { stack: blocks(book.querySelector(".book-before")!), fontSize: 14 },
        { text: t(".book-credit"), fontSize: 10, color: "#7a6c58", margin: [0, 14, 0, 0] },
        { text: "Contents", fontSize: 27, color: "#1e1813", margin: [0, 0, 0, 14], pageBreak: "before" },
        {
          table: {
            widths: [48, "*", 60],
            dontBreakRows: true,
            body: [...book.querySelectorAll(".book-contents li")].map((li, i) => {
              const title = li.querySelector(".book-contents-t")!;
              const em = title.querySelector("em")?.textContent ?? "";
              return [
                { text: t(".book-contents-n", li), font: "Label", fontSize: 9.5, color: GOLD, margin: [0, 2, 0, 0] },
                { stack: [{ text: (title.textContent ?? "").slice(0, -em.length || undefined), linkToDestination: `chapter-${i}` }, ...(em ? [{ text: em, fontSize: 9.5, color: "#7a6c58" }] : [])] },
                { pageReference: `chapter-${i}`, alignment: "right" },
              ];
            }),
          },
          layout: { hLineWidth: () => 0.5, vLineWidth: () => 0, hLineColor: () => "#ebdfc5", paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 6, paddingBottom: () => 6 },
        },
        ...chapters.flatMap((c, i): Node_[] => {
          const watch = c.querySelector<HTMLAnchorElement>(".book-watch")?.href;
          return [
            {
              columns: [
                {
                  width: "*",
                  stack: [
                    { text: t(".book-chapter-day", c), font: "Label", fontSize: 9.5, color: GOLD },
                    { text: t("h2", c), id: `chapter-${i}`, destination: `chapter-${i}`, fontSize: 27, lineHeight: 1.15, color: "#1e1813", margin: [0, 4, 12, 4] },
                    ...(watch ? [{ text: "Watch the call", link: watch, font: "Label", fontSize: 9.5, color: GOLD, decoration: "underline", decorationColor: LINE }] : []),
                  ],
                },
                ...(watch ? [{ width: 62, qr: watch, fit: 62, foreground: "#1e1813" }] : []),
              ],
              pageBreak: "before",
            },
            rule([0, 12, 0, 8]),
            ...blocks(c.querySelector(".book-text") ?? c),
          ];
        }),
      ],
    })
    .getBlob();
}
