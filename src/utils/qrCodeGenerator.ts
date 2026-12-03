import { create as createQrSymbol } from 'qrcode';

export const QR_ERROR_LEVELS = ['L', 'M', 'Q', 'H'] as const;

export type QrErrorCorrection = (typeof QR_ERROR_LEVELS)[number];

export interface QrMatrix {
  version: number;
  size: number;
  modules: Uint8Array;
}

export interface QrLayoutInput {
  foreground: string;
  background: string;
  borderColor: string;
  backdropColor: string;
  margin: number;
  borderWidth: number;
  targetSize: number;
  errorCorrection: QrErrorCorrection;
  transparentBackground: boolean;
  logoScale: number;
  logoPadding: number;
  logoRadius: number;
  matrixSize: number;
}

export interface QrLayout {
  foreground: string;
  background: string;
  borderColor: string;
  backdropColor: string;
  margin: number;
  borderWidth: number;
  modulePx: number;
  pixelSize: number;
  errorCorrection: QrErrorCorrection;
  transparentBackground: boolean;
  logoScale: number;
  logoPadding: number;
  logoRadius: number;
  matrixSize: number;
}

export interface LogoGeometry {
  plateX: number;
  plateY: number;
  plateSize: number;
  plateRadius: number;
  imageX: number;
  imageY: number;
  imageSize: number;
  imageRadius: number;
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const SAFE_LOGO_URL = /^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=\s]+$/i;

export function sanitizeHex(value: string, fallback: string): string {
  const trimmed = value.trim();
  if (HEX_COLOR.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  return fallback;
}

export function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function clampFloat(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, value));
}

export function maxLogoFraction(level: QrErrorCorrection): number {
  if (level === 'L') return 0.12;
  if (level === 'M') return 0.16;
  if (level === 'Q') return 0.22;
  return 0.3;
}

export function fitInside(
  width: number,
  height: number,
  maxEdge: number,
): { width: number; height: number } {
  const safeEdge = Math.max(1, Math.round(maxEdge));
  if (width <= 0 || height <= 0) {
    return { width: 1, height: 1 };
  }
  const longest = Math.max(width, height);
  if (longest <= safeEdge) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const scale = safeEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return '0 B';
  }
  if (bytes < 1024) {
    return `${Math.round(bytes)} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isQrCapacityError(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.message.toLowerCase().includes('too big')
  );
}

export function createQrMatrix(
  text: string,
  level: QrErrorCorrection,
): QrMatrix {
  const qr = createQrSymbol(text, { errorCorrectionLevel: level });
  const size = qr.modules.size;
  const modules = new Uint8Array(size * size);
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      modules[row * size + col] = qr.modules.get(row, col) ? 1 : 0;
    }
  }
  return { version: qr.version, size, modules };
}

export function layoutQr(input: QrLayoutInput): QrLayout {
  const errorCorrection = QR_ERROR_LEVELS.includes(input.errorCorrection)
    ? input.errorCorrection
    : 'M';
  const margin = clampInt(input.margin, 0, 10);
  const borderWidth = clampInt(input.borderWidth, 0, 64);
  const targetSize = clampInt(input.targetSize, 128, 2048);
  const matrixSize = Math.max(1, Math.round(input.matrixSize));
  const totalModules = matrixSize + margin * 2;
  const modulePx = Math.max(1, Math.floor(targetSize / totalModules));
  const pixelSize = totalModules * modulePx + borderWidth * 2;
  const logoScale = clampFloat(
    input.logoScale,
    0,
    maxLogoFraction(errorCorrection),
  );

  return {
    foreground: sanitizeHex(input.foreground, '#09090b'),
    background: sanitizeHex(input.background, '#ffffff'),
    borderColor: sanitizeHex(input.borderColor, '#09090b'),
    backdropColor: sanitizeHex(input.backdropColor, '#ffffff'),
    margin,
    borderWidth,
    modulePx,
    pixelSize,
    errorCorrection,
    transparentBackground: input.transparentBackground,
    logoScale,
    logoPadding: clampInt(input.logoPadding, 0, 64),
    logoRadius: clampInt(input.logoRadius, 0, 50),
    matrixSize,
  };
}

export function logoGeometry(layout: QrLayout): LogoGeometry | null {
  if (layout.logoScale <= 0) {
    return null;
  }
  const content = layout.matrixSize * layout.modulePx;
  const origin = layout.borderWidth + layout.margin * layout.modulePx;
  const plateSize = Math.round(content * layout.logoScale);
  if (plateSize < 8) {
    return null;
  }
  const plateX = origin + Math.round((content - plateSize) / 2);
  const plateY = origin + Math.round((content - plateSize) / 2);
  const padding = Math.min(
    layout.logoPadding,
    Math.floor((plateSize - 4) / 2),
  );
  const imageSize = plateSize - padding * 2;
  const radiusRatio = layout.logoRadius / 50;
  return {
    plateX,
    plateY,
    plateSize,
    plateRadius: radiusRatio * (plateSize / 2),
    imageX: plateX + padding,
    imageY: plateY + padding,
    imageSize,
    imageRadius: radiusRatio * (imageSize / 2),
  };
}

function isDark(matrix: QrMatrix, row: number, col: number): boolean {
  return matrix.modules[row * matrix.size + col] === 1;
}

function appendRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, size / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + size, y, x + size, y + size, r);
  ctx.arcTo(x + size, y + size, x, y + size, r);
  ctx.arcTo(x, y + size, x, y, r);
  ctx.arcTo(x, y, x + size, y, r);
  ctx.closePath();
}

export function paintQr(
  ctx: CanvasRenderingContext2D,
  matrix: QrMatrix,
  layout: QrLayout,
  logo: ImageBitmap | null,
): void {
  const size = layout.pixelSize;
  ctx.clearRect(0, 0, size, size);

  if (layout.borderWidth > 0) {
    ctx.fillStyle = layout.borderColor;
    ctx.fillRect(0, 0, size, size);
  }

  const inner = size - layout.borderWidth * 2;
  if (!layout.transparentBackground) {
    ctx.fillStyle = layout.background;
    ctx.fillRect(layout.borderWidth, layout.borderWidth, inner, inner);
  } else if (layout.borderWidth > 0) {
    ctx.clearRect(layout.borderWidth, layout.borderWidth, inner, inner);
  }

  ctx.fillStyle = layout.foreground;
  const origin = layout.borderWidth + layout.margin * layout.modulePx;
  for (let row = 0; row < matrix.size; row += 1) {
    for (let col = 0; col < matrix.size; col += 1) {
      if (!isDark(matrix, row, col)) {
        continue;
      }
      ctx.fillRect(
        origin + col * layout.modulePx,
        origin + row * layout.modulePx,
        layout.modulePx,
        layout.modulePx,
      );
    }
  }

  const plate = logo && logoGeometry(layout);
  if (!logo || !plate) {
    return;
  }

  appendRoundedRect(
    ctx,
    plate.plateX,
    plate.plateY,
    plate.plateSize,
    plate.plateRadius,
  );
  ctx.fillStyle = layout.backdropColor;
  ctx.fill();

  ctx.save();
  appendRoundedRect(
    ctx,
    plate.imageX,
    plate.imageY,
    plate.imageSize,
    plate.imageRadius,
  );
  ctx.clip();
  const scale = Math.max(
    plate.imageSize / logo.width,
    plate.imageSize / logo.height,
  );
  const drawnWidth = logo.width * scale;
  const drawnHeight = logo.height * scale;
  ctx.drawImage(
    logo,
    plate.imageX + (plate.imageSize - drawnWidth) / 2,
    plate.imageY + (plate.imageSize - drawnHeight) / 2,
    drawnWidth,
    drawnHeight,
  );
  ctx.restore();
}

function svgRect(
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  radius = 0,
): string {
  const rx = radius > 0 ? ` rx="${radius.toFixed(2)}" ry="${radius.toFixed(2)}"` : '';
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"${rx}/>`;
}

export function buildQrSvg(
  matrix: QrMatrix,
  layout: QrLayout,
  logoDataUrl: string | null,
): string {
  const size = layout.pixelSize;
  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">`,
  );

  if (layout.borderWidth > 0) {
    parts.push(svgRect(0, 0, size, size, layout.borderColor));
  }

  const inner = size - layout.borderWidth * 2;
  if (!layout.transparentBackground) {
    parts.push(
      svgRect(layout.borderWidth, layout.borderWidth, inner, inner, layout.background),
    );
  }

  const origin = layout.borderWidth + layout.margin * layout.modulePx;
  let path = '';
  const modulePx = layout.modulePx;
  for (let row = 0; row < matrix.size; row += 1) {
    for (let col = 0; col < matrix.size; col += 1) {
      if (!isDark(matrix, row, col)) {
        continue;
      }
      const x = origin + col * modulePx;
      const y = origin + row * modulePx;
      path += `M${x} ${y}h${modulePx}v${modulePx}h-${modulePx}z`;
    }
  }
  parts.push(`<path fill="${layout.foreground}" d="${path}"/>`);

  const plate =
    logoDataUrl && SAFE_LOGO_URL.test(logoDataUrl.trim())
      ? logoGeometry(layout)
      : null;
  if (plate && logoDataUrl) {
    parts.push(
      svgRect(
        plate.plateX,
        plate.plateY,
        plate.plateSize,
        plate.plateSize,
        layout.backdropColor,
        plate.plateRadius,
      ),
    );
    parts.push(
      `<clipPath id="qr-logo-clip">${svgRect(
        plate.imageX,
        plate.imageY,
        plate.imageSize,
        plate.imageSize,
        '#fff',
        plate.imageRadius,
      )}</clipPath>`,
    );
    parts.push(
      `<image href="${logoDataUrl.trim()}" x="${plate.imageX}" y="${plate.imageY}" width="${plate.imageSize}" height="${plate.imageSize}" preserveAspectRatio="xMidYMid slice" clip-path="url(#qr-logo-clip)"/>`,
    );
  }

  parts.push('</svg>');
  return parts.join('');
}

function htmlCanvasBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Canvas export failed'));
        }
      },
      type,
      quality,
    );
  });
}

async function rasterBlob(
  canvas: OffscreenCanvas | HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob> {
  if (typeof OffscreenCanvas !== 'undefined' && canvas instanceof OffscreenCanvas) {
    return canvas.convertToBlob({ type, quality });
  }
  return htmlCanvasBlob(canvas as HTMLCanvasElement, type, quality);
}

export async function compressLogoBitmap(
  bitmap: ImageBitmap,
  maxEdge: number,
  quality: number,
): Promise<{ blob: Blob; width: number; height: number }> {
  const fitted = fitInside(bitmap.width, bitmap.height, clampInt(maxEdge, 32, 512));
  const qualityValue = clampFloat(quality, 0.4, 0.92);
  const canvas: OffscreenCanvas | HTMLCanvasElement =
    typeof OffscreenCanvas !== 'undefined'
      ? new OffscreenCanvas(fitted.width, fitted.height)
      : document.createElement('canvas');
  if (canvas instanceof HTMLCanvasElement) {
    canvas.width = fitted.width;
    canvas.height = fitted.height;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas is not available');
  }
  ctx.clearRect(0, 0, fitted.width, fitted.height);
  ctx.drawImage(bitmap, 0, 0, fitted.width, fitted.height);

  const webp = await rasterBlob(canvas, 'image/webp', qualityValue);
  const jpeg = await rasterBlob(canvas, 'image/jpeg', qualityValue);
  if (jpeg.size > 0 && (webp.size === 0 || jpeg.size < webp.size)) {
    return { blob: jpeg, width: fitted.width, height: fitted.height };
  }
  return { blob: webp, width: fitted.width, height: fitted.height };
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error('Failed to read image'));
    };
    reader.readAsDataURL(blob);
  });
}

export async function canvasExportBlob(
  canvas: HTMLCanvasElement,
  format: 'png' | 'webp',
  quality: number,
): Promise<Blob> {
  const type = format === 'webp' ? 'image/webp' : 'image/png';
  const blob = await htmlCanvasBlob(canvas, type, clampFloat(quality, 0.4, 1));
  if (format === 'webp' && blob.type && blob.type !== 'image/webp') {
    return htmlCanvasBlob(canvas, 'image/png', 1);
  }
  return blob;
}
