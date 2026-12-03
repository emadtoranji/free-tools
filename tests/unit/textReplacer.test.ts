import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCleanupPreset,
  applySingleRule,
  computeTextMetrics,
  createDefaultRule,
  DEFAULT_REGEX_FLAGS,
  runReplacePipeline,
  unescapeSpecialSequences,
  visualizeInvisibles,
  type ReplaceRule,
} from '../../src/utils/textReplacer.ts';

describe('textReplacer - normal inputs', () => {
  it('unescapes newline, tab, crlf, and unicode sequences', () => {
    assert.equal(unescapeSpecialSequences('a\\nb\\tc'), 'a\nb\tc');
    assert.equal(unescapeSpecialSequences('a\\r\\nb'), 'a\r\nb');
    assert.equal(unescapeSpecialSequences('\\u200C'), '\u200C');
    assert.equal(unescapeSpecialSequences('\\u{1F680}'), '🚀');
    assert.equal(unescapeSpecialSequences('\\x41'), 'A');
  });

  it('replaces newlines and ZWNJ in escape mode', () => {
    const rule: ReplaceRule = {
      ...createDefaultRule('r1'),
      find: '\\n',
      replace: ', ',
      mode: 'escape',
    };
    const res = applySingleRule('one\ntwo\nthree', rule, true);
    assert.equal(res.error, null);
    assert.equal(res.matchCount, 2);
    assert.equal(res.output, 'one, two, three');
    assert.equal(res.inputRanges.length, 2);
    assert.equal(res.outputRanges.length, 2);

    const zwnjRule: ReplaceRule = {
      ...createDefaultRule('r2'),
      find: '\\u200C',
      replace: ' ',
      mode: 'escape',
    };
    const zwnjRes = applySingleRule('می\u200Cروم به خانه', zwnjRule);
    assert.equal(zwnjRes.output, 'می روم به خانه');
    assert.equal(zwnjRes.matchCount, 1);
  });

  it('supports regex mode with capture groups and flags', () => {
    const rule: ReplaceRule = {
      ...createDefaultRule('r3'),
      find: '(\\w+)=(\\d+)',
      replace: '"$1": $2',
      mode: 'regex',
      flags: { ...DEFAULT_REGEX_FLAGS },
    };
    const res = applySingleRule('foo=10 bar=20', rule);
    assert.equal(res.error, null);
    assert.equal(res.matchCount, 2);
    assert.equal(res.output, '"foo": 10 "bar": 20');
  });

  it('chains multiple rules sequentially in runReplacePipeline', () => {
    const rules: ReplaceRule[] = [
      {
        ...createDefaultRule('r1'),
        find: '\\r\\n',
        replace: '\\n',
        mode: 'escape',
      },
      {
        ...createDefaultRule('r2'),
        find: '\\s{2,}',
        replace: ' ',
        mode: 'regex',
      },
    ];
    const res = runReplacePipeline('a  b\r\nc   d', rules, {
      collectHighlights: true,
    });
    assert.equal(res.output, 'a b\nc d');
    assert.equal(res.totalMatches, 3);
    assert.equal(res.inputStats.newlineCount, 1);
  });

  it('applies cleanup presets accurately', () => {
    assert.equal(
      applyCleanupPreset('hello   world\t\there', 'collapse-spaces'),
      'hello world here',
    );
    assert.equal(
      applyCleanupPreset('  a  \n\n  b  \n', 'remove-empty-lines'),
      '  a  \n  b  ',
    );
    assert.equal(
      applyCleanupPreset('علي كتاب مدرسة', 'arabic-to-persian-chars'),
      'علی کتاب مدرسه',
    );
    assert.equal(
      applyCleanupPreset('۱۲۳۴۵', 'persian-digits-to-en'),
      '12345',
    );
    assert.equal(
      applyCleanupPreset('b\na\nb\nc', 'dedupe-lines'),
      'b\na\nc',
    );
  });

  it('visualizes invisible characters clearly', () => {
    const visual = visualizeInvisibles('a b\t\u200C\n');
    assert.equal(visual, 'a·b→\t⟨ZWNJ⟩↵\n');
  });
});

describe('textReplacer - empty and boundary inputs', () => {
  it('handles empty text and empty find patterns safely', () => {
    const rule = createDefaultRule('empty');
    const res = applySingleRule('', rule);
    assert.equal(res.output, '');
    assert.equal(res.matchCount, 0);
    assert.equal(res.error, null);

    const metrics = computeTextMetrics('');
    assert.deepEqual(metrics, {
      characters: 0,
      words: 0,
      lines: 0,
      bytes: 0,
      zwnjCount: 0,
      newlineCount: 0,
    });
  });

  it('skips disabled rules in pipeline', () => {
    const rule: ReplaceRule = {
      ...createDefaultRule('disabled'),
      enabled: false,
      find: 'foo',
      replace: 'bar',
    };
    const res = runReplacePipeline('foo baz', [rule]);
    assert.equal(res.output, 'foo baz');
    assert.equal(res.totalMatches, 0);
  });
});

describe('textReplacer - malformed inputs', () => {
  it('returns an error for invalid regex syntax without throwing', () => {
    const rule: ReplaceRule = {
      ...createDefaultRule('bad-regex'),
      find: '[unclosed',
      replace: 'x',
      mode: 'regex',
    };
    const res = applySingleRule('test input', rule);
    assert.ok(typeof res.error === 'string' && res.error.length > 0);
    assert.equal(res.output, 'test input');
  });

  it('handles malformed escape sequences literally', () => {
    assert.equal(unescapeSpecialSequences('\\u12'), '\\u12');
    assert.equal(unescapeSpecialSequences('\\xZZ'), '\\xZZ');
    assert.equal(unescapeSpecialSequences('trail\\'), 'trail\\');
  });

  it('prevents infinite loop on zero-length regex matches', () => {
    const rule: ReplaceRule = {
      ...createDefaultRule('zero-len'),
      find: 'a*',
      replace: 'X',
      mode: 'regex',
    };
    const res = applySingleRule('bbb', rule);
    assert.equal(res.error, null);
    assert.ok(res.matchCount > 0);
  });
});

describe('textReplacer - malicious and attack inputs', () => {
  it('treats script/HTML payloads as inert plain text', () => {
    const payload = '<script>alert(1)</script><img onerror="alert(2)">';
    const rule: ReplaceRule = {
      ...createDefaultRule('xss'),
      find: 'alert',
      replace: 'safe',
      mode: 'plain',
    };
    const res = applySingleRule(payload, rule);
    assert.equal(
      res.output,
      '<script>safe(1)</script><img onerror="safe(2)">',
    );
  });

  it('handles __proto__ and constructor strings without prototype pollution', () => {
    const rule: ReplaceRule = {
      ...createDefaultRule('proto'),
      find: '__proto__',
      replace: 'constructor',
      mode: 'plain',
    };
    const res = applySingleRule('{"__proto__": {"polluted": true}}', rule);
    assert.equal(res.output, '{"constructor": {"polluted": true}}');
    assert.equal(({} as Record<string, unknown>)['polluted'], undefined);
  });
});
