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
import KeyRound from 'lucide-react/icons/key-round';
import Shuffle from 'lucide-react/icons/shuffle';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { FaqSection } from '../components/shared/FaqSection';
import { TermsSection } from '../components/shared/TermsSection';
import {
    encodeText,
    decodeAllPossible,
    computeAllHashesFromText,
    computeAllHashes,
    computeSaltedHashes,
    encryptAesGcmWithSalt,
    decryptAesGcmWithSalt,
    generateRandomSalt,
    DEFAULT_CRYPTO_ROUNDS,
    MIN_CRYPTO_ROUNDS,
    MAX_CRYPTO_ROUNDS,
    clampCryptoRounds,
    roundsToIterations,
    bytesToBase64,
    bytesToBase64Url,
    type EncodeFormatId,
    type HashBundle,
    type SaltedCryptoBundle,
} from '../utils/encodeConverter';
import {
    getOrInitEffectiveTheme,
    setThemeCookie,
    applyThemeToDocument,
    ThemeMode,
} from '../utils/theme';
import { t } from '../utils/i18n';

const encodeCopy = t.encode;

type WorkspaceTab = 'encode' | 'decode' | 'crypto' | 'file';
type CryptoMode = 'encrypt' | 'decrypt';

const EMPTY_HASHES: HashBundle = {
    md5: '',
    sha1: '',
    sha256: '',
    sha384: '',
    sha512: '',
    crc32: '',
};

const EMPTY_SALTED: SaltedCryptoBundle = {
    saltedSha256: '',
    hmacSha256: '',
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
    const [activeTab, setActiveTab] = useState<WorkspaceTab>('encode');
    const [textInput, setTextInput] = useState<string>('Universal Convertor');
    const [textHashes, setTextHashes] = useState<HashBundle>(EMPTY_HASHES);

    const [saltInput, setSaltInput] = useState<string>(
        'universal-convertor-salt',
    );
    const [roundsInput, setRoundsInput] = useState<number>(
        DEFAULT_CRYPTO_ROUNDS,
    );
    const [cryptoMode, setCryptoMode] = useState<CryptoMode>('encrypt');
    const [cryptoInput, setCryptoInput] = useState<string>(
        'Secret message for AES-256-GCM',
    );
    const [cryptoOutput, setCryptoOutput] = useState<string>('');
    const [cryptoError, setCryptoError] = useState<string | null>(null);
    const [saltedHashes, setSaltedHashes] =
        useState<SaltedCryptoBundle>(EMPTY_SALTED);

    const [fileResult, setFileResult] = useState<FileEncodeResult | null>(null);
    const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
    const [copiedKey, setCopiedKey] = useState<string | null>(null);

    useEffect(() => {
        applyThemeToDocument(isDark ? 'dark' : 'light');
    }, [isDark]);

    useEffect(() => {
        let active = true;
        if (activeTab !== 'encode') {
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
    }, [textInput, activeTab]);

    useEffect(() => {
        let active = true;
        if (activeTab !== 'crypto') {
            return;
        }
        computeSaltedHashes(cryptoInput, saltInput).then((bundle) => {
            if (active) {
                setSaltedHashes(bundle);
            }
        });

        if (!cryptoInput) {
            setCryptoOutput('');
            setCryptoError(null);
            return;
        }

        const runCrypto =
            cryptoMode === 'encrypt'
                ? encryptAesGcmWithSalt(cryptoInput, saltInput, roundsInput)
                : decryptAesGcmWithSalt(cryptoInput, saltInput, roundsInput);

        runCrypto
            .then((result) => {
                if (active) {
                    setCryptoOutput(result);
                    setCryptoError(null);
                }
            })
            .catch((err: unknown) => {
                if (active) {
                    setCryptoOutput('');
                    setCryptoError(
                        err instanceof Error
                            ? err.message
                            : 'Cryptographic operation failed',
                    );
                }
            });

        return () => {
            active = false;
        };
    }, [activeTab, cryptoMode, cryptoInput, saltInput, roundsInput]);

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

    const liveEncodedFormats = useMemo(() => {
        if (!textInput) {
            return encodeCopy.encodeFormats.map((fmt) => ({
                id: fmt.id,
                label: fmt.label,
                value: '',
            }));
        }
        return encodeCopy.encodeFormats.map((fmt) => {
            let value = '';
            try {
                value = encodeText(textInput, fmt.id as EncodeFormatId);
            } catch {
                value = '';
            }
            return {
                id: fmt.id,
                label: fmt.label,
                value,
            };
        });
    }, [textInput]);

    const decodeAllResult = useMemo(
        () => decodeAllPossible(textInput),
        [textInput],
    );

    const handleSample = useCallback(() => {
        if (activeTab === 'encode') {
            setTextInput('Hello Universal Convertor! 100% Offline.');
        } else if (activeTab === 'decode') {
            setTextInput(
                'SGVsbG8gVW5pdmVyc2FsIENvbnZlcnRvciEgMTAwJSBPZmZsaW5lLg==',
            );
        }
    }, [activeTab]);

    const handleCryptoSwap = useCallback(() => {
        if (!cryptoOutput) {
            return;
        }
        setCryptoInput(cryptoOutput);
        setCryptoMode((prev) => (prev === 'encrypt' ? 'decrypt' : 'encrypt'));
    }, [cryptoOutput]);

    const processLocalFile = useCallback(async (file: File) => {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const hashes = await computeAllHashes(bytes);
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
        () =>
            activeTab === 'file' && fileResult ? fileResult.hashes : textHashes,
        [activeTab, fileResult, textHashes],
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
                    <div className='flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between'>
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

                        <div className='w-full lg:w-auto'>
                            <div className='grid w-full grid-cols-2 gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 sm:inline-flex sm:w-auto dark:border-zinc-800 dark:bg-zinc-900'>
                                <button
                                    type='button'
                                    onClick={() => setActiveTab('encode')}
                                    className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                                        activeTab === 'encode'
                                            ? 'bg-white text-cyan-700 shadow-xs dark:bg-zinc-800 dark:text-cyan-400'
                                            : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                                    }`}
                                >
                                    <FileText className='h-3.5 w-3.5' />
                                    <span>{encodeCopy.sourceTabs.encode}</span>
                                </button>
                                <button
                                    type='button'
                                    onClick={() => setActiveTab('decode')}
                                    className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                                        activeTab === 'decode'
                                            ? 'bg-white text-indigo-700 shadow-xs dark:bg-zinc-800 dark:text-indigo-400'
                                            : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                                    }`}
                                >
                                    <Wand2 className='h-3.5 w-3.5' />
                                    <span>{encodeCopy.sourceTabs.decode}</span>
                                </button>
                                <button
                                    type='button'
                                    onClick={() => setActiveTab('crypto')}
                                    className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                                        activeTab === 'crypto'
                                            ? 'bg-white text-emerald-700 shadow-xs dark:bg-zinc-800 dark:text-emerald-400'
                                            : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                                    }`}
                                >
                                    <KeyRound className='h-3.5 w-3.5' />
                                    <span>{encodeCopy.sourceTabs.crypto}</span>
                                </button>
                                <button
                                    type='button'
                                    onClick={() => setActiveTab('file')}
                                    className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                                        activeTab === 'file'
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

                    {activeTab === 'encode' || activeTab === 'decode' ? (
                        <div className='space-y-5'>
                            <div className='space-y-2'>
                                <div className='flex flex-wrap items-center justify-between gap-2 text-xs'>
                                    <div className='flex items-center gap-2'>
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
                                    <div className='flex items-center gap-2'>
                                        <button
                                            type='button'
                                            onClick={handleSample}
                                            className='inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                                        >
                                            <Wand2 className='h-3 w-3 text-cyan-600 dark:text-cyan-400' />
                                            <span>
                                                {encodeCopy.labels.sample}
                                            </span>
                                        </button>
                                        <button
                                            type='button'
                                            onClick={() => setTextInput('')}
                                            className='inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                                        >
                                            <Trash2 className='h-3 w-3 text-rose-500' />
                                            <span>
                                                {encodeCopy.labels.clear}
                                            </span>
                                        </button>
                                    </div>
                                </div>

                                <textarea
                                    id='encode-input-area'
                                    rows={4}
                                    value={textInput}
                                    onChange={(e) =>
                                        setTextInput(e.target.value)
                                    }
                                    placeholder={
                                        activeTab === 'encode'
                                            ? encodeCopy.placeholders
                                                  .encodeInput
                                            : encodeCopy.placeholders
                                                  .decodeInput
                                    }
                                    className='w-full resize-y rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3.5 font-mono text-xs leading-relaxed text-zinc-900 shadow-xs transition-colors placeholder:text-zinc-400 focus:border-cyan-500 focus:bg-white focus:ring-1 focus:ring-cyan-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:bg-zinc-900'
                                />
                            </div>

                            {activeTab === 'encode' ? (
                                <div className='rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 sm:p-5 dark:border-zinc-800/80 dark:bg-zinc-950/40'>
                                    <div className='mb-3 flex items-center gap-2 text-xs font-bold text-zinc-900 dark:text-zinc-200'>
                                        <Sparkles className='h-4 w-4 text-cyan-500' />
                                        <span>
                                            {encodeCopy.labels.encodingsTitle}
                                        </span>
                                    </div>

                                    <div className='grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3'>
                                        {liveEncodedFormats.map((item) => {
                                            const copyId = `enc-${item.id}`;
                                            return (
                                                <div
                                                    key={item.id}
                                                    className='space-y-1.5 rounded-xl border border-zinc-200/60 bg-white p-3 dark:border-zinc-800/60 dark:bg-zinc-900/60'
                                                >
                                                    <div className='flex items-center justify-between text-zinc-500 dark:text-zinc-400'>
                                                        <span className='font-semibold text-zinc-800 dark:text-zinc-200'>
                                                            {item.label}
                                                        </span>
                                                        <button
                                                            type='button'
                                                            disabled={
                                                                !item.value
                                                            }
                                                            onClick={() =>
                                                                handleCopy(
                                                                    item.value,
                                                                    copyId,
                                                                )
                                                            }
                                                            className='cursor-pointer text-zinc-400 hover:text-zinc-600 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:text-zinc-200'
                                                            aria-label={`Copy ${item.label}`}
                                                        >
                                                            {copiedKey ===
                                                            copyId ? (
                                                                <Check className='h-3.5 w-3.5 text-emerald-600' />
                                                            ) : (
                                                                <Copy className='h-3.5 w-3.5' />
                                                            )}
                                                        </button>
                                                    </div>
                                                    <div
                                                        className='max-h-20 overflow-y-auto font-mono text-[11px] break-all text-zinc-900 dark:text-zinc-100'
                                                        title={item.value}
                                                    >
                                                        {item.value || '—'}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            ) : (
                                <div className='rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 sm:p-5 dark:border-zinc-800/80 dark:bg-zinc-950/40'>
                                    <div className='mb-3 flex items-center gap-2 text-xs font-bold text-zinc-900 dark:text-zinc-200'>
                                        <Wand2 className='h-4 w-4 text-indigo-500' />
                                        <span>
                                            {encodeCopy.labels.decodedTitle}
                                        </span>
                                    </div>

                                    {decodeAllResult.oneWayHash ? (
                                        <div className='flex items-start gap-3 rounded-xl border border-amber-200/80 bg-amber-50/60 p-4 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-200'>
                                            <AlertTriangle className='mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400' />
                                            <div className='space-y-1'>
                                                <div className='font-bold'>
                                                    {
                                                        decodeAllResult
                                                            .oneWayHash.label
                                                    }
                                                </div>
                                                <p className='text-justify text-pretty leading-relaxed'>
                                                    {
                                                        decodeAllResult
                                                            .oneWayHash.message
                                                    }
                                                </p>
                                            </div>
                                        </div>
                                    ) : decodeAllResult.candidates.length ===
                                      0 ? (
                                        <div className='rounded-xl border border-dashed border-zinc-300 p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400'>
                                            {encodeCopy.labels.noDecodedMatches}
                                        </div>
                                    ) : (
                                        <div className='grid grid-cols-1 gap-3 text-xs md:grid-cols-2'>
                                            {decodeAllResult.candidates.map(
                                                (item) => {
                                                    const copyId = `dec-${item.id}`;
                                                    return (
                                                        <div
                                                            key={item.id}
                                                            className='space-y-2 rounded-xl border border-zinc-200/70 bg-white p-3.5 dark:border-zinc-800/70 dark:bg-zinc-900/70'
                                                        >
                                                            <div className='flex items-center justify-between gap-2'>
                                                                <span className='inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'>
                                                                    {item.label}
                                                                </span>
                                                                <button
                                                                    type='button'
                                                                    onClick={() =>
                                                                        handleCopy(
                                                                            item.output,
                                                                            copyId,
                                                                        )
                                                                    }
                                                                    className='inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900'
                                                                    aria-label={`Copy decoded ${item.label}`}
                                                                >
                                                                    {copiedKey ===
                                                                    copyId ? (
                                                                        <>
                                                                            <Check className='h-3 w-3 text-emerald-600' />
                                                                            <span>
                                                                                {
                                                                                    encodeCopy
                                                                                        .labels
                                                                                        .copied
                                                                                }
                                                                            </span>
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <Copy className='h-3 w-3' />
                                                                            <span>
                                                                                {
                                                                                    encodeCopy
                                                                                        .labels
                                                                                        .copy
                                                                                }
                                                                            </span>
                                                                        </>
                                                                    )}
                                                                </button>
                                                            </div>
                                                            <pre className='max-h-36 overflow-auto font-mono text-[11px] break-all whitespace-pre-wrap text-zinc-900 dark:text-zinc-100'>
                                                                {item.output}
                                                            </pre>
                                                        </div>
                                                    );
                                                },
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    ) : activeTab === 'crypto' ? (
                        <div className='space-y-5'>
                            <div className='flex flex-col gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 sm:p-4 dark:border-zinc-800/80 dark:bg-zinc-950/40'>
                                <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
                                    <div className='grid w-full grid-cols-2 rounded-xl border border-zinc-200 bg-white p-1 sm:inline-flex sm:w-auto dark:border-zinc-800 dark:bg-zinc-900'>
                                        <button
                                            type='button'
                                            onClick={() =>
                                                setCryptoMode('encrypt')
                                            }
                                            className={`cursor-pointer rounded-lg px-3 py-1.5 text-center text-xs font-semibold transition-colors ${
                                                cryptoMode === 'encrypt'
                                                    ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950'
                                                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                                            }`}
                                        >
                                            {encodeCopy.modeTabs.encrypt}
                                        </button>
                                        <button
                                            type='button'
                                            onClick={() =>
                                                setCryptoMode('decrypt')
                                            }
                                            className={`cursor-pointer rounded-lg px-3 py-1.5 text-center text-xs font-semibold transition-colors ${
                                                cryptoMode === 'decrypt'
                                                    ? 'bg-indigo-600 text-white dark:bg-indigo-500 dark:text-white'
                                                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
                                            }`}
                                        >
                                            {encodeCopy.modeTabs.decrypt}
                                        </button>
                                    </div>

                                    <button
                                        type='button'
                                        disabled={!cryptoOutput}
                                        onClick={handleCryptoSwap}
                                        className='inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                                    >
                                        <ArrowLeftRight className='h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400' />
                                        <span>{encodeCopy.labels.swap}</span>
                                    </button>
                                </div>

                                <div className='grid grid-cols-1 gap-3 lg:grid-cols-12'>
                                    <div className='space-y-1.5 lg:col-span-9'>
                                        <label
                                            htmlFor='crypto-salt-input'
                                            className='block text-xs font-bold text-zinc-900 dark:text-zinc-100'
                                        >
                                            {encodeCopy.labels.saltLabel}
                                        </label>
                                        <div className='flex flex-col gap-2 sm:flex-row'>
                                            <input
                                                id='crypto-salt-input'
                                                type='text'
                                                value={saltInput}
                                                onChange={(e) =>
                                                    setSaltInput(e.target.value)
                                                }
                                                placeholder={
                                                    encodeCopy.labels
                                                        .saltPlaceholder
                                                }
                                                className='min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 font-mono text-xs text-zinc-900 shadow-xs transition-colors focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
                                            />
                                            <div className='grid grid-cols-2 gap-2 sm:flex'>
                                                <button
                                                    type='button'
                                                    onClick={() =>
                                                        setSaltInput(
                                                            generateRandomSalt(
                                                                16,
                                                            ),
                                                        )
                                                    }
                                                    className='inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                                                >
                                                    <Shuffle className='h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400' />
                                                    <span>
                                                        {
                                                            encodeCopy.labels
                                                                .randomSalt
                                                        }
                                                    </span>
                                                </button>
                                                <button
                                                    type='button'
                                                    disabled={!saltInput}
                                                    onClick={() =>
                                                        handleCopy(
                                                            saltInput,
                                                            'crypto-salt',
                                                        )
                                                    }
                                                    className='inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                                                >
                                                    {copiedKey ===
                                                    'crypto-salt' ? (
                                                        <>
                                                            <Check className='h-3.5 w-3.5 text-emerald-600' />
                                                            <span>
                                                                {
                                                                    encodeCopy
                                                                        .labels
                                                                        .copied
                                                                }
                                                            </span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Copy className='h-3.5 w-3.5' />
                                                            <span>
                                                                {
                                                                    encodeCopy
                                                                        .labels
                                                                        .copy
                                                                }
                                                            </span>
                                                        </>
                                                    )}
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <div className='space-y-1.5 lg:col-span-3'>
                                        <div className='flex items-center justify-between text-xs'>
                                            <label
                                                htmlFor='crypto-rounds-input'
                                                className='font-bold text-zinc-900 dark:text-zinc-100'
                                            >
                                                {encodeCopy.labels.roundsLabel}
                                            </label>
                                            <span className='font-mono text-[10px] text-zinc-500 dark:text-zinc-400'>
                                                {encodeCopy.labels.roundsHint.replace(
                                                    '{iterations}',
                                                    roundsToIterations(
                                                        roundsInput,
                                                    ).toLocaleString(),
                                                )}
                                            </span>
                                        </div>
                                        <input
                                            id='crypto-rounds-input'
                                            type='number'
                                            min={MIN_CRYPTO_ROUNDS}
                                            max={MAX_CRYPTO_ROUNDS}
                                            value={roundsInput}
                                            onChange={(e) =>
                                                setRoundsInput(
                                                    clampCryptoRounds(
                                                        Number(e.target.value),
                                                    ),
                                                )
                                            }
                                            className='w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-center font-mono text-xs font-semibold text-zinc-900 shadow-xs transition-colors focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
                                <div className='space-y-2'>
                                    <div className='flex items-center justify-between text-xs'>
                                        <label
                                            htmlFor='crypto-input-area'
                                            className='font-bold text-zinc-900 dark:text-zinc-100'
                                        >
                                            {encodeCopy.labels.input}
                                        </label>
                                        <button
                                            type='button'
                                            onClick={() => setCryptoInput('')}
                                            className='inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                                        >
                                            <Trash2 className='h-3 w-3 text-rose-500' />
                                            <span>
                                                {encodeCopy.labels.clear}
                                            </span>
                                        </button>
                                    </div>
                                    <textarea
                                        id='crypto-input-area'
                                        rows={5}
                                        value={cryptoInput}
                                        onChange={(e) =>
                                            setCryptoInput(e.target.value)
                                        }
                                        placeholder={
                                            cryptoMode === 'encrypt'
                                                ? encodeCopy.placeholders
                                                      .cryptoEncryptInput
                                                : encodeCopy.placeholders
                                                      .cryptoDecryptInput
                                        }
                                        className='w-full resize-y rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3.5 font-mono text-xs leading-relaxed text-zinc-900 shadow-xs transition-colors placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:ring-1 focus:ring-emerald-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:bg-zinc-900'
                                    />
                                </div>

                                <div className='space-y-2'>
                                    <div className='flex items-center justify-between text-xs'>
                                        <label
                                            htmlFor='crypto-output-area'
                                            className='font-bold text-zinc-900 dark:text-zinc-100'
                                        >
                                            {encodeCopy.labels.output}
                                        </label>
                                        <button
                                            type='button'
                                            disabled={!cryptoOutput}
                                            onClick={() =>
                                                handleCopy(
                                                    cryptoOutput,
                                                    'crypto-output',
                                                )
                                            }
                                            className='inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900'
                                        >
                                            {copiedKey === 'crypto-output' ? (
                                                <>
                                                    <Check className='h-3 w-3 text-emerald-600' />
                                                    <span>
                                                        {
                                                            encodeCopy.labels
                                                                .copied
                                                        }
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

                                    {cryptoError ? (
                                        <div className='flex min-h-[124px] flex-col items-center justify-center gap-2 rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4 text-center text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-200'>
                                            <AlertTriangle className='h-5 w-5 text-amber-600 dark:text-amber-400' />
                                            <p className='max-w-md text-justify text-pretty leading-relaxed font-medium'>
                                                {cryptoError}
                                            </p>
                                        </div>
                                    ) : (
                                        <textarea
                                            id='crypto-output-area'
                                            rows={5}
                                            readOnly
                                            value={cryptoOutput}
                                            placeholder={
                                                encodeCopy.placeholders.output
                                            }
                                            className='w-full resize-y rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3.5 font-mono text-xs leading-relaxed text-zinc-900 shadow-xs focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-100'
                                        />
                                    )}
                                </div>
                            </div>

                            <div className='rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800/80 dark:bg-zinc-950/40'>
                                <div className='mb-3 flex items-center gap-2 text-xs font-bold text-zinc-900 dark:text-zinc-200'>
                                    <KeyRound className='h-4 w-4 text-emerald-500' />
                                    <span>{encodeCopy.labels.cryptoTitle}</span>
                                </div>
                                <div className='grid grid-cols-1 gap-3 text-xs md:grid-cols-2'>
                                    {[
                                        {
                                            key: 'salted-sha256',
                                            label: encodeCopy.labels
                                                .saltedSha256,
                                            subtitle:
                                                encodeCopy.labels
                                                    .saltedSha256Subtitle,
                                            value: saltedHashes.saltedSha256,
                                        },
                                        {
                                            key: 'hmac-sha256',
                                            label: encodeCopy.labels.hmacSha256,
                                            subtitle:
                                                encodeCopy.labels
                                                    .hmacSha256Subtitle,
                                            value: saltedHashes.hmacSha256,
                                        },
                                    ].map((item) => (
                                        <div
                                            key={item.key}
                                            className='space-y-1 rounded-xl border border-zinc-200/60 bg-white p-3 dark:border-zinc-800/60 dark:bg-zinc-900/60'
                                        >
                                            <div className='flex items-center justify-between text-zinc-500 dark:text-zinc-400'>
                                                <span className='font-semibold text-zinc-800 dark:text-zinc-200'>
                                                    {item.label}
                                                </span>
                                                <button
                                                    type='button'
                                                    disabled={!item.value}
                                                    onClick={() =>
                                                        handleCopy(
                                                            item.value,
                                                            item.key,
                                                        )
                                                    }
                                                    className='cursor-pointer text-zinc-400 hover:text-zinc-600 disabled:opacity-40 dark:hover:text-zinc-200'
                                                    aria-label={`Copy ${item.label}`}
                                                >
                                                    {copiedKey === item.key ? (
                                                        <Check className='h-3.5 w-3.5 text-emerald-600' />
                                                    ) : (
                                                        <Copy className='h-3.5 w-3.5' />
                                                    )}
                                                </button>
                                            </div>
                                            <div className='truncate font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400'>
                                                {item.value || '—'}
                                            </div>
                                            <div className='text-[11px] text-zinc-500 dark:text-zinc-400'>
                                                {item.subtitle}
                                            </div>
                                        </div>
                                    ))}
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
                                    <p className='text-justify text-pretty text-xs text-zinc-600 dark:text-zinc-400'>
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
                                                {formatByteSize(
                                                    fileResult.size,
                                                )}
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

                    {activeTab === 'encode' || activeTab === 'file' ? (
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
                    ) : null}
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
