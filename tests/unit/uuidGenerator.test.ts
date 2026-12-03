import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatUuid,
  generateUuidV1,
  generateUuidV3,
  generateUuidV4,
  generateUuidV5,
  generateUuidV6,
  generateUuidV7,
  inspectUuid,
  MAX_UUID,
  NIL_UUID,
  UUID_NAMESPACES,
} from '../../src/utils/uuidGenerator.ts';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('uuidGenerator - normal inputs', () => {
  it('generates valid RFC 4122 / 9562 UUIDs for v1, v4, v6, v7', () => {
    const v1 = generateUuidV1();
    const v4 = generateUuidV4();
    const v6 = generateUuidV6();
    const v7 = generateUuidV7();

    assert.match(v1, UUID_REGEX);
    assert.match(v4, UUID_REGEX);
    assert.match(v6, UUID_REGEX);
    assert.match(v7, UUID_REGEX);

    assert.equal(inspectUuid(v1).version, 1);
    assert.equal(inspectUuid(v4).version, 4);
    assert.equal(inspectUuid(v6).version, 6);
    assert.equal(inspectUuid(v7).version, 7);
  });

  it('generates deterministic UUID v3 and v5 from namespace and name', async () => {
    const v3a = generateUuidV3(UUID_NAMESPACES.dns, 'example.com');
    const v3b = generateUuidV3(UUID_NAMESPACES.dns, 'example.com');
    assert.equal(v3a, v3b);
    assert.equal(inspectUuid(v3a).version, 3);

    const v5a = await generateUuidV5(UUID_NAMESPACES.url, 'https://utils.apidevelopers.ir');
    const v5b = await generateUuidV5(UUID_NAMESPACES.url, 'https://utils.apidevelopers.ir');
    assert.equal(v5a, v5b);
    assert.equal(inspectUuid(v5a).version, 5);
  });

  it('formats UUIDs with uppercase, no-hyphens, braces, and URN', () => {
    const sample = '550e8400-e29b-41d4-a716-446655440000';
    assert.equal(
      formatUuid(sample, {
        uppercase: true,
        hyphens: false,
        braces: true,
        urn: true,
      }),
      'urn:uuid:{550E8400E29B41D4A716446655440000}',
    );
  });

  it('extracts embedded timestamps from v1, v6, and v7 UUIDs', () => {
    const v1Info = inspectUuid(generateUuidV1());
    const v6Info = inspectUuid(generateUuidV6());
    const v7Info = inspectUuid(generateUuidV7());
    assert.ok(v1Info.timestampIso !== null);
    assert.ok(v6Info.timestampIso !== null);
    assert.ok(v7Info.timestampIso !== null);
  });
});

describe('uuidGenerator - empty and boundary inputs', () => {
  it('handles Nil and Max UUIDs accurately', () => {
    const nilInfo = inspectUuid(NIL_UUID);
    assert.equal(nilInfo.valid, true);
    assert.equal(nilInfo.version, 0);

    const maxInfo = inspectUuid(MAX_UUID);
    assert.equal(maxInfo.valid, true);
    assert.equal(maxInfo.version, 15);
  });

  it('handles empty inspect input without error', () => {
    const info = inspectUuid('');
    assert.equal(info.valid, false);
    assert.equal(info.error, null);
  });
});

describe('uuidGenerator - malformed and attack inputs', () => {
  it('rejects malformed strings and XSS payloads in inspectUuid', () => {
    const bad = inspectUuid('not-a-uuid');
    assert.equal(bad.valid, false);
    assert.ok(typeof bad.error === 'string' && bad.error.length > 0);

    const xss = inspectUuid('<script>alert(1)</script>');
    assert.equal(xss.valid, false);
  });

  it('falls back safely when v3/v5 receive an invalid namespace', async () => {
    const v3 = generateUuidV3('invalid-ns', 'test');
    const v5 = await generateUuidV5('invalid-ns', 'test');
    assert.equal(inspectUuid(v3).version, 3);
    assert.equal(inspectUuid(v5).version, 5);
  });
});
