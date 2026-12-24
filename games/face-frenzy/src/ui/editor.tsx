import { useEffect, useRef, useState, type PointerEvent } from "react";
import { format, useLocale } from "@opg/i18n";
import { Button } from "@opg/ui";
import type { Portrait } from "../state";
import { CANVAS_SIZE, IMAGE_CHUNK } from "../jpeg";
import { allowedPhoto, ASSETS, BACKDROP, COLORS, distance, drawBase, flatten, loadLocalImage, MAX_FILE_BYTES, middle, photoSize, pointAt, portraitSrc, STICKERS, transformSnapshot, warpPixels, type Point } from "./editor-model";
import type { FaceAction, FacePlayerView } from "../state";

type Own = NonNullable<FacePlayerView["own"]>;
type Mode = "warp" | "paint" | "sticker";
interface Transfer { id: string; data: string }
interface Pinch { image: ImageData; from: Point; distance: number }

function context(canvas: HTMLCanvasElement | null) { return canvas?.getContext("2d", { willReadFrequently: true }) ?? null; }
function idForUpload(): string {
  const values = new Uint32Array(2);
  globalThis.crypto.getRandomValues(values);
  return Array.from(values, (v) => v.toString(16).padStart(8, "0")).join("");
}
function snapshot(ctx: CanvasRenderingContext2D) { return ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE); }
function initialPortrait(own: Own): Portrait { return own.portrait ?? { kind: "avatar", avatar: own.avatar }; }
function useUpload(own: Own, send: (action: FaceAction) => void) {
  const [transfer, setTransfer] = useState<Transfer | null>(null);
  const [stalled, setStalled] = useState(false);
  const sendRef = useRef(send); sendRef.current = send;
  const received = own.upload?.id === transfer?.id ? own.upload?.received ?? 0 : 0;
  useEffect(() => {
    if (!transfer || own.done || received >= transfer.data.length) return undefined;
    setStalled(false);
    const action: FaceAction = { type: "chunk", turn: own.turn, consent: true, uploadId: transfer.id, offset: received, total: transfer.data.length, data: transfer.data.slice(received, received + IMAGE_CHUNK) };
    sendRef.current(action);
    const retry = window.setInterval(() => sendRef.current(action), 850);
    const warning = window.setTimeout(() => setStalled(true), 6_000);
    return () => { window.clearInterval(retry); window.clearTimeout(warning); };
  }, [transfer, own.turn, own.done, received]);
  return { transfer, received, stalled, submit: (data: string) => setTransfer({ id: idForUpload(), data }), cancel: () => { setTransfer(null); setStalled(false); } };
}

function stopStream(stream: MediaStream | null) { stream?.getTracks().forEach((track) => track.stop()); }

export function PortraitEditor({ own, send }: { own: Own; send: (action: FaceAction) => void }) {
  const { t } = useLocale();
  const c = t.faceFrenzy;
  const canvas = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mounted = useRef(true);
  const request = useRef(0);
  const origin = useRef<ImageData | null>(null);
  const history = useRef<ImageData[]>([]);
  const points = useRef(new Map<number, Point>());
  const pinch = useRef<Pinch | null>(null);
  const wasPinched = useRef(false);
  const stickerAssets = useRef(new Map<string, HTMLImageElement>());
  const [numberOfUndo, setNumberOfUndo] = useState(0);
  const [mode, setMode] = useState<Mode>("warp");
  const [ink, setInk] = useState<string>(COLORS[0]);
  const [sticker, setSticker] = useState<(typeof STICKERS)[number]>(STICKERS[0]);
  const [personal, setPersonal] = useState(own.portrait?.kind === "jpeg");
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<"ready" | "loading" | "photo-error" | "export-error" | "camera-error">("loading");
  const [cameraOpen, setCameraOpen] = useState(false);
  const upload = useUpload(own, send);
  const initial = useRef(initialPortrait(own));

  function remember(ctx: CanvasRenderingContext2D) {
    history.current = [...history.current.slice(-7), snapshot(ctx)];
    setNumberOfUndo(history.current.length);
  }
  function fresh(ctx: CanvasRenderingContext2D) {
    origin.current = snapshot(ctx);
    history.current = [];
    setNumberOfUndo(0);
  }
  function replace(image: CanvasImageSource, width: number, height: number, privatePhoto: boolean, contain: boolean) {
    const ctx = context(canvas.current);
    if (!ctx || !width || !height) { setStatus("photo-error"); return; }
    drawBase(ctx, image, width, height, contain);
    fresh(ctx); setPersonal(privatePhoto); setConsent(false); setStatus("ready");
  }
  async function loadPortrait(portrait: Portrait) {
    const ticket = ++request.current;
    setStatus("loading");
    try {
      const image = await loadLocalImage(portraitSrc(portrait));
      if (mounted.current && ticket === request.current) replace(image, image.naturalWidth, image.naturalHeight, portrait.kind === "jpeg", portrait.kind === "avatar");
    } catch { if (mounted.current && ticket === request.current) setStatus("photo-error"); }
  }
  useEffect(() => {
    mounted.current = true;
    void loadPortrait(initial.current);
    for (const prop of STICKERS) void loadLocalImage(`${ASSETS}/${prop}.webp`).then((image) => stickerAssets.current.set(prop, image)).catch(() => undefined);
    return () => { mounted.current = false; request.current += 1; stopStream(streamRef.current); streamRef.current = null; };
  }, []);
  useEffect(() => { if (own.done) { stopStream(streamRef.current); streamRef.current = null; } }, [own.done]);
  useEffect(() => {
    if (cameraOpen && video.current && streamRef.current) video.current.srcObject = streamRef.current;
  }, [cameraOpen]);

  async function choosePhoto(chosen?: File) {
    if (!chosen) return;
    const ticket = ++request.current;
    setStatus("loading");
    let url = "";
    try {
      if (chosen.size === 0 || chosen.size > MAX_FILE_BYTES) throw new Error("size");
      // A file can contain a huge EXIF header; reading only a bounded prefix avoids stalls.
      if (!allowedPhoto(photoSize(new Uint8Array(await chosen.slice(0, 512 * 1024).arrayBuffer())))) throw new Error("photo format/dimensions");
      url = URL.createObjectURL(chosen);
      const image = await loadLocalImage(url);
      if (mounted.current && ticket === request.current) replace(image, image.naturalWidth, image.naturalHeight, true, false);
    } catch { if (mounted.current && ticket === request.current) setStatus("photo-error"); }
    finally { if (url) URL.revokeObjectURL(url); }
  }
  async function openCamera() {
    // getUserMedia needs secure context. The native capture input works on ordinary LAN HTTP.
    if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) { camera.current?.click(); return; }
    const ticket = ++request.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 720 } } });
      if (!mounted.current || ticket !== request.current) { stopStream(stream); return; }
      stopStream(streamRef.current); streamRef.current = stream; setCameraOpen(true);
    } catch { if (mounted.current && ticket === request.current) setStatus("camera-error"); }
  }
  function closeCamera() {
    request.current += 1; stopStream(streamRef.current); streamRef.current = null; setCameraOpen(false);
  }
  function takePhoto() {
    const el = video.current;
    if (!el?.videoWidth) return;
    replace(el, el.videoWidth, el.videoHeight, true, false); closeCamera();
  }
  function undo() {
    const old = history.current.pop(); const ctx = context(canvas.current);
    if (old && ctx) ctx.putImageData(old, 0, 0);
    setNumberOfUndo(history.current.length);
  }
  function reset() {
    const ctx = context(canvas.current);
    if (!ctx || !origin.current) return;
    remember(ctx); ctx.putImageData(origin.current, 0, 0);
  }
  function zoom(scale: number) {
    const ctx = context(canvas.current);
    if (!ctx) return;
    remember(ctx); const center = { x: CANVAS_SIZE / 2, y: CANVAS_SIZE / 2 };
    transformSnapshot(ctx, snapshot(ctx), scale, center, center);
  }
  function paint(ctx: CanvasRenderingContext2D, a: Point, b: Point) {
    ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = 6; ctx.lineCap = "round"; ctx.lineJoin = "round";
    if (a.x === b.x && a.y === b.y) { ctx.beginPath(); ctx.arc(a.x, a.y, 3, 0, Math.PI * 2); ctx.fill(); return; }
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  function stick(ctx: CanvasRenderingContext2D, at: Point) {
    const asset = stickerAssets.current.get(sticker);
    if (!asset) return;
    const ratio = 62 / Math.max(asset.naturalWidth, asset.naturalHeight);
    const w = asset.naturalWidth * ratio, h = asset.naturalHeight * ratio;
    ctx.drawImage(asset, at.x - w / 2, at.y - h / 2, w, h);
  }
  function pointerDown(event: PointerEvent<HTMLCanvasElement>) {
    if (upload.transfer || status !== "ready") return;
    const ctx = context(event.currentTarget);
    if (!ctx) return;
    if (points.current.size >= 2) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = pointAt(event.currentTarget.getBoundingClientRect(), event.clientX, event.clientY);
    if (points.current.size === 0) { remember(ctx); wasPinched.current = false; }
    points.current.set(event.pointerId, point);
    if (points.current.size === 2) {
      const [a, b] = Array.from(points.current.values());
      if (a && b) pinch.current = { image: snapshot(ctx), from: middle(a, b), distance: Math.max(12, distance(a, b)) };
      wasPinched.current = true; return;
    }
    if (mode === "paint") paint(ctx, point, point);
    if (mode === "sticker") stick(ctx, point);
  }
  function pointerMove(event: PointerEvent<HTMLCanvasElement>) {
    const old = points.current.get(event.pointerId);
    const ctx = context(event.currentTarget);
    if (!old || !ctx) return;
    const point = pointAt(event.currentTarget.getBoundingClientRect(), event.clientX, event.clientY);
    points.current.set(event.pointerId, point);
    if (points.current.size === 2 && pinch.current) {
      const [a, b] = Array.from(points.current.values());
      if (a && b) transformSnapshot(ctx, pinch.current.image, distance(a, b) / pinch.current.distance, pinch.current.from, middle(a, b));
      return;
    }
    if (wasPinched.current || mode === "sticker") return;
    if (mode === "paint") paint(ctx, old, point);
    else if (distance(old, point) > 0.6) {
      const image = snapshot(ctx);
      image.data.set(warpPixels(image.data, CANVAS_SIZE, CANVAS_SIZE, old, point));
      ctx.putImageData(image, 0, 0);
    }
  }
  function pointerEnd(event: PointerEvent<HTMLCanvasElement>) {
    points.current.delete(event.pointerId);
    pinch.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }
  function submit() {
    if (cameraOpen) closeCamera();
    if (!canvas.current || (personal && !consent)) return;
    const data = flatten(canvas.current);
    if (!data) { setStatus("export-error"); return; }
    upload.submit(data);
  }

  // All copy is read in gallery fixtures even where a native camera or failed export is
  // intentionally not simulated (buttons and actual messages use the same accessible labels).
  const feedback = { "photo-error": c.photoError, "export-error": c.exportError, "camera-error": c.cameraError, loading: c.loading, ready: "" }[status];
  if (own.done) return <div className="face-ready" role="status">✓ {c.submitted}</div>;
  return <section className="face-editor">
    <div className="face-sources">
      <button type="button" className="face-tool" disabled={!!upload.transfer} onClick={() => void openCamera()}>{c.camera}</button>
      <button type="button" className="face-tool" disabled={!!upload.transfer} onClick={() => file.current?.click()}>{c.choosePhoto}</button>
      <button type="button" className="face-tool" disabled={!!upload.transfer} onClick={() => void loadPortrait({ kind: "avatar", avatar: own.avatar })}>{c.avatar}</button>
      <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="face-hidden" aria-label={c.choosePhoto} onChange={(e) => { void choosePhoto(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={camera} type="file" accept="image/*" capture="user" className="face-hidden" aria-label={c.camera} onChange={(e) => { void choosePhoto(e.target.files?.[0]); e.target.value = ""; }} />
    </div>
    {cameraOpen && <div className="face-camera" role="dialog" aria-label={c.camera}><video ref={video} autoPlay playsInline muted /><div className="face-sources"><Button onClick={takePhoto}>{c.takePhoto}</Button><Button onClick={closeCamera} variant="secondary">{c.closeCamera}</Button></div></div>}
    <div className="face-artboard">
      <canvas ref={canvas} width={CANVAS_SIZE} height={CANVAS_SIZE} aria-label={c.editorCanvas} role="img" style={{ background: BACKDROP }} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerEnd} onPointerCancel={pointerEnd} onLostPointerCapture={pointerEnd} />
      {status === "loading" && <div className="face-loading">{c.loading}</div>}
    </div>
    <div className="face-modes">
      {([["warp", c.warp], ["paint", c.paint], ["sticker", c.stickers]] as const).map(([m, label]) => <button key={m} data-face-mode={m} type="button" disabled={!!upload.transfer} className="face-tool" aria-pressed={mode === m} onClick={() => setMode(m)}>{label}</button>)}
    </div>
    {mode === "paint" && <div className="face-swatches">{COLORS.map((color, i) => <button type="button" key={color} aria-pressed={ink === color} aria-label={format(c.color, { number: i + 1 })} className="face-color" style={{ background: color }} onClick={() => setInk(color)} />)}</div>}
    {mode === "sticker" && <div className="face-swatches">{STICKERS.map((item, i) => <button type="button" key={item} className="face-prop" aria-label={format(c.sticker, { number: i + 1 })} aria-pressed={sticker === item} onClick={() => setSticker(item)}><img src={`${ASSETS}/${item}.webp`} alt="" /></button>)}</div>}
    <div className="face-edit-tools">
      <button type="button" disabled={!!upload.transfer} className="face-tool" aria-label={c.zoomIn} onClick={() => zoom(1.15)}>＋</button>
      <button type="button" disabled={!!upload.transfer} className="face-tool" aria-label={c.zoomOut} onClick={() => zoom(0.87)}>−</button>
      <button type="button" disabled={!!upload.transfer || !numberOfUndo} className="face-tool" onClick={undo}>{c.undo}</button>
      <button type="button" disabled={!!upload.transfer || !numberOfUndo} className="face-tool" onClick={reset}>{c.reset}</button>
    </div>
    <p className="face-helper">{mode === "warp" ? c.warpHelp : mode === "paint" ? c.paintHelp : c.stickerHelp}</p>
    {feedback && status !== "loading" && <p className="face-feedback" role="alert">{feedback}</p>}
    <p className="face-privacy">{c.privacy}</p>
    {personal && <label className="face-consent"><input type="checkbox" checked={consent} disabled={!!upload.transfer} onChange={(e) => setConsent(e.target.checked)} />{c.consent}</label>}
    {upload.transfer ? <div className="face-progress-card"><progress max={upload.transfer.data.length} value={upload.received} /><span role="status">{upload.stalled ? c.uploadStalled : c.uploading}</span><Button variant="secondary" onClick={upload.cancel}>{c.cancelUpload}</Button></div> : <Button fullWidth onClick={submit} disabled={status === "loading" || (personal && !consent)}>{c.submit}</Button>}
    <Button fullWidth variant="secondary" onClick={() => { upload.cancel(); send(own.turn === 2 ? { type: "keep", turn: 2 } : { type: "avatar", turn: 1 }); }}>{own.turn === 2 ? c.keep : c.useAvatar}</Button>
  </section>;
}
