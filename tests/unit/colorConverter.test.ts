import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
    fromHex,
    fromRgb,
    fromHsl,
    fromCmyk,
    parseColorString,
    rgbToHsl,
    hslToRgb,
    rgbToCmyk,
    cmykToRgb,
    getContrastRatio,
    getRelativeLuminance,
} from '../../src/utils/colorConverter.ts';

describe('colorConverter - Multi-Format Color Test Suite', () => {
    it('converts standard 6-digit HEX to RGB, RGBA, HSL, and CMYK accurately', () => {
        const info = fromHex('#06B6D4');
        assert.ok(info);
        assert.equal(info.hex, '#06B6D4');
        assert.deepEqual(info.rgb, { r: 6, g: 182, b: 212 });
        assert.deepEqual(info.rgba, { r: 6, g: 182, b: 212, a: 1 });
        assert.deepEqual(info.hsl, { h: 189, s: 94, l: 43 });
        assert.deepEqual(info.cmyk, { c: 97, m: 14, y: 0, k: 17 });
        assert.equal(info.formatted.cssRgb, 'rgb(6, 182, 212)');
        assert.equal(info.formatted.cssRgba, 'rgba(6, 182, 212, 1)');
        assert.equal(info.formatted.cssHsl, 'hsl(189, 94%, 43%)');
        assert.equal(info.formatted.cssCmyk, 'cmyk(97%, 14%, 0%, 17%)');
    });

    it('supports 3-digit, 4-digit, and 8-digit HEX with alpha channel', () => {
        const shortHex = fromHex('f0a');
        assert.ok(shortHex);
        assert.equal(shortHex.hex, '#FF00AA');

        const alphaHex = fromHex('#FF000080');
        assert.ok(alphaHex);
        assert.equal(alphaHex.rgb.r, 255);
        assert.equal(alphaHex.rgb.g, 0);
        assert.equal(alphaHex.rgb.b, 0);
        assert.equal(alphaHex.alpha, 0.5);
    });

    it('converts RGB, HSL, and CMYK back to HEX accurately', () => {
        const fromRgbInfo = fromRgb(255, 255, 255);
        assert.equal(fromRgbInfo.hex, '#FFFFFF');
        assert.deepEqual(fromRgbInfo.cmyk, { c: 0, m: 0, y: 0, k: 0 });

        const fromBlackCmyk = fromCmyk(0, 0, 0, 100);
        assert.equal(fromBlackCmyk.hex, '#000000');
        assert.deepEqual(fromBlackCmyk.rgb, { r: 0, g: 0, b: 0 });

        const fromHslInfo = fromHsl(120, 100, 50);
        assert.equal(fromHslInfo.hex, '#00FF00');
        assert.deepEqual(fromHslInfo.rgb, { r: 0, g: 255, b: 0 });
    });

    it('maintains round-trip consistency for rgbToHsl/hslToRgb and rgbToCmyk/cmykToRgb', () => {
        const hsl = rgbToHsl(66, 135, 245);
        const rgbFromHsl = hslToRgb(hsl.h, hsl.s, hsl.l);
        assert.ok(Math.abs(rgbFromHsl.r - 66) <= 2);
        assert.ok(Math.abs(rgbFromHsl.g - 135) <= 2);
        assert.ok(Math.abs(rgbFromHsl.b - 245) <= 2);

        const cmyk = rgbToCmyk(255, 0, 0);
        assert.deepEqual(cmyk, { c: 0, m: 100, y: 100, k: 0 });
        assert.deepEqual(cmykToRgb(0, 100, 100, 0), { r: 255, g: 0, b: 0 });
    });

    it('parses CSS color strings via parseColorString', () => {
        const pRgb = parseColorString('rgba(16, 185, 129, 0.75)');
        assert.ok(pRgb);
        assert.equal(pRgb.hex, '#10B981');
        assert.equal(pRgb.alpha, 0.75);

        const pHsl = parseColorString('hsl(240, 100%, 50%)');
        assert.ok(pHsl);
        assert.equal(pHsl.hex, '#0000FF');

        const pCmyk = parseColorString('cmyk(100%, 0%, 100%, 0%)');
        assert.ok(pCmyk);
        assert.equal(pCmyk.hex, '#00FF00');
    });

    it('clamps out-of-range boundary values safely', () => {
        const clampedRgb = fromRgb(999, -50, 128, 5);
        assert.deepEqual(clampedRgb.rgba, { r: 255, g: 0, b: 128, a: 1 });

        const clampedHsl = fromHsl(-30, 150, -10, -2);
        assert.deepEqual(clampedHsl.hsl, { h: 330, s: 100, l: 0 });
        assert.equal(clampedHsl.alpha, 0);

        const clampedCmyk = fromCmyk(150, -20, 50, 0);
        assert.deepEqual(clampedCmyk.cmyk, { c: 100, m: 0, y: 50, k: 0 });
    });

    it('computes WCAG relative luminance and contrast ratio accurately', () => {
        const whiteLum = getRelativeLuminance(255, 255, 255);
        const blackLum = getRelativeLuminance(0, 0, 0);
        assert.equal(whiteLum, 1);
        assert.equal(blackLum, 0);
        assert.equal(getContrastRatio(whiteLum, blackLum), 21);
    });

    it('rejects empty, malformed, and oversized attack inputs safely', () => {
        assert.equal(fromHex(''), null);
        assert.equal(fromHex('#12'), null);
        assert.equal(fromHex('#GGGGGG'), null);
        assert.equal(parseColorString(''), null);
        assert.equal(parseColorString('javascript:alert(1)'), null);
        assert.equal(parseColorString('<script>alert(1)</script>'), null);
        assert.equal(parseColorString('#'.repeat(200)), null);
    });
});
