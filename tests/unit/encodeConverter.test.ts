import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
    encodeBase64,
    decodeBase64,
    encodeBase64Url,
    decodeBase64Url,
    encodeUrl,
    decodeUrl,
    encodeHex,
    decodeHex,
    encodeBinary,
    decodeBinary,
    encodeBase32,
    decodeBase32,
    encodeHtmlEntities,
    decodeHtmlEntities,
    encodeUnicodeEscape,
    decodeUnicodeEscape,
    encodeRot13,
    computeMd5,
    computeCrc32,
    computeAllHashesFromText,
    detectAndDecode,
    decodeAllPossible,
    computeSaltedHashes,
    encryptAesGcmWithSalt,
    decryptAesGcmWithSalt,
    generateRandomSalt,
} from '../../src/utils/encodeConverter.ts';

describe('encodeConverter - Encoding, Decoding & Hashing Test Suite', () => {
    it('encodes and decodes Base64, Base64URL, and URL with UTF-8 characters', () => {
        const sample = 'Hello سلام 🌍!';
        assert.equal(decodeBase64(encodeBase64(sample)), sample);
        assert.equal(decodeBase64Url(encodeBase64Url(sample)), sample);
        assert.equal(decodeUrl(encodeUrl(sample)), sample);
    });

    it('encodes and decodes Hex, Binary, Base32, HTML Entities, Unicode, and ROT13', () => {
        const sample = 'Test <123>';
        assert.equal(decodeHex(encodeHex(sample)), sample);
        assert.equal(decodeBinary(encodeBinary(sample)), sample);
        assert.equal(decodeBase32(encodeBase32(sample)), sample);
        assert.equal(decodeHtmlEntities(encodeHtmlEntities(sample)), sample);
        assert.equal(decodeUnicodeEscape(encodeUnicodeEscape('سلام')), 'سلام');
        assert.equal(encodeRot13(encodeRot13('HelloWorld')), 'HelloWorld');
    });

    it('computes RFC 1321 MD5, CRC32, and Web Crypto SHA hashes accurately', async () => {
        const encoder = new TextEncoder();
        assert.equal(
            computeMd5(encoder.encode('')),
            'd41d8cd98f00b204e9800998ecf8427e',
        );
        assert.equal(
            computeMd5(encoder.encode('abc')),
            '900150983cd24fb0d6963f7d28e17f72',
        );
        assert.equal(computeCrc32(encoder.encode('123456789')), 'cbf43926');

        const hashes = await computeAllHashesFromText('hello');
        assert.equal(hashes.md5, '5d41402abc4b2a76b9719d911017c592');
        assert.equal(
            hashes.sha256,
            '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824',
        );
        assert.equal(hashes.sha1.length, 40);
        assert.equal(hashes.sha384.length, 96);
        assert.equal(hashes.sha512.length, 128);
    });

    it('auto-detects reversible encodings and rejects one-way hashes cleanly', () => {
        const b64 = detectAndDecode('SGVsbG8gV29ybGQh');
        assert.equal(b64.ok, true);
        assert.equal(b64.detectedId, 'base64');
        assert.equal(b64.output, 'Hello World!');

        const url = detectAndDecode('hello%20world%21');
        assert.equal(url.ok, true);
        assert.equal(url.detectedId, 'url');
        assert.equal(url.output, 'hello world!');

        const md5 = detectAndDecode('5d41402abc4b2a76b9719d911017c592');
        assert.equal(md5.ok, false);
        assert.equal(md5.isOneWayHash, true);
        assert.equal(md5.detectedId, 'md5');

        const sha256 = detectAndDecode(
            '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824',
        );
        assert.equal(sha256.ok, false);
        assert.equal(sha256.isOneWayHash, true);
        assert.equal(sha256.detectedId, 'sha256');
    });

    it('handles empty and malformed inputs safely', () => {
        const empty = detectAndDecode('   ');
        assert.equal(empty.ok, false);
        assert.equal(empty.detectedId, 'unknown');

        assert.throws(() => decodeHex('xyz'));
        assert.throws(() => decodeBinary('101'));
        assert.throws(() => decodeBase32('1111!'));
    });

    it('returns only valid decoded candidates in decodeAllPossible and flags one-way hashes', () => {
        const res = decodeAllPossible('SGVsbG8gV29ybGQh');
        assert.equal(res.oneWayHash, null);
        assert.ok(res.candidates.some((c) => c.id === 'base64' && c.output === 'Hello World!'));

        const md5Res = decodeAllPossible('5d41402abc4b2a76b9719d911017c592');
        assert.equal(md5Res.candidates.length, 0);
        assert.ok(md5Res.oneWayHash);
        assert.equal(md5Res.oneWayHash.id, 'md5');
    });

    it('encrypts, decrypts, and computes salted hashes with configurable salt', async () => {
        const salt = generateRandomSalt(12);
        assert.equal(salt.length, 24);

        const salted = await computeSaltedHashes('secret-data', salt);
        assert.equal(salted.saltedSha256.length, 64);
        assert.equal(salted.hmacSha256.length, 64);

        const cipher = await encryptAesGcmWithSalt('Hello Salt!', salt, 12);
        assert.ok(cipher.startsWith('uc-aes-v1:'));
        const plain = await decryptAesGcmWithSalt(cipher, salt, 12);
        assert.equal(plain, 'Hello Salt!');

        await assert.rejects(() => decryptAesGcmWithSalt(cipher, 'wrong-salt', 12));
        await assert.rejects(() => decryptAesGcmWithSalt(cipher, salt, 10));
    });
});
