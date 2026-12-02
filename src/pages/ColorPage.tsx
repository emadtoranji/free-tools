import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Palette from 'lucide-react/icons/palette';
import Shuffle from 'lucide-react/icons/shuffle';
import RotateCcw from 'lucide-react/icons/rotate-ccw';
import Copy from 'lucide-react/icons/copy';
import Check from 'lucide-react/icons/check';
import Sparkles from 'lucide-react/icons/sparkles';
import ShieldCheck from 'lucide-react/icons/shield-check';
import Zap from 'lucide-react/icons/zap';
import Eye from 'lucide-react/icons/eye';
import FileCheck from 'lucide-react/icons/file-check';
import { Header } from '../components/layout/Header';
import { FaqSection } from '../components/shared/FaqSection';
import { TermsSection } from '../components/shared/TermsSection';
import {
    fromHex,
    fromRgb,
    fromHsl,
    fromCmyk,
    parseColorString,
    getRandomColorInfo,
    type ColorInfo,
} from '../utils/colorConverter';
import {
    getOrInitEffectiveTheme,
    setThemeCookie,
    applyThemeToDocument,
    ThemeMode,
} from '../utils/theme';
import colorCopy from '../utils/i18n/locales/en/color.json';

const DEFAULT_COLOR_HEX = '#06B6D4';

const PRESET_HEX_COLORS = [
    '#06B6D4',
    '#6366F1',
    '#10B981',
    '#F59E0B',
    '#EF4444',
    '#EC4899',
    '#8B5CF6',
    '#0F172A',
] as const;

function getInitialColor(): ColorInfo {
    return fromHex(DEFAULT_COLOR_HEX) ?? fromRgb(6, 182, 212, 1);
}

export function ColorPage(): React.ReactElement {
    const [isDark, setIsDark] = useState<boolean>(
        () => getOrInitEffectiveTheme() === 'dark',
    );
    const [colorInfo, setColorInfo] = useState<ColorInfo>(getInitialColor);
    const [hexInput, setHexInput] = useState<string>(DEFAULT_COLOR_HEX);
    const [smartInput, setSmartInput] = useState<string>('');
    const [smartError, setSmartError] = useState<boolean>(false);
    const [copiedKey, setCopiedKey] = useState<string | null>(null);

    useEffect(() => {
        applyThemeToDocument(isDark ? 'dark' : 'light');
    }, [isDark]);

    const applyColorInfo = useCallback((next: ColorInfo) => {
        setColorInfo(next);
        setHexInput(next.alpha < 1 ? next.hex8 : next.hex);
        setSmartError(false);
    }, []);

    const handleToggleTheme = useCallback(() => {
        setIsDark((prev) => {
            const nextMode: ThemeMode = prev ? 'light' : 'dark';
            setThemeCookie(nextMode);
            applyThemeToDocument(nextMode);
            return !prev;
        });
    }, []);

    const handleReset = useCallback(() => {
        applyColorInfo(getInitialColor());
        setSmartInput('');
    }, [applyColorInfo]);

    const handleRandom = useCallback(() => {
        applyColorInfo(getRandomColorInfo());
        setSmartInput('');
    }, [applyColorInfo]);

    const handleHexTextChange = useCallback(
        (value: string) => {
            setHexInput(value);
            const parsed = fromHex(value);
            if (parsed) {
                setColorInfo(parsed);
                setSmartError(false);
            }
        },
        [],
    );

    const handleNativePickerChange = useCallback(
        (value: string) => {
            const parsed = fromHex(value);
            if (parsed) {
                const withAlpha = fromRgb(
                    parsed.rgb.r,
                    parsed.rgb.g,
                    parsed.rgb.b,
                    colorInfo.alpha,
                );
                applyColorInfo(withAlpha);
            }
        },
        [applyColorInfo, colorInfo.alpha],
    );

    const handleSmartInputChange = useCallback(
        (value: string) => {
            setSmartInput(value);
            if (!value.trim()) {
                setSmartError(false);
                return;
            }
            const parsed = parseColorString(value);
            if (parsed) {
                applyColorInfo(parsed);
            } else {
                setSmartError(true);
            }
        },
        [applyColorInfo],
    );

    const handleRgbChange = useCallback(
        (r: number, g: number, b: number, a: number) => {
            applyColorInfo(fromRgb(r, g, b, a));
        },
        [applyColorInfo],
    );

    const handleHslChange = useCallback(
        (h: number, s: number, l: number, a: number) => {
            applyColorInfo(fromHsl(h, s, l, a));
        },
        [applyColorInfo],
    );

    const handleCmykChange = useCallback(
        (c: number, m: number, y: number, k: number) => {
            applyColorInfo(fromCmyk(c, m, y, k, colorInfo.alpha));
        },
        [applyColorInfo, colorInfo.alpha],
    );

    const handleCopy = useCallback((text: string, key: string) => {
        if (!navigator.clipboard) {
            return;
        }
        navigator.clipboard.writeText(text).then(() => {
            setCopiedKey(key);
            setTimeout(() => {
                setCopiedKey((curr) => (curr === key ? null : curr));
            }, 1800);
        });
    }, []);

    const featureBadgePhrases = useMemo(
        () => [
            {
                text: colorCopy.overview.badgePhrases[0],
                icon: ShieldCheck,
                color: 'text-teal-800 dark:text-teal-200',
            },
            {
                text: colorCopy.overview.badgePhrases[1],
                icon: Zap,
                color: 'text-emerald-800 dark:text-emerald-200',
            },
            {
                text: colorCopy.overview.badgePhrases[2],
                icon: Eye,
                color: 'text-cyan-900 dark:text-cyan-200',
            },
        ],
        [],
    );

    const richFormatItems = useMemo(
        () => [
            {
                key: 'hex',
                label: colorCopy.richFormats.hex,
                value: colorInfo.formatted.hex,
                subtitle: colorCopy.richFormats.hexSubtitle,
                ariaLabel: 'Copy HEX color',
            },
            {
                key: 'cssRgb',
                label: colorCopy.richFormats.cssRgb,
                value: colorInfo.formatted.cssRgb,
                subtitle: colorCopy.richFormats.cssRgbSubtitle,
                ariaLabel: 'Copy CSS RGB color',
            },
            {
                key: 'cssRgba',
                label: colorCopy.richFormats.cssRgba,
                value: colorInfo.formatted.cssRgba,
                subtitle: colorCopy.richFormats.cssRgbaSubtitle,
                ariaLabel: 'Copy CSS RGBA color',
            },
            {
                key: 'cssHsl',
                label: colorCopy.richFormats.cssHsl,
                value: colorInfo.formatted.cssHsl,
                subtitle: colorCopy.richFormats.cssHslSubtitle,
                ariaLabel: 'Copy CSS HSL color',
            },
            {
                key: 'cssHsla',
                label: colorCopy.richFormats.cssHsla,
                value: colorInfo.formatted.cssHsla,
                subtitle: colorCopy.richFormats.cssHslaSubtitle,
                ariaLabel: 'Copy CSS HSLA color',
            },
            {
                key: 'cssCmyk',
                label: colorCopy.richFormats.cssCmyk,
                value: colorInfo.formatted.cssCmyk,
                subtitle: colorCopy.richFormats.cssCmykSubtitle,
                ariaLabel: 'Copy CMYK color',
            },
            {
                key: 'hex8',
                label: colorCopy.richFormats.hex8,
                value: colorInfo.formatted.hex8,
                subtitle: colorCopy.richFormats.hex8Subtitle,
                ariaLabel: 'Copy 8-digit HEX8 color',
            },
            {
                key: 'tailwindBg',
                label: colorCopy.richFormats.tailwindBg,
                value: colorInfo.formatted.tailwindBg,
                subtitle: colorCopy.richFormats.tailwindBgSubtitle,
                ariaLabel: 'Copy Tailwind background class',
            },
        ],
        [colorInfo],
    );

    const footerText = useMemo(
        () =>
            colorCopy.footer.copyright.replace(
                '{year}',
                String(new Date().getFullYear()),
            ),
        [],
    );

    return (
        <div className='min-h-screen bg-zinc-50 font-sans text-zinc-900 transition-colors duration-200 dark:bg-zinc-950 dark:text-zinc-100'>
            <Header
                isDark={isDark}
                onToggleTheme={handleToggleTheme}
                currentPath='/color'
            />

            <main className='mx-auto max-w-7xl space-y-6 px-3 py-6 sm:space-y-8 sm:px-6 sm:py-8 lg:px-8'>
                <section
                    aria-label='Color Conversion Workspace'
                    className='space-y-6 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:rounded-3xl sm:p-7 dark:border-zinc-800/90 dark:bg-zinc-900/40'
                >
                    <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
                        <div className='space-y-1'>
                            <div className='flex items-center gap-2.5'>
                                <div className='rounded-xl bg-cyan-100 p-2 text-cyan-700 dark:bg-cyan-950/70 dark:text-cyan-400'>
                                    <Palette className='h-5 w-5' />
                                </div>
                                <h1 className='text-lg font-bold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-100'>
                                    {colorCopy.title}
                                </h1>
                            </div>
                            <p className='text-xs leading-relaxed text-zinc-600 sm:text-sm dark:text-zinc-400'>
                                {colorCopy.subtitle}
                            </p>
                        </div>

                        <div className='flex flex-wrap items-center gap-2'>
                            <button
                                type='button'
                                onClick={handleRandom}
                                className='inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-100 px-3.5 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:border-zinc-300 hover:bg-zinc-200 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-700 dark:hover:bg-zinc-800'
                            >
                                <Shuffle className='h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400' />
                                <span>{colorCopy.randomButton}</span>
                            </button>
                            <button
                                type='button'
                                onClick={handleReset}
                                className='inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-100 px-3.5 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:border-zinc-300 hover:bg-zinc-200 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-700 dark:hover:bg-zinc-800'
                            >
                                <RotateCcw className='h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400' />
                                <span>{colorCopy.resetButton}</span>
                            </button>
                        </div>
                    </div>

                    <div className='grid grid-cols-1 gap-4 lg:grid-cols-12'>
                        <div className='flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 lg:col-span-5 dark:border-zinc-800/80 dark:bg-zinc-950/50'>
                            <div className='flex items-center justify-between'>
                                <span className='text-xs font-bold text-zinc-900 dark:text-zinc-100'>
                                    {colorCopy.preview.title}
                                </span>
                                <label className='inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'>
                                    <span>{colorCopy.preview.pickerLabel}</span>
                                    <input
                                        type='color'
                                        value={colorInfo.hex}
                                        onChange={(e) =>
                                            handleNativePickerChange(
                                                e.target.value,
                                            )
                                        }
                                        aria-label={
                                            colorCopy.preview.pickerLabel
                                        }
                                        className='h-4 w-5 cursor-pointer border-0 bg-transparent p-0'
                                    />
                                </label>
                            </div>

                            <div className='color-checkerboard relative h-32 w-full overflow-hidden rounded-xl border border-zinc-200/80 shadow-inner sm:h-36 dark:border-zinc-800'>
                                <div
                                    className='flex h-full w-full flex-col items-center justify-center gap-1.5 px-4 text-center transition-colors duration-150'
                                    style={{
                                        backgroundColor:
                                            colorInfo.formatted.cssRgba,
                                    }}
                                >
                                    <div className='flex flex-wrap items-center justify-center gap-2'>
                                        <span className='rounded-lg bg-white/90 px-2.5 py-1 font-mono text-xs font-bold text-zinc-900 shadow-xs'>
                                            {colorInfo.alpha < 1
                                                ? colorInfo.hex8
                                                : colorInfo.hex}
                                        </span>
                                        <span className='rounded-lg bg-zinc-950/80 px-2.5 py-1 font-mono text-xs font-bold text-white shadow-xs'>
                                            {colorInfo.formatted.cssRgba}
                                        </span>
                                    </div>
                                    <div className='flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold'>
                                        <span className='rounded-md bg-black/25 px-2 py-0.5 text-white backdrop-blur-xs'>
                                            {colorCopy.preview.contrastWhite}:{' '}
                                            {colorInfo.contrastWhite}:1{' '}
                                            {colorInfo.contrastWhite >= 4.5
                                                ? `(${colorCopy.preview.passAA})`
                                                : ''}
                                        </span>
                                        <span className='rounded-md bg-white/75 px-2 py-0.5 text-zinc-900 backdrop-blur-xs'>
                                            {colorCopy.preview.contrastBlack}:{' '}
                                            {colorInfo.contrastBlack}:1{' '}
                                            {colorInfo.contrastBlack >= 4.5
                                                ? `(${colorCopy.preview.passAA})`
                                                : ''}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className='space-y-2'>
                                <div className='flex items-center justify-between text-[11px] font-medium text-zinc-600 dark:text-zinc-400'>
                                    <span>{colorCopy.preview.alphaLabel}</span>
                                    <span className='font-mono font-semibold text-zinc-900 dark:text-zinc-100'>
                                        {Math.round(colorInfo.alpha * 100)}%
                                    </span>
                                </div>
                                <input
                                    type='range'
                                    min={0}
                                    max={100}
                                    value={Math.round(colorInfo.alpha * 100)}
                                    onChange={(e) =>
                                        handleRgbChange(
                                            colorInfo.rgb.r,
                                            colorInfo.rgb.g,
                                            colorInfo.rgb.b,
                                            Number(e.target.value) / 100,
                                        )
                                    }
                                    aria-label={colorCopy.preview.alphaLabel}
                                    className='h-2 w-full cursor-pointer appearance-none rounded-lg bg-zinc-200 dark:bg-zinc-800'
                                />
                            </div>
                        </div>

                        <div className='flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 lg:col-span-7 dark:border-zinc-800/80 dark:bg-zinc-950/50'>
                            <div className='space-y-2'>
                                <div className='flex items-center justify-between'>
                                    <label
                                        htmlFor='smart-color-input'
                                        className='text-xs font-bold text-zinc-900 dark:text-zinc-100'
                                    >
                                        {colorCopy.smartInput.label}
                                    </label>
                                    {smartError ? (
                                        <span className='text-[11px] font-medium text-rose-600 dark:text-rose-400'>
                                            {colorCopy.smartInput.invalid}
                                        </span>
                                    ) : null}
                                </div>
                                <input
                                    id='smart-color-input'
                                    type='text'
                                    value={smartInput}
                                    onChange={(e) =>
                                        handleSmartInputChange(e.target.value)
                                    }
                                    placeholder={
                                        colorCopy.smartInput.placeholder
                                    }
                                    className='w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 font-mono text-xs text-zinc-900 shadow-xs transition-colors placeholder:text-zinc-400 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500'
                                />
                            </div>

                            <div className='space-y-2'>
                                <span className='block text-[11px] font-medium text-zinc-600 dark:text-zinc-400'>
                                    {colorCopy.preview.presetsLabel}
                                </span>
                                <div className='flex flex-wrap items-center gap-2'>
                                    {PRESET_HEX_COLORS.map((preset) => (
                                        <button
                                            key={preset}
                                            type='button'
                                            onClick={() => {
                                                const parsed = fromHex(preset);
                                                if (parsed) {
                                                    applyColorInfo(parsed);
                                                }
                                            }}
                                            aria-label={`Select preset ${preset}`}
                                            title={preset}
                                            className={`h-8 w-8 cursor-pointer rounded-lg border transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                                                colorInfo.hex === preset
                                                    ? 'border-zinc-900 ring-2 ring-cyan-500 dark:border-white'
                                                    : 'border-zinc-300 dark:border-zinc-700'
                                            }`}
                                            style={{ backgroundColor: preset }}
                                        />
                                    ))}
                                </div>
                            </div>

                            <div className='grid grid-cols-2 gap-2.5 pt-1 text-xs sm:grid-cols-4'>
                                <div className='rounded-xl border border-zinc-200/70 bg-white p-2.5 dark:border-zinc-800/70 dark:bg-zinc-900/70'>
                                    <div className='text-[10px] font-medium text-zinc-500 dark:text-zinc-400'>
                                        HEX
                                    </div>
                                    <div className='mt-0.5 truncate font-mono font-bold text-cyan-700 dark:text-cyan-400'>
                                        {colorInfo.hex}
                                    </div>
                                </div>
                                <div className='rounded-xl border border-zinc-200/70 bg-white p-2.5 dark:border-zinc-800/70 dark:bg-zinc-900/70'>
                                    <div className='text-[10px] font-medium text-zinc-500 dark:text-zinc-400'>
                                        RGB
                                    </div>
                                    <div className='mt-0.5 truncate font-mono font-bold text-indigo-700 dark:text-indigo-400'>
                                        {colorInfo.rgb.r}, {colorInfo.rgb.g},{' '}
                                        {colorInfo.rgb.b}
                                    </div>
                                </div>
                                <div className='rounded-xl border border-zinc-200/70 bg-white p-2.5 dark:border-zinc-800/70 dark:bg-zinc-900/70'>
                                    <div className='text-[10px] font-medium text-zinc-500 dark:text-zinc-400'>
                                        HSL
                                    </div>
                                    <div className='mt-0.5 truncate font-mono font-bold text-emerald-700 dark:text-emerald-400'>
                                        {colorInfo.hsl.h}°, {colorInfo.hsl.s}%,{' '}
                                        {colorInfo.hsl.l}%
                                    </div>
                                </div>
                                <div className='rounded-xl border border-zinc-200/70 bg-white p-2.5 dark:border-zinc-800/70 dark:bg-zinc-900/70'>
                                    <div className='text-[10px] font-medium text-zinc-500 dark:text-zinc-400'>
                                        CMYK
                                    </div>
                                    <div className='mt-0.5 truncate font-mono font-bold text-amber-700 dark:text-amber-400'>
                                        {colorInfo.cmyk.c}, {colorInfo.cmyk.m},{' '}
                                        {colorInfo.cmyk.y}, {colorInfo.cmyk.k}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
                        <div className='flex flex-col justify-between rounded-2xl border border-cyan-200/80 bg-gradient-to-b from-cyan-50/50 to-white p-4 shadow-xs sm:p-5 dark:border-cyan-900/40 dark:from-cyan-950/20 dark:to-zinc-900/60'>
                            <div className='space-y-4'>
                                <div className='flex items-center justify-between'>
                                    <div className='flex items-center gap-2'>
                                        <span className='h-2.5 w-2.5 rounded-full bg-cyan-500' />
                                        <h2 className='text-sm font-bold text-zinc-900 sm:text-base dark:text-zinc-100'>
                                            {colorCopy.models.hex.title}
                                        </h2>
                                    </div>
                                    <span className='rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'>
                                        {colorCopy.models.hex.badge}
                                    </span>
                                </div>

                                <div className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
                                    <div className='space-y-1.5 sm:col-span-2'>
                                        <label
                                            htmlFor='hex-input'
                                            className='block text-[11px] font-medium text-zinc-600 dark:text-zinc-400'
                                        >
                                            {colorCopy.models.hex.hexInput}
                                        </label>
                                        <input
                                            id='hex-input'
                                            type='text'
                                            value={hexInput}
                                            onChange={(e) =>
                                                handleHexTextChange(
                                                    e.target.value,
                                                )
                                            }
                                            className='w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 font-mono text-xs font-semibold text-zinc-900 shadow-xs transition-colors focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
                                        />
                                    </div>

                                    <div className='space-y-1.5'>
                                        <label
                                            htmlFor='hex-alpha-input'
                                            className='block text-[11px] font-medium text-zinc-600 dark:text-zinc-400'
                                        >
                                            {colorCopy.models.hex.alpha}
                                        </label>
                                        <input
                                            id='hex-alpha-input'
                                            type='number'
                                            min={0}
                                            max={100}
                                            value={Math.round(
                                                colorInfo.alpha * 100,
                                            )}
                                            onChange={(e) =>
                                                handleRgbChange(
                                                    colorInfo.rgb.r,
                                                    colorInfo.rgb.g,
                                                    colorInfo.rgb.b,
                                                    Number(e.target.value) /
                                                        100,
                                                )
                                            }
                                            className='w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-center font-mono text-xs font-semibold text-zinc-900 shadow-xs transition-colors focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className='mt-4 flex items-center justify-between border-t border-zinc-200/60 pt-3 dark:border-zinc-800/60'>
                                <span className='font-mono text-[11px] text-zinc-500 dark:text-zinc-400'>
                                    {colorInfo.alpha < 1
                                        ? colorInfo.hex8
                                        : colorInfo.hex}
                                </span>
                                <button
                                    type='button'
                                    onClick={() =>
                                        handleCopy(
                                            colorInfo.alpha < 1
                                                ? colorInfo.hex8
                                                : colorInfo.hex,
                                            'card-hex',
                                        )
                                    }
                                    className='inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900'
                                >
                                    {copiedKey === 'card-hex' ? (
                                        <>
                                            <Check className='h-3 w-3 text-emerald-600' />
                                            <span>
                                                {colorCopy.labels.copied}
                                            </span>
                                        </>
                                    ) : (
                                        <>
                                            <Copy className='h-3 w-3' />
                                            <span>{colorCopy.labels.copy}</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>

                        <div className='flex flex-col justify-between rounded-2xl border border-indigo-200/80 bg-gradient-to-b from-indigo-50/50 to-white p-4 shadow-xs sm:p-5 dark:border-indigo-900/40 dark:from-indigo-950/20 dark:to-zinc-900/60'>
                            <div className='space-y-4'>
                                <div className='flex items-center justify-between'>
                                    <div className='flex items-center gap-2'>
                                        <span className='h-2.5 w-2.5 rounded-full bg-indigo-500' />
                                        <h2 className='text-sm font-bold text-zinc-900 sm:text-base dark:text-zinc-100'>
                                            {colorCopy.models.rgb.title}
                                        </h2>
                                    </div>
                                    <span className='rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'>
                                        {colorCopy.models.rgb.badge}
                                    </span>
                                </div>

                                <div className='grid grid-cols-2 gap-2.5 sm:grid-cols-4'>
                                    <div className='space-y-1.5'>
                                        <label
                                            htmlFor='rgb-r'
                                            className='block text-[11px] font-medium text-zinc-600 dark:text-zinc-400'
                                        >
                                            {colorCopy.models.rgb.red}
                                        </label>
                                        <input
                                            id='rgb-r'
                                            type='number'
                                            min={0}
                                            max={255}
                                            value={colorInfo.rgb.r}
                                            onChange={(e) =>
                                                handleRgbChange(
                                                    Number(e.target.value),
                                                    colorInfo.rgb.g,
                                                    colorInfo.rgb.b,
                                                    colorInfo.alpha,
                                                )
                                            }
                                            className='w-full rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-center font-mono text-xs font-semibold text-zinc-900 shadow-xs transition-colors focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
                                        />
                                    </div>
                                    <div className='space-y-1.5'>
                                        <label
                                            htmlFor='rgb-g'
                                            className='block text-[11px] font-medium text-zinc-600 dark:text-zinc-400'
                                        >
                                            {colorCopy.models.rgb.green}
                                        </label>
                                        <input
                                            id='rgb-g'
                                            type='number'
                                            min={0}
                                            max={255}
                                            value={colorInfo.rgb.g}
                                            onChange={(e) =>
                                                handleRgbChange(
                                                    colorInfo.rgb.r,
                                                    Number(e.target.value),
                                                    colorInfo.rgb.b,
                                                    colorInfo.alpha,
                                                )
                                            }
                                            className='w-full rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-center font-mono text-xs font-semibold text-zinc-900 shadow-xs transition-colors focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
                                        />
                                    </div>
                                    <div className='space-y-1.5'>
                                        <label
                                            htmlFor='rgb-b'
                                            className='block text-[11px] font-medium text-zinc-600 dark:text-zinc-400'
                                        >
                                            {colorCopy.models.rgb.blue}
                                        </label>
                                        <input
                                            id='rgb-b'
                                            type='number'
                                            min={0}
                                            max={255}
                                            value={colorInfo.rgb.b}
                                            onChange={(e) =>
                                                handleRgbChange(
                                                    colorInfo.rgb.r,
                                                    colorInfo.rgb.g,
                                                    Number(e.target.value),
                                                    colorInfo.alpha,
                                                )
                                            }
                                            className='w-full rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-center font-mono text-xs font-semibold text-zinc-900 shadow-xs transition-colors focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
                                        />
                                    </div>
                                    <div className='space-y-1.5'>
                                        <label
                                            htmlFor='rgb-a'
                                            className='block text-[11px] font-medium text-zinc-600 dark:text-zinc-400'
                                        >
                                            {colorCopy.models.rgb.alpha}
                                        </label>
                                        <input
                                            id='rgb-a'
                                            type='number'
                                            min={0}
                                            max={1}
                                            step={0.05}
                                            value={colorInfo.alpha}
                                            onChange={(e) =>
                                                handleRgbChange(
                                                    colorInfo.rgb.r,
                                                    colorInfo.rgb.g,
                                                    colorInfo.rgb.b,
                                                    Number(e.target.value),
                                                )
                                            }
                                            className='w-full rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-center font-mono text-xs font-semibold text-zinc-900 shadow-xs transition-colors focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className='mt-4 flex items-center justify-between border-t border-zinc-200/60 pt-3 dark:border-zinc-800/60'>
                                <span className='font-mono text-[11px] text-zinc-500 dark:text-zinc-400'>
                                    {colorInfo.alpha < 1
                                        ? colorInfo.formatted.cssRgba
                                        : colorInfo.formatted.cssRgb}
                                </span>
                                <button
                                    type='button'
                                    onClick={() =>
                                        handleCopy(
                                            colorInfo.alpha < 1
                                                ? colorInfo.formatted.cssRgba
                                                : colorInfo.formatted.cssRgb,
                                            'card-rgb',
                                        )
                                    }
                                    className='inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900'
                                >
                                    {copiedKey === 'card-rgb' ? (
                                        <>
                                            <Check className='h-3 w-3 text-emerald-600' />
                                            <span>
                                                {colorCopy.labels.copied}
                                            </span>
                                        </>
                                    ) : (
                                        <>
                                            <Copy className='h-3 w-3' />
                                            <span>{colorCopy.labels.copy}</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>

                        <div className='flex flex-col justify-between rounded-2xl border border-emerald-200/80 bg-gradient-to-b from-emerald-50/50 to-white p-4 shadow-xs sm:p-5 dark:border-emerald-900/40 dark:from-emerald-950/20 dark:to-zinc-900/60'>
                            <div className='space-y-4'>
                                <div className='flex items-center justify-between'>
                                    <div className='flex items-center gap-2'>
                                        <span className='h-2.5 w-2.5 rounded-full bg-emerald-500' />
                                        <h2 className='text-sm font-bold text-zinc-900 sm:text-base dark:text-zinc-100'>
                                            {colorCopy.models.hsl.title}
                                        </h2>
                                    </div>
                                    <span className='rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'>
                                        {colorCopy.models.hsl.badge}
                                    </span>
                                </div>

                                <div className='grid grid-cols-2 gap-2.5 sm:grid-cols-4'>
                                    <div className='space-y-1.5'>
                                        <label
                                            htmlFor='hsl-h'
                                            className='block text-[11px] font-medium text-zinc-600 dark:text-zinc-400'
                                        >
                                            {colorCopy.models.hsl.hue}
                                        </label>
                                        <input
                                            id='hsl-h'
                                            type='number'
                                            min={0}
                                            max={360}
                                            value={colorInfo.hsl.h}
                                            onChange={(e) =>
                                                handleHslChange(
                                                    Number(e.target.value),
                                                    colorInfo.hsl.s,
                                                    colorInfo.hsl.l,
                                                    colorInfo.alpha,
                                                )
                                            }
                                            className='w-full rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-center font-mono text-xs font-semibold text-zinc-900 shadow-xs transition-colors focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
                                        />
                                    </div>
                                    <div className='space-y-1.5'>
                                        <label
                                            htmlFor='hsl-s'
                                            className='block text-[11px] font-medium text-zinc-600 dark:text-zinc-400'
                                        >
                                            {colorCopy.models.hsl.saturation}
                                        </label>
                                        <input
                                            id='hsl-s'
                                            type='number'
                                            min={0}
                                            max={100}
                                            value={colorInfo.hsl.s}
                                            onChange={(e) =>
                                                handleHslChange(
                                                    colorInfo.hsl.h,
                                                    Number(e.target.value),
                                                    colorInfo.hsl.l,
                                                    colorInfo.alpha,
                                                )
                                            }
                                            className='w-full rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-center font-mono text-xs font-semibold text-zinc-900 shadow-xs transition-colors focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
                                        />
                                    </div>
                                    <div className='space-y-1.5'>
                                        <label
                                            htmlFor='hsl-l'
                                            className='block text-[11px] font-medium text-zinc-600 dark:text-zinc-400'
                                        >
                                            {colorCopy.models.hsl.lightness}
                                        </label>
                                        <input
                                            id='hsl-l'
                                            type='number'
                                            min={0}
                                            max={100}
                                            value={colorInfo.hsl.l}
                                            onChange={(e) =>
                                                handleHslChange(
                                                    colorInfo.hsl.h,
                                                    colorInfo.hsl.s,
                                                    Number(e.target.value),
                                                    colorInfo.alpha,
                                                )
                                            }
                                            className='w-full rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-center font-mono text-xs font-semibold text-zinc-900 shadow-xs transition-colors focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
                                        />
                                    </div>
                                    <div className='space-y-1.5'>
                                        <label
                                            htmlFor='hsl-a'
                                            className='block text-[11px] font-medium text-zinc-600 dark:text-zinc-400'
                                        >
                                            {colorCopy.models.hsl.alpha}
                                        </label>
                                        <input
                                            id='hsl-a'
                                            type='number'
                                            min={0}
                                            max={1}
                                            step={0.05}
                                            value={colorInfo.alpha}
                                            onChange={(e) =>
                                                handleHslChange(
                                                    colorInfo.hsl.h,
                                                    colorInfo.hsl.s,
                                                    colorInfo.hsl.l,
                                                    Number(e.target.value),
                                                )
                                            }
                                            className='w-full rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-center font-mono text-xs font-semibold text-zinc-900 shadow-xs transition-colors focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className='mt-4 flex items-center justify-between border-t border-zinc-200/60 pt-3 dark:border-zinc-800/60'>
                                <span className='font-mono text-[11px] text-zinc-500 dark:text-zinc-400'>
                                    {colorInfo.alpha < 1
                                        ? colorInfo.formatted.cssHsla
                                        : colorInfo.formatted.cssHsl}
                                </span>
                                <button
                                    type='button'
                                    onClick={() =>
                                        handleCopy(
                                            colorInfo.alpha < 1
                                                ? colorInfo.formatted.cssHsla
                                                : colorInfo.formatted.cssHsl,
                                            'card-hsl',
                                        )
                                    }
                                    className='inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900'
                                >
                                    {copiedKey === 'card-hsl' ? (
                                        <>
                                            <Check className='h-3 w-3 text-emerald-600' />
                                            <span>
                                                {colorCopy.labels.copied}
                                            </span>
                                        </>
                                    ) : (
                                        <>
                                            <Copy className='h-3 w-3' />
                                            <span>{colorCopy.labels.copy}</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>

                        <div className='flex flex-col justify-between rounded-2xl border border-amber-200/80 bg-gradient-to-b from-amber-50/50 to-white p-4 shadow-xs sm:p-5 dark:border-amber-900/40 dark:from-amber-950/20 dark:to-zinc-900/60'>
                            <div className='space-y-4'>
                                <div className='flex items-center justify-between'>
                                    <div className='flex items-center gap-2'>
                                        <span className='h-2.5 w-2.5 rounded-full bg-amber-500' />
                                        <h2 className='text-sm font-bold text-zinc-900 sm:text-base dark:text-zinc-100'>
                                            {colorCopy.models.cmyk.title}
                                        </h2>
                                    </div>
                                    <span className='rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'>
                                        {colorCopy.models.cmyk.badge}
                                    </span>
                                </div>

                                <div className='grid grid-cols-2 gap-2.5 sm:grid-cols-4'>
                                    <div className='space-y-1.5'>
                                        <label
                                            htmlFor='cmyk-c'
                                            className='block text-[11px] font-medium text-zinc-600 dark:text-zinc-400'
                                        >
                                            {colorCopy.models.cmyk.cyan}
                                        </label>
                                        <input
                                            id='cmyk-c'
                                            type='number'
                                            min={0}
                                            max={100}
                                            value={colorInfo.cmyk.c}
                                            onChange={(e) =>
                                                handleCmykChange(
                                                    Number(e.target.value),
                                                    colorInfo.cmyk.m,
                                                    colorInfo.cmyk.y,
                                                    colorInfo.cmyk.k,
                                                )
                                            }
                                            className='w-full rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-center font-mono text-xs font-semibold text-zinc-900 shadow-xs transition-colors focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
                                        />
                                    </div>
                                    <div className='space-y-1.5'>
                                        <label
                                            htmlFor='cmyk-m'
                                            className='block text-[11px] font-medium text-zinc-600 dark:text-zinc-400'
                                        >
                                            {colorCopy.models.cmyk.magenta}
                                        </label>
                                        <input
                                            id='cmyk-m'
                                            type='number'
                                            min={0}
                                            max={100}
                                            value={colorInfo.cmyk.m}
                                            onChange={(e) =>
                                                handleCmykChange(
                                                    colorInfo.cmyk.c,
                                                    Number(e.target.value),
                                                    colorInfo.cmyk.y,
                                                    colorInfo.cmyk.k,
                                                )
                                            }
                                            className='w-full rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-center font-mono text-xs font-semibold text-zinc-900 shadow-xs transition-colors focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
                                        />
                                    </div>
                                    <div className='space-y-1.5'>
                                        <label
                                            htmlFor='cmyk-y'
                                            className='block text-[11px] font-medium text-zinc-600 dark:text-zinc-400'
                                        >
                                            {colorCopy.models.cmyk.yellow}
                                        </label>
                                        <input
                                            id='cmyk-y'
                                            type='number'
                                            min={0}
                                            max={100}
                                            value={colorInfo.cmyk.y}
                                            onChange={(e) =>
                                                handleCmykChange(
                                                    colorInfo.cmyk.c,
                                                    colorInfo.cmyk.m,
                                                    Number(e.target.value),
                                                    colorInfo.cmyk.k,
                                                )
                                            }
                                            className='w-full rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-center font-mono text-xs font-semibold text-zinc-900 shadow-xs transition-colors focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
                                        />
                                    </div>
                                    <div className='space-y-1.5'>
                                        <label
                                            htmlFor='cmyk-k'
                                            className='block text-[11px] font-medium text-zinc-600 dark:text-zinc-400'
                                        >
                                            {colorCopy.models.cmyk.key}
                                        </label>
                                        <input
                                            id='cmyk-k'
                                            type='number'
                                            min={0}
                                            max={100}
                                            value={colorInfo.cmyk.k}
                                            onChange={(e) =>
                                                handleCmykChange(
                                                    colorInfo.cmyk.c,
                                                    colorInfo.cmyk.m,
                                                    colorInfo.cmyk.y,
                                                    Number(e.target.value),
                                                )
                                            }
                                            className='w-full rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-center font-mono text-xs font-semibold text-zinc-900 shadow-xs transition-colors focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className='mt-4 flex items-center justify-between border-t border-zinc-200/60 pt-3 dark:border-zinc-800/60'>
                                <span className='font-mono text-[11px] text-zinc-500 dark:text-zinc-400'>
                                    {colorInfo.formatted.cssCmyk}
                                </span>
                                <button
                                    type='button'
                                    onClick={() =>
                                        handleCopy(
                                            colorInfo.formatted.cssCmyk,
                                            'card-cmyk',
                                        )
                                    }
                                    className='inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900'
                                >
                                    {copiedKey === 'card-cmyk' ? (
                                        <>
                                            <Check className='h-3 w-3 text-emerald-600' />
                                            <span>
                                                {colorCopy.labels.copied}
                                            </span>
                                        </>
                                    ) : (
                                        <>
                                            <Copy className='h-3 w-3' />
                                            <span>{colorCopy.labels.copy}</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className='rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4 sm:p-5 dark:border-zinc-800/80 dark:bg-zinc-950/40'>
                        <div className='mb-3 flex items-center gap-2 text-xs font-bold text-zinc-900 dark:text-zinc-200'>
                            <Sparkles className='h-4 w-4 text-cyan-500' />
                            <span>{colorCopy.richFormats.title}</span>
                        </div>

                        <div className='grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4'>
                            {richFormatItems.map((item) => (
                                <div
                                    key={item.key}
                                    className='space-y-1 rounded-xl border border-zinc-200/60 bg-white p-3 dark:border-zinc-800/60 dark:bg-zinc-900/60'
                                >
                                    <div className='flex items-center justify-between text-zinc-500 dark:text-zinc-400'>
                                        <span className='font-medium'>
                                            {item.label}
                                        </span>
                                        <button
                                            type='button'
                                            onClick={() =>
                                                handleCopy(item.value, item.key)
                                            }
                                            className='cursor-pointer text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200'
                                            aria-label={item.ariaLabel}
                                        >
                                            {copiedKey === item.key ? (
                                                <Check className='h-3.5 w-3.5 text-emerald-600' />
                                            ) : (
                                                <Copy className='h-3.5 w-3.5' />
                                            )}
                                        </button>
                                    </div>
                                    <div
                                        className='truncate font-mono font-bold text-zinc-900 dark:text-zinc-100'
                                        title={item.value}
                                    >
                                        {item.value}
                                    </div>
                                    <div className='text-[11px] text-zinc-500 dark:text-zinc-400'>
                                        {item.subtitle}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                <section
                    aria-label='Color Converter Overview'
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
                            {colorCopy.overview.badge}
                        </span>
                    </div>

                    <h2 className='text-2xl leading-tight font-black tracking-tight text-zinc-900 sm:text-4xl md:text-5xl dark:text-white'>
                        {colorCopy.overview.heroTitle}{' '}
                        <span className='bg-gradient-to-r from-cyan-600 via-teal-500 to-indigo-600 bg-clip-text text-transparent dark:from-cyan-400 dark:via-teal-300 dark:to-indigo-400'>
                            {colorCopy.overview.heroTitleAccent}
                        </span>
                    </h2>

                    <p className='mx-auto max-w-3xl text-xs leading-relaxed text-zinc-600 sm:text-sm md:text-base dark:text-zinc-400'>
                        {colorCopy.overview.heroSubtitle}
                    </p>
                </section>

                <section
                    aria-label='Key Capabilities'
                    className='grid grid-cols-1 gap-4 text-xs text-zinc-600 sm:grid-cols-3 sm:gap-6 dark:text-zinc-400'
                >
                    <h3 className='sr-only'>{colorCopy.overview.heroTitle}</h3>
                    {colorCopy.cards.map((card) => (
                        <div
                            key={card.id}
                            className='flex items-start gap-3.5 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:p-5 dark:border-zinc-800/90 dark:bg-zinc-900/40'
                        >
                            <div className='flex-shrink-0 rounded-xl bg-cyan-50 p-2 text-cyan-600 dark:bg-cyan-950/60 dark:text-cyan-400'>
                                {card.id === 'privacy' ? (
                                    <ShieldCheck className='h-5 w-5 text-emerald-500' />
                                ) : card.id === 'sync' ? (
                                    <Zap className='h-5 w-5 text-cyan-500' />
                                ) : (
                                    <Eye className='h-5 w-5 text-indigo-500' />
                                )}
                            </div>
                            <div>
                                <h4 className='mb-1 text-sm font-bold text-zinc-900 dark:text-zinc-100'>
                                    {card.title}
                                </h4>
                                <p className='leading-relaxed'>
                                    {card.description}
                                </p>
                            </div>
                        </div>
                    ))}
                </section>

                <section
                    aria-label='Color Specifications Matrix'
                    className='space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs sm:rounded-3xl sm:p-7 dark:border-zinc-800/90 dark:bg-zinc-900/40'
                >
                    <div className='flex items-center gap-2.5'>
                        <div className='rounded-lg bg-cyan-100 p-1.5 text-cyan-700 dark:bg-cyan-950/70 dark:text-cyan-400'>
                            <FileCheck className='h-4 w-4' />
                        </div>
                        <h3 className='text-base font-bold text-zinc-900 sm:text-lg dark:text-zinc-100'>
                            {colorCopy.specifications.title}
                        </h3>
                    </div>

                    <div className='grid grid-cols-1 gap-4 text-xs sm:grid-cols-2 lg:grid-cols-4'>
                        {colorCopy.specifications.items.map((spec) => (
                            <div
                                key={spec.id}
                                className='space-y-2 rounded-xl border border-zinc-200/80 bg-zinc-50 p-4 dark:border-zinc-800/80 dark:bg-zinc-950/60'
                            >
                                <h4 className='flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-200'>
                                    <span
                                        className={`h-2 w-2 rounded-full ${
                                            spec.id === 'hex'
                                                ? 'bg-cyan-500'
                                                : spec.id === 'rgb'
                                                  ? 'bg-indigo-500'
                                                  : spec.id === 'hsl'
                                                    ? 'bg-emerald-500'
                                                    : 'bg-amber-500'
                                        }`}
                                    />
                                    {spec.title}
                                </h4>
                                <p className='text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400'>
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
                    items={colorCopy.faq.items}
                    title={colorCopy.faq.title}
                    subtitle={colorCopy.faq.subtitle}
                    badge={colorCopy.faq.badge}
                />

                <TermsSection />

                <footer className='pt-4 pb-6 text-center text-xs text-zinc-600 dark:text-zinc-400'>
                    <p>{footerText}</p>
                </footer>
            </main>
        </div>
    );
}

export default ColorPage;
