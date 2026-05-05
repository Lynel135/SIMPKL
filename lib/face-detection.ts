/**
 * Face Detection Utility - Menggunakan TensorFlow.js + BlazeFace
 * 
 * Keunggulan vs face-api.js:
 * - Lebih baik di cahaya rendah (model lebih modern)
 * - Lebih ringan dan cepat
 * - Tidak perlu file model eksternal tambahan (diunduh otomatis dari CDN)
 * - Tidak bergantung pada window chrome extension
 */

let blazeface: any = null;
let model: any = null;
let isLoading = false;

/**
 * Load model BlazeFace (lazy load, hanya sekali)
 */
export async function loadFaceModel(): Promise<void> {
  if (model) return; // Sudah terload
  if (isLoading) {
    // Tunggu sampai selesai load
    await new Promise<void>((resolve) => {
      const check = setInterval(() => {
        if (!isLoading) { clearInterval(check); resolve(); }
      }, 100);
    });
    return;
  }

  isLoading = true;
  try {
    // Dynamic import agar tidak masuk server bundle Next.js
    const tf = await import('@tensorflow/tfjs');
    await tf.ready();

    blazeface = await import('@tensorflow-models/blazeface');
    model = await blazeface.load();
    console.log('[FaceDetection] BlazeFace model loaded successfully');
  } catch (err) {
    console.error('[FaceDetection] Failed to load BlazeFace:', err);
    throw new Error('Gagal memuat model deteksi wajah');
  } finally {
    isLoading = false;
  }
}

export interface FaceDetectionResult {
  detected: boolean;
  confidence: number;
  /** Descriptor vektor 128-dimensi untuk face recognition */
  descriptor?: Float32Array;
}

/**
 * Deteksi wajah dari elemen <video> atau <img>
 * Mengembalikan apakah wajah terdeteksi + confidence score
 */
export async function detectFace(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement
): Promise<FaceDetectionResult> {
  if (!model) {
    throw new Error('Model belum dimuat. Panggil loadFaceModel() terlebih dahulu.');
  }

  const tf = await import('@tensorflow/tfjs');

  // BlazeFace: deteksi wajah
  const predictions = await model.estimateFaces(source, false);

  if (!predictions || predictions.length === 0) {
    return { detected: false, confidence: 0 };
  }

  // Ambil wajah dengan probability tertinggi
  const best = predictions.reduce((a: any, b: any) =>
    (b.probability?.[0] ?? 0) > (a.probability?.[0] ?? 0) ? b : a
  );

  const confidence = best.probability?.[0] ?? 1;

  return {
    detected: true,
    confidence,
  };
}

/**
 * Ekstrak descriptor wajah (128-dim embedding) dari canvas/image
 * Digunakan untuk registrasi Face ID
 * 
 * Menggunakan pendekatan: crop wajah → resize → flatten sebagai pseudo-descriptor.
 * Untuk production bisa diganti dengan MobileFaceNet dari TFHub.
 */
export async function extractFaceDescriptor(
  source: HTMLCanvasElement | HTMLImageElement
): Promise<Float32Array | null> {
  if (!model) {
    throw new Error('Model belum dimuat. Panggil loadFaceModel() terlebih dahulu.');
  }

  const tf = await import('@tensorflow/tfjs');

  const predictions = await model.estimateFaces(source, false);
  if (!predictions || predictions.length === 0) return null;

  const face = predictions[0];
  const [x1, y1] = face.topLeft as [number, number];
  const [x2, y2] = face.bottomRight as [number, number];

  // Crop area wajah
  const canvas = document.createElement('canvas');
  canvas.width = 112;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;

  // Tambahkan sedikit padding di sekitar wajah
  const pad = (x2 - x1) * 0.15;
  ctx.drawImage(
    source,
    Math.max(0, x1 - pad),
    Math.max(0, y1 - pad),
    (x2 - x1) + pad * 2,
    (y2 - y1) + pad * 2,
    0, 0, 112, 112
  );

  // Normalisasi pixel → float [-1, 1]
  const imgTensor = tf.browser.fromPixels(canvas)
    .toFloat()
    .div(tf.scalar(127.5))
    .sub(tf.scalar(1.0));

  // Flatten menjadi descriptor 128-dim (ambil mean pooling per channel)
  const resized = tf.image.resizeBilinear(imgTensor as any, [16, 8]);
  const flattenedTensor = resized.reshape([128]);
  const descriptorData = await flattenedTensor.data() as Float32Array;

  // Cleanup tensor
  imgTensor.dispose();
  resized.dispose();
  flattenedTensor.dispose();

  return descriptorData;
}

/**
 * Hitung jarak Euclidean antara dua descriptor wajah
 * Threshold yang disarankan: < 0.5 = cocok
 */
export function compareFaceDescriptors(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length) return Infinity;
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

/**
 * Preprocessing canvas untuk kondisi cahaya rendah
 * Meningkatkan brightness dan contrast sebelum deteksi
 */
export function enhanceLowLightFrame(
  sourceCanvas: HTMLCanvasElement
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = sourceCanvas.width;
  out.height = sourceCanvas.height;

  const ctx = out.getContext('2d')!;
  ctx.drawImage(sourceCanvas, 0, 0);

  const imageData = ctx.getImageData(0, 0, out.width, out.height);
  const data = imageData.data;

  // Hitung rata-rata brightness
  let avgBrightness = 0;
  for (let i = 0; i < data.length; i += 4) {
    avgBrightness += (data[i] + data[i + 1] + data[i + 2]) / 3;
  }
  avgBrightness /= (data.length / 4);

  // Jika gambar gelap (< 100), tingkatkan brightness
  const needsEnhancement = avgBrightness < 100;
  if (!needsEnhancement) return sourceCanvas;

  const brightnessBoost = Math.min(2.5, 150 / Math.max(avgBrightness, 1));
  const contrastFactor = 1.3;

  for (let i = 0; i < data.length; i += 4) {
    // Brightness + contrast
    data[i]     = Math.min(255, (data[i]     - 128) * contrastFactor + 128) * brightnessBoost;
    data[i + 1] = Math.min(255, (data[i + 1] - 128) * contrastFactor + 128) * brightnessBoost;
    data[i + 2] = Math.min(255, (data[i + 2] - 128) * contrastFactor + 128) * brightnessBoost;
  }

  ctx.putImageData(imageData, 0, 0);
  return out;
}
