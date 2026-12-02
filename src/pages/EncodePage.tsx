import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Lock from 'lucide-react/icons/lock';
import Copy from 'lucide-react/icons/copy';
import Check from 'lucide-react/icons/check';
import ArrowLeftRight from 'lucide-react/icons/arrow-left-right';
import Trash2 from 'lucide-react/icons/trash-2';
import Sparkles from 'lucide-react/icons/sparkles';
import UploadCloud from 'lucide-react/icons/upload-cloud';
import FileText from 'lucide-react/icons/file-text';
import ShieldCheck from 'lucide-react/icons/shield-check';
import Wand2 from 'lucide-react/icons/wand-2';
import HardDrive from 'lucide-react/icons/hard-drive';
import FileCheck from 'lucide-react/icons/file-check';
import AlertTriangle from 'lucide-react/icons/triangle-alert';
import Download from 'lucide-react/icons/download';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { FaqSection } from '../components/shared/FaqSection';
import { TermsSection } from '../components/shared/TermsSection';
import {
    encodeText,
    decodeText,
    detectAndDecode,
    computeAllHashesFromText,
    computeAllHashes,
    bytesToBase64,
    bytesToBase64Url,
    type EncodeFormatId,
    type DecodeFormatId,
    type HashBundle,
} from '../utils/encodeConverter';
import {
    getOrInitEffectiveTheme,
    setThemeCookie,
    applyThemeToDocument,
    ThemeMode,
} from '../utils/theme';
import { t } from '../utils/i18n';

const encodeCopy = t.encode;

type SourceMode = 'text' | 'file';
type TransformMode = 'encode' | 'decode';

const EMPTY_HASHES: HashBundle = {
    md5: '',
    sha1: '',
    sha256: '',
    sha384: '',
    sha512: '',
    crc32: '',
};

interface FileEncodeResult {
    name: string;
    size: number;
    mime: string;
    base64: string;
    base64Url: string;
    dataUri: string;
    hashes: HashBundle;
}

function formatByteSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function EncodePage(): React.ReactElement {
    const [isDark, setIsDark] = useState<boolean>(
        () => getOrInitEffectiveTheme() === 'dark',
    );
    const [sourceMode, setSourceMode] = useState<SourceMode>('text');
    const [transformMode, setTransformMode] = useState<TransformMode>('encode');
    const [encodeFormat, setEncodeFormat] = useState<EncodeFormatId>('base64');
    const [decodeFormat, setDecodeFormat] = useState<DecodeFormatId>('auto');
    const [textInput, setTextInput] = useState<string>('Universal Convertor');
    const [textHashes, setTextHashes] = useState<HashBundle>(EMPTY_HASHES);
    const [fileResult, setFileResult] = useState<FileEncodeResult | null>(null);
    const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
    const [copiedKey, setCopiedKey] = useState<string | null>(null);

    useEffect(() => {
        applyThemeToDocument(isDark ? 'dark' : 'light');
    }, [isDark]);

    useEffect(() => {
        let active = true;
        if (sourceMode !== 'text') {
            return;
        }
        computeAllHashesFromText(textInput).then((bundle) => {
            if (active) {
                setTextHashes(bundle);
            }
        });
        return () => {
            active = false;
        };
    }, [textInput, sourceMode]);

    const handleToggleTheme = useCallback(() => {
        setIsDark((prev) => {
            const nextMode: ThemeMode = prev ? 'light' : 'dark';
            setThemeCookie(nextMode);
            applyThemeToDocument(nextMode);
            return !prev;
        });
    }, []);

    const handleCopy = useCallback((value: string, key: string) => {
        if (!value || !navigator.clipboard) {
            return;
        }
        navigator.clipboard.writeText(value).then(() => {
            setCopiedKey(key);
            setTimeout(() => {
                setCopiedKey((curr) => (curr === key ? null : curr));
            }, 1800);
        });
    }, []);

    const decodedState = useMemo(() => {
        if (transformMode === 'encode') {
            if (!textInput) {
                return {
                    output: '',
                    error: null as string | null,
                    detectedLabel: null as string | null,
                    isOneWayHash: false,
                };
            }
            try {
                return {
                    output: encodeText(textInput, encodeFormat),
                    error: null,
                    detectedLabel: null,
                    isOneWayHash: false,
                };
            } catch (err) {
                return {
                    output: '',
                    error: err instanceof Error ? err.message : 'Encoding failed',
                    detectedLabel: null,
                    isOneWayHash: false,
                };
            }
        }

        if (!textInput.trim()) {
            return {
                output: '',
                error: null,
                detectedLabel: null,
                isOneWayHash: false,
            };
        }

        if (decodeFormat === 'auto') {
            const res = detectAndDecode(textInput);
            return {
                output: res.output,
                error: res.ok ? null : (res.message ?? 'Could not decode'),
                detectedLabel: res.detectedFormat,
                isOneWayHash: res.isOneWayHash,
            };
        }

        try {
            return {
                output: decodeText(textInput, decodeFormat),
                error: null,
                detectedLabel: null,
                isOneWayHash: false,
            };
        } catch (err) {
            return {
                output: '',
                error: err instanceof Error ? err.message : 'Invalid encoded input',
                detectedLabel: null,
                isOneWayHash: false,
            };
        }
    }, [textInput, transformMode, encodeFormat, decodeFormat]);

    const handleSwap = useCallback(() => {
        if (!decodedState.output) {
            return;
        }
        setTextInput(decodedState.output);
        setTransformMode((prev) => (prev === 'encode' ? 'decode' : 'encode'));
    }, [decodedState.output]);

    const handleSample = useCallback(() => {
        if (transformMode === 'encode') {
            setTextInput('Hello Universal Convertor! 100% Offline.');
        } else {
            setDecodeFormat('auto');
            setTextInput('SGVsbG8gVW5pdmVyc2FsIENvbnZlcnRvciEgMTAwJSBPZmZsaW5lLg==');
        }
    }, [transformMode]);

    const processLocalFile = useCallback(async (file: File) => {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const [hashes] = await Promise.all([computeAllHashes(bytes)]);
        const base64 = bytesToBase64(bytes);
        const base64Url = bytesToBase64Url(bytes);
        const mime = file.type || 'application/octet-stream';
        const dataUri = `data:${mime};base64,${base64}`;
        setFileResult({
            name: file.name,
            size: file.size,
            mime,
            base64,
            base64Url,
            dataUri,
            hashes,
        });
    }, []);

    const handleFileInputChange = useCallback(
        (e: React.ChangeEvent<HTMLInputElement>) => {
            const file = e.target.files?.[0];
            if (file) {
                void processLocalFile(file);
            }
            e.target.value = '';
        },
        [processLocalFile],
    );

    const handleFileDrop = useCallback(
        (e: React.DragEvent<HTMLDivElement>) => {
            e.preventDefault();
            setIsDraggingFile(false);
            const file = e.dataTransfer.files?.[0];
            if (file) {
                void processLocalFile(file);
            }
        },
        [processLocalFile],
    );

    const handleDownloadBase64Txt = useCallback(() => {
        if (!fileResult) {
            return;
        }
        const blob = new Blob([fileResult.base64], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `${fileResult.name}.base64.txt`;
        anchor.click();
        URL.revokeObjectURL(url);
    }, [fileResult]);

    const activeHashes = useMemo(
        () => (sourceMode === 'file' && fileResult ? fileResult.hashes : textHashes),
        [sourceMode, fileResult, textHashes],
    );

    const featureBadgePhrases = useMemo(
        () => [
            {
                text: encodeCopy.overview.badgePhrases[0],
                icon: ShieldCheck,
                color: 'text-teal-800 dark:text-teal-200',
            },
            {
                text: encodeCopy.overview.badgePhrases[1],
                icon: Wand2,
                color: 'text-emerald-800 dark:text-emerald-200',
            },
            {
                text: encodeCopy.overview.badgePhrases[2],
                icon: HardDrive,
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
                currentPath='/encode'
            />

            <main className='mx-auto w-full max-w-7xl flex-1 space-y-6 px-3 py-6 sm:space-y-8 sm:px-6 sm:py-8 lg:px-8'>
                <section
                    aria-label='Encoding and Hashing Workspace'
                    className='space-y-6 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:rounded-3xl sm:p-7 dark:border-zinc-800/90 dark:bg-zinc-900/40'
                >
                    <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
                        <div className='space-y-1'>
                            <div className='flex items-center gap-2.5'>
                                <div className='rounded-xl bg-cyan-100 p-2 text-cyan-700 dark:bg-cyan-950/70 dark:text-cyan-400'>
                                    <Lock className='h-5 w-5' />
                                </div>
                                <h1 className='text-lg font-bold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-100'>
                                    {encodeCopy.title}
                                </h1>
                            </div>
                            <p className='text-justify text-pretty text-xs leading-relaxed text-zinc-600 sm:text-sm dark:text-zinc-400'>
                                {encodeCopy.subtitle}
                            </p>
                        </div>

                        <div className='w-full sm:w-auto'>
                            <div className='grid w-full grid-cols-2 rounded-xl border border-zinc-200 bg-zinc-100 p-1 sm:inline-flex sm:w-auto dark:border-zinc-800 dark:bg-zinc-900'>
                                <button
                                    type='button'
                                    onClick={() => setSourceMode('text')}
                                    className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                                        sourceMode === 'text'
                                            ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-white'
                                            : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                                    }`}
                                >
                                    <FileText className='h-3.5 w-3.5' />
                                    <span>{encodeCopy.sourceTabs.text}</span>
                                </button>
                                <button
                                    type='button'
                                    onClick={() => setSourceMode('file')}
                                    className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                                        sourceMode === 'file'
                                            ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-white'
                                            : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                                    }`}
                                >
                                    <UploadCloud className='h-3.5 w-3.5' />
                                    <span>{encodeCopy.sourceTabs.file}</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    {sourceMode === 'text' ? (
                        <div className='space-y-4'>
                            <div className='flex flex-col gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3 lg:flex-row lg:items-center lg:justify-between dark:border-zinc-800/80 dark:bg-zinc-950/40'>
                                <div className='flex flex-col gap-2.5 sm:flex-row sm:items-center'>
                                    <div className='grid w-full grid-cols-2 rounded-xl border border-zinc-200 bg-white p-1 sm:inline-flex sm:w-auto dark:border-zinc-800 dark:bg-zinc-900'>
                                        <button
                                            type='button'
                                            onClick={() =>
                                                setTransformMode('encode')
                                            }
                                            className={`cursor-pointer rounded-lg px-3 py-1.5 text-center text-xs font-semibold transition-colors ${
                                                transformMode === 'encode'
                                                    ? 'bg-cyan-600 text-white dark:bg-cyan-500 dark:text-zinc-950'
                                                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                                            }`}
                                        >
                                            {encodeCopy.modeTabs.encode}
                                        </button>
                                        <button
                                            type='button'
                                            onClick={() =>
                                                setTransformMode('decode')
                                            }
                                            className={`cursor-pointer rounded-lg px-3 py-1.5 text-center text-xs font-semibold transition-colors ${
                                                transformMode === 'decode'
                                                    ? 'bg-indigo-600 text-white dark:bg-indigo-500 dark:text-white'
                                                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                                            }`}
                                        >
                                            {encodeCopy.modeTabs.decode}
                                        </button>
                                    </div>

                                    <div className='flex w-full items-center gap-2 sm:w-auto'>
                                        <label
                                            htmlFor='encode-format-select'
                                            className='shrink-0 text-xs font-medium text-zinc-600 dark:text-zinc-400'
                                        >
                                            {encodeCopy.labels.format}:
                                        </label>
                                        {transformMode === 'encode' ? (
                                            <select
                                                id='encode-format-select'
                                                value={encodeFormat}
                                                onChange={(e) =>
                                                    setEncodeFormat(
                                                        e.target
                                                            .value as EncodeFormatId,
                                                    )
                                                }
                                                className='min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-900 shadow-xs transition-colors focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 focus:outline-none sm:w-52 sm:flex-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
                                            >
                                                {encodeCopy.encodeFormats.map(
                                                    (fmt) => (
                                                        <option
                                                            key={fmt.id}
                                                            value={fmt.id}
                                                            className='bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100'
                                                        >
                                                            {fmt.label}
                                                        </option>
                                                    ),
                                                )}
                                            </select>
                                        ) : (
                                            <select
                                                id='encode-format-select'
                                                value={decodeFormat}
                                                onChange={(e) =>
                                                    setDecodeFormat(
                                                        e.target
                                                            .value as DecodeFormatId,
                                                    )
                                                }
                                                className='min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-900 shadow-xs transition-colors focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none sm:w-52 sm:flex-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
                                            >
                                                {encodeCopy.decodeFormats.map(
                                                    (fmt) => (
                                                        <option
                                                            key={fmt.id}
                                                            value={fmt.id}
                                                            className='bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100'
                                                        >
                                                            {fmt.label}
                                                        </option>
                                                    ),
                                                )}
                                            </select>
                                        )}
                                    </div>
                                </div>

                                <div className='grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto sm:items-center'>
                                    <button
                                        type='button'
                                        onClick={handleSample}
                                        className='inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 sm:rounded-lg sm:py-1.5 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                                    >
                                        <Wand2 className='h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400' />
                                        <span>{encodeCopy.labels.sample}</span>
                                    </button>
                                    <button
                                        type='button'
                                        onClick={handleSwap}
                                        disabled={!decodedState.output}
                                        className='inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 sm:rounded-lg sm:py-1.5 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                                    >
                                        <ArrowLeftRight className='h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400' />
                                        <span>{encodeCopy.labels.swap}</span>
                                    </button>
                                    <button
                                        type='button'
                                        onClick={() => setTextInput('')}
                                        className='inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 sm:rounded-lg sm:py-1.5 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                                    >
                                        <Trash2 className='h-3.5 w-3.5 text-rose-500' />
                                        <span>{encodeCopy.labels.clear}</span>
                                    </button>
                                </div>
                            </div>

                            <div className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
                                <div className='space-y-2'>
                                    <div className='flex items-center justify-between text-xs'>
                                        <label
                                            htmlFor='encode-input-area'
                                            className='font-bold text-zinc-900 dark:text-zinc-100'
                                        >
                                            {encodeCopy.labels.input}
                                        </label>
                                        <span className='font-mono text-[11px] text-zinc-500 dark:text-zinc-400'>
                                            {textInput.length} chars
                                        </span>
                                    </div>
                                    <textarea
                                        id='encode-input-area'
                                        rows={6}
                                        value={textInput}
                                        onChange={(e) =>
                                            setTextInput(e.target.value)
                                        }
                                        placeholder={
                                            transformMode === 'encode'
                                                ? encodeCopy.placeholders
                                                      .encodeInput
                                                : encodeCopy.placeholders
                                                      .decodeInput
                                        }
                                        className='w-full resize-y rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3.5 font-mono text-xs leading-relaxed text-zinc-900 shadow-xs transition-colors placeholder:text-zinc-400 focus:border-cyan-500 focus:bg-white focus:ring-1 focus:ring-cyan-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:bg-zinc-900'
                                    />
                                </div>

                                <div className='space-y-2'>
                                    <div className='flex flex-wrap items-center justify-between gap-2 text-xs'>
                                        <div className='flex items-center gap-2'>
                                            <label
                                                htmlFor='encode-output-area'
                                                className='font-bold text-zinc-900 dark:text-zinc-100'
                                            >
                                                {encodeCopy.labels.output}
                                            </label>
                                            {decodedState.detectedLabel ? (
                                                <span
                                                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                                        decodedState.isOneWayHash
                                                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                                            : decodedState.error
                                                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                                                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                                    }`}
                                                >
                                                    {encodeCopy.labels.detectedPrefix}{' '}
                                                    {decodedState.detectedLabel}
                                                </span>
                                            ) : null}
                                        </div>

                                        <button
                                            type='button'
                                            disabled={!decodedState.output}
                                            onClick={() =>
                                                handleCopy(
                                                    decodedState.output,
                                                    'main-output',
                                                )
                                            }
                                            className='inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900'
                                        >
                                            {copiedKey === 'main-output' ? (
                                                <>
                                                    <Check className='h-3 w-3 text-emerald-600' />
                                                    <span>
                                                        {encodeCopy.labels.copied}
                                                    </span>
                                                </>
                                            ) : (
                                                <>
                                                    <Copy className='h-3 w-3' />
                                                    <span>
                                                        {encodeCopy.labels.copy}
                                                    </span>
                                                </>
                                            )}
                                        </button>
                                    </div>

                                    {decodedState.error ? (
                                        <div className='flex min-h-[146px] flex-col items-center justify-center gap-2 rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4 text-center text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-200'>
                                            <AlertTriangle className='h-5 w-5 text-amber-600 dark:text-amber-400' />
                                            <p className='max-w-md leading-relaxed font-medium'>
                                                {decodedState.error}
                                            </p>
                                        </div>
                                    ) : (
                                        <textarea
                                            id='encode-output-area'
                                            rows={6}
                                            readOnly
                                            value={decodedState.output}
                                            placeholder={
                                                encodeCopy.placeholders.output
                                            }
                                            className='w-full resize-y rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3.5 font-mono text-xs leading-relaxed text-zinc-900 shadow-xs focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-100'
                                        />
                                    )}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className='space-y-4'>
                            <div
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    setIsDraggingFile(true);
                                }}
                                onDragLeave={() => setIsDraggingFile(false)}
                                onDrop={handleFileDrop}
                                className={`relative flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
                                    isDraggingFile
                                        ? 'border-cyan-500 bg-cyan-50/50 dark:bg-cyan-950/20'
                                        : 'border-zinc-300 bg-zinc-50/60 hover:border-cyan-400 dark:border-zinc-700 dark:bg-zinc-950/40 dark:hover:border-cyan-600'
                                }`}
                            >
                                <div className='rounded-2xl bg-cyan-100 p-3 text-cyan-700 dark:bg-cyan-950/70 dark:text-cyan-400'>
                                    <UploadCloud className='h-6 w-6' />
                                </div>
                                <div className='space-y-1'>
                                    <p className='text-sm font-bold text-zinc-900 dark:text-zinc-100'>
                                        {encodeCopy.labels.fileDropTitle}
                                    </p>
                                    <p className='text-xs text-zinc-600 dark:text-zinc-400'>
                                        {encodeCopy.labels.fileDropSubtitle}
                                    </p>
                                </div>
                                <input
                                    type='file'
                                    onChange={handleFileInputChange}
                                    aria-label={encodeCopy.labels.fileDropTitle}
                                    className='absolute inset-0 cursor-pointer opacity-0'
                                />
                            </div>

                            {fileResult ? (
                                <div className='space-y-4 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800/80 dark:bg-zinc-950/40'>
                                    <div className='flex flex-wrap items-center justify-between gap-2'>
                                        <div className='flex items-center gap-2 text-xs'>
                                            <FileText className='h-4 w-4 text-cyan-600 dark:text-cyan-400' />
                                            <span className='font-bold text-zinc-900 dark:text-zinc-100'>
                                                {fileResult.name}
                                            </span>
                                            <span className='rounded-full bg-zinc-200/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'>
                                                {formatByteSize(fileResult.size)}
                                            </span>
                                        </div>
                                        <div className='flex items-center gap-2'>
                                            <button
                                                type='button'
                                                onClick={
                                                    handleDownloadBase64Txt
                                                }
                                                className='inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                                            >
                                                <Download className='h-3 w-3' />
                                                <span>
                                                    {
                                                        encodeCopy.labels
                                                            .downloadTxt
                                                    }
                                                </span>
                                            </button>
                                            <button
                                                type='button'
                                                onClick={() =>
                                                    setFileResult(null)
                                                }
                                                className='inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-rose-400 dark:hover:bg-rose-950/30'
                                            >
                                                <Trash2 className='h-3 w-3' />
                                                <span>
                                                    {encodeCopy.labels.fileClear}
                                                </span>
                                            </button>
                                        </div>
                                    </div>

                                    <div className='grid grid-cols-1 gap-3 text-xs md:grid-cols-3'>
                                        {[
                                            {
                                                key: 'file-b64',
                                                label: 'Base64',
                                                value: fileResult.base64,
                                            },
                                            {
                                                key: 'file-b64url',
                                                label: 'Base64URL',
                                                value: fileResult.base64Url,
                                            },
                                            {
                                                key: 'file-datauri',
                                                label: 'Data URI',
                                                value: fileResult.dataUri,
                                            },
                                        ].map((item) => (
                                            <div
                                                key={item.key}
                                                className='space-y-1.5 rounded-xl border border-zinc-200/70 bg-white p-3 dark:border-zinc-800/70 dark:bg-zinc-900/70'
                                            >
                                                <div className='flex items-center justify-between text-zinc-500 dark:text-zinc-400'>
                                                    <span className='font-semibold'>
                                                        {item.label}
                                                    </span>
                                                    <button
                                                        type='button'
                                                        onClick={() =>
                                                            handleCopy(
                                                                item.value,
                                                                item.key,
                                                            )
                                                        }
                                                        className='cursor-pointer text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200'
                                                        aria-label={`Copy ${item.label}`}
                                                    >
                                                        {copiedKey ===
                                                        item.key ? (
                                                            <Check className='h-3.5 w-3.5 text-emerald-600' />
                                                        ) : (
                                                            <Copy className='h-3.5 w-3.5' />
                                                        )}
                                                    </button>
                                                </div>
                                                <div className='truncate font-mono text-[11px] font-semibold text-zinc-900 dark:text-zinc-100'>
                                                    {item.value.slice(0, 120)}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ) : null}
                        </div>
                    )}

                    <div className='rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 sm:p-5 dark:border-zinc-800/80 dark:bg-zinc-950/40'>
                        <div className='mb-3 flex items-center gap-2 text-xs font-bold text-zinc-900 dark:text-zinc-200'>
                            <Sparkles className='h-4 w-4 text-cyan-500' />
                            <span>{encodeCopy.labels.hashesTitle}</span>
                        </div>

                        <div className='grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3'>
                            {encodeCopy.hashes.map((hashMeta) => {
                                const hashValue =
                                    activeHashes[
                                        hashMeta.id as keyof HashBundle
                                    ] || '—';
                                const copyId = `hash-${hashMeta.id}`;
                                return (
                                    <div
                                        key={hashMeta.id}
                                        className='space-y-1 rounded-xl border border-zinc-200/60 bg-white p-3 dark:border-zinc-800/60 dark:bg-zinc-900/60'
                                    >
                                        <div className='flex items-center justify-between text-zinc-500 dark:text-zinc-400'>
                                            <span className='font-semibold text-zinc-800 dark:text-zinc-200'>
                                                {hashMeta.label}
                                            </span>
                                            <button
                                                type='button'
                                                disabled={hashValue === '—'}
                                                onClick={() =>
                                                    handleCopy(
                                                        hashValue,
                                                        copyId,
                                                    )
                                                }
                                                className='cursor-pointer text-zinc-400 hover:text-zinc-600 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:text-zinc-200'
                                                aria-label={`Copy ${hashMeta.label}`}
                                            >
                                                {copiedKey === copyId ? (
                                                    <Check className='h-3.5 w-3.5 text-emerald-600' />
                                                ) : (
                                                    <Copy className='h-3.5 w-3.5' />
                                                )}
                                            </button>
                                        </div>
                                        <div
                                            className='truncate font-mono text-[11px] font-bold text-cyan-700 dark:text-cyan-400'
                                            title={hashValue}
                                        >
                                            {hashValue}
                                        </div>
                                        <div className='text-[11px] text-zinc-500 dark:text-zinc-400'>
                                            {hashMeta.subtitle}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </section>

                <section
                    aria-label='Encoding Converter Overview'
                    className='space-y-4 text-center'
                >
                    <div className='inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 dark:border-teal-900/60 dark:bg-teal-950/60 dark:text-teal-300'>
                        <span
                            aria-hidden='true'
                            className='feature-badge__rotator'
                        >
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
                        <span className='sr-only'>
                            {encodeCopy.overview.badge}
                        </span>
                    </div>

                    <h2 className='text-2xl leading-tight font-black tracking-tight text-zinc-900 sm:text-4xl md:text-5xl dark:text-white'>
                        {encodeCopy.overview.heroTitle}{' '}
                        <span className='bg-gradient-to-r from-cyan-600 via-teal-500 to-indigo-600 bg-clip-text text-transparent dark:from-cyan-400 dark:via-teal-300 dark:to-indigo-400'>
                            {encodeCopy.overview.heroTitleAccent}
                        </span>
                    </h2>

                    <p className='mx-auto max-w-3xl text-justify text-pretty text-xs leading-relaxed text-zinc-600 sm:text-sm md:text-base dark:text-zinc-400'>
                        {encodeCopy.overview.heroSubtitle}
                    </p>
                </section>

                <section
                    aria-label='Key Capabilities'
                    className='grid grid-cols-1 gap-4 text-xs text-zinc-600 sm:grid-cols-3 sm:gap-6 dark:text-zinc-400'
                >
                    <h3 className='sr-only'>{encodeCopy.overview.heroTitle}</h3>
                    {encodeCopy.cards.map((card) => (
                        <div
                            key={card.id}
                            className='flex items-start gap-3.5 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:p-5 dark:border-zinc-800/90 dark:bg-zinc-900/40'
                        >
                            <div className='flex-shrink-0 rounded-xl bg-cyan-50 p-2 text-cyan-600 dark:bg-cyan-950/60 dark:text-cyan-400'>
                                {card.id === 'privacy' ? (
                                    <ShieldCheck className='h-5 w-5 text-emerald-500' />
                                ) : card.id === 'auto' ? (
                                    <Wand2 className='h-5 w-5 text-cyan-500' />
                                ) : (
                                    <HardDrive className='h-5 w-5 text-indigo-500' />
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
                    aria-label='Encoding Specifications Matrix'
                    className='space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs sm:rounded-3xl sm:p-7 dark:border-zinc-800/90 dark:bg-zinc-900/40'
                >
                    <div className='flex items-center gap-2.5'>
                        <div className='rounded-lg bg-cyan-100 p-1.5 text-cyan-700 dark:bg-cyan-950/70 dark:text-cyan-400'>
                            <FileCheck className='h-4 w-4' />
                        </div>
                        <h3 className='text-base font-bold text-zinc-900 sm:text-lg dark:text-zinc-100'>
                            {encodeCopy.specifications.title}
                        </h3>
                    </div>

                    <div className='grid grid-cols-1 gap-4 text-xs md:grid-cols-3'>
                        {encodeCopy.specifications.items.map((spec) => (
                            <div
                                key={spec.id}
                                className='space-y-2 rounded-xl border border-zinc-200/80 bg-zinc-50 p-4 dark:border-zinc-800/80 dark:bg-zinc-950/60'
                            >
                                <h4 className='flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-200'>
                                    <span
                                        className={`h-2 w-2 rounded-full ${
                                            spec.id === 'text'
                                                ? 'bg-cyan-500'
                                                : spec.id === 'hashes'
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
                                        {spec.metaLabel}{' '}
                                    </span>
                                    <span className='font-mono text-zinc-600 dark:text-zinc-400'>
                                        {spec.metaValue}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                <FaqSection
                    items={encodeCopy.faq.items}
                    title={encodeCopy.faq.title}
                    subtitle={encodeCopy.faq.subtitle}
                    badge={encodeCopy.faq.badge}
                />

                <TermsSection />
            </main>

            <Footer currentPath='/encode' />
        </div>
    );
}

export default EncodePage;
