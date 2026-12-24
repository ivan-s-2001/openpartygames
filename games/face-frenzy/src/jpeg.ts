/** The only user image format sent to the room: square, small and metadata-free JPEG.
 * Raw files and camera streams never leave the device. Caps keep even eight portraits and
 * two in-progress final revisions within the room snapshot and 4096-character wire limits. */
export const MAX_IMAGE_BASE64 = 10_800;
export const IMAGE_CHUNK = 3_000;
export const CANVAS_SIZE = 256;

function decode(text: string): Uint8Array | null {
  if (!text || text.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/u.test(text)) return null;
  try {
    const binary = atob(text);
    if (btoa(binary) !== text) return null;
    return Uint8Array.from(binary, (c) => c.charCodeAt(0));
  } catch { return null; }
}

function word(bytes: Uint8Array, i: number): number {
  return (bytes[i] ?? 0) * 256 + (bytes[i + 1] ?? 0);
}

export function base64(bytes: Uint8Array): string {
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
}

/** Leave scan bytes untouched; walk markers including progressive scans and restart markers.
 * No APP/COM segments survive (EXIF, ICC, comments, thumbnails). Arbitrary data/URLs, unknown
 * markers, absurd dimensions and malformed framing never become a broadcastable <img>. */
function clean(bytes: Uint8Array): Uint8Array | null {
  if (bytes.length < 20 || word(bytes, 0) !== 0xffd8) return null;
  const kept: number[] = [0xff, 0xd8];
  let pos = 2;
  let width = 0;
  let scans = 0;
  while (pos < bytes.length) {
    if (bytes[pos] !== 0xff) return null;
    while (bytes[pos] === 0xff) pos += 1;
    const marker = bytes[pos];
    if (marker === undefined) return null;
    pos += 1;
    if (marker === 0xd9) {
      if (pos !== bytes.length || width === 0 || scans === 0) return null;
      kept.push(0xff, 0xd9);
      return Uint8Array.from(kept);
    }
    if (pos + 2 > bytes.length) return null;
    const length = word(bytes, pos);
    if (length < 2 || pos + length > bytes.length) return null;
    const end = pos + length;
    const metadata = (marker >= 0xe0 && marker <= 0xef) || marker === 0xfe;
    if (marker === 0xc0 || marker === 0xc2) {
      if (width || length < 11 || bytes[pos + 2] !== 8) return null;
      const h = word(bytes, pos + 3);
      width = word(bytes, pos + 5);
      if (h !== width || width < 64 || width > CANVAS_SIZE) return null;
    } else if (!metadata && ![0xc4, 0xdb, 0xdd, 0xda].includes(marker)) return null;
    if (!metadata) { kept.push(0xff, marker); for (let i = pos; i < end; i += 1) kept.push(bytes[i] ?? 0); }
    pos = end;
    if (marker !== 0xda) continue;
    if (!width) return null;
    scans += 1;
    const start = pos;
    while (pos + 1 < bytes.length) {
      if (bytes[pos] !== 0xff) { pos += 1; continue; }
      let next = pos + 1;
      while (bytes[next] === 0xff) next += 1;
      const code = bytes[next];
      if (code === 0 || (code !== undefined && code >= 0xd0 && code <= 0xd7)) { pos = next + 1; continue; }
      break;
    }
    if (pos >= bytes.length - 1) return null;
    for (let i = start; i < pos; i += 1) kept.push(bytes[i] ?? 0);
  }
  return null;
}

/** Client: discard even browser-added application metadata, then check the wire cap. */
export function stripJpegMetadata(text: string): string | null {
  const bytes = text.length <= 1_000_000 ? decode(text) : null;
  const result = bytes ? clean(bytes) : null;
  return result ? base64(result) : null;
}

/** Server: reject, rather than silently retain, non-canonical or metadata-bearing input. */
export function validPortrait(text: string): boolean {
  return text.length <= MAX_IMAGE_BASE64 && stripJpegMetadata(text) === text;
}
