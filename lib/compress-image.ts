/**
 * Client-side image compression for low-bandwidth uploads (canvas based, no dependency).
 * Re-encoding also drops EXIF metadata such as GPS location. Never throws: on any problem the original file is returned.
 * Agent D (documents) may use `compressImage` before upload.
 */
export interface CompressOptions { maxDimension?: number; quality?: number; type?: "image/jpeg" | "image/webp" }
export interface CompressResult { file: File; compressed: boolean; originalSize: number; size: number }

/** Scale (w, h) to fit inside `max` on the longer side, never upscaling. Pure, unit-tested. */
export function fitWithin(w: number, h: number, max: number): { width: number; height: number } {
  if (w <= 0 || h <= 0) return { width: 0, height: 0 };
  const scale = Math.min(1, max / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

async function load(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; release: () => void }> {
  if (typeof createImageBitmap === "function") {
    const bmp = await createImageBitmap(file);
    return { source: bmp, width: bmp.width, height: bmp.height, release: () => bmp.close() };
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  await new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = () => reject(new Error("decode")); img.src = url; });
  return { source: img, width: img.naturalWidth, height: img.naturalHeight, release: () => URL.revokeObjectURL(url) };
}

export async function compressImage(file: File, opts: CompressOptions = {}): Promise<CompressResult> {
  const { maxDimension = 1600, quality = 0.8, type = "image/jpeg" } = opts;
  const unchanged: CompressResult = { file, compressed: false, originalSize: file.size, size: file.size };
  if (typeof document === "undefined" || !/^image\/(png|jpe?g|webp)$/i.test(file.type)) return unchanged;
  try {
    const { source, width, height, release } = await load(file);
    const { width: w, height: h } = fitWithin(width, height, maxDimension);
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) { release(); return unchanged; }
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); // flatten transparency for JPEG
    ctx.drawImage(source, 0, 0, w, h);
    release();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
    if (!blob || blob.size >= file.size) return unchanged;
    const ext = type === "image/webp" ? "webp" : "jpg";
    const out = new File([blob], file.name.replace(/\.[^.]+$/, "") + `.${ext}`, { type, lastModified: Date.now() });
    return { file: out, compressed: true, originalSize: file.size, size: out.size };
  } catch {
    return unchanged;
  }
}
