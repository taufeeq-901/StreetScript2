/**
 * Client-side image preparation for "Scan a street sign".
 * Resizes mobile camera photos via HTML5 Canvas to max 1280px edge,
 * JPEG quality 0.82, keeping uploads fast and well under 4 MB.
 */

export interface PreparedImage {
  imageBase64: string;
  mimeType: 'image/jpeg';
  byteLength: number;
  width: number;
  height: number;
  previewUrl: string;
}

const MAX_EDGE_PX = 1280;
const JPEG_QUALITY = 0.82;
const MAX_OUTPUT_BYTES = 4 * 1024 * 1024;

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read that image file.'));
    };
    img.src = objectUrl;
  });
}

export async function prepareSignPhoto(file: File): Promise<PreparedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a JPEG or PNG photo.');
  }

  const img = await loadImageElement(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) {
    throw new Error('Image dimensions could not be read.');
  }

  const scale = Math.min(1, MAX_EDGE_PX / Math.max(srcW, srcH));
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas is unavailable in this browser.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
  const commaIdx = dataUrl.indexOf(',');
  const imageBase64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
  const byteLength = Math.floor((imageBase64.length * 3) / 4);

  if (!imageBase64 || byteLength > MAX_OUTPUT_BYTES) {
    throw new Error('Photo is still too large. Move slightly closer or try another photo.');
  }

  return {
    imageBase64,
    mimeType: 'image/jpeg',
    byteLength,
    width,
    height,
    previewUrl: dataUrl,
  };
}
