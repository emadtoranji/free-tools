import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createQrMatrix } from '../../src/utils/qrCodeGenerator.ts';
import { decodeQrPixels } from '../../src/utils/qrDecoder.ts';

function rasterize(text: string, inverted = false): {
  data: Uint8ClampedArray;
  width: number;
  height: number;
} {
  const matrix = createQrMatrix(text, 'M');
  const margin = 4;
  const modulePx = 8;
  const size = (matrix.size + margin * 2) * modulePx;
  const data = new Uint8ClampedArray(size * size * 4);
  const light = inverted ? 0 : 255;
  const dark = inverted ? 255 : 0;
  data.fill(light);
  for (let i = 3; i < data.length; i += 4) {
    data[i] = 255;
  }
  for (let row = 0; row < matrix.size; row += 1) {
    for (let col = 0; col < matrix.size; col += 1) {
      if (!matrix.modules[row * matrix.size + col]) {
        continue;
      }
      for (let y = 0; y < modulePx; y += 1) {
        for (let x = 0; x < modulePx; x += 1) {
          const index =
            ((margin * modulePx + row * modulePx + y) * size +
              (margin * modulePx + col * modulePx + x)) *
            4;
          data[index] = dark;
          data[index + 1] = dark;
          data[index + 2] = dark;
        }
      }
    }
  }
  return { data, width: size, height: size };
}

describe('qrDecoder', () => {
  it('reads a locally rendered QR code back into text', () => {
    const image = rasterize('https://tools.apidevelopers.ir/qrcode');
    assert.equal(
      decodeQrPixels(image.data, image.width, image.height),
      'https://tools.apidevelopers.ir/qrcode',
    );
  });

  it('reads an inverted QR code without a network call', () => {
    const image = rasterize('Hello offline QR', true);
    assert.equal(decodeQrPixels(image.data, image.width, image.height), 'Hello offline QR');
  });

  it('returns null when the pixels contain no QR code', () => {
    const data = new Uint8ClampedArray(80 * 80 * 4);
    data.fill(255);
    assert.equal(decodeQrPixels(data, 80, 80), null);
    assert.equal(decodeQrPixels(new Uint8ClampedArray(8), 2, 2), null);
  });
});
