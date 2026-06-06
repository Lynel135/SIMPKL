/**
 * Face Detection Utility — TensorFlow.js + BlazeFace
 * 
 * Fix:
 * - Descriptor dimension konsisten: 16×8×3 = 384 (sebelumnya salah reshape ke 128)
 * - Normalisasi descriptor agar jarak Euclidean lebih stabil antar perangkat
 * - Low-light enhancement yang lebih aman (tidak overflow pixel)
 * - Kompatibel semua browser modern (Chrome, Safari, Firefox, mobile)
 */

let model: any = null;
let isLoadingModel = false;

// ─── Model Loading ──────────────────────────────────────────────────────────

export async function loadFaceModel(): Promise<void> {
  if (model) return;

  if (isLoadingModel) {
    await new Promise<void>((resolve) => {
      const check = setInterval(() => {
        if (!isLoadingModel) { clearInterval(check); resolve(); }
      }, 150);
    });
    return;
  }

  isLoadingModel = true;
  try {
    // Import TF.js — pakai backend WebGL kalau tersedia, fallback ke CPU
    const tf = await import('@tensorflow/tfjs');
    await tf.setBackend('webgl').catch(async () => {
      await tf.setBackend('cpu');
    });
    await tf.ready();

    const blazeface = await import('@tensorflow-models/blazeface');
    model = await blazeface.load();
    console.log('[FaceDetection] BlazeFace ready. Backend:', tf.getBackend());
  } catch (err) {
    isLoadingModel = false;
    throw new Error('Gagal memuat model deteksi wajah: ' + (err as Error).message);
  } finally {
    isLoadingModel = false;
  }
}

// ─── Types ──────────────────────────────────────────────────────────────────

export interface FaceDetectionResult {
  detected: boolean;
  confidence: number;
}

// Ukuran crop wajah yang dipakai untuk descriptor
const FACE_CROP_SIZE = 64; // 64×64 px
// 64 × 64 × 3 channels = 12288 → terlalu besar, kita pakai grayscale + downscale
// Descriptor final: 32×32×1 = 1024 float32
const DESC_SIZE = 32;
export const DESCRIPTOR_LENGTH = DESC_SIZE * DESC_SIZE; // 1024

// ─── Detect Face ─────────────────────────────────────────────────────────────

export async function detectFace(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement
): Promise<FaceDetectionResult> {
  if (!model) throw new Error('Model belum dimuat.');

  const predictions = await model.estimateFaces(source, false);
  if (!predictions?.length) return { detected: false, confidence: 0 };

  const best = predictions.reduce((a: any, b: any) =>
    (b.probability?.[0] ?? 0) > (a.probability?.[0] ?? 0) ? b : a
  );

  return {
    detected: true,
    confidence: best.probability?.[0] ?? 1,
  };
}

// ─── Extract Descriptor ───────────────────────────────────────────────────────

/**
 * Ekstrak descriptor wajah — DESCRIPTOR_LENGTH float32 (1024 angka)
 * Ukuran ini konsisten di semua perangkat.
 */
export async function extractFaceDescriptor(
  source: HTMLCanvasElement | HTMLImageElement | HTMLVideoElement
): Promise<Float32Array | null> {
  if (!model) throw new Error('Model belum dimuat.');

  const tf = await import('@tensorflow/tfjs');

  const predictions = await model.estimateFaces(source, false);
  if (!predictions?.length) return null;

  const face = predictions[0];
  const [x1, y1] = face.topLeft  as [number, number];
  const [x2, y2] = face.bottomRight as [number, number];

  const fw = x2 - x1;
  const fh = y2 - y1;

  // Validasi: pastikan bounding box masuk akal
  if (fw < 10 || fh < 10) return null;

  // Crop wajah ke canvas sementara dengan sedikit padding
  const pad = Math.min(fw, fh) * 0.1;
  const cropCanvas = document.createElement('canvas');
  cropCanvas.width  = FACE_CROP_SIZE;
  cropCanvas.height = FACE_CROP_SIZE;
  const ctx = cropCanvas.getContext('2d')!;

  let srcW = 0;
  let srcH = 0;
  if (source instanceof HTMLCanvasElement) {
    srcW = source.width;
    srcH = source.height;
  } else if (source instanceof HTMLImageElement) {
    srcW = source.naturalWidth;
    srcH = source.naturalHeight;
  } else if (source instanceof HTMLVideoElement) {
    srcW = source.videoWidth;
    srcH = source.videoHeight;
  }

  ctx.drawImage(
    source,
    Math.max(0, x1 - pad),              // sx
    Math.max(0, y1 - pad),              // sy
    Math.min(srcW - Math.max(0, x1 - pad), fw + pad * 2),  // sw
    Math.min(srcH - Math.max(0, y1 - pad), fh + pad * 2),  // sh
    0, 0, FACE_CROP_SIZE, FACE_CROP_SIZE // dx,dy,dw,dh
  );

  // Konversi ke tensor: RGB → grayscale → resize ke DESC_SIZE×DESC_SIZE
  const descriptor = tf.tidy(() => {
    // [H, W, 3] float32
    const rgb = tf.browser.fromPixels(cropCanvas).toFloat().div(tf.scalar(255));

    // Grayscale: 0.299R + 0.587G + 0.114B  →  [H, W, 1]
    const r = rgb.slice([0, 0, 0], [-1, -1, 1]);
    const g = rgb.slice([0, 0, 1], [-1, -1, 1]);
    const b = rgb.slice([0, 0, 2], [-1, -1, 1]);
    const gray = r.mul(0.299).add(g.mul(0.587)).add(b.mul(0.114)); // [H, W, 1]

    // Resize ke DESC_SIZE×DESC_SIZE
    const resized = tf.image.resizeBilinear(gray as any, [DESC_SIZE, DESC_SIZE]); // [32,32,1]

    // L2-normalize agar jarak antar perangkat konsisten
    const flat = resized.reshape([DESCRIPTOR_LENGTH]);
    const norm = tf.norm(flat);
    return flat.div(norm.add(tf.scalar(1e-8)));
  });

  const data = await descriptor.data() as Float32Array;
  descriptor.dispose();

  return data;
}

// ─── Compare Descriptors ──────────────────────────────────────────────────────

export const FACE_MATCH_THRESHOLD = 0.55;

/**
 * Jarak Euclidean antara dua descriptor.
 * Dengan L2-normalized descriptor, threshold yang baik: < FACE_MATCH_THRESHOLD = cocok.
 */
export function compareFaceDescriptors(
  current: Float32Array,
  saved: Float32Array | number[] | number[][]
): { distance: number; matchedIndex: number } {
  if (!saved) return { distance: Infinity, matchedIndex: -1 };

  const calculateDistance = (a: Float32Array | number[], b: Float32Array | number[]): number => {
    if (a.length !== b.length) return Infinity;
    let sum = 0;
    for (let i = 0; i < a.length; i++) {
      const d = a[i] - b[i];
      sum += d * d;
    }
    return Math.sqrt(sum);
  };

  // Jika input saved adalah array 2 dimensi (multi-template)
  if (Array.isArray(saved) && saved.length > 0 && Array.isArray(saved[0])) {
    const templates = saved as number[][];
    let minDistance = Infinity;
    let matchedIndex = -1;

    for (let i = 0; i < templates.length; i++) {
      const dist = calculateDistance(current, templates[i]);
      if (dist < minDistance) {
        minDistance = dist;
        matchedIndex = i;
      }
    }
    return { distance: minDistance, matchedIndex };
  }

  // Jika input saved adalah array 1 dimensi (single template)
  const flatSaved = saved instanceof Float32Array ? saved : new Float32Array(saved as number[]);
  const dist = calculateDistance(current, flatSaved);
  return { distance: dist, matchedIndex: 0 };
}

// ─── Low-Light Enhancement ────────────────────────────────────────────────────

/**
 * Tingkatkan brightness/contrast gambar yang gelap.
 * Mengembalikan canvas baru jika enhancement diperlukan, 
 * atau source asli jika sudah cukup terang.
 */
export function enhanceLowLightFrame(
  source: HTMLCanvasElement
): HTMLCanvasElement {
  const ctx = source.getContext('2d');
  if (!ctx) return source;

  const imageData = ctx.getImageData(0, 0, source.width, source.height);
  const data = imageData.data;

  // Hitung rata-rata brightness (sampling tiap 8 pixel untuk kecepatan)
  let total = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4 * 8) {
    total += (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
    count++;
  }
  const avgLuma = total / count;

  // Jika sudah cukup terang, tidak perlu enhancement
  if (avgLuma >= 90) return source;

  const out = document.createElement('canvas');
  out.width  = source.width;
  out.height = source.height;
  const outCtx = out.getContext('2d')!;
  outCtx.drawImage(source, 0, 0);

  const outData = outCtx.getImageData(0, 0, out.width, out.height);
  const d = outData.data;

  // Target brightness ~120, hitung faktor boost
  const boost  = Math.min(2.2, 120 / Math.max(avgLuma, 5));
  const contrast = 1.2;

  for (let i = 0; i < d.length; i += 4) {
    d[i]     = Math.min(255, Math.max(0, ((d[i]     - 128) * contrast + 128) * boost));
    d[i + 1] = Math.min(255, Math.max(0, ((d[i + 1] - 128) * contrast + 128) * boost));
    d[i + 2] = Math.min(255, Math.max(0, ((d[i + 2] - 128) * contrast + 128) * boost));
  }

  outCtx.putImageData(outData, 0, 0);
  return out;
}
