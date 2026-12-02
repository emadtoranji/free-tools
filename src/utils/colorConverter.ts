export interface RgbColor {
    r: number;
    g: number;
    b: number;
}

export interface RgbaColor extends RgbColor {
    a: number;
}

export interface HslColor {
    h: number;
    s: number;
    l: number;
}

export interface CmykColor {
    c: number;
    m: number;
    y: number;
    k: number;
}

export interface ColorInfo {
    hex: string;
    hex8: string;
    rgb: RgbColor;
    rgba: RgbaColor;
    hsl: HslColor;
    cmyk: CmykColor;
    alpha: number;
    luminance: number;
    contrastWhite: number;
    contrastBlack: number;
    formatted: {
        hex: string;
        hex8: string;
        cssRgb: string;
        cssRgba: string;
        cssHsl: string;
        cssHsla: string;
        cssCmyk: string;
        tailwindBg: string;
    };
}

function clamp(value: number, min: number, max: number): number {
    if (!Number.isFinite(value)) {
        return min;
    }
    return Math.min(max, Math.max(min, value));
}

function roundToTwo(value: number): number {
    return Math.round(value * 100) / 100;
}

function toHexByte(value: number): string {
    return clamp(Math.round(value), 0, 255)
        .toString(16)
        .padStart(2, '0')
        .toUpperCase();
}

export function rgbToHex(r: number, g: number, b: number): string {
    return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;
}

export function rgbaToHex8(
    r: number,
    g: number,
    b: number,
    a: number,
): string {
    const alphaByte = Math.round(clamp(a, 0, 1) * 255);
    return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}${toHexByte(alphaByte)}`;
}

export function rgbToHsl(r: number, g: number, b: number): HslColor {
    const rn = clamp(r, 0, 255) / 255;
    const gn = clamp(g, 0, 255) / 255;
    const bn = clamp(b, 0, 255) / 255;

    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const delta = max - min;

    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (delta !== 0) {
        s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
        if (max === rn) {
            h = ((gn - bn) / delta + (gn < bn ? 6 : 0)) * 60;
        } else if (max === gn) {
            h = ((bn - rn) / delta + 2) * 60;
        } else {
            h = ((rn - gn) / delta + 4) * 60;
        }
    }

    return {
        h: Math.round(h) % 360,
        s: Math.round(s * 100),
        l: Math.round(l * 100),
    };
}

export function hslToRgb(h: number, s: number, l: number): RgbColor {
    const hn = (((Number.isFinite(h) ? h : 0) % 360) + 360) % 360;
    const sn = clamp(s, 0, 100) / 100;
    const ln = clamp(l, 0, 100) / 100;

    if (sn === 0) {
        const gray = Math.round(ln * 255);
        return { r: gray, g: gray, b: gray };
    }

    const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
    const p = 2 * ln - q;

    const hueToChannel = (t: number): number => {
        let tn = t;
        if (tn < 0) tn += 1;
        if (tn > 1) tn -= 1;
        if (tn < 1 / 6) return p + (q - p) * 6 * tn;
        if (tn < 1 / 2) return q;
        if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
        return p;
    };

    const hUnit = hn / 360;
    return {
        r: Math.round(hueToChannel(hUnit + 1 / 3) * 255),
        g: Math.round(hueToChannel(hUnit) * 255),
        b: Math.round(hueToChannel(hUnit - 1 / 3) * 255),
    };
}

export function rgbToCmyk(r: number, g: number, b: number): CmykColor {
    const rn = clamp(r, 0, 255) / 255;
    const gn = clamp(g, 0, 255) / 255;
    const bn = clamp(b, 0, 255) / 255;

    const k = 1 - Math.max(rn, gn, bn);
    if (k >= 1) {
        return { c: 0, m: 0, y: 0, k: 100 };
    }

    const denom = 1 - k;
    return {
        c: Math.round(((1 - rn - k) / denom) * 100),
        m: Math.round(((1 - gn - k) / denom) * 100),
        y: Math.round(((1 - bn - k) / denom) * 100),
        k: Math.round(k * 100),
    };
}

export function cmykToRgb(
    c: number,
    m: number,
    y: number,
    k: number,
): RgbColor {
    const cn = clamp(c, 0, 100) / 100;
    const mn = clamp(m, 0, 100) / 100;
    const yn = clamp(y, 0, 100) / 100;
    const kn = clamp(k, 0, 100) / 100;

    return {
        r: Math.round(255 * (1 - cn) * (1 - kn)),
        g: Math.round(255 * (1 - mn) * (1 - kn)),
        b: Math.round(255 * (1 - yn) * (1 - kn)),
    };
}

function linearizeChannel(channel255: number): number {
    const s = clamp(channel255, 0, 255) / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function getRelativeLuminance(r: number, g: number, b: number): number {
    return (
        0.2126 * linearizeChannel(r) +
        0.7152 * linearizeChannel(g) +
        0.0722 * linearizeChannel(b)
    );
}

export function getContrastRatio(l1: number, l2: number): number {
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return roundToTwo((lighter + 0.05) / (darker + 0.05));
}

function buildColorInfo(
    rgb: RgbColor,
    alpha: number,
    overrides?: { hsl?: HslColor; cmyk?: CmykColor },
): ColorInfo {
    const r = clamp(Math.round(rgb.r), 0, 255);
    const g = clamp(Math.round(rgb.g), 0, 255);
    const b = clamp(Math.round(rgb.b), 0, 255);
    const a = roundToTwo(clamp(alpha, 0, 1));

    const hex = rgbToHex(r, g, b);
    const hex8 = rgbaToHex8(r, g, b, a);
    const hsl = overrides?.hsl ?? rgbToHsl(r, g, b);
    const cmyk = overrides?.cmyk ?? rgbToCmyk(r, g, b);

    const luminance = roundToTwo(getRelativeLuminance(r, g, b));
    const contrastWhite = getContrastRatio(luminance, 1);
    const contrastBlack = getContrastRatio(luminance, 0);

    const alphaFormatted = Number.isInteger(a) ? String(a) : String(a);

    return {
        hex,
        hex8,
        rgb: { r, g, b },
        rgba: { r, g, b, a },
        hsl,
        cmyk,
        alpha: a,
        luminance,
        contrastWhite,
        contrastBlack,
        formatted: {
            hex,
            hex8,
            cssRgb: `rgb(${r}, ${g}, ${b})`,
            cssRgba: `rgba(${r}, ${g}, ${b}, ${alphaFormatted})`,
            cssHsl: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
            cssHsla: `hsla(${hsl.h}, ${hsl.s}%, ${hsl.l}%, ${alphaFormatted})`,
            cssCmyk: `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`,
            tailwindBg: `bg-[${a < 1 ? hex8 : hex}]`,
        },
    };
}

export function fromRgb(
    r: number,
    g: number,
    b: number,
    a: number = 1,
): ColorInfo {
    return buildColorInfo({ r, g, b }, a);
}

export function fromHsl(
    h: number,
    s: number,
    l: number,
    a: number = 1,
): ColorInfo {
    const hn = (((Number.isFinite(h) ? Math.round(h) : 0) % 360) + 360) % 360;
    const sn = clamp(Math.round(s), 0, 100);
    const ln = clamp(Math.round(l), 0, 100);
    const rgb = hslToRgb(hn, sn, ln);
    return buildColorInfo(rgb, a, { hsl: { h: hn, s: sn, l: ln } });
}

export function fromCmyk(
    c: number,
    m: number,
    y: number,
    k: number,
    a: number = 1,
): ColorInfo {
    const cn = clamp(Math.round(c), 0, 100);
    const mn = clamp(Math.round(m), 0, 100);
    const yn = clamp(Math.round(y), 0, 100);
    const kn = clamp(Math.round(k), 0, 100);
    const rgb = cmykToRgb(cn, mn, yn, kn);
    return buildColorInfo(rgb, a, { cmyk: { c: cn, m: mn, y: yn, k: kn } });
}

export function fromHex(input: string): ColorInfo | null {
    const cleaned = input.trim().replace(/^#/, '');
    if (!/^[0-9a-fA-F]+$/.test(cleaned)) {
        return null;
    }

    if (cleaned.length === 3 || cleaned.length === 4) {
        const r = parseInt(cleaned[0] + cleaned[0], 16);
        const g = parseInt(cleaned[1] + cleaned[1], 16);
        const b = parseInt(cleaned[2] + cleaned[2], 16);
        const a =
            cleaned.length === 4
                ? parseInt(cleaned[3] + cleaned[3], 16) / 255
                : 1;
        return buildColorInfo({ r, g, b }, a);
    }

    if (cleaned.length === 6 || cleaned.length === 8) {
        const r = parseInt(cleaned.slice(0, 2), 16);
        const g = parseInt(cleaned.slice(2, 4), 16);
        const b = parseInt(cleaned.slice(4, 6), 16);
        const a =
            cleaned.length === 8
                ? parseInt(cleaned.slice(6, 8), 16) / 255
                : 1;
        return buildColorInfo({ r, g, b }, a);
    }

    return null;
}

export function parseColorString(input: string): ColorInfo | null {
    const trimmed = input.trim();
    if (!trimmed || trimmed.length > 120) {
        return null;
    }

    if (trimmed.startsWith('#') || /^[0-9a-fA-F]{3,8}$/.test(trimmed)) {
        return fromHex(trimmed);
    }

    const rgbMatch = trimmed.match(
        /^rgba?\(\s*(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)(?:\s*[,/]\s*(-?\d+(?:\.\d+)?)(%)?)?\s*\)$/i,
    );
    if (rgbMatch) {
        const r = Number(rgbMatch[1]);
        const g = Number(rgbMatch[2]);
        const b = Number(rgbMatch[3]);
        let a = 1;
        if (rgbMatch[4] !== undefined) {
            a = Number(rgbMatch[4]);
            if (rgbMatch[5] === '%') {
                a /= 100;
            }
        }
        return fromRgb(r, g, b, a);
    }

    const hslMatch = trimmed.match(
        /^hsla?\(\s*(-?\d+(?:\.\d+)?)(?:deg)?\s*[,\s]\s*(-?\d+(?:\.\d+)?)%?\s*[,\s]\s*(-?\d+(?:\.\d+)?)%?(?:\s*[,/]\s*(-?\d+(?:\.\d+)?)(%)?)?\s*\)$/i,
    );
    if (hslMatch) {
        const h = Number(hslMatch[1]);
        const s = Number(hslMatch[2]);
        const l = Number(hslMatch[3]);
        let a = 1;
        if (hslMatch[4] !== undefined) {
            a = Number(hslMatch[4]);
            if (hslMatch[5] === '%') {
                a /= 100;
            }
        }
        return fromHsl(h, s, l, a);
    }

    const cmykMatch = trimmed.match(
        /^cmyk\(\s*(-?\d+(?:\.\d+)?)%?\s*[,\s]\s*(-?\d+(?:\.\d+)?)%?\s*[,\s]\s*(-?\d+(?:\.\d+)?)%?\s*[,\s]\s*(-?\d+(?:\.\d+)?)%?\s*\)$/i,
    );
    if (cmykMatch) {
        return fromCmyk(
            Number(cmykMatch[1]),
            Number(cmykMatch[2]),
            Number(cmykMatch[3]),
            Number(cmykMatch[4]),
        );
    }

    return null;
}

export function getRandomColorInfo(): ColorInfo {
    const r = Math.floor(Math.random() * 256);
    const g = Math.floor(Math.random() * 256);
    const b = Math.floor(Math.random() * 256);
    return fromRgb(r, g, b, 1);
}
