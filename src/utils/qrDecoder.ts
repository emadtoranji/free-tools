import jsQR from 'jsqr';
import { fitInside } from './qrCodeGenerator.ts';

const DECODE_EDGES = [1600, 1000] as const;

export function decodeQrPixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): string | null {
  if (width < 21 || height < 21 || data.length < width * height * 4) {
    return null;
  }
  try {
    const result = jsQR(data, width, height, { inversionAttempts: 'attemptBoth' });
    const text = result?.data?.trim();
    return text ? text : null;
  } catch {
    return null;
  }
}

function readImageData(
  source: CanvasImageSource,
  width: number,
  height: number,
): ImageData {
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('Canvas is not available');
    }
    ctx.drawImage(source, 0, 0, width, height);
    return ctx.getImageData(0, 0, width, height);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Canvas is not available');
  }
  ctx.drawImage(source, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height);
}

function decodeSizes(
  width: number,
  height: number,
): Array<{ width: number; height: number }> {
  const longest = Math.max(width, height);
  const edges = [longest, ...DECODE_EDGES.filter((edge) => edge < longest)];
  const seen = new Set<string>();
  const sizes: Array<{ width: number; height: number }> = [];
  for (const edge of edges) {
    const fitted = fitInside(width, height, edge);
    const key = `${fitted.width}x${fitted.height}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    sizes.push(fitted);
  }
  return sizes;
}

export async function decodeQrImageSource(
  source: CanvasImageSource,
  width: number,
  height: number,
): Promise<string | null> {
  for (const size of decodeSizes(width, height)) {
    const image = readImageData(source, size.width, size.height);
    const text = decodeQrPixels(image.data, image.width, image.height);
    if (text) {
      return text;
    }
  }
  return null;
}

export async function decodeQrFile(file: Blob): Promise<string | null> {
  const bitmap = await createImageBitmap(file);
  try {
    return await decodeQrImageSource(bitmap, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}
