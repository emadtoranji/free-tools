import { computeMd5 } from './encodeConverter.ts';

export type UuidVersion = 'v1' | 'v3' | 'v4' | 'v5' | 'v6' | 'v7';

export type UuidNamespacePreset = 'dns' | 'url' | 'oid' | 'x500';

export interface UuidFormatOptions {
  uppercase: boolean;
  hyphens: boolean;
  braces: boolean;
  urn: boolean;
}

export interface UuidInspection {
  valid: boolean;
  canonical: string;
  version: number | null;
  versionLabel: string;
  variantLabel: string;
  timestampIso: string | null;
  error: string | null;
}

export const NIL_UUID = '00000000-0000-0000-0000-000000000000';
export const MAX_UUID = 'ffffffff-ffff-ffff-ffff-ffffffffffff';

export const UUID_NAMESPACES: Record<UuidNamespacePreset, string> = {
  dns: '6ba7b810-9dad-11d1-80b4-00c04fd430c8',
  url: '6ba7b811-9dad-11d1-80b4-00c04fd430c8',
  oid: '6ba7b812-9dad-11d1-80b4-00c04fd430c8',
  x500: '6ba7b814-9dad-11d1-80b4-00c04fd430c8',
};

const GREGORIAN_EPOCH_OFFSET_100NS = 122192928000000000n;

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function bytesToUuidString(bytes: Uint8Array): string {
  const hex = bytesToHex(bytes);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export function parseUuidBytes(input: string): Uint8Array | null {
  const cleaned = input
    .trim()
    .replace(/^urn:uuid:/i, '')
    .replace(/^\{|\}$/g, '')
    .replace(/-/g, '')
    .toLowerCase();

  if (!/^[0-9a-f]{32}$/.test(cleaned)) {
    return null;
  }
  return hexToBytes(cleaned);
}

function getGregorianTimestamp100ns(): bigint {
  const ms = BigInt(Date.now());
  const subMs = BigInt(Math.floor(Math.random() * 10000));
  return ms * 10000n + GREGORIAN_EPOCH_OFFSET_100NS + subMs;
}

export function generateUuidV1(): string {
  const timestamp = getGregorianTimestamp100ns();
  const timeLow = Number(timestamp & 0xffffffffn);
  const timeMid = Number((timestamp >> 32n) & 0xffffn);
  const timeHi = Number((timestamp >> 48n) & 0x0fffn);

  const randomBytes = new Uint8Array(8);
  globalThis.crypto.getRandomValues(randomBytes);

  const bytes = new Uint8Array(16);
  bytes[0] = (timeLow >>> 24) & 0xff;
  bytes[1] = (timeLow >>> 16) & 0xff;
  bytes[2] = (timeLow >>> 8) & 0xff;
  bytes[3] = timeLow & 0xff;

  bytes[4] = (timeMid >>> 8) & 0xff;
  bytes[5] = timeMid & 0xff;

  bytes[6] = ((timeHi >>> 8) & 0x0f) | 0x10;
  bytes[7] = timeHi & 0xff;

  bytes[8] = (randomBytes[0] & 0x3f) | 0x80;
  bytes[9] = randomBytes[1];

  bytes[10] = randomBytes[2] | 0x01;
  bytes[11] = randomBytes[3];
  bytes[12] = randomBytes[4];
  bytes[13] = randomBytes[5];
  bytes[14] = randomBytes[6];
  bytes[15] = randomBytes[7];

  return bytesToUuidString(bytes);
}

export function generateUuidV6(): string {
  const timestamp = getGregorianTimestamp100ns();
  const timeHigh = Number((timestamp >> 28n) & 0xffffffffn);
  const timeMid = Number((timestamp >> 12n) & 0xffffn);
  const timeLow = Number(timestamp & 0x0fffn);

  const randomBytes = new Uint8Array(8);
  globalThis.crypto.getRandomValues(randomBytes);

  const bytes = new Uint8Array(16);
  bytes[0] = (timeHigh >>> 24) & 0xff;
  bytes[1] = (timeHigh >>> 16) & 0xff;
  bytes[2] = (timeHigh >>> 8) & 0xff;
  bytes[3] = timeHigh & 0xff;

  bytes[4] = (timeMid >>> 8) & 0xff;
  bytes[5] = timeMid & 0xff;

  bytes[6] = ((timeLow >>> 8) & 0x0f) | 0x60;
  bytes[7] = timeLow & 0xff;

  bytes[8] = (randomBytes[0] & 0x3f) | 0x80;
  bytes[9] = randomBytes[1];

  bytes[10] = randomBytes[2] | 0x01;
  bytes[11] = randomBytes[3];
  bytes[12] = randomBytes[4];
  bytes[13] = randomBytes[5];
  bytes[14] = randomBytes[6];
  bytes[15] = randomBytes[7];

  return bytesToUuidString(bytes);
}

export function generateUuidV4(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  return bytesToUuidString(bytes);
}

export function generateUuidV7(): string {
  const ms = BigInt(Date.now());
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);

  bytes[0] = Number((ms >> 40n) & 0xffn);
  bytes[1] = Number((ms >> 32n) & 0xffn);
  bytes[2] = Number((ms >> 24n) & 0xffn);
  bytes[3] = Number((ms >> 16n) & 0xffn);
  bytes[4] = Number((ms >> 8n) & 0xffn);
  bytes[5] = Number(ms & 0xffn);

  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  return bytesToUuidString(bytes);
}

export function generateUuidV3(namespaceUuid: string, name: string): string {
  const nsBytes = parseUuidBytes(namespaceUuid) ?? parseUuidBytes(UUID_NAMESPACES.dns);
  if (!nsBytes) {
    return NIL_UUID;
  }
  const nameBytes = new TextEncoder().encode(name);
  const combined = new Uint8Array(nsBytes.length + nameBytes.length);
  combined.set(nsBytes, 0);
  combined.set(nameBytes, nsBytes.length);

  const md5Hex = computeMd5(combined);
  const hashBytes = hexToBytes(md5Hex);
  hashBytes[6] = (hashBytes[6] & 0x0f) | 0x30;
  hashBytes[8] = (hashBytes[8] & 0x3f) | 0x80;

  return bytesToUuidString(hashBytes);
}

export async function generateUuidV5(
  namespaceUuid: string,
  name: string,
): Promise<string> {
  const nsBytes = parseUuidBytes(namespaceUuid) ?? parseUuidBytes(UUID_NAMESPACES.dns);
  if (!nsBytes) {
    return NIL_UUID;
  }
  const nameBytes = new TextEncoder().encode(name);
  const combined = new Uint8Array(nsBytes.length + nameBytes.length);
  combined.set(nsBytes, 0);
  combined.set(nameBytes, nsBytes.length);

  const digest = await globalThis.crypto.subtle.digest('SHA-1', combined);
  const hashBytes = new Uint8Array(digest).slice(0, 16);
  hashBytes[6] = (hashBytes[6] & 0x0f) | 0x50;
  hashBytes[8] = (hashBytes[8] & 0x3f) | 0x80;

  return bytesToUuidString(hashBytes);
}

export function formatUuid(
  uuid: string,
  options: UuidFormatOptions,
): string {
  const bytes = parseUuidBytes(uuid);
  if (!bytes) {
    return uuid;
  }
  let result = bytesToUuidString(bytes);
  if (!options.hyphens) {
    result = result.replace(/-/g, '');
  }
  if (options.uppercase) {
    result = result.toUpperCase();
  }
  if (options.braces) {
    result = `{${result}}`;
  }
  if (options.urn) {
    result = `urn:uuid:${result}`;
  }
  return result;
}

export function inspectUuid(raw: string): UuidInspection {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      valid: false,
      canonical: '',
      version: null,
      versionLabel: '',
      variantLabel: '',
      timestampIso: null,
      error: null,
    };
  }

  const bytes = parseUuidBytes(trimmed);
  if (!bytes) {
    return {
      valid: false,
      canonical: '',
      version: null,
      versionLabel: '',
      variantLabel: '',
      timestampIso: null,
      error: 'Invalid UUID format. Expected 32 hexadecimal characters.',
    };
  }

  const canonical = bytesToUuidString(bytes);
  if (canonical === NIL_UUID) {
    return {
      valid: true,
      canonical,
      version: 0,
      versionLabel: 'Nil UUID (All Zeros)',
      variantLabel: 'RFC 4122 / RFC 9562',
      timestampIso: null,
      error: null,
    };
  }

  if (canonical === MAX_UUID) {
    return {
      valid: true,
      canonical,
      version: 15,
      versionLabel: 'Max UUID (All Ones)',
      variantLabel: 'RFC 9562',
      timestampIso: null,
      error: null,
    };
  }

  const version = (bytes[6] & 0xf0) >>> 4;
  const variantByte = bytes[8];
  let variantLabel = 'Unknown';
  if ((variantByte & 0x80) === 0) {
    variantLabel = 'NCS (Backward Compatibility)';
  } else if ((variantByte & 0xc0) === 0x80) {
    variantLabel = 'RFC 4122 / RFC 9562';
  } else if ((variantByte & 0xe0) === 0xc0) {
    variantLabel = 'Microsoft COM / DCOM';
  } else {
    variantLabel = 'Reserved for Future Definition';
  }

  const versionNames: Record<number, string> = {
    1: 'Version 1 (Gregorian Time-based)',
    2: 'Version 2 (DCE Security)',
    3: 'Version 3 (Name-based MD5)',
    4: 'Version 4 (Random)',
    5: 'Version 5 (Name-based SHA-1)',
    6: 'Version 6 (Reordered Time-based)',
    7: 'Version 7 (Unix Epoch Time-based)',
    8: 'Version 8 (Custom)',
  };

  let timestampIso: string | null = null;
  if (version === 7) {
    const ms =
      (BigInt(bytes[0]) << 40n) |
      (BigInt(bytes[1]) << 32n) |
      (BigInt(bytes[2]) << 24n) |
      (BigInt(bytes[3]) << 16n) |
      (BigInt(bytes[4]) << 8n) |
      BigInt(bytes[5]);
    const date = new Date(Number(ms));
    if (!Number.isNaN(date.getTime())) {
      timestampIso = date.toISOString();
    }
  } else if (version === 1) {
    const timeLow =
      (BigInt(bytes[0]) << 24n) |
      (BigInt(bytes[1]) << 16n) |
      (BigInt(bytes[2]) << 8n) |
      BigInt(bytes[3]);
    const timeMid = (BigInt(bytes[4]) << 8n) | BigInt(bytes[5]);
    const timeHi = (BigInt(bytes[6] & 0x0f) << 8n) | BigInt(bytes[7]);
    const ticks = (timeHi << 48n) | (timeMid << 32n) | timeLow;
    const unixMs = (ticks - GREGORIAN_EPOCH_OFFSET_100NS) / 10000n;
    const date = new Date(Number(unixMs));
    if (!Number.isNaN(date.getTime())) {
      timestampIso = date.toISOString();
    }
  } else if (version === 6) {
    const timeHigh =
      (BigInt(bytes[0]) << 24n) |
      (BigInt(bytes[1]) << 16n) |
      (BigInt(bytes[2]) << 8n) |
      BigInt(bytes[3]);
    const timeMid = (BigInt(bytes[4]) << 8n) | BigInt(bytes[5]);
    const timeLow = (BigInt(bytes[6] & 0x0f) << 8n) | BigInt(bytes[7]);
    const ticks = (timeHigh << 28n) | (timeMid << 12n) | timeLow;
    const unixMs = (ticks - GREGORIAN_EPOCH_OFFSET_100NS) / 10000n;
    const date = new Date(Number(unixMs));
    if (!Number.isNaN(date.getTime())) {
      timestampIso = date.toISOString();
    }
  }

  return {
    valid: true,
    canonical,
    version,
    versionLabel: versionNames[version] ?? `Version ${version}`,
    variantLabel,
    timestampIso,
    error: null,
  };
}
