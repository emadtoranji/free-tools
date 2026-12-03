import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Replace from 'lucide-react/icons/replace';
import Plus from 'lucide-react/icons/plus';
import Trash2 from 'lucide-react/icons/trash-2';
import ArrowUp from 'lucide-react/icons/arrow-up';
import ArrowDown from 'lucide-react/icons/arrow-down';
import ArrowLeftRight from 'lucide-react/icons/arrow-left-right';
import Copy from 'lucide-react/icons/copy';
import Check from 'lucide-react/icons/check';
import Download from 'lucide-react/icons/download';
import UploadCloud from 'lucide-react/icons/upload-cloud';
import Eye from 'lucide-react/icons/eye';
import AlertTriangle from 'lucide-react/icons/triangle-alert';
import Wand2 from 'lucide-react/icons/wand-2';
import Power from 'lucide-react/icons/power';
import ShieldCheck from 'lucide-react/icons/shield-check';
import Zap from 'lucide-react/icons/zap';
import FileCheck from 'lucide-react/icons/file-check';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { FaqSection } from '../components/shared/FaqSection';
import { TermsSection } from '../components/shared/TermsSection';
import {
  applyCleanupPreset,
  computeTextMetrics,
  createDefaultRule,
  runReplacePipeline,
  SPECIAL_TOKENS,
  visualizeInvisibles,
  type CleanupPresetId,
  type RegexFlags,
  type ReplaceMatchMode,
  type ReplaceRule,
} from '../utils/textReplacer';
import {
  applyThemeToDocument,
  getOrInitEffectiveTheme,
  setThemeCookie,
  type ThemeMode,
} from '../utils/theme';
import { t } from '../utils/i18n';

const replaceCopy = t.replace;

interface ActiveFieldTarget {
  ruleId: string;
  field: 'find' | 'replace';
}

interface PresetGroup {
  id: string;
  title: string;
  items: readonly CleanupPresetId[];
}

const PRESET_GROUPS: readonly PresetGroup[] = [
  {
    id: 'whitespace',
    title: replaceCopy.presets.groups.whitespace,
    items: [
      'collapse-spaces',
      'trim-lines',
      'remove-empty-lines',
      'normalize-crlf',
      'join-lines-space',
      'join-lines-comma',
    ],
  },
  {
    id: 'invisible',
    title: replaceCopy.presets.groups.invisible,
    items: ['strip-zwnj', 'strip-zero-width', 'nbsp-to-space', 'strip-bom'],
  },
  {
    id: 'persian',
    title: replaceCopy.presets.groups.persian,
    items: [
      'arabic-to-persian-chars',
      'persian-digits-to-en',
      'en-digits-to-persian',
    ],
  },
  {
    id: 'lines',
    title: replaceCopy.presets.groups.lines,
    items: ['dedupe-lines', 'sort-lines-asc', 'sort-lines-desc'],
  },
];

const SAMPLE_TEXT = [
  'Hello\u200Cworld   this is   sample text\u00A0with ZWNJ and   extra spaces.',
  'Line one\twith\ttabs',
  'Line two   with   extra spaces',
  '',
  'user_id=1042  status=active',
  'user_id=2088  status=pending',
  'user_id=2088  status=pending',
].join('\n');

interface RuleRowProps {
  rule: ReplaceRule;
  index: number;
  totalRules: number;
  matchCount: number;
  error: string | null;
  onUpdate: (ruleId: string, patch: Partial<ReplaceRule>) => void;
  onToggleFlag: (ruleId: string, flag: keyof RegexFlags) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onRemove: (ruleId: string) => void;
  onFocusField: (target: ActiveFieldTarget) => void;
}

const RuleRow = React.memo<RuleRowProps>(
  ({
    rule,
    index,
    totalRules,
    matchCount,
    error,
    onUpdate,
    onToggleFlag,
    onMove,
    onRemove,
    onFocusField,
  }): React.ReactElement => {
    const findPlaceholder =
      rule.mode === 'regex'
        ? replaceCopy.workspace.findPlaceholderRegex
        : rule.mode === 'plain'
          ? replaceCopy.workspace.findPlaceholderPlain
          : replaceCopy.workspace.findPlaceholderEscape;

    const handleModeChange = useCallback(
      (e: React.ChangeEvent<HTMLSelectElement>) => {
        const nextMode = e.target.value as ReplaceMatchMode;
        onUpdate(rule.id, { mode: nextMode });
      },
      [onUpdate, rule.id],
    );

    const handleFindChange = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => {
        onUpdate(rule.id, { find: e.target.value });
      },
      [onUpdate, rule.id],
    );

    const handleReplaceChange = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => {
        onUpdate(rule.id, { replace: e.target.value });
      },
      [onUpdate, rule.id],
    );

    const handleFocusFind = useCallback(() => {
      onFocusField({ ruleId: rule.id, field: 'find' });
    }, [onFocusField, rule.id]);

    const handleFocusReplace = useCallback(() => {
      onFocusField({ ruleId: rule.id, field: 'replace' });
    }, [onFocusField, rule.id]);

    return (
      <div
        className={`rounded-2xl border p-3.5 transition-colors ${
          rule.enabled
            ? 'border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950/50'
            : 'border-zinc-200/60 bg-zinc-100/60 opacity-65 dark:border-zinc-800/50 dark:bg-zinc-900/30'
        }`}
      >
        <div className='mb-2.5 flex flex-wrap items-center justify-between gap-2'>
          <div className='flex flex-wrap items-center gap-2'>
            <button
              type='button'
              onClick={() => onUpdate(rule.id, { enabled: !rule.enabled })}
              aria-label={`${replaceCopy.workspace.ruleLabel} ${index + 1} toggle`}
              title={rule.enabled ? 'Disable rule' : 'Enable rule'}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                rule.enabled
                  ? 'border-cyan-600 bg-cyan-600 text-white hover:bg-cyan-500 dark:border-cyan-500 dark:bg-cyan-500 dark:text-zinc-950 dark:hover:bg-cyan-400'
                  : 'border-zinc-300 bg-zinc-200 text-zinc-700 hover:bg-zinc-300 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
              }`}
            >
              <Power className='h-3.5 w-3.5' />
              <span>
                {replaceCopy.workspace.ruleLabel} #{index + 1}
              </span>
            </button>

            <select
              value={rule.mode}
              onChange={handleModeChange}
              aria-label={`Rule ${index + 1} match mode`}
              className='h-8 rounded-xl border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-900 focus:border-cyan-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'
            >
              <option
                value='escape'
                className='bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100'
              >
                {replaceCopy.workspace.modes.escape}
              </option>
              <option
                value='plain'
                className='bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100'
              >
                {replaceCopy.workspace.modes.plain}
              </option>
              <option
                value='regex'
                className='bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100'
              >
                {replaceCopy.workspace.modes.regex}
              </option>
            </select>

            {rule.mode !== 'regex' ? (
              <div className='flex items-center gap-1.5'>
                <button
                  type='button'
                  onClick={() =>
                    onUpdate(rule.id, { caseSensitive: !rule.caseSensitive })
                  }
                  className={`h-8 cursor-pointer rounded-xl border px-2.5 font-mono text-[11px] font-semibold transition-colors ${
                    rule.caseSensitive
                      ? 'border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-500 dark:border-indigo-500 dark:bg-indigo-500 dark:text-zinc-950'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                  title={replaceCopy.workspace.caseSensitive}
                >
                  Aa
                </button>
                <button
                  type='button'
                  onClick={() =>
                    onUpdate(rule.id, { wholeWord: !rule.wholeWord })
                  }
                  className={`h-8 cursor-pointer rounded-xl border px-2.5 font-mono text-[11px] font-semibold transition-colors ${
                    rule.wholeWord
                      ? 'border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-500 dark:border-indigo-500 dark:bg-indigo-500 dark:text-zinc-950'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                  title={replaceCopy.workspace.wholeWord}
                >
                  \bW\b
                </button>
              </div>
            ) : (
              <div className='flex items-center gap-1'>
                {(
                  [
                    ['global', 'g'],
                    ['caseInsensitive', 'i'],
                    ['multiline', 'm'],
                    ['dotAll', 's'],
                    ['unicode', 'u'],
                  ] as const
                ).map(([flagKey, flagChar]) => (
                  <button
                    key={flagKey}
                    type='button'
                    onClick={() => onToggleFlag(rule.id, flagKey)}
                    className={`h-8 w-8 cursor-pointer rounded-xl border font-mono text-[11px] font-bold transition-colors ${
                      rule.flags[flagKey]
                        ? 'border-cyan-600 bg-cyan-600 text-white hover:bg-cyan-500 dark:border-cyan-500 dark:bg-cyan-500 dark:text-zinc-950'
                        : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`}
                    title={`Regex flag: ${flagKey}`}
                  >
                    {flagChar}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className='flex items-center gap-1.5'>
            <span
              className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold ${
                error
                  ? 'bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300'
                  : matchCount > 0
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                    : 'bg-zinc-200/80 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
              }`}
            >
              {error
                ? 'Error'
                : `${matchCount} ${
                    matchCount === 1
                      ? replaceCopy.workspace.matchSingleLabel
                      : replaceCopy.workspace.matchesLabel
                  }`}
            </span>

            {totalRules > 1 && (
              <>
                <button
                  type='button'
                  disabled={index === 0}
                  onClick={() => onMove(index, -1)}
                  aria-label='Move rule up'
                  title='Move up'
                  className='inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                >
                  <ArrowUp className='h-3.5 w-3.5' />
                </button>
                <button
                  type='button'
                  disabled={index === totalRules - 1}
                  onClick={() => onMove(index, 1)}
                  aria-label='Move rule down'
                  title='Move down'
                  className='inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                >
                  <ArrowDown className='h-3.5 w-3.5' />
                </button>
                <button
                  type='button'
                  onClick={() => onRemove(rule.id)}
                  aria-label='Remove rule'
                  title='Remove rule'
                  className='inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-700 transition-colors hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70'
                >
                  <Trash2 className='h-3.5 w-3.5' />
                </button>
              </>
            )}
          </div>
        </div>

        <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2'>
          <div>
            <label className='mb-1 block text-[11px] font-semibold text-zinc-700 dark:text-zinc-300'>
              {replaceCopy.workspace.findLabel}
            </label>
            <input
              type='text'
              value={rule.find}
              onChange={handleFindChange}
              onFocus={handleFocusFind}
              placeholder={findPlaceholder}
              className='w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-cyan-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
            />
          </div>
          <div>
            <label className='mb-1 block text-[11px] font-semibold text-zinc-700 dark:text-zinc-300'>
              {replaceCopy.workspace.replaceLabel}
            </label>
            <input
              type='text'
              value={rule.replace}
              onChange={handleReplaceChange}
              onFocus={handleFocusReplace}
              placeholder={replaceCopy.workspace.replacePlaceholder}
              className='w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-cyan-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
            />
          </div>
        </div>

        {error && (
          <div className='mt-2 flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300'>
            <AlertTriangle className='h-3.5 w-3.5 shrink-0' />
            <span className='font-mono'>{error}</span>
          </div>
        )}
      </div>
    );
  },
);

const ReplacePageComponent: React.FC = (): React.ReactElement => {
  const [isDark, setIsDark] = useState<boolean>(
    () => getOrInitEffectiveTheme() === 'dark',
  );
  const [inputText, setInputText] = useState<string>('');
  const [rules, setRules] = useState<ReplaceRule[]>(() => [
    createDefaultRule('rule-1'),
  ]);
  const [activePresets, setActivePresets] = useState<CleanupPresetId[]>([]);
  const [activeField, setActiveField] = useState<ActiveFieldTarget>({
    ruleId: 'rule-1',
    field: 'find',
  });
  const [showInvisibles, setShowInvisibles] = useState<boolean>(false);
  const [copiedOutput, setCopiedOutput] = useState<boolean>(false);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const ruleCounterRef = useRef<number>(2);

  useEffect(() => {
    applyThemeToDocument(isDark ? 'dark' : 'light');
  }, [isDark]);

  const handleToggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const nextMode: ThemeMode = prev ? 'light' : 'dark';
      setThemeCookie(nextMode);
      return !prev;
    });
  }, []);

  const inputMetrics = useMemo(
    () => computeTextMetrics(inputText),
    [inputText],
  );

  const featureBadgePhrases = useMemo(
    () => [
      {
        text: replaceCopy.overview.badgePhrases[0],
        icon: ShieldCheck,
        color: 'text-teal-800 dark:text-teal-200',
      },
      {
        text: replaceCopy.overview.badgePhrases[1],
        icon: Zap,
        color: 'text-emerald-800 dark:text-emerald-200',
      },
      {
        text: replaceCopy.overview.badgePhrases[2],
        icon: Eye,
        color: 'text-cyan-900 dark:text-cyan-200',
      },
    ],
    [],
  );

  const pipelineResult = useMemo(() => {
    let workingText = inputText;
    for (const presetId of activePresets) {
      workingText = applyCleanupPreset(workingText, presetId);
    }
    return runReplacePipeline(workingText, rules, {
      collectHighlights: false,
    });
  }, [inputText, activePresets, rules]);

  const displayedOutput = useMemo(
    () =>
      showInvisibles
        ? visualizeInvisibles(pipelineResult.output)
        : pipelineResult.output,
    [pipelineResult.output, showInvisibles],
  );

  const handleAddRule = useCallback(() => {
    const newId = `rule-${ruleCounterRef.current}`;
    ruleCounterRef.current += 1;
    setRules((prev) => [...prev, createDefaultRule(newId)]);
    setActiveField({ ruleId: newId, field: 'find' });
  }, []);

  const handleUpdateRule = useCallback(
    (ruleId: string, patch: Partial<ReplaceRule>) => {
      setRules((prev) =>
        prev.map((rule) => (rule.id === ruleId ? { ...rule, ...patch } : rule)),
      );
    },
    [],
  );

  const handleToggleFlag = useCallback(
    (ruleId: string, flag: keyof RegexFlags) => {
      setRules((prev) =>
        prev.map((rule) =>
          rule.id === ruleId
            ? {
                ...rule,
                flags: { ...rule.flags, [flag]: !rule.flags[flag] },
              }
            : rule,
        ),
      );
    },
    [],
  );

  const handleMoveRule = useCallback((index: number, direction: -1 | 1) => {
    setRules((prev) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= prev.length) {
        return prev;
      }
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIndex];
      next[targetIndex] = temp;
      return next;
    });
  }, []);

  const handleRemoveRule = useCallback((ruleId: string) => {
    setRules((prev) => {
      if (prev.length <= 1) return prev;
      const filtered = prev.filter((r) => r.id !== ruleId);
      setActiveField((current) =>
        current.ruleId === ruleId
          ? { ruleId: filtered[0].id, field: 'find' }
          : current,
      );
      return filtered;
    });
  }, []);

  const handleInsertSpecialToken = useCallback(
    (escapeSeq: string, literalToken: string) => {
      setRules((prev) => {
        const targetExists = prev.some((r) => r.id === activeField.ruleId);
        const targetRuleId = targetExists ? activeField.ruleId : prev[0]?.id;
        if (!targetRuleId) return prev;

        return prev.map((rule) => {
          if (rule.id !== targetRuleId) return rule;
          const inserted =
            rule.mode === 'plain' ? literalToken : escapeSeq;
          const currentValue = rule[activeField.field];
          return {
            ...rule,
            [activeField.field]: `${currentValue}${inserted}`,
          };
        });
      });
    },
    [activeField],
  );

  const handleTogglePreset = useCallback((presetId: CleanupPresetId) => {
    setActivePresets((prev) =>
      prev.includes(presetId)
        ? prev.filter((id) => id !== presetId)
        : [...prev, presetId],
    );
  }, []);

  const handleSwapOutputToInput = useCallback(() => {
    setInputText(pipelineResult.output);
    setActivePresets([]);
  }, [pipelineResult.output]);

  const handleLoadSample = useCallback(() => {
    setInputText(SAMPLE_TEXT);
  }, []);

  const handleClearAll = useCallback(() => {
    setInputText('');
    setActivePresets([]);
  }, []);

  const handleCopyOutput = useCallback(async () => {
    if (!pipelineResult.output || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(pipelineResult.output);
      setCopiedOutput(true);
      window.setTimeout(() => setCopiedOutput(false), 1800);
    } catch {
      setCopiedOutput(false);
    }
  }, [pipelineResult.output]);

  const handleDownloadOutput = useCallback(() => {
    const blob = new Blob([pipelineResult.output], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'replaced-text.txt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [pipelineResult.output]);

  const handleReadFile = useCallback((file: File | null | undefined) => {
    if (!file) return;
    file.text().then((content) => {
      setInputText(content);
    });
  }, []);

  const handleFileInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      handleReadFile(e.target.files?.[0]);
      e.target.value = '';
    },
    [handleReadFile],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDraggingFile(false);
      handleReadFile(e.dataTransfer.files?.[0]);
    },
    [handleReadFile],
  );

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDraggingFile(false);
  }, []);

  return (
    <div className='flex min-h-screen flex-col bg-zinc-50 font-sans text-zinc-900 transition-colors duration-200 dark:bg-zinc-950 dark:text-zinc-100'>
      <Header
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        currentPath='/replace'
      />

      <main className='mx-auto w-full max-w-7xl flex-1 space-y-6 px-3 py-6 sm:space-y-8 sm:px-6 sm:py-8 lg:px-8'>
        <section
          aria-label='Text & Regex Replacer Workspace'
          className='space-y-5 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:rounded-3xl sm:p-7 dark:border-zinc-800/90 dark:bg-zinc-900/40'
        >
          <div className='space-y-1'>
            <div className='flex items-center gap-2.5'>
              <div className='rounded-xl bg-cyan-100 p-2 text-cyan-700 dark:bg-cyan-950/70 dark:text-cyan-400'>
                <Replace className='h-5 w-5' />
              </div>
              <h1 className='text-lg font-bold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-100'>
                {replaceCopy.hero.title}
              </h1>
            </div>
            <p className='text-justify text-pretty text-xs leading-relaxed text-zinc-600 sm:text-sm dark:text-zinc-400'>
              {replaceCopy.hero.subtitle}
            </p>
          </div>

          <div className='space-y-2.5'>
            <div className='flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950/60'>
              <span className='text-[11px] font-semibold text-zinc-600 dark:text-zinc-400'>
                {replaceCopy.workspace.specialTokensHint}
              </span>
              <div className='flex flex-wrap items-center gap-1.5'>
                {SPECIAL_TOKENS.map((tok) => (
                  <button
                    key={tok.id}
                    type='button'
                    onClick={() =>
                      handleInsertSpecialToken(tok.escapeSeq, tok.token)
                    }
                    title={tok.description}
                    className='cursor-pointer rounded-lg border border-zinc-200 bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-zinc-800 transition-colors hover:border-cyan-500 hover:bg-cyan-50 hover:text-cyan-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-cyan-500 dark:hover:bg-cyan-950/60 dark:hover:text-cyan-300'
                  >
                    {tok.label}
                  </button>
                ))}
              </div>
            </div>

            <div className='space-y-2.5'>
              {rules.map((rule, index) => {
                const stat = pipelineResult.ruleStats[index];
                return (
                  <RuleRow
                    key={rule.id}
                    rule={rule}
                    index={index}
                    totalRules={rules.length}
                    matchCount={stat?.matchCount ?? 0}
                    error={stat?.error ?? null}
                    onUpdate={handleUpdateRule}
                    onToggleFlag={handleToggleFlag}
                    onMove={handleMoveRule}
                    onRemove={handleRemoveRule}
                    onFocusField={setActiveField}
                  />
                );
              })}
            </div>

            <div className='flex flex-wrap items-center justify-between gap-2'>
              <div className='flex flex-wrap items-center gap-2'>
                <button
                  type='button'
                  onClick={handleAddRule}
                  className='inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-cyan-600 bg-cyan-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 dark:border-cyan-500 dark:bg-cyan-500 dark:text-zinc-950 dark:hover:bg-cyan-400'
                >
                  <Plus className='h-3.5 w-3.5' />
                  <span>{replaceCopy.workspace.addRule}</span>
                </button>
                <span className='inline-flex h-8 items-center rounded-xl border border-zinc-200 bg-zinc-100 px-3 font-mono text-xs font-semibold text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200'>
                  {pipelineResult.totalMatches} {replaceCopy.stats.replaced}
                </span>
              </div>

              <div className='flex flex-wrap items-center gap-2'>
                <button
                  type='button'
                  onClick={() => setShowInvisibles((prev) => !prev)}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
                    showInvisibles
                      ? 'border-cyan-600 bg-cyan-600 text-white hover:bg-cyan-500 dark:border-cyan-500 dark:bg-cyan-500 dark:text-zinc-950'
                      : 'border-zinc-200 bg-zinc-100 text-zinc-800 hover:bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Eye className='h-3.5 w-3.5' />
                  <span>{replaceCopy.workspace.showInvisibles}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type='file'
                  accept='.txt,.md,.csv,.tsv,.json,.log,.xml,.html'
                  onChange={handleFileInputChange}
                  className='hidden'
                />
                <button
                  type='button'
                  onClick={() => fileInputRef.current?.click()}
                  className='inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-100 px-3 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                >
                  <UploadCloud className='h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400' />
                  <span>{replaceCopy.workspace.uploadFile}</span>
                </button>
                <button
                  type='button'
                  onClick={handleLoadSample}
                  className='inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-100 px-3 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                >
                  <Wand2 className='h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400' />
                  <span>{replaceCopy.workspace.loadSample}</span>
                </button>
                <button
                  type='button'
                  onClick={handleClearAll}
                  className='inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-100 px-3 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                >
                  <Trash2 className='h-3.5 w-3.5 text-red-600 dark:text-red-400' />
                  <span>{replaceCopy.workspace.clearAll}</span>
                </button>
              </div>
            </div>
          </div>

          <div className='space-y-2.5 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/50'>
            <div className='flex items-center gap-1.5 text-xs font-bold text-zinc-800 dark:text-zinc-200'>
              <Wand2 className='h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400' />
              <span>{replaceCopy.presets.title}</span>
            </div>
            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
              {PRESET_GROUPS.map((group) => (
                <div key={group.id} className='space-y-1.5'>
                  <div className='text-[11px] font-semibold text-zinc-600 dark:text-zinc-400'>
                    {group.title}
                  </div>
                  <div className='flex flex-wrap gap-1.5'>
                    {group.items.map((presetId) => {
                      const isActive = activePresets.includes(presetId);
                      return (
                        <button
                          key={presetId}
                          type='button'
                          aria-pressed={isActive}
                          onClick={() => handleTogglePreset(presetId)}
                          className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            isActive
                              ? 'border-cyan-600 bg-cyan-600 text-white hover:bg-cyan-500 dark:border-cyan-500 dark:bg-cyan-500 dark:text-zinc-950 dark:hover:bg-cyan-400'
                              : 'border-zinc-200 bg-white text-zinc-800 hover:border-cyan-500/60 hover:bg-cyan-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-cyan-500/60 dark:hover:bg-zinc-800'
                          }`}
                        >
                          {replaceCopy.presets.items[presetId]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`grid grid-cols-1 gap-4 rounded-2xl transition-colors lg:grid-cols-2 ${
              isDraggingFile
                ? 'ring-2 ring-cyan-500 ring-offset-2 dark:ring-offset-zinc-950'
                : ''
            }`}
          >
            <div className='space-y-2'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <label
                  htmlFor='replace-source-input'
                  className='text-xs font-bold text-zinc-800 dark:text-zinc-200'
                >
                  {replaceCopy.workspace.inputLabel}
                </label>
                <div className='flex flex-wrap items-center gap-2 font-mono text-[11px] text-zinc-600 dark:text-zinc-400'>
                  <span>
                    {inputMetrics.characters} {replaceCopy.stats.chars}
                  </span>
                  <span>•</span>
                  <span>
                    {inputMetrics.lines} {replaceCopy.stats.lines}
                  </span>
                  <span>•</span>
                  <span>
                    {inputMetrics.zwnjCount} {replaceCopy.stats.zwnj}
                  </span>
                </div>
              </div>

              <textarea
                id='replace-source-input'
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={replaceCopy.workspace.inputPlaceholder}
                dir='auto'
                className='h-72 w-full resize-y rounded-xl border border-zinc-200 bg-white p-3.5 font-mono text-xs leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-cyan-500 focus:outline-none sm:h-80 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100'
              />
            </div>

            <div className='space-y-2'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <label
                  htmlFor='replace-output-result'
                  className='text-xs font-bold text-zinc-800 dark:text-zinc-200'
                >
                  {replaceCopy.workspace.outputLabel}
                </label>
                <div className='flex flex-wrap items-center gap-1.5'>
                  <span className='mr-1 font-mono text-[11px] text-zinc-600 dark:text-zinc-400'>
                    {pipelineResult.outputStats.characters}{' '}
                    {replaceCopy.stats.chars} •{' '}
                    {pipelineResult.outputStats.zwnjCount}{' '}
                    {replaceCopy.stats.zwnj}
                  </span>
                  <button
                    type='button'
                    onClick={handleSwapOutputToInput}
                    title={replaceCopy.workspace.swapToInput}
                    className='inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-100 px-2.5 text-[11px] font-medium text-zinc-800 transition-colors hover:bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                  >
                    <ArrowLeftRight className='h-3 w-3' />
                    <span className='hidden sm:inline'>
                      {replaceCopy.workspace.swapToInput}
                    </span>
                  </button>
                  <button
                    type='button'
                    onClick={handleCopyOutput}
                    className='inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-cyan-600 bg-cyan-600 px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-cyan-500 dark:border-cyan-500 dark:bg-cyan-500 dark:text-zinc-950 dark:hover:bg-cyan-400'
                  >
                    {copiedOutput ? (
                      <Check className='h-3 w-3' />
                    ) : (
                      <Copy className='h-3 w-3' />
                    )}
                    <span>
                      {copiedOutput
                        ? replaceCopy.workspace.copied
                        : replaceCopy.workspace.copyOutput}
                    </span>
                  </button>
                  <button
                    type='button'
                    onClick={handleDownloadOutput}
                    aria-label={replaceCopy.workspace.downloadOutput}
                    title={replaceCopy.workspace.downloadOutput}
                    className='inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-100 px-2 text-[11px] font-medium text-zinc-800 transition-colors hover:bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                  >
                    <Download className='h-3 w-3' />
                  </button>
                </div>
              </div>

              <textarea
                id='replace-output-result'
                disabled
                value={displayedOutput}
                placeholder={replaceCopy.workspace.outputPlaceholder}
                dir='auto'
                className='h-72 w-full resize-y rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 font-mono text-xs leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:outline-none disabled:cursor-text disabled:opacity-100 sm:h-80 dark:border-zinc-800 dark:bg-zinc-950/80 dark:text-zinc-100'
              />
            </div>
          </div>
        </section>

        <section
          aria-label='Text Replacer Overview'
          className='space-y-4 text-center'
        >
          <div className='inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 dark:border-teal-900/60 dark:bg-teal-950/60 dark:text-teal-300'>
            <span aria-hidden='true' className='feature-badge__rotator'>
              {featureBadgePhrases.map((phraseObj) => {
                const Icon = phraseObj.icon;
                return (
                  <span
                    key={phraseObj.text}
                    className={`feature-badge__phrase mx-auto text-center ${phraseObj.color}`}
                  >
                    <Icon className='feature-badge__icon h-4 w-4 shrink-0' />
                    {phraseObj.text}
                  </span>
                );
              })}
            </span>
            <span className='sr-only'>{replaceCopy.overview.badge}</span>
          </div>

          <h2 className='text-2xl leading-tight font-black tracking-tight text-zinc-900 sm:text-4xl md:text-5xl dark:text-white'>
            {replaceCopy.overview.heroTitle}{' '}
            <span className='bg-gradient-to-r from-cyan-600 via-teal-500 to-indigo-600 bg-clip-text text-transparent dark:from-cyan-400 dark:via-teal-300 dark:to-indigo-400'>
              {replaceCopy.overview.heroTitleAccent}
            </span>
          </h2>

          <p className='mx-auto max-w-3xl text-justify text-pretty text-xs leading-relaxed text-zinc-600 sm:text-sm md:text-base dark:text-zinc-400'>
            {replaceCopy.overview.heroSubtitle}
          </p>
        </section>

        <section
          aria-label='Key Capabilities'
          className='grid grid-cols-1 gap-4 text-xs text-zinc-600 sm:grid-cols-3 sm:gap-6 dark:text-zinc-400'
        >
          <h3 className='sr-only'>{replaceCopy.overview.heroTitle}</h3>
          {replaceCopy.cards.map((card) => (
            <div
              key={card.id}
              className='flex items-start gap-3.5 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:p-5 dark:border-zinc-800/90 dark:bg-zinc-900/40'
            >
              <div className='flex-shrink-0 rounded-xl bg-cyan-50 p-2 text-cyan-600 dark:bg-cyan-950/60 dark:text-cyan-400'>
                {card.id === 'privacy' ? (
                  <ShieldCheck className='h-5 w-5 text-emerald-500' />
                ) : card.id === 'pipeline' ? (
                  <Zap className='h-5 w-5 text-cyan-500' />
                ) : (
                  <Eye className='h-5 w-5 text-indigo-500' />
                )}
              </div>
              <div>
                <h4 className='mb-1 text-sm font-bold text-zinc-900 dark:text-zinc-100'>
                  {card.title}
                </h4>
                <p className='text-justify text-pretty leading-relaxed'>
                  {card.description}
                </p>
              </div>
            </div>
          ))}
        </section>

        <section
          aria-label='Replacer Specifications Matrix'
          className='space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs sm:rounded-3xl sm:p-7 dark:border-zinc-800/90 dark:bg-zinc-900/40'
        >
          <div className='flex items-center gap-2.5'>
            <div className='rounded-lg bg-cyan-100 p-1.5 text-cyan-700 dark:bg-cyan-950/70 dark:text-cyan-400'>
              <FileCheck className='h-4 w-4' />
            </div>
            <h3 className='text-base font-bold text-zinc-900 sm:text-lg dark:text-zinc-100'>
              {replaceCopy.specifications.title}
            </h3>
          </div>

          <div className='grid grid-cols-1 gap-4 text-xs sm:grid-cols-3'>
            {replaceCopy.specifications.items.map((spec) => (
              <div
                key={spec.id}
                className='space-y-2 rounded-xl border border-zinc-200/80 bg-zinc-50 p-4 dark:border-zinc-800/80 dark:bg-zinc-950/60'
              >
                <h4 className='flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-200'>
                  <span
                    className={`h-2 w-2 rounded-full ${
                      spec.id === 'escape'
                        ? 'bg-cyan-500'
                        : spec.id === 'regex'
                          ? 'bg-indigo-500'
                          : 'bg-emerald-500'
                    }`}
                  />
                  {spec.title}
                </h4>
                <p className='text-justify text-pretty text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400'>
                  {spec.description}
                </p>
                <div className='pt-1 text-[11px]'>
                  <span className='font-semibold text-zinc-700 dark:text-zinc-300'>
                    {spec.rangeLabel}{' '}
                  </span>
                  <span className='font-mono text-zinc-600 dark:text-zinc-400'>
                    {spec.rangeValue}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <FaqSection
          badge={replaceCopy.faq.badge}
          title={replaceCopy.faq.title}
          subtitle={replaceCopy.faq.subtitle}
          items={[...replaceCopy.faq.items]}
        />

        <TermsSection />
      </main>

      <Footer currentPath='/replace' />
    </div>
  );
};

export const ReplacePage = React.memo(ReplacePageComponent);
