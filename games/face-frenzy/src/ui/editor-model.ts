import { CANVAS_SIZE, MAX_IMAGE_BASE64, stripJpegMetadata } from "../jpeg";
import type { Portrait } from "../state";

export const MAX_FILE_BYTES = 15 * 1024 * 1024;
export const MAX_FILE_PIXELS = 32_000_000;
export const ASSETS = "/festival/kitbitz";
export const STICKERS = ["gift", "candycane", "ornament_gold", "mask", "mug", "tree"] as const;
export const COLORS = ["#473b45", "#e94d66", "#f6bf55", "#65a8a0", "#fff3d4"] as const;
export const BACKDROP = "#f7e5cb";

export function portraitSrc(portrait: Portrait): string {
  return portrait.kind === "jpeg" ? `data:image/jpeg;base64,${portrait.data}` : `${ASSETS}/avatar-${portrait.avatar}.webp`;
}

type Size = { width: number; height: number };
function jpegSize(a: Uint8Array): Size | null {
  let i = 2;
  while (i + 9 < a.length) {
    if (a[i++] !== 0xff) return null;
    while (a[i] === 0xff) i++;
    const marker = a[i++];
    const length = (a[i] ?? 0) * 256 + (a[i + 1] ?? 0);
    if (length < 2) return null;
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2 || marker === 0xc3 || marker === 0xc5 || marker === 0xc6 || marker === 0xc7 || marker === 0xc9 || marker === 0xca || marker === 0xcb || marker === 0xcd || marker === 0xce || marker === 0xcf) {
      return { width: (a[i + 5] ?? 0) * 256 + (a[i + 6] ?? 0), height: (a[i + 3] ?? 0) * 256 + (a[i + 4] ?? 0) };
    }
    if (marker === 0xda || marker === 0xd9) return null;
    i += length;
  }
  return null;
}
function webpSize(a: Uint8Array): Size | null {
  const kind = String.fromCharCode(...a.slice(12, 16));
  if (kind === "VP8X" && a.length >= 30) return { width: 1 + (a[24] ?? 0) + (a[25] ?? 0) * 256 + (a[26] ?? 0) * 65536, height: 1 + (a[27] ?? 0) + (a[28] ?? 0) * 256 + (a[29] ?? 0) * 65536 };
  if (kind === "VP8 " && a[23] === 0x9d && a[24] === 1 && a[25] === 0x2a) return { width: ((a[26] ?? 0) + (a[27] ?? 0) * 256) & 0x3fff, height: ((a[28] ?? 0) + (a[29] ?? 0) * 256) & 0x3fff };
  if (kind === "VP8L" && a[20] === 0x2f) return { width: 1 + (a[21] ?? 0) + (((a[22] ?? 0) & 0x3f) << 8), height: 1 + ((a[22] ?? 0) >> 6) + ((a[23] ?? 0) << 2) + (((a[24] ?? 0) & 0xf) << 10) };
  return null;
}

/** Inspect container bytes and dimensions before browser image decode, not the user extension/MIME. */
export function photoSize(a: Uint8Array): Size | null {
  if (a.length < 24) return null;
  if (a[0] === 0xff && a[1] === 0xd8) return jpegSize(a);
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => a[i] === v) && String.fromCharCode(...a.slice(12, 16)) === "IHDR") {
    const view = new DataView(a.buffer, a.byteOffset, a.byteLength);
    return { width: view.getUint32(16), height: view.getUint32(20) };
  }
  if (String.fromCharCode(...a.slice(0, 4)) === "RIFF" && String.fromCharCode(...a.slice(8, 12)) === "WEBP") return webpSize(a);
  return null;
}
export function allowedPhoto(size: Size | null): boolean {
  return !!size && size.width > 0 && size.height > 0 && size.width <= 8_000 && size.height <= 8_000 && size.width * size.height <= MAX_FILE_PIXELS;
}

export function loadLocalImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("image decode"));
    image.src = url;
  });
}
export function drawBase(context: CanvasRenderingContext2D, image: CanvasImageSource, width: number, height: number, contain: boolean): void {
  const ratio = (contain ? Math.min(CANVAS_SIZE / width, CANVAS_SIZE / height) * 0.86 : Math.max(CANVAS_SIZE / width, CANVAS_SIZE / height));
  context.fillStyle = BACKDROP;
  context.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  context.drawImage(image, (CANVAS_SIZE - width * ratio) / 2, (CANVAS_SIZE - height * ratio) / 2, width * ratio, height * ratio);
}
export interface Point { x: number; y: number }
export function pointAt(rect: Pick<DOMRect, "left" | "top" | "width" | "height">, x: number, y: number): Point {
  return { x: Math.max(0, Math.min(CANVAS_SIZE - 1, (x - rect.left) * CANVAS_SIZE / Math.max(1, rect.width))), y: Math.max(0, Math.min(CANVAS_SIZE - 1, (y - rect.top) * CANVAS_SIZE / Math.max(1, rect.height))) };
}
export function distance(a: Point, b: Point) { return Math.hypot(a.x - b.x, a.y - b.y); }
export function middle(a: Point, b: Point): Point { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
function clamp(x: number, lo: number, hi: number) { return Math.max(lo, Math.min(hi, x)); }

/** Local inverse-warp brush. Work is bounded to a tiny affected region, with a smooth radial
 * falloff and bilinear sampling to avoid blocky tears. No React/server updates per finger move. */
export function warpPixels(source: Uint8ClampedArray, width: number, height: number, from: Point, to: Point, radius = 37): Uint8ClampedArray {
  const out = new Uint8ClampedArray(source);
  const dx = clamp(to.x - from.x, -32, 32), dy = clamp(to.y - from.y, -32, 32);
  if (!dx && !dy) return out;
  const xStart = Math.max(0, Math.floor(to.x - radius)), xEnd = Math.min(width - 1, Math.ceil(to.x + radius));
  const yStart = Math.max(0, Math.floor(to.y - radius)), yEnd = Math.min(height - 1, Math.ceil(to.y + radius));
  for (let y = yStart; y <= yEnd; y += 1) {
    for (let x = xStart; x <= xEnd; x += 1) {
      const d = Math.hypot(x - to.x, y - to.y) / radius;
      if (d >= 1) continue;
      const falloff = (1 - d * d) ** 2;
      const sx = clamp(x - dx * falloff, 0, width - 1), sy = clamp(y - dy * falloff, 0, height - 1);
      const xi = Math.floor(sx), yi = Math.floor(sy), rx = sx - xi, ry = sy - yi;
      const b = Math.min(xi + 1, width - 1), v = Math.min(yi + 1, height - 1);
      for (let c = 0; c < 4; c += 1) {
        const at = (col: number, row: number) => source[(row * width + col) * 4 + c] ?? 0;
        out[(y * width + x) * 4 + c] = (at(xi, yi) * (1 - rx) + at(b, yi) * rx) * (1 - ry) + (at(xi, v) * (1 - rx) + at(b, v) * rx) * ry;
      }
    }
  }
  return out;
}

/** Flatten at small sizes, trying higher resolution/quality first. Canvas export does not copy
 * source EXIF; strip any browser-created APP metadata as well and bound the encoded payload. */
export function flatten(canvas: HTMLCanvasElement): string | null {
  try {
    const output = document.createElement("canvas");
    for (const size of [256, 224, 192, 160, 128]) {
      output.width = size; output.height = size;
      const context = output.getContext("2d");
      if (!context) return null;
      context.drawImage(canvas, 0, 0, size, size);
      for (const quality of [0.82, 0.66, 0.51, 0.37]) {
        const raw = output.toDataURL("image/jpeg", quality).split(",")[1];
        if (!raw) continue;
        const image = stripJpegMetadata(raw);
        if (image && image.length <= MAX_IMAGE_BASE64) return image;
      }
    }
  } catch { /* a failed canvas export never uploads a raw file */ }
  return null;
}

export function transformSnapshot(context: CanvasRenderingContext2D, snapshot: ImageData, scale: number, from: Point, to: Point): void {
  const source = document.createElement("canvas");
  source.width = CANVAS_SIZE; source.height = CANVAS_SIZE;
  const ctx = source.getContext("2d");
  if (!ctx) return;
  ctx.putImageData(snapshot, 0, 0);
  const ratio = clamp(scale, 0.6, 2.4);
  context.fillStyle = BACKDROP;
  context.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  context.drawImage(source, to.x - from.x * ratio, to.y - from.y * ratio, CANVAS_SIZE * ratio, CANVAS_SIZE * ratio);
}
