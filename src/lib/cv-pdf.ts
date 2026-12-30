import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, type PDFFont, type PDFPage, rgb } from "pdf-lib";
import boldUrl from "@/assets/fonts/cv-noto-sans-700.ttf?url";
import regularUrl from "@/assets/fonts/cv-noto-sans-400.ttf?url";
import { type Cv, contactLine, cvSections } from "./cv";

const W = 595.28;
const H = 841.89;
const M = 48;
const NIGHT = rgb(0.063, 0.094, 0.153);
const BLUE = rgb(0.145, 0.388, 0.922);
const GREY = rgb(0.36, 0.4, 0.47);
const LIGHT = rgb(0.79, 0.82, 0.87);
const WHITE = rgb(1, 1, 1);

const load = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Police indisponible (${res.status})`);
  return res.arrayBuffer();
};

/** Coupe un texte en lignes ; un mot plus large que la page (lien) est coupé lui aussi. */
export function wrap(text: string, width: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (let word of paragraph.split(/ +/).filter(Boolean)) {
      if (line && measure(`${line} ${word}`) > width) {
        lines.push(line);
        line = "";
      }
      while (!line && measure(word) > width && [...word].length > 1) {
        const chars = [...word];
        let n = chars.length - 1;
        while (n > 1 && measure(chars.slice(0, n).join("")) > width) n--;
        lines.push(chars.slice(0, n).join(""));
        word = chars.slice(n).join("");
      }
      line = line ? `${line} ${word}` : word;
    }
    if (line) lines.push(line);
  }
  return lines;
}

/** PDF en vrai texte : sélectionnable et lisible par les logiciels de recrutement. */
export async function buildCvPdf(cv: Cv, fonts?: { regular: ArrayBuffer | Uint8Array; bold: ArrayBuffer | Uint8Array }): Promise<Uint8Array> {
  const [r, b] = fonts ? [fonts.regular, fonts.bold] : await Promise.all([load(regularUrl), load(boldUrl)]);
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(`CV ${cv.fullName}`.trim());
  doc.setAuthor(cv.fullName);
  doc.setLanguage("fr");
  const regular = await doc.embedFont(r);
  const bold = await doc.embedFont(b);
  const known = new Set(regular.getCharacterSet());
  // Les signes absents de la police (emoji, par exemple) sont retirés plutôt qu'imprimés en carrés vides.
  const clean = (s: string) => [...s.normalize("NFC").replace(/\t/g, " ")].filter((c) => c === "\n" || known.has(c.codePointAt(0) ?? 0)).join("");

  const modern = cv.template === "moderne";
  let page: PDFPage = doc.addPage([W, H]);
  let y = H - M;
  const room = (needed: number) => {
    if (y - needed >= M) return;
    page = doc.addPage([W, H]);
    y = H - M;
  };
  const lineHeight = (size: number) => size * 1.45;
  const write = (text: string, o: { font?: PDFFont; size?: number; color?: ReturnType<typeof rgb>; x?: number; width?: number; center?: boolean } = {}) => {
    const { font = regular, size = 10, color = NIGHT, x = M, width = W - M - x, center = false } = o;
    for (const line of wrap(clean(text), width, (s) => font.widthOfTextAtSize(s, size))) {
      room(lineHeight(size));
      page.drawText(line, { x: center ? (W - font.widthOfTextAtSize(line, size)) / 2 : x, y: y - size, size, font, color });
      y -= lineHeight(size);
    }
  };

  const contact = contactLine(cv).join("  ·  ");
  if (modern) {
    const inner = W - 2 * M;
    const count = (t: string, f: PDFFont, s: number) => wrap(clean(t), inner, (x) => f.widthOfTextAtSize(x, s)).length * lineHeight(s);
    const band = 34 + count(cv.fullName, bold, 25) + count(cv.jobTitle, bold, 13) + (contact ? 8 + count(contact, regular, 9.5) : 0) + 26;
    page.drawRectangle({ x: 0, y: H - band, width: W, height: band, color: NIGHT });
    y = H - 34;
    write(cv.fullName, { font: bold, size: 25, color: WHITE });
    write(cv.jobTitle, { font: bold, size: 13, color: LIGHT });
    y -= 8;
    write(contact, { size: 9.5, color: LIGHT });
    y = H - band - 26;
  } else {
    write(cv.fullName, { font: bold, size: 24, center: true });
    write(cv.jobTitle, { size: 13, color: GREY, center: true });
    y -= 4;
    write(contact, { size: 9.5, color: GREY, center: true });
    y -= 16;
  }

  for (const section of cvSections(cv)) {
    room(64); // un titre ne reste jamais seul en bas de page
    write(section.title, { font: bold, size: 12.5, color: modern ? BLUE : NIGHT });
    page.drawLine({ start: { x: M, y: y - 1 }, end: { x: W - M, y: y - 1 }, thickness: 0.75, color: modern ? LIGHT : NIGHT });
    y -= 9;
    if (section.kind === "text") {
      write(section.text);
    } else {
      section.entries.forEach((entry, i) => {
        if (i > 0) y -= 7;
        room(44);
        const top = y;
        const date = clean(entry.date);
        const dateWidth = date ? regular.widthOfTextAtSize(date, 9.5) : 0;
        if (date) page.drawText(date, { x: W - M - dateWidth, y: top - 10.5, size: 9.5, font: regular, color: GREY });
        write(entry.title, { font: bold, size: 10.5, width: W - 2 * M - dateWidth - (date ? 14 : 0) });
        if (entry.place) write(entry.place, { color: GREY });
        for (const line of entry.lines) {
          room(lineHeight(10));
          page.drawText("•", { x: M + 3, y: y - 10, size: 10, font: regular, color: modern ? BLUE : NIGHT });
          write(line, { x: M + 15 });
        }
      });
    }
    y -= 15;
  }
  return doc.save();
}
