import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildQrSvg,
  createQrMatrix,
  fitInside,
  formatByteSize,
  isQrCapacityError,
  layoutQr,
  logoGeometry,
  maxLogoFraction,
  sanitizeHex,
} from '../../src/utils/qrCodeGenerator.ts';

const baseLayout = {
  foreground: '#111111',
  background: '#ffffff',
  borderColor: '#222222',
  backdropColor: '#fafafa',
  margin: 2,
  borderWidth: 0,
  targetSize: 256,
  errorCorrection: 'M' as const,
  transparentBackground: false,
  logoScale: 0,
  logoPadding: 4,
  logoRadius: 20,
  matrixSize: 21,
};

describe('qrCodeGenerator - matrix', () => {
  it('builds a version-1 symbol whose finder pattern is intact', () => {
    const matrix = createQrMatrix('HELLO', 'M');
    assert.equal(matrix.version, 1);
    assert.equal(matrix.size, 21);
    const row = (y: number) =>
      Array.from({ length: 7 }, (_, x) => matrix.modules[y * matrix.size + x]).join(
        '',
      );
    assert.equal(row(0), '1111111');
    assert.equal(row(1), '1000001');
    assert.equal(row(2), '1011101');
    assert.equal(row(6), '1111111');
  });

  it('is stable for the same text and level', () => {
    const a = createQrMatrix('https://tools.apidevelopers.ir', 'H');
    const b = createQrMatrix('https://tools.apidevelopers.ir', 'H');
    assert.equal(a.version, b.version);
    assert.deepEqual(a.modules, b.modules);
  });

  it('rejects payloads that exceed QR capacity', () => {
    assert.throws(
      () => createQrMatrix('A'.repeat(8000), 'H'),
      (error: unknown) => {
        assert.equal(isQrCapacityError(error), true);
        return true;
      },
    );
  });
});

describe('qrCodeGenerator - layout', () => {
  it('uses integer modules and adds the border outside the quiet zone', () => {
    const layout = layoutQr(baseLayout);
    assert.equal(layout.modulePx, 10);
    assert.equal(layout.pixelSize, 250);

    const bordered = layoutQr({ ...baseLayout, borderWidth: 4.6 });
    assert.equal(bordered.borderWidth, 5);
    assert.equal(bordered.pixelSize, 260);
  });

  it('clamps logo scale to the error-correction budget', () => {
    assert.equal(maxLogoFraction('L'), 0.12);
    assert.equal(maxLogoFraction('H'), 0.3);
    const layout = layoutQr({
      ...baseLayout,
      errorCorrection: 'L',
      logoScale: 0.9,
      logoPadding: 2,
      logoRadius: 50,
    });
    assert.equal(layout.logoScale, 0.12);
    const plate = logoGeometry(layout);
    assert.ok(plate);
    assert.equal(plate.plateSize, Math.round(21 * layout.modulePx * 0.12));
    assert.equal(plate.plateRadius, plate.plateSize / 2);
  });

  it('drops unsafe colors instead of embedding them', () => {
    const layout = layoutQr({
      ...baseLayout,
      foreground: '#fff"><script>',
      background: 'red',
    });
    assert.equal(layout.foreground, '#09090b');
    assert.equal(layout.background, '#ffffff');
    assert.equal(sanitizeHex('#AABBCC', '#000000'), '#aabbcc');
  });

  it('fits a logo inside the requested edge', () => {
    assert.deepEqual(fitInside(4000, 2000, 256), { width: 256, height: 128 });
    assert.deepEqual(fitInside(80, 40, 256), { width: 80, height: 40 });
    assert.equal(formatByteSize(1536), '1.5 KB');
  });
});

describe('qrCodeGenerator - svg', () => {
  it('paints modules, quiet zone, and a safe center logo', () => {
    const matrix = createQrMatrix('HELLO', 'H');
    const layout = layoutQr({
      ...baseLayout,
      matrixSize: matrix.size,
      errorCorrection: 'H',
      logoScale: 0.2,
      transparentBackground: false,
    });
    const logo =
      'data:image/webp;base64,' + 'A'.repeat(8);
    const svg = buildQrSvg(matrix, layout, logo);
    assert.match(svg, /<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
    assert.match(svg, /fill="#111111"/);
    assert.match(svg, /clip-path="url\(#qr-logo-clip\)"/);
    assert.equal(svg.includes('<script'), false);
    assert.equal(svg.includes(logo), true);
  });

  it('ignores a logo URL that is not a compressed raster data URL', () => {
    const matrix = createQrMatrix('HELLO', 'M');
    const layout = layoutQr({ ...baseLayout, matrixSize: matrix.size, logoScale: 0.2 });
    const svg = buildQrSvg(matrix, layout, 'https://evil.example/logo.svg');
    assert.equal(svg.includes('<image'), false);
    assert.equal(svg.includes('evil.example'), false);
  });
});
