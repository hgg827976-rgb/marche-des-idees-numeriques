export interface GuideCover {
  url: string;
  alt: string;
}

const PREFIX = "<!-- digitalmarket:cover:v1:";
const SUFFIX = " -->\n";

export function splitGuideCover(body: string): { cover: GuideCover | null; body: string } {
  if (!body.startsWith(PREFIX)) return { cover: null, body };
  const end = body.indexOf(SUFFIX, PREFIX.length);
  if (end < 0) return { cover: null, body };
  try {
    const value: unknown = JSON.parse(decodeURIComponent(body.slice(PREFIX.length, end)));
    if (
      typeof value !== "object" ||
      value === null ||
      !("url" in value) ||
      !("alt" in value) ||
      typeof value.url !== "string" ||
      typeof value.alt !== "string"
    )
      return { cover: null, body };
    const url = new URL(value.url);
    if (url.protocol !== "https:" && url.protocol !== "http:") return { cover: null, body };
    return { cover: { url: value.url, alt: value.alt }, body: body.slice(end + SUFFIX.length) };
  } catch {
    return { cover: null, body };
  }
}

export function joinGuideCover(body: string, cover: GuideCover | null): string {
  return cover ? `${PREFIX}${encodeURIComponent(JSON.stringify(cover))}${SUFFIX}${body}` : body;
}
