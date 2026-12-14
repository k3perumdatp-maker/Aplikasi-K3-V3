const ALLOWED_IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_DATAURL_CHARS = 185000;

/**
 * Compresses an uploaded image File into a JPEG data URL safely under Firestore's 220KB string cap.
 */
export async function compressImageToDataUrl(
  file: File,
  maxDim = 800,
  maxChars = MAX_DATAURL_CHARS
): Promise<string> {
  if (!ALLOWED_IMAGE_MIME.includes(file.type)) {
    throw new Error('Format file harus berupa gambar JPG, PNG, atau WEBP.');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Ukuran file gambar maksimal 12 MB.');
  }

  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('File bukan gambar yang valid.'));
    el.src = rawUrl;
  });

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width > maxDim || height > maxDim) {
    if (width >= height) {
      height = Math.round((height * maxDim) / width);
      width = maxDim;
    } else {
      width = Math.round((width * maxDim) / height);
      height = maxDim;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Kanvas gambar tidak tersedia di browser.');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  for (const quality of [0.72, 0.58, 0.45, 0.35]) {
    const out = canvas.toDataURL('image/jpeg', quality);
    if (out.length <= maxChars) return out;
  }

  // Fallback shrink dimensions by 0.6x if still too large
  const smallCanvas = document.createElement('canvas');
  smallCanvas.width = Math.max(1, Math.round(canvas.width * 0.6));
  smallCanvas.height = Math.max(1, Math.round(canvas.height * 0.6));
  const sCtx = smallCanvas.getContext('2d');
  if (sCtx) {
    sCtx.fillStyle = '#FFFFFF';
    sCtx.fillRect(0, 0, smallCanvas.width, smallCanvas.height);
    sCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
    for (const q of [0.5, 0.35, 0.25]) {
      const out = smallCanvas.toDataURL('image/jpeg', q);
      if (out.length <= maxChars) return out;
    }
  }

  throw new Error('Ukuran gambar terlalu besar setelah dikompresi.');
}
