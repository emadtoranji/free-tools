export type EncodeFormatId =
    | 'base64'
    | 'base64url'
    | 'url'
    | 'hex'
    | 'binary'
    | 'base32'
    | 'html'
    | 'unicode'
    | 'rot13';

export type DecodeFormatId = 'auto' | EncodeFormatId | 'jwt';

export type HashAlgorithmId =
    | 'md5'
    | 'sha1'
    | 'sha256'
    | 'sha384'
    | 'sha512'
    | 'crc32';

export interface AutoDecodeResult {
    ok: boolean;
    detectedFormat: string;
    detectedId: DecodeFormatId | HashAlgorithmId | 'data-uri' | 'unknown';
    isOneWayHash: boolean;
    output: string;
    message?: string;
}

export interface HashBundle {
    md5: string;
    sha1: string;
    sha256: string;
    sha384: string;
    sha512: string;
    crc32: string;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function bytesToBase64(bytes: Uint8Array): string {
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
        const chunk = bytes.subarray(i, i + chunkSize);
        binary += String.fromCharCode(...chunk);
    }
    return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array {
    const cleaned = base64.replace(/\s+/g, '');
    const binary = atob(cleaned);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

export function encodeBase64(text: string): string {
    return bytesToBase64(textEncoder.encode(text));
}

export function decodeBase64(input: string): string {
    const bytes = base64ToBytes(input);
    return textDecoder.decode(bytes);
}

export function bytesToBase64Url(bytes: Uint8Array): string {
    return bytesToBase64(bytes)
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '');
}

export function encodeBase64Url(text: string): string {
    return bytesToBase64Url(textEncoder.encode(text));
}

export function decodeBase64Url(input: string): string {
    const cleaned = input.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (cleaned.length % 4)) % 4;
    const padded = cleaned + '='.repeat(padLength);
    return decodeBase64(padded);
}

export function encodeUrl(text: string): string {
    return encodeURIComponent(text);
}

export function decodeUrl(input: string): string {
    return decodeURIComponent(input);
}

export function bytesToHex(bytes: Uint8Array): string {
    let hex = '';
    for (let i = 0; i < bytes.length; i += 1) {
        hex += bytes[i].toString(16).padStart(2, '0');
    }
    return hex;
}

export function hexToBytes(input: string): Uint8Array {
    const cleaned = input.replace(/\s+/g, '').replace(/^0x/i, '');
    if (cleaned.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(cleaned)) {
        throw new Error('Invalid hexadecimal string');
    }
    const bytes = new Uint8Array(cleaned.length / 2);
    for (let i = 0; i < cleaned.length; i += 2) {
        bytes[i / 2] = parseInt(cleaned.slice(i, i + 2), 16);
    }
    return bytes;
}

export function encodeHex(text: string): string {
    return bytesToHex(textEncoder.encode(text));
}

export function decodeHex(input: string): string {
    return textDecoder.decode(hexToBytes(input));
}

export function encodeBinary(text: string): string {
    const bytes = textEncoder.encode(text);
    const parts: string[] = [];
    for (let i = 0; i < bytes.length; i += 1) {
        parts.push(bytes[i].toString(2).padStart(8, '0'));
    }
    return parts.join(' ');
}

export function decodeBinary(input: string): string {
    const cleaned = input.replace(/\s+/g, '');
    if (!/^[01]+$/.test(cleaned) || cleaned.length % 8 !== 0) {
        throw new Error('Invalid 8-bit binary string');
    }
    const bytes = new Uint8Array(cleaned.length / 8);
    for (let i = 0; i < cleaned.length; i += 8) {
        bytes[i / 8] = parseInt(cleaned.slice(i, i + 8), 2);
    }
    return textDecoder.decode(bytes);
}

export function encodeBase32(text: string): string {
    const bytes = textEncoder.encode(text);
    let bits = 0;
    let value = 0;
    let output = '';

    for (let i = 0; i < bytes.length; i += 1) {
        value = (value << 8) | bytes[i];
        bits += 8;
        while (bits >= 5) {
            output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
            bits -= 5;
        }
    }

    if (bits > 0) {
        output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
    }

    while (output.length % 8 !== 0) {
        output += '=';
    }

    return output;
}

export function decodeBase32(input: string): string {
    const cleaned = input.replace(/\s+/g, '').replace(/=+$/g, '').toUpperCase();
    if (!/^[A-Z2-7]*$/.test(cleaned)) {
        throw new Error('Invalid Base32 string');
    }

    let bits = 0;
    let value = 0;
    const out: number[] = [];

    for (let i = 0; i < cleaned.length; i += 1) {
        const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
        if (idx === -1) {
            throw new Error('Invalid Base32 character');
        }
        value = (value << 5) | idx;
        bits += 5;
        if (bits >= 8) {
            out.push((value >>> (bits - 8)) & 0xff);
            bits -= 8;
        }
    }

    return textDecoder.decode(new Uint8Array(out));
}

export function encodeHtmlEntities(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function decodeHtmlEntities(input: string): string {
    const named: Record<string, string> = {
        amp: '&',
        lt: '<',
        gt: '>',
        quot: '"',
        apos: "'",
        nbsp: ' ',
    };

    return input.replace(
        /&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos|nbsp);/g,
        (full, entity: string) => {
            if (entity.startsWith('#x') || entity.startsWith('#X')) {
                const code = parseInt(entity.slice(2), 16);
                return Number.isFinite(code) && code <= 0x10ffff
                    ? String.fromCodePoint(code)
                    : full;
            }
            if (entity.startsWith('#')) {
                const code = parseInt(entity.slice(1), 10);
                return Number.isFinite(code) && code <= 0x10ffff
                    ? String.fromCodePoint(code)
                    : full;
            }
            return Object.prototype.hasOwnProperty.call(named, entity)
                ? named[entity]
                : full;
        },
    );
}

export function encodeUnicodeEscape(text: string): string {
    let out = '';
    for (const char of text) {
        const code = char.codePointAt(0);
        if (code === undefined) continue;
        if (code > 0xffff) {
            out += `\\u{${code.toString(16).toUpperCase()}}`;
        } else if (code >= 32 && code <= 126 && char !== '\\') {
            out += char;
        } else {
            out += `\\u${code.toString(16).toUpperCase().padStart(4, '0')}`;
        }
    }
    return out;
}

export function decodeUnicodeEscape(input: string): string {
    return input.replace(
        /\\u\{([0-9a-fA-F]+)\}|\\u([0-9a-fA-F]{4})/g,
        (full, braced: string | undefined, four: string | undefined) => {
            const hex = braced ?? four ?? '';
            const code = parseInt(hex, 16);
            if (!Number.isFinite(code) || code > 0x10ffff) {
                return full;
            }
            return String.fromCodePoint(code);
        },
    );
}

export function encodeRot13(text: string): string {
    return text.replace(/[a-zA-Z]/g, (ch) => {
        const base = ch <= 'Z' ? 65 : 97;
        return String.fromCharCode(((ch.charCodeAt(0) - base + 13) % 26) + base);
    });
}

export function decodeJwt(token: string): string {
    const parts = token.trim().split('.');
    if (parts.length !== 3) {
        throw new Error('Invalid JWT structure');
    }
    const headerJson = JSON.parse(decodeBase64Url(parts[0])) as unknown;
    const payloadJson = JSON.parse(decodeBase64Url(parts[1])) as unknown;
    return JSON.stringify(
        {
            header: headerJson,
            payload: payloadJson,
            signature: parts[2],
        },
        null,
        2,
    );
}

export function encodeText(text: string, format: EncodeFormatId): string {
    switch (format) {
        case 'base64':
            return encodeBase64(text);
        case 'base64url':
            return encodeBase64Url(text);
        case 'url':
            return encodeUrl(text);
        case 'hex':
            return encodeHex(text);
        case 'binary':
            return encodeBinary(text);
        case 'base32':
            return encodeBase32(text);
        case 'html':
            return encodeHtmlEntities(text);
        case 'unicode':
            return encodeUnicodeEscape(text);
        case 'rot13':
            return encodeRot13(text);
    }
}

export function decodeText(
    input: string,
    format: Exclude<DecodeFormatId, 'auto'>,
): string {
    switch (format) {
        case 'base64':
            return decodeBase64(input);
        case 'base64url':
            return decodeBase64Url(input);
        case 'url':
            return decodeUrl(input);
        case 'hex':
            return decodeHex(input);
        case 'binary':
            return decodeBinary(input);
        case 'base32':
            return decodeBase32(input);
        case 'html':
            return decodeHtmlEntities(input);
        case 'unicode':
            return decodeUnicodeEscape(input);
        case 'rot13':
            return encodeRot13(input);
        case 'jwt':
            return decodeJwt(input);
    }
}

function isPrintableUtf8(str: string): boolean {
    if (!str.length) return false;
    for (let i = 0; i < str.length; i += 1) {
        const code = str.charCodeAt(i);
        if (code === 0xfffd) return false;
        if (code < 32 && code !== 9 && code !== 10 && code !== 13) {
            return false;
        }
    }
    return true;
}

export function detectAndDecode(input: string): AutoDecodeResult {
    const trimmed = input.trim();
    if (!trimmed) {
        return {
            ok: false,
            detectedFormat: 'Empty Input',
            detectedId: 'unknown',
            isOneWayHash: false,
            output: '',
            message: 'Enter an encoded string or hash to inspect.',
        };
    }

    if (/^data:[^;]+;base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
        const commaIdx = trimmed.indexOf(',');
        const payload = trimmed.slice(commaIdx + 1);
        try {
            const decoded = decodeBase64(payload);
            return {
                ok: true,
                detectedFormat: 'Data URI (Base64)',
                detectedId: 'data-uri',
                isOneWayHash: false,
                output: decoded,
            };
        } catch {
            return {
                ok: false,
                detectedFormat: 'Data URI (Binary)',
                detectedId: 'data-uri',
                isOneWayHash: false,
                output: '',
                message: 'Binary Data URI detected; cannot display as UTF-8 text.',
            };
        }
    }

    if (/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(trimmed)) {
        try {
            const decoded = decodeJwt(trimmed);
            return {
                ok: true,
                detectedFormat: 'JWT Token',
                detectedId: 'jwt',
                isOneWayHash: false,
                output: decoded,
            };
        } catch {
        }
    }

    if (/^[0-9a-fA-F]+$/.test(trimmed)) {
        const hashLengths: Record<
            number,
            { label: string; id: HashAlgorithmId }
        > = {
            32: { label: 'MD5 Hash (128-bit)', id: 'md5' },
            40: { label: 'SHA-1 Hash (160-bit)', id: 'sha1' },
            64: { label: 'SHA-256 Hash (256-bit)', id: 'sha256' },
            96: { label: 'SHA-384 Hash (384-bit)', id: 'sha384' },
            128: { label: 'SHA-512 Hash (512-bit)', id: 'sha512' },
        };
        const hashMatch = hashLengths[trimmed.length];
        if (hashMatch) {
            return {
                ok: false,
                detectedFormat: hashMatch.label,
                detectedId: hashMatch.id,
                isOneWayHash: true,
                output: '',
                message: `${hashMatch.label} detected. Cryptographic hashes are one-way and cannot be decoded.`,
            };
        }
    }

    if (/^(?:[01]{8}\s*)+$/.test(trimmed)) {
        try {
            const decoded = decodeBinary(trimmed);
            if (isPrintableUtf8(decoded)) {
                return {
                    ok: true,
                    detectedFormat: 'Binary (8-bit)',
                    detectedId: 'binary',
                    isOneWayHash: false,
                    output: decoded,
                };
            }
        } catch {
        }
    }

    if (/%[0-9a-fA-F]{2}/.test(trimmed)) {
        try {
            const decoded = decodeUrl(trimmed);
            if (decoded !== trimmed) {
                return {
                    ok: true,
                    detectedFormat: 'URL Encoded',
                    detectedId: 'url',
                    isOneWayHash: false,
                    output: decoded,
                };
            }
        } catch {
        }
    }

    if (/\\u(?:\{[0-9a-fA-F]+\}|[0-9a-fA-F]{4})/.test(trimmed)) {
        const decoded = decodeUnicodeEscape(trimmed);
        if (decoded !== trimmed) {
            return {
                ok: true,
                detectedFormat: 'Unicode Escape',
                detectedId: 'unicode',
                isOneWayHash: false,
                output: decoded,
            };
        }
    }

    if (/&(?:#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos|nbsp);/i.test(trimmed)) {
        const decoded = decodeHtmlEntities(trimmed);
        if (decoded !== trimmed) {
            return {
                ok: true,
                detectedFormat: 'HTML Entities',
                detectedId: 'html',
                isOneWayHash: false,
                output: decoded,
            };
        }
    }

    if (
        trimmed.length >= 4 &&
        trimmed.length % 2 === 0 &&
        /^[0-9a-fA-F]+$/.test(trimmed)
    ) {
        try {
            const decoded = decodeHex(trimmed);
            if (isPrintableUtf8(decoded)) {
                return {
                    ok: true,
                    detectedFormat: 'Hexadecimal',
                    detectedId: 'hex',
                    isOneWayHash: false,
                    output: decoded,
                };
            }
        } catch {
        }
    }

    if (
        trimmed.length >= 8 &&
        trimmed.length % 8 === 0 &&
        /^[A-Z2-7]+=*$/.test(trimmed) &&
        trimmed.includes('=')
    ) {
        try {
            const decoded = decodeBase32(trimmed);
            if (isPrintableUtf8(decoded)) {
                return {
                    ok: true,
                    detectedFormat: 'Base32',
                    detectedId: 'base32',
                    isOneWayHash: false,
                    output: decoded,
                };
            }
        } catch {
        }
    }

    if (
        trimmed.length >= 4 &&
        trimmed.length % 4 === 0 &&
        /^[A-Za-z0-9+/]+={0,2}$/.test(trimmed)
    ) {
        try {
            const decoded = decodeBase64(trimmed);
            if (isPrintableUtf8(decoded)) {
                return {
                    ok: true,
                    detectedFormat: 'Base64',
                    detectedId: 'base64',
                    isOneWayHash: false,
                    output: decoded,
                };
            }
        } catch {
        }
    }

    if (
        trimmed.length >= 4 &&
        /^[A-Za-z0-9_-]+$/.test(trimmed) &&
        (trimmed.includes('-') || trimmed.includes('_'))
    ) {
        try {
            const decoded = decodeBase64Url(trimmed);
            if (isPrintableUtf8(decoded)) {
                return {
                    ok: true,
                    detectedFormat: 'Base64URL',
                    detectedId: 'base64url',
                    isOneWayHash: false,
                    output: decoded,
                };
            }
        } catch {
        }
    }

    return {
        ok: false,
        detectedFormat: 'Unrecognized Format',
        detectedId: 'unknown',
        isOneWayHash: false,
        output: '',
        message:
            'Could not auto-detect encoding. Select a specific format manually.',
    };
}

const CRC32_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i += 1) {
        let c = i;
        for (let k = 0; k < 8; k += 1) {
            c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        }
        table[i] = c >>> 0;
    }
    return table;
})();

export function computeCrc32(bytes: Uint8Array): string {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) {
        crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}

const MD5_SHIFTS = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5,
    9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11,
    16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10,
    15, 21,
];

const MD5_K = Array.from({ length: 64 }, (_, i) =>
    Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000),
);

function rotl32(x: number, n: number): number {
    return ((x << n) | (x >>> (32 - n))) >>> 0;
}

export function computeMd5(bytes: Uint8Array): string {
    const bitLen = bytes.length * 8;
    const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
    const padded = new Uint8Array(paddedLen);
    padded.set(bytes);
    padded[bytes.length] = 0x80;

    const view = new DataView(padded.buffer);
    view.setUint32(paddedLen - 8, bitLen >>> 0, true);
    view.setUint32(paddedLen - 4, Math.floor(bitLen / 0x100000000), true);

    let a0 = 0x67452301;
    let b0 = 0xefcdab89;
    let c0 = 0x98badcfe;
    let d0 = 0x10325476;

    for (let offset = 0; offset < paddedLen; offset += 64) {
        const m = new Uint32Array(16);
        for (let j = 0; j < 16; j += 1) {
            m[j] = view.getUint32(offset + j * 4, true);
        }

        let a = a0;
        let b = b0;
        let c = c0;
        let d = d0;

        for (let i = 0; i < 64; i += 1) {
            let f = 0;
            let g = 0;
            if (i < 16) {
                f = (b & c) | (~b & d);
                g = i;
            } else if (i < 32) {
                f = (d & b) | (~d & c);
                g = (5 * i + 1) % 16;
            } else if (i < 48) {
                f = b ^ c ^ d;
                g = (3 * i + 5) % 16;
            } else {
                f = c ^ (b | ~d);
                g = (7 * i) % 16;
            }

            const temp = d;
            d = c;
            c = b;
            const sum = (a + f + MD5_K[i] + m[g]) >>> 0;
            b = (b + rotl32(sum, MD5_SHIFTS[i])) >>> 0;
            a = temp;
        }

        a0 = (a0 + a) >>> 0;
        b0 = (b0 + b) >>> 0;
        c0 = (c0 + c) >>> 0;
        d0 = (d0 + d) >>> 0;
    }

    const out = new Uint8Array(16);
    const outView = new DataView(out.buffer);
    outView.setUint32(0, a0, true);
    outView.setUint32(4, b0, true);
    outView.setUint32(8, c0, true);
    outView.setUint32(12, d0, true);
    return bytesToHex(out);
}

async function digestWebCrypto(
    algorithm: 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512',
    bytes: Uint8Array,
): Promise<string> {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const hashBuffer = await crypto.subtle.digest(algorithm, copy.buffer);
    return bytesToHex(new Uint8Array(hashBuffer));
}

export async function computeAllHashes(bytes: Uint8Array): Promise<HashBundle> {
    const [sha1, sha256, sha384, sha512] = await Promise.all([
        digestWebCrypto('SHA-1', bytes),
        digestWebCrypto('SHA-256', bytes),
        digestWebCrypto('SHA-384', bytes),
        digestWebCrypto('SHA-512', bytes),
    ]);

    return {
        md5: computeMd5(bytes),
        sha1,
        sha256,
        sha384,
        sha512,
        crc32: computeCrc32(bytes),
    };
}

export async function computeAllHashesFromText(text: string): Promise<HashBundle> {
    return computeAllHashes(textEncoder.encode(text));
}

export interface DecodeCandidate {
    id: string;
    label: string;
    output: string;
}

export interface DecodeAllResult {
    candidates: DecodeCandidate[];
    oneWayHash: { id: HashAlgorithmId; label: string; message: string } | null;
}

export function decodeAllPossible(input: string): DecodeAllResult {
    const trimmed = input.trim();
    if (!trimmed) {
        return { candidates: [], oneWayHash: null };
    }

    if (/^[0-9a-fA-F]+$/.test(trimmed)) {
        const hashLengths: Record<
            number,
            { label: string; id: HashAlgorithmId }
        > = {
            32: { label: 'MD5 (Message-Digest Algorithm 5)', id: 'md5' },
            40: { label: 'SHA-1 (160-bit)', id: 'sha1' },
            64: { label: 'SHA-256 (256-bit)', id: 'sha256' },
            96: { label: 'SHA-384 (384-bit)', id: 'sha384' },
            128: { label: 'SHA-512 (512-bit)', id: 'sha512' },
        };
        const hashMatch = hashLengths[trimmed.length];
        if (hashMatch) {
            return {
                candidates: [],
                oneWayHash: {
                    id: hashMatch.id,
                    label: hashMatch.label,
                    message: `${hashMatch.label} detected. Cryptographic hashes are one-way and cannot be decoded.`,
                },
            };
        }
    }

    const candidates: DecodeCandidate[] = [];

    if (/^data:[^;]+;base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
        const payload = trimmed.slice(trimmed.indexOf(',') + 1);
        try {
            const decoded = decodeBase64(payload);
            if (isPrintableUtf8(decoded)) {
                candidates.push({
                    id: 'data-uri',
                    label: 'Data URI (Base64)',
                    output: decoded,
                });
            }
        } catch {
        }
    }

    if (/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(trimmed)) {
        try {
            candidates.push({
                id: 'jwt',
                label: 'JWT Token (Header & Payload)',
                output: decodeJwt(trimmed),
            });
        } catch {
        }
    }

    if (/^(?:[01]{8}\s*)+$/.test(trimmed)) {
        try {
            const decoded = decodeBinary(trimmed);
            if (isPrintableUtf8(decoded)) {
                candidates.push({
                    id: 'binary',
                    label: 'Binary (8-bit)',
                    output: decoded,
                });
            }
        } catch {
        }
    }

    if (/%[0-9a-fA-F]{2}/.test(trimmed)) {
        try {
            const decoded = decodeUrl(trimmed);
            if (decoded !== trimmed) {
                candidates.push({
                    id: 'url',
                    label: 'URL Decode',
                    output: decoded,
                });
            }
        } catch {
        }
    }

    if (/\\u(?:\{[0-9a-fA-F]+\}|[0-9a-fA-F]{4})/.test(trimmed)) {
        const decoded = decodeUnicodeEscape(trimmed);
        if (decoded !== trimmed) {
            candidates.push({
                id: 'unicode',
                label: 'Unicode Escape',
                output: decoded,
            });
        }
    }

    if (/&(?:#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos|nbsp);/i.test(trimmed)) {
        const decoded = decodeHtmlEntities(trimmed);
        if (decoded !== trimmed) {
            candidates.push({
                id: 'html',
                label: 'HTML Entities',
                output: decoded,
            });
        }
    }

    if (
        trimmed.length >= 2 &&
        trimmed.length % 2 === 0 &&
        /^(?:0x)?[0-9a-fA-F\s]+$/.test(trimmed)
    ) {
        try {
            const decoded = decodeHex(trimmed);
            if (isPrintableUtf8(decoded)) {
                candidates.push({
                    id: 'hex',
                    label: 'Hexadecimal (Hex)',
                    output: decoded,
                });
            }
        } catch {
        }
    }

    if (
        trimmed.length >= 8 &&
        trimmed.length % 8 === 0 &&
        /^[A-Za-z2-7]+=*$/.test(trimmed)
    ) {
        try {
            const decoded = decodeBase32(trimmed);
            if (isPrintableUtf8(decoded)) {
                candidates.push({
                    id: 'base32',
                    label: 'Base32 (RFC 4648)',
                    output: decoded,
                });
            }
        } catch {
        }
    }

    if (/^[A-Za-z0-9+/\s]+={0,2}$/.test(trimmed)) {
        const compact = trimmed.replace(/\s+/g, '');
        if (compact.length >= 4 && compact.length % 4 === 0) {
            try {
                const decoded = decodeBase64(compact);
                if (isPrintableUtf8(decoded)) {
                    candidates.push({
                        id: 'base64',
                        label: 'Base64',
                        output: decoded,
                    });
                }
            } catch {
            }
        }
    }

    if (/^[A-Za-z0-9_-]+$/.test(trimmed) && trimmed.length >= 2) {
        try {
            const decoded = decodeBase64Url(trimmed);
            if (
                isPrintableUtf8(decoded) &&
                !candidates.some(
                    (c) => c.id === 'base64' && c.output === decoded,
                )
            ) {
                candidates.push({
                    id: 'base64url',
                    label: 'Base64URL',
                    output: decoded,
                });
            }
        } catch {
        }
    }

    if (/[a-zA-Z]/.test(trimmed)) {
        const rot = encodeRot13(trimmed);
        if (rot !== trimmed) {
            candidates.push({
                id: 'rot13',
                label: 'ROT13 Cipher',
                output: rot,
            });
        }
    }

    return { candidates, oneWayHash: null };
}

export interface SaltedCryptoBundle {
    saltedSha256: string;
    hmacSha256: string;
}

export async function computeSaltedHashes(
    text: string,
    salt: string,
): Promise<SaltedCryptoBundle> {
    const saltedBytes = textEncoder.encode(`${salt}:${text}`);
    const saltedSha256 = await digestWebCrypto('SHA-256', saltedBytes);

    const keyBytes = textEncoder.encode(salt || 'default-salt');
    const keyCopy = new Uint8Array(keyBytes.byteLength);
    keyCopy.set(keyBytes);

    const cryptoKey = await crypto.subtle.importKey(
        'raw',
        keyCopy.buffer,
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign'],
    );
    const msgBytes = textEncoder.encode(text);
    const msgCopy = new Uint8Array(msgBytes.byteLength);
    msgCopy.set(msgBytes);
    const sig = await crypto.subtle.sign('HMAC', cryptoKey, msgCopy.buffer);

    return {
        saltedSha256,
        hmacSha256: bytesToHex(new Uint8Array(sig)),
    };
}

export const DEFAULT_CRYPTO_ROUNDS = 12;
export const MIN_CRYPTO_ROUNDS = 4;
export const MAX_CRYPTO_ROUNDS = 18;

export function clampCryptoRounds(rounds: number): number {
    if (!Number.isFinite(rounds)) {
        return DEFAULT_CRYPTO_ROUNDS;
    }
    return Math.min(
        MAX_CRYPTO_ROUNDS,
        Math.max(MIN_CRYPTO_ROUNDS, Math.round(rounds)),
    );
}

export function roundsToIterations(rounds: number): number {
    return Math.pow(2, clampCryptoRounds(rounds));
}

async function deriveAesKey(
    salt: string,
    rounds: number = DEFAULT_CRYPTO_ROUNDS,
): Promise<CryptoKey> {
    const rawPass = textEncoder.encode(salt || 'universal-convertor-default');
    const passCopy = new Uint8Array(rawPass.byteLength);
    passCopy.set(rawPass);

    const baseKey = await crypto.subtle.importKey(
        'raw',
        passCopy.buffer,
        'PBKDF2',
        false,
        ['deriveKey'],
    );

    const saltBytes = textEncoder.encode(`uc-salt:${salt}`);
    const saltCopy = new Uint8Array(saltBytes.byteLength);
    saltCopy.set(saltBytes);

    return crypto.subtle.deriveKey(
        {
            name: 'PBKDF2',
            salt: saltCopy.buffer,
            iterations: roundsToIterations(rounds),
            hash: 'SHA-256',
        },
        baseKey,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt'],
    );
}

export async function encryptAesGcmWithSalt(
    plaintext: string,
    salt: string,
    rounds: number = DEFAULT_CRYPTO_ROUNDS,
): Promise<string> {
    if (!salt) {
        throw new Error('Salt is required for AES-256-GCM encryption');
    }
    const key = await deriveAesKey(salt, rounds);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = textEncoder.encode(plaintext);
    const dataCopy = new Uint8Array(data.byteLength);
    dataCopy.set(data);

    const encrypted = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        key,
        dataCopy.buffer,
    );

    return `uc-aes-v1:${bytesToBase64Url(iv)}:${bytesToBase64Url(new Uint8Array(encrypted))}`;
}

export async function decryptAesGcmWithSalt(
    token: string,
    salt: string,
    rounds: number = DEFAULT_CRYPTO_ROUNDS,
): Promise<string> {
    if (!salt) {
        throw new Error('Salt is required for AES-256-GCM decryption');
    }
    const parts = token.trim().split(':');
    if (parts.length !== 3 || parts[0] !== 'uc-aes-v1') {
        throw new Error('Invalid AES-256-GCM ciphertext format');
    }
    const iv = base64ToBytes(
        parts[1].replace(/-/g, '+').replace(/_/g, '/') +
            '='.repeat((4 - (parts[1].length % 4)) % 4),
    );
    const cipherBytes = base64ToBytes(
        parts[2].replace(/-/g, '+').replace(/_/g, '/') +
            '='.repeat((4 - (parts[2].length % 4)) % 4),
    );

    const ivCopy = new Uint8Array(iv.byteLength);
    ivCopy.set(iv);
    const cipherCopy = new Uint8Array(cipherBytes.byteLength);
    cipherCopy.set(cipherBytes);

    const key = await deriveAesKey(salt, rounds);
    const decrypted = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: ivCopy },
        key,
        cipherCopy.buffer,
    );
    return textDecoder.decode(new Uint8Array(decrypted));
}

export function generateRandomSalt(byteLength: number = 16): string {
    const bytes = crypto.getRandomValues(new Uint8Array(byteLength));
    return bytesToHex(bytes);
}
