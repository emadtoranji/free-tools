<div align="center">

<img src="public/images/logo/logo.webp" alt="Universal Convertor Logo" width="84" height="84" />

# Universal Convertor

**100% Free, Client-Side Suite for Files, Images, PDFs, Dates, Colors & Cryptography.**  
Everything executes locally in your browser memory — **zero server uploads, zero tracking, complete offline capability.**

[![License: Unlicense](https://img.shields.io/badge/license-Unlicense-blue.svg?style=for-the-badge)](https://unlicense.org/)
[![React](https://img.shields.io/badge/React_19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_v4-38BDF8?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Privacy: no uploads](https://img.shields.io/badge/Privacy-Zero_Uploads-10b981.svg?style=for-the-badge)](https://github.com/emadtoranji/universal-convertor)

[Files & Images](https://convertor.apidevelopers.ir/) ·
[Date Converter](https://convertor.apidevelopers.ir/date) ·
[Color Converter](https://convertor.apidevelopers.ir/color) ·
[Encode & Crypto](https://convertor.apidevelopers.ir/encode) ·
[Quick Start](#quick-start) ·
[Formats](#supported-formats)

</div>

---

## Core Services

### 1. Files, Images & PDF Converter (`/`)
- **Multi-Threaded Image Engine:** Convert and compress images in a concurrency-limited Web Worker pool (`OffscreenCanvas` + `createImageBitmap`) sized to `navigator.hardwareConcurrency`.
- **Documents & Tabular Data:** Convert Markdown, HTML, plain text, XML, CSV, TSV, and JSON strictly in memory with RFC 4180 quoting and prototype-pollution guards.
- **Batch Packaging:** Package outputs into a fast in-memory ZIP (`fflate`) or merge images into a multi-page PDF (`pdf-lib`) with customizable page sizes and orientations.
- **Magic Bytes & SVG Sanitization:** Every file is verified by its binary signature before decoding, and SVGs are stripped of `<script>`, `<foreignObject>`, event handlers, and unsafe URIs.

### 2. Date & Calendar Converter (`/date`)
- **3-Way Instant Sync:** Synchronize **Solar Hijri (Jalali)**, **Gregorian**, and **Lunar Hijri (Umm al-Qura)** calendars in real time via Julian Day Number (JDN) math, including historical pre-475 Jalali dates.
- **12 Copyable Rich Formats:** ISO 8601 (Gregorian, Jalali, Hijri), Unix Epoch (seconds & milliseconds), ISO 8601 UTC, RFC 2822 / HTTP, Jalali Slash, localized Persian & Arabic strings, Day of Year & ISO Week, and JDN.

### 3. Color Space Converter (`/color`)
- **5-Way Bidirectional Sync:** Convert seamlessly between **HEX / HEX8**, **RGB / RGBA**, **HSL / HSLA**, and **CMYK** with a smart CSS string parser and native color picker.
- **Live Preview & Accessibility:** Inspect alpha transparency over a checkerboard swatch and verify **WCAG 2.1** contrast ratios against white and black text.

### 4. Encode, Decode & Crypto (`/encode`)
- **Live Multi-Format Encoding:** Type once and immediately copy **Base64**, **Base64URL**, **URL (Percent)**, **Hexadecimal**, **8-bit Binary**, **Base32**, **HTML Entities**, **Unicode Escape**, and **ROT13**.
- **Smart Filtered Auto-Decode:** Automatically runs all decoders and displays **only** matching outputs (including **JWT** header/payload inspection and **Data URIs**), while identifying one-way hashes (**MD5**, **SHA-1/256/384/512**).
- **Offline File & Text Hashing:** Compute **MD5 (Message-Digest Algorithm 5)**, **SHA-1**, **SHA-256**, **SHA-384**, **SHA-512**, and **CRC32** checksums, plus file-to-Base64 / Data URI locally.
- **Salted Cryptography (`AES-256-GCM`):** Encrypt and decrypt text offline via `PBKDF2-SHA256` + `AES-256-GCM` with configurable **Salt** and **Rounds (`4–18`, default `12`)**, alongside live **Salted SHA-256** and **HMAC-SHA256**.

---

## Supported Formats

| Service | Input Formats | Output Formats & Capabilities |
| --- | --- | --- |
| **Images** | PNG, JPG, JPEG, JFIF, WebP, AVIF, HEIC/HEIF, SVG, BMP, ICO, GIF, TIFF, PSD | WebP, AVIF, PNG, JPEG, ICO (multi-size 16–256px), BMP, TIFF, PDF, ZIP |
| **Documents** | Markdown, HTML, TXT, XML, CSV, TSV, JSON | Markdown, HTML, TXT, XML, CSV, TSV, JSON (pretty / minify / sorted) |
| **Dates** | Solar Hijri (Jalali), Gregorian, Lunar Hijri | 3-way sync + ISO 8601, Unix (s/ms), RFC 2822, Localized FA/AR, Week & JDN |
| **Colors** | HEX, HEX8, RGB, RGBA, HSL, HSLA, CMYK, CSS strings | All 5 color models + Tailwind arbitrary class & WCAG 2.1 contrast |
| **Encode & Crypto** | Plain text, Encoded strings, JWT, Any local file | Base64/URL/32, Hex, Binary, HTML, Unicode, ROT13, MD5, SHA-1/256/384/512, CRC32, AES-256-GCM |

---

## Quick Start

Requirements: **Node.js 24+** and **npm**.

```bash
git clone https://github.com/emadtoranji/universal-convertor.git
cd universal-convertor
npm install
npm run dev
```

Local routes:
- Files & Images: `http://localhost:3000/`
- Date Converter: `http://localhost:3000/date`
- Color Converter: `http://localhost:3000/color`
- Encode & Crypto: `http://localhost:3000/encode`

Verification & Build commands:

```bash
npm run typecheck # TypeScript strict check
npm run lint      # ESLint check
npm test          # Native Node.js unit & security tests
npm run build     # Production static bundle in dist/
```

---

## Privacy & Edge Architecture

- **Zero Server Uploads:** Files and inputs stay strictly in browser memory; `ImageBitmap` instances are closed and `URL.createObjectURL` links are revoked after use.
- **Cloudflare Workers Ready:** Includes `src/worker-edge.ts` and `wrangler.json` with strict CSP, Trusted Types, security headers, and 30-day immutable caching (`max-age=2592000, immutable`) for static assets.

---

## License

This project is released into the public domain under [The Unlicense](LICENSE).  
You can copy, modify, distribute, publish, or sell it for any purpose, personal or commercial, with no royalties.
