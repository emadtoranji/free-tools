import { unzlibSync } from 'fflate';
import { validateMagicBytes } from './magicBytes.ts';
import type { InputFormat } from '../types/converter.ts';

export type ForensicSignalStatus = 'ai' | 'neutral' | 'authentic';
export type ForensicSignalCategory = 'metadata' | 'frequency' | 'noise' | 'color' | 'dimensions';
export type AnalysisVerdict = 'likely-ai' | 'uncertain' | 'likely-real';
export type AnalysisConfidence = 'high' | 'medium' | 'low';

export interface ForensicSignal {
  id: string;
  label: string;
  category: ForensicSignalCategory;
  score: number;
  weight: number;
  status: ForensicSignalStatus;
  detail: string;
}

export interface MetadataTagEntry {
  key: string;
  value: string;
}

export interface ImageMetadataSummary {
  format: InputFormat;
  mimeType: string;
  fileSizeBytes: number;
  width: number;
  height: number;
  hasAiMetadata: boolean;
  hasCameraExif: boolean;
  c2paDetected: boolean;
  detectedGenerator: string | null;
  tags: MetadataTagEntry[];
}

export interface PixelForensicsResult {
  flatNoiseRatio: number;
  highFreqEnergy: number;
  gridPeriodicity: number;
  chromaLumaCorrelation: number;
  saturationRatio: number;
  patchVarianceConsistency: number;
  noiseScore: number;
  gridScore: number;
  colorScore: number;
  varianceScore: number;
}

export interface AiAnalysisResult {
  aiProbability: number;
  humanProbability: number;
  verdict: AnalysisVerdict;
  confidence: AnalysisConfidence;
  signals: ForensicSignal[];
  metadata: ImageMetadataSummary;
  pixelForensics: PixelForensicsResult;
}

interface AiSignaturePattern {
  pattern: RegExp;
  generator: string;
}

const AI_SIGNATURES: readonly AiSignaturePattern[] = [
  { pattern: /trainedalgorithmicmedia/i, generator: 'C2PA AI Content Credential' },
  { pattern: /compositewithtrainedalgorithmicmedia/i, generator: 'C2PA AI Composite Credential' },
  { pattern: /automatic1111/i, generator: 'Stable Diffusion (AUTOMATIC1111)' },
  { pattern: /comfyui/i, generator: 'ComfyUI (Stable Diffusion / Flux)' },
  { pattern: /invokeai/i, generator: 'InvokeAI' },
  { pattern: /novelai/i, generator: 'NovelAI' },
  { pattern: /fooocus/i, generator: 'Fooocus' },
  { pattern: /midjourney/i, generator: 'Midjourney' },
  { pattern: /dall-?e/i, generator: 'DALL-E (OpenAI)' },
  { pattern: /adobe\s+firefly/i, generator: 'Adobe Firefly' },
  { pattern: /stable\s*diffusion/i, generator: 'Stable Diffusion' },
  { pattern: /\bimagen\b/i, generator: 'Google Imagen' },
  { pattern: /\bflux\b(?:\.1|\s+dev|\s+schnell|\s+pro)/i, generator: 'FLUX' },
  { pattern: /ideogram/i, generator: 'Ideogram' },
  { pattern: /recraft/i, generator: 'Recraft' },
  { pattern: /leonardo\.ai/i, generator: 'Leonardo AI' },
  { pattern: /playground\s*v\d/i, generator: 'Playground AI' },
  { pattern: /\bgrok\b.*(?:aurora|image)/i, generator: 'Grok Aurora' },
  { pattern: /made\s+with\s+ai/i, generator: 'AI Generator Tag' },
];

const CAMERA_MARKERS: readonly RegExp[] = [
  /\bCanon\b/,
  /\bNikon\b/i,
  /\bSONY\b/,
  /\bFUJIFILM\b/i,
  /\biPhone\b/,
  /\bApple\b/,
  /\bSamsung\b/i,
  /\bPixel\b/,
  /\bLEICA\b/i,
  /\bOLYMPUS\b/i,
  /\bPanasonic\b/i,
  /\bHASSELBLAD\b/i,
  /ExposureTime/i,
  /FNumber/i,
  /ISOSpeedRatings/i,
  /FocalLength/i,
  /LensModel/i,
];

const AI_NATIVE_RESOLUTIONS = new Set<string>([
  '512x512',
  '768x768',
  '1024x1024',
  '1536x1536',
  '2048x2048',
  '896x1152',
  '1152x896',
  '832x1216',
  '1216x832',
  '1024x1792',
  '1792x1024',
  '1344x768',
  '768x1344',
  '1536x1024',
  '1024x1536',
  '1408x768',
  '768x1408',
]);

const FORBIDDEN_KEYS = new Set<string>(['__proto__', 'constructor', 'prototype']);
const MAX_SCAN_BYTES = 512 * 1024;
const MAX_DECOMPRESSED_CHUNK_BYTES = 256 * 1024;
const MAX_TAG_VALUE_LENGTH = 180;
const MAX_TAGS_COUNT = 16;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const sanitizeText = (raw: string): string => {
  const cleaned = raw.replace(/[\u0000-\u001F\u007F<>]/g, ' ').replace(/\s+/g, ' ').trim();
  if (cleaned.length <= MAX_TAG_VALUE_LENGTH) return cleaned;
  return `${cleaned.slice(0, MAX_TAG_VALUE_LENGTH - 3)}...`;
};

const addUniqueTag = (tags: MetadataTagEntry[], key: string, value: string): void => {
  if (tags.length >= MAX_TAGS_COUNT) return;
  const cleanKey = sanitizeText(key);
  const cleanVal = sanitizeText(value);
  const baseKey = cleanKey.startsWith('PNG:') ? cleanKey.slice(4) : cleanKey;
  if (!cleanKey || !cleanVal || FORBIDDEN_KEYS.has(cleanKey) || FORBIDDEN_KEYS.has(baseKey)) {
    return;
  }
  if (tags.some((entry) => entry.key === cleanKey && entry.value === cleanVal)) return;
  tags.push({ key: cleanKey, value: cleanVal });
};

const detectAiGeneratorFromText = (text: string): string | null => {
  for (const sig of AI_SIGNATURES) {
    if (sig.pattern.test(text)) {
      return sig.generator;
    }
  }
  return null;
};

const extractPrintableAscii = (bytes: Uint8Array, maxBytes: number): string => {
  const limit = Math.min(bytes.length, maxBytes);
  const chars: string[] = [];
  let runLength = 0;

  for (let i = 0; i < limit; i++) {
    const b = bytes[i];
    if (b >= 32 && b <= 126) {
      chars.push(String.fromCharCode(b));
      runLength++;
    } else if (runLength > 0) {
      chars.push(' ');
      runLength = 0;
    }
  }

  return chars.join('');
};

const inspectPngChunks = (
  bytes: Uint8Array,
  tags: MetadataTagEntry[]
): {
  hasAiChunk: boolean;
  detectedGenerator: string | null;
  c2paDetected: boolean;
} => {
  let offset = 8;
  let hasAiChunk = false;
  let detectedGenerator: string | null = null;
  let c2paDetected = false;
  const decoder = new TextDecoder('utf-8', { fatal: false });

  while (offset + 12 <= bytes.length) {
    const view = new DataView(bytes.buffer, bytes.byteOffset + offset, 8);
    const length = view.getUint32(0, false);
    const type = String.fromCharCode(
      bytes[offset + 4],
      bytes[offset + 5],
      bytes[offset + 6],
      bytes[offset + 7]
    );

    if (length > bytes.length - offset - 12) break;

    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    const chunkData = bytes.subarray(dataStart, dataEnd);

    if (type === 'tEXt' || type === 'iTXt' || type === 'zTXt') {
      let nullIndex = -1;
      for (let i = 0; i < chunkData.length; i++) {
        if (chunkData[i] === 0) {
          nullIndex = i;
          break;
        }
      }

      if (nullIndex > 0) {
        const keyword = decoder.decode(chunkData.subarray(0, nullIndex)).trim();
        let textValue = '';

        if (type === 'tEXt') {
          textValue = decoder.decode(chunkData.subarray(nullIndex + 1));
        } else if (type === 'zTXt' && nullIndex + 2 < chunkData.length) {
          try {
            const compressed = chunkData.subarray(nullIndex + 2);
            const inflated = unzlibSync(compressed);
            textValue = decoder.decode(
              inflated.subarray(0, Math.min(inflated.length, MAX_DECOMPRESSED_CHUNK_BYTES))
            );
          } catch {
            textValue = '';
          }
        } else if (type === 'iTXt') {
          textValue = decoder.decode(chunkData.subarray(nullIndex + 1));
        }

        const lowerKey = keyword.toLowerCase();
        if (
          lowerKey === 'parameters' ||
          lowerKey === 'prompt' ||
          lowerKey === 'workflow' ||
          lowerKey === 'dream' ||
          lowerKey === 'sd-metadata'
        ) {
          hasAiChunk = true;
          if (!detectedGenerator) {
            detectedGenerator =
              lowerKey === 'workflow' || lowerKey === 'prompt'
                ? 'ComfyUI'
                : lowerKey === 'dream'
                  ? 'InvokeAI / DreamStudio'
                  : 'Stable Diffusion (PNG Parameters)';
          }
          addUniqueTag(tags, `PNG:${keyword}`, textValue);
        } else if (textValue) {
          const matched = detectAiGeneratorFromText(`${keyword} ${textValue}`);
          if (matched) {
            hasAiChunk = true;
            detectedGenerator = detectedGenerator ?? matched;
            if (/c2pa|trainedalgorithmicmedia/i.test(textValue)) {
              c2paDetected = true;
            }
            addUniqueTag(tags, `PNG:${keyword}`, textValue);
          } else if (
            lowerKey === 'software' ||
            lowerKey === 'source' ||
            lowerKey === 'creator' ||
            lowerKey === 'comment'
          ) {
            addUniqueTag(tags, `PNG:${keyword}`, textValue);
          }
        }
      }
    } else if (type === 'caBX' || type === 'jumb') {
      c2paDetected = true;
      const ascii = extractPrintableAscii(chunkData, 8192);
      const matched = detectAiGeneratorFromText(ascii);
      if (matched) {
        hasAiChunk = true;
        detectedGenerator = detectedGenerator ?? matched;
      }
      addUniqueTag(tags, 'PNG:C2PA', 'C2PA / JUMBF Manifest Present');
    }

    if (type === 'IEND') break;
    offset += 12 + length;
  }

  return { hasAiChunk, detectedGenerator, c2paDetected };
};

export function inspectImageMetadata(
  buffer: ArrayBuffer,
  fileName: string,
  width: number,
  height: number
): ImageMetadataSummary | { error: string } {
  const validation = validateMagicBytes(buffer, fileName);
  if (!validation.isValid) {
    return { error: validation.error };
  }

  if (validation.category !== 'image') {
    return { error: 'Selected file is not a supported raster image format.' };
  }

  const bytes = new Uint8Array(buffer);
  const tags: MetadataTagEntry[] = [];
  let hasAiMetadata = false;
  let hasCameraExif = false;
  let c2paDetected = false;
  let detectedGenerator: string | null = null;

  if (validation.format === 'png') {
    const pngInfo = inspectPngChunks(bytes, tags);
    hasAiMetadata = pngInfo.hasAiChunk;
    detectedGenerator = pngInfo.detectedGenerator;
    c2paDetected = pngInfo.c2paDetected;
  }

  const scanSlice = bytes.subarray(0, Math.min(bytes.length, MAX_SCAN_BYTES));
  const asciiScan = extractPrintableAscii(scanSlice, MAX_SCAN_BYTES);

  if (/\bc2pa\b|jumb|trainedalgorithmicmedia/i.test(asciiScan)) {
    c2paDetected = true;
    if (/trainedalgorithmicmedia/i.test(asciiScan)) {
      hasAiMetadata = true;
      detectedGenerator = detectedGenerator ?? 'C2PA AI Content Credential';
      addUniqueTag(tags, 'C2PA', 'DigitalSourceType: trainedAlgorithmicMedia');
    } else {
      addUniqueTag(tags, 'C2PA', 'Content Credentials Manifest Detected');
    }
  }

  const matchedAi = detectAiGeneratorFromText(asciiScan);
  if (matchedAi) {
    hasAiMetadata = true;
    detectedGenerator = detectedGenerator ?? matchedAi;
    addUniqueTag(tags, 'AI Signature', matchedAi);
  }

  let cameraHits = 0;
  for (const marker of CAMERA_MARKERS) {
    const match = marker.exec(asciiScan);
    if (match) {
      cameraHits++;
      addUniqueTag(tags, 'Camera Marker', match[0]);
    }
  }

  if (cameraHits >= 2 && !hasAiMetadata) {
    hasCameraExif = true;
  }

  return {
    format: validation.format,
    mimeType: validation.mimeType,
    fileSizeBytes: buffer.byteLength,
    width,
    height,
    hasAiMetadata,
    hasCameraExif,
    c2paDetected,
    detectedGenerator,
    tags,
  };
}

export function analyzePixelForensics(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): PixelForensicsResult {
  if (width < 8 || height < 8 || rgba.length < width * height * 4) {
    return {
      flatNoiseRatio: 0,
      highFreqEnergy: 0,
      gridPeriodicity: 0,
      chromaLumaCorrelation: 0,
      saturationRatio: 0,
      patchVarianceConsistency: 0,
      noiseScore: 50,
      gridScore: 50,
      colorScore: 50,
      varianceScore: 50,
    };
  }

  const pixelCount = width * height;
  const luma = new Float32Array(pixelCount);
  const cb = new Float32Array(pixelCount);
  const cr = new Float32Array(pixelCount);
  let highSatCount = 0;

  for (let i = 0; i < pixelCount; i++) {
    const idx = i * 4;
    const r = rgba[idx];
    const g = rgba[idx + 1];
    const b = rgba[idx + 2];
    luma[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    cb[i] = -0.168736 * r - 0.331264 * g + 0.5 * b + 128;
    cr[i] = 0.5 * r - 0.418688 * g - 0.081312 * b + 128;

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    if (maxC > 24 && (maxC - minC) / maxC > 0.65) {
      highSatCount++;
    }
  }

  let flatResidualSum = 0;
  let flatCount = 0;
  let totalResidualSum = 0;
  let interiorCount = 0;

  const residuals = new Float32Array(pixelCount);
  let lag2Product = 0;
  let lag4Product = 0;
  let lagSelf = 0;
  let chromaCorrSum = 0;
  let lumaResSqSum = 0;
  let chromaResSqSum = 0;

  for (let y = 1; y < height - 1; y++) {
    const rowOffset = y * width;
    for (let x = 1; x < width - 1; x++) {
      const i = rowOffset + x;
      const center = luma[i];
      const lap = Math.abs(
        4 * center - luma[i - 1] - luma[i + 1] - luma[i - width] - luma[i + width]
      );
      residuals[i] = lap;
      totalResidualSum += lap;
      interiorCount++;

      const localGradient =
        Math.abs(luma[i + 1] - luma[i - 1]) + Math.abs(luma[i + width] - luma[i - width]);
      if (localGradient < 14) {
        flatResidualSum += lap;
        flatCount++;
      }

      const cbLap = Math.abs(
        4 * cb[i] - cb[i - 1] - cb[i + 1] - cb[i - width] - cb[i + width]
      );
      const crLap = Math.abs(
        4 * cr[i] - cr[i - 1] - cr[i + 1] - cr[i - width] - cr[i + width]
      );
      const chromaLap = (cbLap + crLap) * 0.5;
      chromaCorrSum += lap * chromaLap;
      lumaResSqSum += lap * lap;
      chromaResSqSum += chromaLap * chromaLap;

      if (x >= 5) {
        lagSelf += lap * lap;
        lag2Product += lap * residuals[i - 2];
        lag4Product += lap * residuals[i - 4];
      }
    }
  }

  const highFreqEnergy = interiorCount > 0 ? totalResidualSum / interiorCount : 0;
  const flatNoise = flatCount > 0 ? flatResidualSum / flatCount : highFreqEnergy;
  const flatNoiseRatio = highFreqEnergy > 0.01 ? flatNoise / highFreqEnergy : 0;

  const gridPeriodicity =
    lagSelf > 0.001 ? Math.max(lag2Product / lagSelf, lag4Product / lagSelf) : 0;

  const chromaDenom = Math.sqrt(lumaResSqSum * chromaResSqSum);
  const chromaLumaCorrelation = chromaDenom > 0.001 ? chromaCorrSum / chromaDenom : 0;
  const saturationRatio = highSatCount / pixelCount;

  const tileCols = 8;
  const tileRows = 8;
  const tileW = Math.max(1, Math.floor(width / tileCols));
  const tileH = Math.max(1, Math.floor(height / tileRows));
  const tileVariances: number[] = [];

  for (let ty = 0; ty < tileRows; ty++) {
    for (let tx = 0; tx < tileCols; tx++) {
      let sum = 0;
      let sumSq = 0;
      let count = 0;
      const startY = ty * tileH;
      const startX = tx * tileW;
      const endY = Math.min(height, startY + tileH);
      const endX = Math.min(width, startX + tileW);

      for (let py = startY; py < endY; py++) {
        for (let px = startX; px < endX; px++) {
          const val = residuals[py * width + px];
          sum += val;
          sumSq += val * val;
          count++;
        }
      }

      if (count > 1) {
        const mean = sum / count;
        tileVariances.push(Math.max(0, sumSq / count - mean * mean));
      }
    }
  }

  let patchVarianceConsistency = 0;
  if (tileVariances.length > 1) {
    const varMean = tileVariances.reduce((acc, v) => acc + v, 0) / tileVariances.length;
    const varStd = Math.sqrt(
      tileVariances.reduce((acc, v) => acc + (v - varMean) ** 2, 0) / tileVariances.length
    );
    patchVarianceConsistency = varMean > 0.01 ? clamp(1 - varStd / (varMean * 2), 0, 1) : 1;
  }

  const noiseScore = clamp(
    flatNoise < 1.35 ? 72 : flatNoise < 2.5 ? 58 : flatNoise > 8 ? 30 : 42,
    10,
    90
  );
  const gridScore = clamp(Math.round(gridPeriodicity * 115), 10, 92);
  const colorScore = clamp(
    Math.round(chromaLumaCorrelation * 55 + saturationRatio * 55),
    10,
    90
  );
  const varianceScore = clamp(Math.round(patchVarianceConsistency * 85), 10, 90);

  return {
    flatNoiseRatio,
    highFreqEnergy,
    gridPeriodicity,
    chromaLumaCorrelation,
    saturationRatio,
    patchVarianceConsistency,
    noiseScore,
    gridScore,
    colorScore,
    varianceScore,
  };
}

export function analyzeImageForAi(
  buffer: ArrayBuffer,
  fileName: string,
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): AiAnalysisResult | { error: string } {
  const metadata = inspectImageMetadata(buffer, fileName, width, height);
  if ('error' in metadata) {
    return metadata;
  }

  const pixelForensics = analyzePixelForensics(rgba, width, height);
  const signals: ForensicSignal[] = [];

  if (metadata.hasAiMetadata) {
    signals.push({
      id: 'metadata-ai',
      label: 'AI Generator / C2PA Signature',
      category: 'metadata',
      score: 98,
      weight: 0.65,
      status: 'ai',
      detail: metadata.detectedGenerator
        ? `Embedded signature matched: ${metadata.detectedGenerator}.`
        : 'Embedded AI generation metadata or prompt parameters found.',
    });
  } else if (metadata.hasCameraExif) {
    signals.push({
      id: 'metadata-camera',
      label: 'Authentic Camera EXIF Markers',
      category: 'metadata',
      score: 12,
      weight: 0.45,
      status: 'authentic',
      detail: 'Camera hardware/exposure tags present without AI software markers.',
    });
  } else {
    signals.push({
      id: 'metadata-stripped',
      label: 'Missing / Stripped Metadata',
      category: 'metadata',
      score: 56,
      weight: 0.12,
      status: 'neutral',
      detail: 'No EXIF camera tags or explicit AI chunks found (common after web compression).',
    });
  }

  const resKey = `${width}x${height}`;
  const isAiResolution = AI_NATIVE_RESOLUTIONS.has(resKey);
  signals.push({
    id: 'dimensions',
    label: 'Resolution & Aspect Geometry',
    category: 'dimensions',
    score: isAiResolution && !metadata.hasCameraExif ? 70 : 42,
    weight: 0.1,
    status: isAiResolution && !metadata.hasCameraExif ? 'ai' : 'neutral',
    detail: isAiResolution
      ? `Dimensions ${resKey} match a common diffusion model native canvas size.`
      : `Dimensions ${resKey} do not match standard diffusion native presets.`,
  });

  signals.push({
    id: 'noise-residual',
    label: 'Laplacian Noise Floor',
    category: 'noise',
    score: pixelForensics.noiseScore,
    weight: 0.25,
    status:
      pixelForensics.noiseScore >= 60
        ? 'ai'
        : pixelForensics.noiseScore <= 38
          ? 'authentic'
          : 'neutral',
    detail: `Flat-region noise ratio ${pixelForensics.flatNoiseRatio.toFixed(2)} (high-freq energy ${pixelForensics.highFreqEnergy.toFixed(2)}).`,
  });

  signals.push({
    id: 'grid-periodicity',
    label: 'Upsampling Grid Periodicity',
    category: 'frequency',
    score: pixelForensics.gridScore,
    weight: 0.22,
    status:
      pixelForensics.gridScore >= 62
        ? 'ai'
        : pixelForensics.gridScore <= 35
          ? 'authentic'
          : 'neutral',
    detail: `2px/4px residual autocorrelation index: ${pixelForensics.gridPeriodicity.toFixed(3)}.`,
  });

  signals.push({
    id: 'chroma-correlation',
    label: 'Chroma-Luma & Saturation Coupling',
    category: 'color',
    score: pixelForensics.colorScore,
    weight: 0.16,
    status:
      pixelForensics.colorScore >= 62
        ? 'ai'
        : pixelForensics.colorScore <= 35
          ? 'authentic'
          : 'neutral',
    detail: `Cb/Cr-Y correlation ${pixelForensics.chromaLumaCorrelation.toFixed(2)}, high-saturation ratio ${(pixelForensics.saturationRatio * 100).toFixed(1)}%.`,
  });

  signals.push({
    id: 'patch-variance',
    label: 'Spatial Patch Variance Consistency',
    category: 'noise',
    score: pixelForensics.varianceScore,
    weight: 0.15,
    status:
      pixelForensics.varianceScore >= 62
        ? 'ai'
        : pixelForensics.varianceScore <= 35
          ? 'authentic'
          : 'neutral',
    detail: `Tile variance uniformity index: ${pixelForensics.patchVarianceConsistency.toFixed(2)}.`,
  });

  let weightedSum = 0;
  let totalWeight = 0;
  for (const signal of signals) {
    weightedSum += signal.score * signal.weight;
    totalWeight += signal.weight;
  }

  let aiProbability = totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 50;
  if (metadata.hasAiMetadata) {
    aiProbability = Math.max(aiProbability, 92);
  }
  aiProbability = clamp(aiProbability, 1, 99);

  const verdict: AnalysisVerdict =
    aiProbability >= 65 ? 'likely-ai' : aiProbability <= 38 ? 'likely-real' : 'uncertain';

  const confidence: AnalysisConfidence =
    metadata.hasAiMetadata || metadata.hasCameraExif
      ? 'high'
      : Math.abs(aiProbability - 50) >= 18
        ? 'medium'
        : 'low';

  return {
    aiProbability,
    humanProbability: 100 - aiProbability,
    verdict,
    confidence,
    signals,
    metadata,
    pixelForensics,
  };
}
