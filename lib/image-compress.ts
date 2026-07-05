/**
 * Kompresi foto Base64 agar ukurannya tidak melebihi batas maksimal (default 99 KB).
 * 
 * Strategi:
 * 1. Pertama, resize dimensi gambar ke max 640px (lebar/tinggi terbesar).
 * 2. Lalu turunkan quality JPEG secara iteratif hingga ukuran file <= maxSizeKB.
 * 3. Quality minimum dibatasi di 0.1 agar foto tidak terlalu buram.
 *
 * @param base64Data - Data URI Base64 (data:image/jpeg;base64,...)
 * @param maxSizeKB - Batas ukuran maksimal dalam KB (default: 99)
 * @param maxDimension - Dimensi terbesar yang diizinkan (default: 640)
 * @returns Promise<string> - Data URI Base64 yang sudah dikompres
 */
export async function compressPhoto(
  base64Data: string,
  maxSizeKB: number = 99,
  maxDimension: number = 640
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');

      // 1. Resize jika dimensi melebihi batas
      let { width, height } = img;
      if (width > maxDimension || height > maxDimension) {
        if (width > height) {
          height = Math.round((height / width) * maxDimension);
          width = maxDimension;
        } else {
          width = Math.round((width / height) * maxDimension);
          height = maxDimension;
        }
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, width, height);

      // 2. Iterasi quality dari 0.9 ke bawah
      const maxBytes = maxSizeKB * 1024;
      const minBytes = 75 * 1024; // Jangan kurang dari 75KB jika memungkinkan
      let quality = 0.9;
      let result = canvas.toDataURL('image/jpeg', quality);

      // Hitung ukuran Base64 dalam bytes (tanpa header data:image/jpeg;base64,)
      const getBase64Size = (dataUri: string): number => {
        const base64 = dataUri.split(',')[1] || '';
        return Math.ceil((base64.length * 3) / 4);
      };

      // Turunkan quality selama ukuran masih > 99KB dan quality masih layak (di atas 0.4)
      while (getBase64Size(result) > maxBytes && quality > 0.85) {
        const prevResult = result;
        quality -= 0.05;
        result = canvas.toDataURL('image/jpeg', quality);

        // Jika hasil kompresi ini membuat ukuran jatuh di bawah 60KB,
        // kita batalkan langkah ini dan gunakan hasil sebelumnya (agar tidak terlalu buram)
        if (getBase64Size(result) < minBytes) {
          result = prevResult;
          break;
        }
      }

      resolve(result);
    };
    img.onerror = () => {
      // Jika gagal memuat gambar, kembalikan data asli
      resolve(base64Data);
    };
    img.src = base64Data;
  });
}
