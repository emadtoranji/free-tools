export type ReplaceMatchMode = 'plain' | 'escape' | 'regex';

export interface RegexFlags {
  global: boolean;
  caseInsensitive: boolean;
  multiline: boolean;
  dotAll: boolean;
  unicode: boolean;
}

export interface ReplaceRule {
  id: string;
  enabled: boolean;
  find: string;
  replace: string;
  mode: ReplaceMatchMode;
  caseSensitive: boolean;
  wholeWord: boolean;
  flags: RegexFlags;
}

export type CleanupPresetId =
  | 'collapse-spaces'
  | 'trim-lines'
  | 'remove-empty-lines'
  | 'normalize-crlf'
  | 'join-lines-space'
  | 'join-lines-comma'
  | 'strip-zwnj'
  | 'strip-zero-width'
  | 'nbsp-to-space'
  | 'strip-bom'
  | 'arabic-to-persian-chars'
  | 'persian-digits-to-en'
  | 'en-digits-to-persian'
  | 'dedupe-lines'
  | 'sort-lines-asc'
  | 'sort-lines-desc';

export interface SpecialToken {
  id: string;
  label: string;
  token: string;
  escapeSeq: string;
  description: string;
}

export interface MatchRange {
  start: number;
  end: number;
}

export interface RuleExecutionStat {
  ruleId: string;
  matchCount: number;
  error: string | null;
}

export interface TextMetrics {
  characters: number;
  words: number;
  lines: number;
  bytes: number;
  zwnjCount: number;
  newlineCount: number;
}

export interface SingleRuleResult {
  output: string;
  matchCount: number;
  error: string | null;
  inputRanges: MatchRange[];
  outputRanges: MatchRange[];
}

export interface TextReplaceResult {
  output: string;
  totalMatches: number;
  ruleStats: RuleExecutionStat[];
  inputStats: TextMetrics;
  outputStats: TextMetrics;
  inputHighlights: MatchRange[];
  outputHighlights: MatchRange[];
}

export const DEFAULT_REGEX_FLAGS: RegexFlags = {
  global: true,
  caseInsensitive: false,
  multiline: true,
  dotAll: false,
  unicode: true,
};

export const SPECIAL_TOKENS: readonly SpecialToken[] = [
  {
    id: 'newline',
    label: '\\n Newline',
    token: '\n',
    escapeSeq: '\\n',
    description: 'Line feed (U+000A)',
  },
  {
    id: 'crlf',
    label: '\\r\\n CRLF',
    token: '\r\n',
    escapeSeq: '\\r\\n',
    description: 'Windows line ending',
  },
  {
    id: 'tab',
    label: '\\t Tab',
    token: '\t',
    escapeSeq: '\\t',
    description: 'Horizontal tab (U+0009)',
  },
  {
    id: 'zwnj',
    label: 'ZWNJ (Half-Space)',
    token: '\u200C',
    escapeSeq: '\\u200C',
    description: 'Zero-width non-joiner (U+200C)',
  },
  {
    id: 'nbsp',
    label: 'NBSP',
    token: '\u00A0',
    escapeSeq: '\\u00A0',
    description: 'Non-breaking space (U+00A0)',
  },
  {
    id: 'zwsp',
    label: 'ZWSP',
    token: '\u200B',
    escapeSeq: '\\u200B',
    description: 'Zero-width space (U+200B)',
  },
  {
    id: 'rlm',
    label: 'RLM',
    token: '\u200F',
    escapeSeq: '\\u200F',
    description: 'Right-to-left mark (U+200F)',
  },
  {
    id: 'lrm',
    label: 'LRM',
    token: '\u200E',
    escapeSeq: '\\u200E',
    description: 'Left-to-right mark (U+200E)',
  },
];

const MAX_MATCH_ITERATIONS = 200000;
const MAX_HIGHLIGHT_RANGES = 1000;

export function createDefaultRule(id: string): ReplaceRule {
  return {
    id,
    enabled: true,
    find: '',
    replace: '',
    mode: 'escape',
    caseSensitive: true,
    wholeWord: false,
    flags: { ...DEFAULT_REGEX_FLAGS },
  };
}

export function unescapeSpecialSequences(input: string): string {
  if (!input.includes('\\')) {
    return input;
  }

  let result = '';
  let index = 0;

  while (index < input.length) {
    const ch = input[index];
    if (ch !== '\\' || index + 1 >= input.length) {
      result += ch;
      index += 1;
      continue;
    }

    const next = input[index + 1];
    if (next === 'n') {
      result += '\n';
      index += 2;
    } else if (next === 'r') {
      result += '\r';
      index += 2;
    } else if (next === 't') {
      result += '\t';
      index += 2;
    } else if (next === '0') {
      result += '\0';
      index += 2;
    } else if (next === '\\') {
      result += '\\';
      index += 2;
    } else if (next === 'x' && index + 3 < input.length) {
      const hex = input.slice(index + 2, index + 4);
      if (/^[0-9a-fA-F]{2}$/.test(hex)) {
        result += String.fromCharCode(parseInt(hex, 16));
        index += 4;
      } else {
        result += ch;
        index += 1;
      }
    } else if (next === 'u') {
      if (input[index + 2] === '{') {
        const closeBrace = input.indexOf('}', index + 3);
        if (closeBrace !== -1) {
          const hex = input.slice(index + 3, closeBrace);
          if (/^[0-9a-fA-F]{1,6}$/.test(hex)) {
            const codePoint = parseInt(hex, 16);
            if (codePoint <= 0x10ffff) {
              result += String.fromCodePoint(codePoint);
              index = closeBrace + 1;
              continue;
            }
          }
        }
      } else if (index + 5 < input.length) {
        const hex = input.slice(index + 2, index + 6);
        if (/^[0-9a-fA-F]{4}$/.test(hex)) {
          result += String.fromCharCode(parseInt(hex, 16));
          index += 6;
          continue;
        }
      }
      result += ch;
      index += 1;
    } else {
      result += ch;
      index += 1;
    }
  }

  return result;
}

function escapeRegExpLiteral(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildFlagsString(flags: RegexFlags): string {
  let result = '';
  if (flags.global) result += 'g';
  if (flags.caseInsensitive) result += 'i';
  if (flags.multiline) result += 'm';
  if (flags.dotAll) result += 's';
  if (flags.unicode) result += 'u';
  return result;
}

export function computeTextMetrics(text: string): TextMetrics {
  const characters = text.length;
  const trimmed = text.trim();
  const words = trimmed.length === 0 ? 0 : trimmed.split(/\s+/).length;
  const lines = text.length === 0 ? 0 : text.split(/\r\n|\r|\n/).length;
  const bytes = new TextEncoder().encode(text).length;

  let zwnjCount = 0;
  let newlineCount = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code === 0x200c) {
      zwnjCount += 1;
    } else if (code === 0x0a) {
      newlineCount += 1;
    }
  }

  return {
    characters,
    words,
    lines,
    bytes,
    zwnjCount,
    newlineCount,
  };
}

export function applySingleRule(
  text: string,
  rule: ReplaceRule,
  collectHighlights = false,
): SingleRuleResult {
  if (!rule.enabled || rule.find.length === 0) {
    return {
      output: text,
      matchCount: 0,
      error: null,
      inputRanges: [],
      outputRanges: [],
    };
  }

  let regex: RegExp;
  const replacementText =
    rule.mode === 'plain'
      ? rule.replace
      : unescapeSpecialSequences(rule.replace);

  try {
    if (rule.mode === 'regex') {
      const flagStr = buildFlagsString(rule.flags);
      regex = new RegExp(rule.find, flagStr);
    } else {
      const literalFind =
        rule.mode === 'escape'
          ? unescapeSpecialSequences(rule.find)
          : rule.find;
      if (literalFind.length === 0) {
        return {
          output: text,
          matchCount: 0,
          error: null,
          inputRanges: [],
          outputRanges: [],
        };
      }
      const escaped = escapeRegExpLiteral(literalFind);
      const pattern = rule.wholeWord ? `\\b${escaped}\\b` : escaped;
      const flags = rule.caseSensitive ? 'gu' : 'giu';
      regex = new RegExp(pattern, flags);
    }
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Invalid regular expression';
    return {
      output: text,
      matchCount: 0,
      error: message,
      inputRanges: [],
      outputRanges: [],
    };
  }

  const inputRanges: MatchRange[] = [];
  const outputRanges: MatchRange[] = [];
  let matchCount = 0;
  let output = '';
  let lastCursor = 0;

  if (!regex.global) {
    const singleMatch = regex.exec(text);
    if (!singleMatch) {
      return {
        output: text,
        matchCount: 0,
        error: null,
        inputRanges: [],
        outputRanges: [],
      };
    }
    const matchIndex = singleMatch.index;
    const matchStr = singleMatch[0];
    const replacedSegment =
      rule.mode === 'regex'
        ? matchStr.replace(new RegExp(regex.source, regex.flags.replace('g', '')), replacementText)
        : replacementText;

    const before = text.slice(0, matchIndex);
    const after = text.slice(matchIndex + matchStr.length);
    const finalOutput = `${before}${replacedSegment}${after}`;

    if (collectHighlights) {
      inputRanges.push({ start: matchIndex, end: matchIndex + matchStr.length });
      outputRanges.push({
        start: before.length,
        end: before.length + replacedSegment.length,
      });
    }

    return {
      output: finalOutput,
      matchCount: 1,
      error: null,
      inputRanges,
      outputRanges,
    };
  }

  let iterations = 0;
  let match: RegExpExecArray | null = regex.exec(text);

  while (match !== null) {
    iterations += 1;
    if (iterations > MAX_MATCH_ITERATIONS) {
      return {
        output: text,
        matchCount: 0,
        error: 'Match limit exceeded. Simplify pattern to prevent runaway matching.',
        inputRanges: [],
        outputRanges: [],
      };
    }

    const matchStart = match.index;
    const matchStr = match[0];
    const matchEnd = matchStart + matchStr.length;

    output += text.slice(lastCursor, matchStart);

    let replacedSegment = replacementText;
    if (rule.mode === 'regex') {
      const nonGlobalRegex = new RegExp(
        regex.source,
        regex.flags.replace('g', ''),
      );
      replacedSegment = matchStr.replace(nonGlobalRegex, replacementText);
    }

    const outStart = output.length;
    output += replacedSegment;
    const outEnd = output.length;

    matchCount += 1;

    if (collectHighlights && inputRanges.length < MAX_HIGHLIGHT_RANGES) {
      inputRanges.push({ start: matchStart, end: matchEnd });
      outputRanges.push({ start: outStart, end: outEnd });
    }

    lastCursor = matchEnd;

    if (matchStr.length === 0) {
      if (regex.lastIndex >= text.length) {
        break;
      }
      regex.lastIndex += 1;
    }

    match = regex.exec(text);
  }

  output += text.slice(lastCursor);

  return {
    output,
    matchCount,
    error: null,
    inputRanges,
    outputRanges,
  };
}

export function runReplacePipeline(
  text: string,
  rules: readonly ReplaceRule[],
  options?: { collectHighlights?: boolean },
): TextReplaceResult {
  const collectHighlights = options?.collectHighlights ?? false;
  let current = text;
  let totalMatches = 0;
  const ruleStats: RuleExecutionStat[] = [];
  let inputHighlights: MatchRange[] = [];
  let outputHighlights: MatchRange[] = [];

  for (let i = 0; i < rules.length; i += 1) {
    const rule = rules[i];
    const shouldCollect = collectHighlights && i === 0;
    const result = applySingleRule(current, rule, shouldCollect);
    current = result.output;
    totalMatches += result.matchCount;
    ruleStats.push({
      ruleId: rule.id,
      matchCount: result.matchCount,
      error: result.error,
    });
    if (shouldCollect) {
      inputHighlights = result.inputRanges;
    }
    if (collectHighlights && i === rules.length - 1) {
      outputHighlights = result.outputRanges;
    }
  }

  if (collectHighlights && rules.length === 1) {
    const first = applySingleRule(text, rules[0], true);
    inputHighlights = first.inputRanges;
    outputHighlights = first.outputRanges;
  }

  return {
    output: current,
    totalMatches,
    ruleStats,
    inputStats: computeTextMetrics(text),
    outputStats: computeTextMetrics(current),
    inputHighlights,
    outputHighlights,
  };
}

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function applyCleanupPreset(
  text: string,
  presetId: CleanupPresetId,
): string {
  switch (presetId) {
    case 'collapse-spaces':
      return text.replace(/[^\S\r\n]+/g, ' ');
    case 'trim-lines':
      return text
        .split(/\r\n|\r|\n/)
        .map((line) => line.trim())
        .join('\n');
    case 'remove-empty-lines':
      return text
        .split(/\r\n|\r|\n/)
        .filter((line) => line.trim().length > 0)
        .join('\n');
    case 'normalize-crlf':
      return text.replace(/\r\n|\r/g, '\n');
    case 'join-lines-space':
      return text.replace(/\s*(?:\r\n|\r|\n)+\s*/g, ' ').trim();
    case 'join-lines-comma':
      return text
        .split(/\r\n|\r|\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
        .join(', ');
    case 'strip-zwnj':
      return text.replace(/\u200C/g, ' ');
    case 'strip-zero-width':
      return text.replace(/[\u200B-\u200F\uFEFF]/g, '');
    case 'nbsp-to-space':
      return text.replace(/\u00A0/g, ' ');
    case 'strip-bom':
      return text.replace(/^\uFEFF/, '');
    case 'arabic-to-persian-chars':
      return text.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/ة/g, 'ه');
    case 'persian-digits-to-en': {
      let out = text;
      for (let d = 0; d < 10; d += 1) {
        out = out
          .split(PERSIAN_DIGITS[d])
          .join(String(d))
          .split(ARABIC_DIGITS[d])
          .join(String(d));
      }
      return out;
    }
    case 'en-digits-to-persian': {
      let out = text;
      for (let d = 0; d < 10; d += 1) {
        out = out.split(String(d)).join(PERSIAN_DIGITS[d]);
      }
      return out;
    }
    case 'dedupe-lines': {
      const seen = new Set<string>();
      const lines = text.split(/\r\n|\r|\n/);
      const unique: string[] = [];
      for (const line of lines) {
        if (!seen.has(line)) {
          seen.add(line);
          unique.push(line);
        }
      }
      return unique.join('\n');
    }
    case 'sort-lines-asc':
      return text
        .split(/\r\n|\r|\n/)
        .sort((a, b) => a.localeCompare(b))
        .join('\n');
    case 'sort-lines-desc':
      return text
        .split(/\r\n|\r|\n/)
        .sort((a, b) => b.localeCompare(a))
        .join('\n');
    default:
      return text;
  }
}

export function visualizeInvisibles(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '\r' && text[i + 1] === '\n') {
      out += '␍↵\n';
      i += 1;
    } else if (ch === '\n') {
      out += '↵\n';
    } else if (ch === '\r') {
      out += '␍\r';
    } else if (ch === '\t') {
      out += '→\t';
    } else if (ch === ' ') {
      out += '·';
    } else if (ch === '\u200C') {
      out += '⟨ZWNJ⟩';
    } else if (ch === '\u00A0') {
      out += '⟨NBSP⟩';
    } else if (ch === '\u200B') {
      out += '⟨ZWSP⟩';
    } else if (ch === '\u200E') {
      out += '⟨LRM⟩';
    } else if (ch === '\u200F') {
      out += '⟨RLM⟩';
    } else if (ch === '\uFEFF') {
      out += '⟨BOM⟩';
    } else {
      out += ch;
    }
  }
  return out;
}
