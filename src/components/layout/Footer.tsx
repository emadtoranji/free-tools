import React, { useMemo } from 'react';
import Files from 'lucide-react/icons/files';
import Calendar from 'lucide-react/icons/calendar';
import Palette from 'lucide-react/icons/palette';
import ShieldCheck from 'lucide-react/icons/shield-check';
import ExternalLink from 'lucide-react/icons/external-link';
import { t } from '../../utils/i18n';

export interface FooterProps {
    currentPath?: string;
}

const FooterComponent: React.FC<FooterProps> = ({
    currentPath = '/',
}): React.ReactElement => {
    const year = useMemo(() => new Date().getFullYear(), []);
    const isDateActive = currentPath === '/date' || currentPath === '/date/';
    const isColorActive = currentPath === '/color' || currentPath === '/color/';
    const isFilesActive =
        currentPath === '/' || (!isDateActive && !isColorActive && currentPath === '');

    return (
        <footer className='mt-8 border-t border-zinc-200/80 pt-8 pb-8 text-xs text-zinc-600 dark:border-zinc-800/80 dark:text-zinc-400'>
            <div className='grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4'>
                <div className='space-y-3'>
                    <a
                        href='/'
                        className='inline-flex items-center gap-2 font-bold text-zinc-900 dark:text-zinc-100'
                    >
                        <span className='bg-gradient-to-r from-cyan-600 to-indigo-600 bg-clip-text text-sm font-extrabold text-transparent dark:from-cyan-400 dark:to-indigo-400'>
                            {t.header.brand.name}
                        </span>
                    </a>
                    <p className='leading-relaxed text-zinc-600 dark:text-zinc-400'>
                        {t.header.brand.tagline}. All conversions run locally in
                        your browser memory with zero server uploads.
                    </p>
                    <div className='inline-flex items-center gap-1.5 rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'>
                        <ShieldCheck className='h-3.5 w-3.5 shrink-0' />
                        <span>100% Client-Side & Private</span>
                    </div>
                </div>

                <div className='space-y-3'>
                    <h3 className='text-xs font-bold tracking-wider text-zinc-900 uppercase dark:text-zinc-100'>
                        Converter Services
                    </h3>
                    <ul className='space-y-2'>
                        <li>
                            <a
                                href='/'
                                className={`inline-flex items-center gap-2 transition-colors ${
                                    isFilesActive
                                        ? 'font-semibold text-cyan-700 dark:text-cyan-400'
                                        : 'hover:text-zinc-900 dark:hover:text-zinc-100'
                                }`}
                            >
                                <Files className='h-3.5 w-3.5 shrink-0' />
                                <span>Files, Images & PDF Converter</span>
                            </a>
                        </li>
                        <li>
                            <a
                                href='/date'
                                className={`inline-flex items-center gap-2 transition-colors ${
                                    isDateActive
                                        ? 'font-semibold text-cyan-700 dark:text-cyan-400'
                                        : 'hover:text-zinc-900 dark:hover:text-zinc-100'
                                }`}
                            >
                                <Calendar className='h-3.5 w-3.5 shrink-0' />
                                <span>Date & Calendar Converter</span>
                            </a>
                        </li>
                        <li>
                            <a
                                href='/color'
                                className={`inline-flex items-center gap-2 transition-colors ${
                                    isColorActive
                                        ? 'font-semibold text-cyan-700 dark:text-cyan-400'
                                        : 'hover:text-zinc-900 dark:hover:text-zinc-100'
                                }`}
                            >
                                <Palette className='h-3.5 w-3.5 shrink-0' />
                                <span>HEX, RGB, HSL & CMYK Color</span>
                            </a>
                        </li>
                    </ul>
                </div>

                <div className='space-y-3'>
                    <h3 className='text-xs font-bold tracking-wider text-zinc-900 uppercase dark:text-zinc-100'>
                        Popular Tools
                    </h3>
                    <ul className='space-y-2'>
                        <li>
                            <a
                                href='/'
                                className='transition-colors hover:text-zinc-900 dark:hover:text-zinc-100'
                            >
                                PNG, WebP, AVIF, SVG & HEIC
                            </a>
                        </li>
                        <li>
                            <a
                                href='/'
                                className='transition-colors hover:text-zinc-900 dark:hover:text-zinc-100'
                            >
                                JSON, CSV, XML & PDF Merge
                            </a>
                        </li>
                        <li>
                            <a
                                href='/date'
                                className='transition-colors hover:text-zinc-900 dark:hover:text-zinc-100'
                            >
                                Solar Hijri (Jalali) & Umm al-Qura
                            </a>
                        </li>
                        <li>
                            <a
                                href='/color'
                                className='transition-colors hover:text-zinc-900 dark:hover:text-zinc-100'
                            >
                                Color Picker & WCAG Contrast
                            </a>
                        </li>
                    </ul>
                </div>

                <div className='space-y-3'>
                    <h3 className='text-xs font-bold tracking-wider text-zinc-900 uppercase dark:text-zinc-100'>
                        Resources
                    </h3>
                    <ul className='space-y-2'>
                        <li>
                            <a
                                href='https://github.com/emadtoranji/universal-convertor'
                                target='_blank'
                                rel='noopener noreferrer'
                                className='inline-flex items-center gap-1.5 transition-colors hover:text-zinc-900 dark:hover:text-zinc-100'
                            >
                                <span>Open Source on GitHub</span>
                                <ExternalLink className='h-3 w-3' />
                            </a>
                        </li>
                        <li>
                            <a
                                href='/llms.txt'
                                className='transition-colors hover:text-zinc-900 dark:hover:text-zinc-100'
                            >
                                LLM Documentation (/llms.txt)
                            </a>
                        </li>
                        <li>
                            <a
                                href='/sitemap.xml'
                                className='transition-colors hover:text-zinc-900 dark:hover:text-zinc-100'
                            >
                                XML Sitemap
                            </a>
                        </li>
                    </ul>
                </div>
            </div>

            <div className='mt-8 flex flex-col items-center justify-between gap-2 border-t border-zinc-200/70 pt-6 text-center sm:flex-row dark:border-zinc-800/70'>
                <p>
                    © {year} {t.header.brand.name} • 100% Free Client-Side
                    Converter
                </p>
                <p className='text-[11px] text-zinc-500 dark:text-zinc-500'>
                    Zero Server Uploads • Browser-Native Processing
                </p>
            </div>
        </footer>
    );
};

export const Footer = React.memo(FooterComponent);
