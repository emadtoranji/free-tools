import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import {
  analyzeImageForAi,
  analyzePixelForensics,
  inspectImageMetadata,
} from '../../src/utils/aiImageAnalyzer.ts';

function buildPngWithTextChunk(
  chunkType: 'tEXt' | 'zTXt',
  keyword: string,
  value: string
): ArrayBuffer {
  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const keyBytes = new TextEncoder().encode(keyword);
  const valBytes = new TextEncoder().encode(value);

  let payload: Uint8Array;
  if (chunkType === 'tEXt') {
    payload = new Uint8Array(keyBytes.length + 1 + valBytes.length);
    payload.set(keyBytes, 0);
    payload[keyBytes.length] = 0;
    payload.set(valBytes, keyBytes.length + 1);
  } else {
    const compressed = deflateSync(valBytes);
    payload = new Uint8Array(keyBytes.length + 2 + compressed.length);
    payload.set(keyBytes, 0);
    payload[keyBytes.length] = 0;
    payload[keyBytes.length + 1] = 0;
    payload.set(compressed, keyBytes.length + 2);
  }

  const chunk = new Uint8Array(12 + payload.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, payload.length, false);
  chunk.set(new TextEncoder().encode(chunkType), 4);
  chunk.set(payload, 8);

  const iend = new Uint8Array([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);
  const full = new Uint8Array(sig.length + chunk.length + iend.length);
  full.set(sig, 0);
  full.set(chunk, sig.length);
  full.set(iend, sig.length + chunk.length);
  return full.buffer;
}

function buildJpegWithText(text: string): ArrayBuffer {
  const header = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x10]);
  const body = new TextEncoder().encode(text);
  const eoi = new Uint8Array([0xff, 0xd9]);
  const full = new Uint8Array(header.length + body.length + eoi.length);
  full.set(header, 0);
  full.set(body, header.length);
  full.set(eoi, header.length + body.length);
  return full.buffer;
}

function createUniformRgba(width: number, height: number, value: number): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const idx = i * 4;
    rgba[idx] = value;
    rgba[idx + 1] = value;
    rgba[idx + 2] = value;
    rgba[idx + 3] = 255;
  }
  return rgba;
}

function createNoisyCameraLikeRgba(width: number, height: number): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(width * height * 4);
  let seed = 1337;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const noise = ((seed >>> 24) % 29) - 14;
      const base = Math.min(240, Math.max(15, Math.round((x / width) * 180 + 30 + noise)));
      const idx = (y * width + x) * 4;
      rgba[idx] = base;
      rgba[idx + 1] = Math.min(255, Math.max(0, base + (noise >> 1)));
      rgba[idx + 2] = Math.min(255, Math.max(0, base - (noise >> 1)));
      rgba[idx + 3] = 255;
    }
  }
  return rgba;
}

describe('aiImageAnalyzer', () => {
  it('detects Stable Diffusion parameters in PNG tEXt chunks with high AI probability', () => {
    const buffer = buildPngWithTextChunk(
      'tEXt',
      'parameters',
      'a cinematic mountain landscape\nSteps: 30, Sampler: Euler a, Model: AUTOMATIC1111'
    );
    const rgba = createUniformRgba(32, 32, 128);
    const result = analyzeImageForAi(buffer, 'render.png', rgba, 1024, 1024);

    assert.ok(!('error' in result));
    assert.equal(result.metadata.hasAiMetadata, true);
    assert.equal(result.verdict, 'likely-ai');
    assert.equal(result.confidence, 'high');
    assert.ok(result.aiProbability >= 90);
  });

  it('detects C2PA and ComfyUI signatures inside compressed PNG zTXt chunks', () => {
    const buffer = buildPngWithTextChunk(
      'zTXt',
      'Description',
      'Generated using ComfyUI and trainedAlgorithmicMedia'
    );
    const info = inspectImageMetadata(buffer, 'comfy.png', 1024, 1024);

    assert.ok(!('error' in info));
    assert.equal(info.hasAiMetadata, true);
    assert.equal(info.c2paDetected, true);
  });

  it('recognizes authentic camera EXIF markers in JPEG buffers', () => {
    const buffer = buildJpegWithText('Exif Canon EOS R5 ExposureTime 1/250 ISOSpeedRatings 100');
    const rgba = createNoisyCameraLikeRgba(64, 64);
    const result = analyzeImageForAi(buffer, 'photo.jpg', rgba, 4000, 3000);

    assert.ok(!('error' in result));
    assert.equal(result.metadata.hasCameraExif, true);
    assert.equal(result.metadata.hasAiMetadata, false);
    assert.equal(result.confidence, 'high');
    assert.ok(result.aiProbability < 45);
  });

  it('handles empty, boundary, and tiny pixel buffers safely', () => {
    const emptyRes = inspectImageMetadata(new ArrayBuffer(0), 'empty.png', 0, 0);
    assert.ok('error' in emptyRes);

    const tinyForensics = analyzePixelForensics(new Uint8ClampedArray(16), 2, 2);
    assert.equal(tinyForensics.noiseScore, 50);
    assert.equal(tinyForensics.gridScore, 50);
  });

  it('rejects malformed or non-image buffers cleanly', () => {
    const fakePdf = new TextEncoder().encode('%PDF-1.7 test').buffer;
    const result = inspectImageMetadata(fakePdf, 'fake.png', 100, 100);
    assert.ok('error' in result);

    const truncatedPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 50])
      .buffer;
    const truncatedMeta = inspectImageMetadata(truncatedPng, 'broken.png', 10, 10);
    assert.ok(!('error' in truncatedMeta));
    assert.equal(truncatedMeta.hasAiMetadata, false);
  });

  it('sanitizes XSS payloads and ignores prototype pollution keys in PNG metadata', () => {
    const xssBuffer = buildPngWithTextChunk(
      'tEXt',
      '__proto__',
      '<script>alert(1)</script> Stable Diffusion'
    );
    const info = inspectImageMetadata(xssBuffer, 'attack.png', 512, 512);
    assert.ok(!('error' in info));
    assert.equal(info.tags.some((tag) => tag.key.includes('__proto__')), false);

    const commentAttack = buildPngWithTextChunk(
      'tEXt',
      'Comment',
      '<img src=x onerror=alert(1)>'
    );
    const commentInfo = inspectImageMetadata(commentAttack, 'xss.png', 512, 512);
    assert.ok(!('error' in commentInfo));
    for (const tag of commentInfo.tags) {
      assert.equal(tag.value.includes('<'), false);
      assert.equal(tag.value.includes('>'), false);
    }
  });
});
