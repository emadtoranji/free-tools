import React, { useState, useEffect, useCallback, useMemo } from 'react';
import KeyRound from 'lucide-react/icons/key-round';
import RefreshCw from 'lucide-react/icons/refresh-cw';
import Copy from 'lucide-react/icons/copy';
import Check from 'lucide-react/icons/check';
import Download from 'lucide-react/icons/download';
import ShieldCheck from 'lucide-react/icons/shield-check';
import Zap from 'lucide-react/icons/zap';
import Layers from 'lucide-react/icons/layers';
import FileCheck from 'lucide-react/icons/file-check';
import SearchCheck from 'lucide-react/icons/search-check';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { FaqSection } from '../components/shared/FaqSection';
import { TermsSection } from '../components/shared/TermsSection';
import {
  formatUuid,
  generateUuidV1,
  generateUuidV3,
  generateUuidV4,
  generateUuidV5,
  generateUuidV6,
  generateUuidV7,
  inspectUuid,
  UUID_NAMESPACES,
  type UuidFormatOptions,
  type UuidNamespacePreset,
  type UuidVersion,
} from '../utils/uuidGenerator';
import {
  applyThemeToDocument,
  getOrInitEffectiveTheme,
  setThemeCookie,
  type ThemeMode,
} from '../utils/theme';
import { t } from '../utils/i18n';

const uuidCopy = t.uuid;

const BULK_COUNTS = [5, 10, 25, 50, 100] as const;

interface UuidCardProps {
  id: UuidVersion;
  badge: string;
  title: string;
  description: string;
  value: string;
  copied: boolean;
  onRegenerate: (version: UuidVersion) => void;
  onCopy: (value: string, key: string) => void;
}

const UuidCard = React.memo<UuidCardProps>(
  ({
    id,
    badge,
    title,
    description,
    value,
    copied,
    onRegenerate,
    onCopy,
  }): React.ReactElement => {
    return (
      <div className='flex flex-col justify-between gap-3 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50'>
        <div className='space-y-1'>
          <div className='flex items-center justify-between gap-2'>
            <h2 className='text-sm font-bold text-zinc-900 dark:text-zinc-100'>
              {title}
            </h2>
            <span className='shrink-0 rounded-full border border-cyan-500/30 bg-cyan-50 px-2 py-0.5 text-[10px] font-semibold text-cyan-800 dark:border-cyan-500/30 dark:bg-cyan-950/60 dark:text-cyan-300'>
              {badge}
            </span>
          </div>
          <p className='text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400'>
            {description}
          </p>
        </div>

        <div className='rounded-xl border border-zinc-200 bg-white px-3 py-2 font-mono text-xs break-all text-zinc-900 select-all dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'>
          {value}
        </div>

        <div className='flex items-center justify-end gap-2'>
          <button
            type='button'
            onClick={() => onRegenerate(id)}
            className='inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
          >
            <RefreshCw className='h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400' />
            <span>{uuidCopy.workspace.regenerate}</span>
          </button>
          <button
            type='button'
            onClick={() => onCopy(value, id)}
            className='inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-cyan-600 bg-cyan-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 dark:border-cyan-500 dark:bg-cyan-500 dark:text-zinc-950 dark:hover:bg-cyan-400'
          >
            {copied ? (
              <Check className='h-3.5 w-3.5' />
            ) : (
              <Copy className='h-3.5 w-3.5' />
            )}
            <span>
              {copied ? uuidCopy.workspace.copied : uuidCopy.workspace.copy}
            </span>
          </button>
        </div>
      </div>
    );
  },
);

const UuidPageComponent: React.FC = (): React.ReactElement => {
  const [isDark, setIsDark] = useState<boolean>(
    () => getOrInitEffectiveTheme() === 'dark',
  );
  const [formatOptions, setFormatOptions] = useState<UuidFormatOptions>({
    uppercase: false,
    hyphens: true,
    braces: false,
    urn: false,
  });

  const [namespacePreset, setNamespacePreset] =
    useState<UuidNamespacePreset>('dns');
  const [nameInput, setNameInput] = useState<string>(
    () => `free-tools-${generateUuidV4().slice(0, 8)}`,
  );

  const [rawV1, setRawV1] = useState<string>(() => generateUuidV1());
  const [rawV4, setRawV4] = useState<string>(() => generateUuidV4());
  const [rawV6, setRawV6] = useState<string>(() => generateUuidV6());
  const [rawV7, setRawV7] = useState<string>(() => generateUuidV7());
  const [rawV5, setRawV5] = useState<string>('');

  const [bulkVersion, setBulkVersion] = useState<UuidVersion>('v4');
  const [bulkCount, setBulkCount] = useState<number>(10);
  const [bulkList, setBulkList] = useState<string[]>([]);

  const [inspectInput, setInspectInput] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    applyThemeToDocument(isDark ? 'dark' : 'light');
  }, [isDark]);

  const activeNamespace = UUID_NAMESPACES[namespacePreset];

  const rawV3 = useMemo(
    () => generateUuidV3(activeNamespace, nameInput),
    [activeNamespace, nameInput],
  );

  useEffect(() => {
    let active = true;
    generateUuidV5(activeNamespace, nameInput).then((res) => {
      if (active) {
        setRawV5(res);
      }
    });
    return () => {
      active = false;
    };
  }, [activeNamespace, nameInput]);

  const handleToggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const nextMode: ThemeMode = prev ? 'light' : 'dark';
      setThemeCookie(nextMode);
      return !prev;
    });
  }, []);

  const handleCopy = useCallback(async (value: string, key: string) => {
    if (!value || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 1800);
    } catch {
      setCopiedKey(null);
    }
  }, []);

  const handleRegenerateSingle = useCallback((version: UuidVersion) => {
    if (version === 'v1') {
      setRawV1(generateUuidV1());
    } else if (version === 'v4') {
      setRawV4(generateUuidV4());
    } else if (version === 'v6') {
      setRawV6(generateUuidV6());
    } else if (version === 'v7') {
      setRawV7(generateUuidV7());
    } else {
      setNameInput(`free-tools-${generateUuidV4().slice(0, 8)}`);
    }
  }, []);

  const handleRegenerateAll = useCallback(() => {
    setRawV1(generateUuidV1());
    setRawV4(generateUuidV4());
    setRawV6(generateUuidV6());
    setRawV7(generateUuidV7());
    setNameInput(`free-tools-${generateUuidV4().slice(0, 8)}`);
  }, []);

  const handleToggleFormatOption = useCallback(
    (key: keyof UuidFormatOptions) => {
      setFormatOptions((prev) => ({ ...prev, [key]: !prev[key] }));
    },
    [],
  );

  const generateBatch = useCallback(async () => {
    const items: string[] = [];
    for (let i = 0; i < bulkCount; i += 1) {
      if (bulkVersion === 'v1') {
        items.push(generateUuidV1());
      } else if (bulkVersion === 'v4') {
        items.push(generateUuidV4());
      } else if (bulkVersion === 'v6') {
        items.push(generateUuidV6());
      } else if (bulkVersion === 'v7') {
        items.push(generateUuidV7());
      } else if (bulkVersion === 'v3') {
        items.push(generateUuidV3(activeNamespace, `${nameInput}-${i + 1}`));
      } else {
        items.push(
          await generateUuidV5(activeNamespace, `${nameInput}-${i + 1}`),
        );
      }
    }
    setBulkList(items);
  }, [bulkCount, bulkVersion, activeNamespace, nameInput]);

  useEffect(() => {
    void generateBatch();
  }, [generateBatch]);

  const formattedValues = useMemo<Record<UuidVersion, string>>(
    () => ({
      v1: formatUuid(rawV1, formatOptions),
      v3: formatUuid(rawV3, formatOptions),
      v4: formatUuid(rawV4, formatOptions),
      v5: formatUuid(rawV5 || rawV4, formatOptions),
      v6: formatUuid(rawV6, formatOptions),
      v7: formatUuid(rawV7, formatOptions),
    }),
    [rawV1, rawV3, rawV4, rawV5, rawV6, rawV7, formatOptions],
  );

  const formattedBulkOutput = useMemo(
    () =>
      bulkList.map((item) => formatUuid(item, formatOptions)).join('\n'),
    [bulkList, formatOptions],
  );

  const handleDownloadBulk = useCallback(() => {
    const blob = new Blob([formattedBulkOutput], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `uuids-${bulkVersion}-${bulkCount}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [formattedBulkOutput, bulkVersion, bulkCount]);

  const inspection = useMemo(
    () => inspectUuid(inspectInput),
    [inspectInput],
  );

  const featureBadgePhrases = useMemo(
    () => [
      {
        text: uuidCopy.overview.badgePhrases[0],
        icon: ShieldCheck,
        color: 'text-teal-800 dark:text-teal-200',
      },
      {
        text: uuidCopy.overview.badgePhrases[1],
        icon: Zap,
        color: 'text-emerald-800 dark:text-emerald-200',
      },
      {
        text: uuidCopy.overview.badgePhrases[2],
        icon: Layers,
        color: 'text-cyan-900 dark:text-cyan-200',
      },
    ],
    [],
  );

  return (
    <div className='flex min-h-screen flex-col bg-zinc-50 font-sans text-zinc-900 transition-colors duration-200 dark:bg-zinc-950 dark:text-zinc-100'>
      <Header
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        currentPath='/uuid'
      />

      <main className='mx-auto w-full max-w-7xl flex-1 space-y-6 px-3 py-6 sm:space-y-8 sm:px-6 sm:py-8 lg:px-8'>
        <section
          aria-label='UUID Generator Workspace'
          className='space-y-5 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:rounded-3xl sm:p-7 dark:border-zinc-800/90 dark:bg-zinc-900/40'
        >
          <div className='space-y-1'>
            <div className='flex items-center gap-2.5'>
              <div className='rounded-xl bg-cyan-100 p-2 text-cyan-700 dark:bg-cyan-950/70 dark:text-cyan-400'>
                <KeyRound className='h-5 w-5' />
              </div>
              <h1 className='text-lg font-bold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-100'>
                {uuidCopy.title}
              </h1>
            </div>
            <p className='text-justify text-pretty text-xs leading-relaxed text-zinc-600 sm:text-sm dark:text-zinc-400'>
              {uuidCopy.subtitle}
            </p>
          </div>

          <div className='flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/50'>
            <div className='flex flex-wrap items-center gap-2'>
              <span className='text-[11px] font-semibold text-zinc-600 dark:text-zinc-400'>
                {uuidCopy.workspace.formatLabel}:
              </span>
              {(
                [
                  ['uppercase', uuidCopy.workspace.uppercase],
                  ['hyphens', uuidCopy.workspace.hyphens],
                  ['braces', uuidCopy.workspace.braces],
                  ['urn', uuidCopy.workspace.urn],
                ] as const
              ).map(([key, label]) => {
                const active = formatOptions[key];
                return (
                  <button
                    key={key}
                    type='button'
                    aria-pressed={active}
                    onClick={() => handleToggleFormatOption(key)}
                    className={`cursor-pointer rounded-xl border px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'border-cyan-600 bg-cyan-600 text-white hover:bg-cyan-500 dark:border-cyan-500 dark:bg-cyan-500 dark:text-zinc-950 dark:hover:bg-cyan-400'
                        : 'border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <button
              type='button'
              onClick={handleRegenerateAll}
              className='inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-cyan-600 bg-cyan-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 dark:border-cyan-500 dark:bg-cyan-500 dark:text-zinc-950 dark:hover:bg-cyan-400'
            >
              <RefreshCw className='h-3.5 w-3.5' />
              <span>{uuidCopy.workspace.regenerateAll}</span>
            </button>
          </div>

          <div className='grid grid-cols-1 gap-3 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3.5 sm:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-950/50'>
            <div>
              <label
                htmlFor='uuid-namespace-select'
                className='mb-1 block text-[11px] font-semibold text-zinc-700 dark:text-zinc-300'
              >
                {uuidCopy.workspace.namespaceLabel}
              </label>
              <select
                id='uuid-namespace-select'
                value={namespacePreset}
                onChange={(e) =>
                  setNamespacePreset(e.target.value as UuidNamespacePreset)
                }
                className='h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-900 focus:border-cyan-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'
              >
                <option
                  value='dns'
                  className='bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100'
                >
                  DNS ({UUID_NAMESPACES.dns})
                </option>
                <option
                  value='url'
                  className='bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100'
                >
                  URL ({UUID_NAMESPACES.url})
                </option>
                <option
                  value='oid'
                  className='bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100'
                >
                  OID ({UUID_NAMESPACES.oid})
                </option>
                <option
                  value='x500'
                  className='bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100'
                >
                  X.500 ({UUID_NAMESPACES.x500})
                </option>
              </select>
            </div>
            <div>
              <label
                htmlFor='uuid-name-input'
                className='mb-1 block text-[11px] font-semibold text-zinc-700 dark:text-zinc-300'
              >
                {uuidCopy.workspace.nameLabel}
              </label>
              <input
                id='uuid-name-input'
                type='text'
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder={uuidCopy.workspace.namePlaceholder}
                className='h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-cyan-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'
              />
            </div>
          </div>

          <div className='grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3'>
            {uuidCopy.versions.map((ver) => {
              const id = ver.id as UuidVersion;
              return (
                <UuidCard
                  key={id}
                  id={id}
                  badge={ver.badge}
                  title={ver.title}
                  description={ver.description}
                  value={formattedValues[id]}
                  copied={copiedKey === id}
                  onRegenerate={handleRegenerateSingle}
                  onCopy={handleCopy}
                />
              );
            })}
          </div>

          <div className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
            <div className='space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50'>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <h2 className='text-sm font-bold text-zinc-900 dark:text-zinc-100'>
                  {uuidCopy.workspace.bulkTitle}
                </h2>
                <div className='flex flex-wrap items-center gap-1.5'>
                  <select
                    value={bulkVersion}
                    onChange={(e) =>
                      setBulkVersion(e.target.value as UuidVersion)
                    }
                    aria-label={uuidCopy.workspace.bulkVersion}
                    className='h-8 rounded-xl border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-900 focus:border-cyan-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'
                  >
                    {uuidCopy.versions.map((v) => (
                      <option
                        key={v.id}
                        value={v.id}
                        className='bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100'
                      >
                        {v.id.toUpperCase()}
                      </option>
                    ))}
                  </select>

                  <select
                    value={bulkCount}
                    onChange={(e) => setBulkCount(Number(e.target.value))}
                    aria-label={uuidCopy.workspace.bulkCount}
                    className='h-8 rounded-xl border border-zinc-200 bg-white px-2.5 font-mono text-xs font-medium text-zinc-900 focus:border-cyan-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'
                  >
                    {BULK_COUNTS.map((cnt) => (
                      <option
                        key={cnt}
                        value={cnt}
                        className='bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100'
                      >
                        {cnt}
                      </option>
                    ))}
                  </select>

                  <button
                    type='button'
                    onClick={() => void generateBatch()}
                    className='inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                  >
                    <RefreshCw className='h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400' />
                    <span>{uuidCopy.workspace.regenerate}</span>
                  </button>

                  <button
                    type='button'
                    onClick={() => handleCopy(formattedBulkOutput, 'bulk')}
                    className='inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-cyan-600 bg-cyan-600 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 dark:border-cyan-500 dark:bg-cyan-500 dark:text-zinc-950'
                  >
                    {copiedKey === 'bulk' ? (
                      <Check className='h-3.5 w-3.5' />
                    ) : (
                      <Copy className='h-3.5 w-3.5' />
                    )}
                    <span>
                      {copiedKey === 'bulk'
                        ? uuidCopy.workspace.copied
                        : uuidCopy.workspace.bulkCopyAll}
                    </span>
                  </button>

                  <button
                    type='button'
                    onClick={handleDownloadBulk}
                    aria-label={uuidCopy.workspace.bulkDownload}
                    title={uuidCopy.workspace.bulkDownload}
                    className='inline-flex h-8 cursor-pointer items-center justify-center rounded-xl border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                  >
                    <Download className='h-3.5 w-3.5' />
                  </button>
                </div>
              </div>

              <textarea
                disabled
                value={formattedBulkOutput}
                aria-label={uuidCopy.workspace.bulkTitle}
                className='h-48 w-full resize-y rounded-xl border border-zinc-200 bg-white p-3 font-mono text-xs leading-relaxed text-zinc-900 focus:outline-none disabled:cursor-text disabled:opacity-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
              />
            </div>

            <div className='space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50'>
              <div className='flex items-center gap-2'>
                <SearchCheck className='h-4 w-4 text-cyan-600 dark:text-cyan-400' />
                <h2 className='text-sm font-bold text-zinc-900 dark:text-zinc-100'>
                  {uuidCopy.workspace.inspectorTitle}
                </h2>
              </div>

              <input
                type='text'
                value={inspectInput}
                onChange={(e) => setInspectInput(e.target.value)}
                placeholder={uuidCopy.workspace.inspectorPlaceholder}
                className='h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-cyan-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'
              />

              {inspectInput.trim().length > 0 && (
                <div className='space-y-2 rounded-xl border border-zinc-200 bg-white p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-900'>
                  {inspection.valid ? (
                    <>
                      <div className='inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'>
                        {uuidCopy.workspace.inspectorValid}
                      </div>
                      <div className='grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2'>
                        <div>
                          <span className='text-[11px] text-zinc-500 dark:text-zinc-400'>
                            {uuidCopy.workspace.inspectorVersion}:{' '}
                          </span>
                          <span className='font-semibold text-zinc-900 dark:text-zinc-100'>
                            {inspection.versionLabel}
                          </span>
                        </div>
                        <div>
                          <span className='text-[11px] text-zinc-500 dark:text-zinc-400'>
                            {uuidCopy.workspace.inspectorVariant}:{' '}
                          </span>
                          <span className='font-semibold text-zinc-900 dark:text-zinc-100'>
                            {inspection.variantLabel}
                          </span>
                        </div>
                        <div className='sm:col-span-2'>
                          <span className='text-[11px] text-zinc-500 dark:text-zinc-400'>
                            {uuidCopy.workspace.inspectorCanonical}:{' '}
                          </span>
                          <span className='font-mono text-zinc-900 dark:text-zinc-100'>
                            {inspection.canonical}
                          </span>
                        </div>
                        {inspection.timestampIso && (
                          <div className='sm:col-span-2'>
                            <span className='text-[11px] text-zinc-500 dark:text-zinc-400'>
                              {uuidCopy.workspace.inspectorTimestamp}:{' '}
                            </span>
                            <span className='font-mono text-cyan-700 dark:text-cyan-400'>
                              {inspection.timestampIso}
                            </span>
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className='text-red-600 dark:text-red-400'>
                      {inspection.error ?? uuidCopy.workspace.inspectorInvalid}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        <section
          aria-label='UUID Generator Overview'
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
            <span className='sr-only'>{uuidCopy.overview.badge}</span>
          </div>

          <h2 className='text-2xl leading-tight font-black tracking-tight text-zinc-900 sm:text-4xl md:text-5xl dark:text-white'>
            {uuidCopy.overview.heroTitle}{' '}
            <span className='bg-gradient-to-r from-cyan-600 via-teal-500 to-indigo-600 bg-clip-text text-transparent dark:from-cyan-400 dark:via-teal-300 dark:to-indigo-400'>
              {uuidCopy.overview.heroTitleAccent}
            </span>
          </h2>

          <p className='mx-auto max-w-3xl text-justify text-pretty text-xs leading-relaxed text-zinc-600 sm:text-sm md:text-base dark:text-zinc-400'>
            {uuidCopy.overview.heroSubtitle}
          </p>
        </section>

        <section
          aria-label='Key Capabilities'
          className='grid grid-cols-1 gap-4 text-xs text-zinc-600 sm:grid-cols-3 sm:gap-6 dark:text-zinc-400'
        >
          <h3 className='sr-only'>{uuidCopy.overview.heroTitle}</h3>
          {uuidCopy.cards.map((card) => (
            <div
              key={card.id}
              className='flex items-start gap-3.5 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:p-5 dark:border-zinc-800/90 dark:bg-zinc-900/40'
            >
              <div className='flex-shrink-0 rounded-xl bg-cyan-50 p-2 text-cyan-600 dark:bg-cyan-950/60 dark:text-cyan-400'>
                {card.id === 'privacy' ? (
                  <ShieldCheck className='h-5 w-5 text-emerald-500' />
                ) : card.id === 'versions' ? (
                  <Zap className='h-5 w-5 text-cyan-500' />
                ) : (
                  <Layers className='h-5 w-5 text-indigo-500' />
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
          aria-label='UUID Specifications Matrix'
          className='space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs sm:rounded-3xl sm:p-7 dark:border-zinc-800/90 dark:bg-zinc-900/40'
        >
          <div className='flex items-center gap-2.5'>
            <div className='rounded-lg bg-cyan-100 p-1.5 text-cyan-700 dark:bg-cyan-950/70 dark:text-cyan-400'>
              <FileCheck className='h-4 w-4' />
            </div>
            <h3 className='text-base font-bold text-zinc-900 sm:text-lg dark:text-zinc-100'>
              {uuidCopy.specifications.title}
            </h3>
          </div>

          <div className='grid grid-cols-1 gap-4 text-xs sm:grid-cols-3'>
            {uuidCopy.specifications.items.map((spec) => (
              <div
                key={spec.id}
                className='space-y-2 rounded-xl border border-zinc-200/80 bg-zinc-50 p-4 dark:border-zinc-800/80 dark:bg-zinc-950/60'
              >
                <h4 className='flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-200'>
                  <span
                    className={`h-2 w-2 rounded-full ${
                      spec.id === 'random'
                        ? 'bg-cyan-500'
                        : spec.id === 'time'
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
          badge={uuidCopy.faq.badge}
          title={uuidCopy.faq.title}
          subtitle={uuidCopy.faq.subtitle}
          items={[...uuidCopy.faq.items]}
        />

        <TermsSection />
      </main>

      <Footer currentPath='/uuid' />
    </div>
  );
};

export const UuidPage = React.memo(UuidPageComponent);
