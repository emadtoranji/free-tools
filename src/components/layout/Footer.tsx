import React, { useMemo } from 'react';
import Files from 'lucide-react/icons/files';
import Calendar from 'lucide-react/icons/calendar';
import Palette from 'lucide-react/icons/palette';
import Lock from 'lucide-react/icons/lock';
import Replace from 'lucide-react/icons/replace';
import KeyRound from 'lucide-react/icons/key-round';
import QrCode from 'lucide-react/icons/qr-code';
import ShieldCheck from 'lucide-react/icons/shield-check';
import ArrowUpRight from 'lucide-react/icons/arrow-up-right';
import ExternalLink from 'lucide-react/icons/external-link';
import { t } from '../../utils/i18n';

export interface FooterProps {
    currentPath?: string;
}

const FooterComponent: React.FC<FooterProps> = ({
    currentPath = '/',
}): React.ReactElement => {
    const year = useMemo(() => new Date().getFullYear(), []);
    const normalizedPath =
        currentPath.length > 1 && currentPath.endsWith('/')
            ? currentPath.slice(0, -1)
            : currentPath || '/';

    const copyrightText = useMemo(
        () => t('footer.copyright', { year }),
        [year],
    );

    return (
        <footer
            id='footer'
            className='mt-auto w-full border-t-3 border-zinc-200 bg-white/80 text-xs text-zinc-600 backdrop-blur-xl transition-colors duration-200 dark:border-zinc-800/80 dark:bg-zinc-950/80 dark:text-zinc-400'
        >
            <div className='mx-auto max-w-7xl space-y-8 px-3 py-8 sm:px-6 sm:py-10 lg:px-8'>
                <div className='space-y-3'>
                    <div className='flex items-center justify-between'>
                        <h2 className='text-xs font-bold tracking-wider text-zinc-900 uppercase dark:text-zinc-100'>
                            {t.footer.servicesTitle}
                        </h2>
                        <span className='inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'>
                            <ShieldCheck className='h-3 w-3 shrink-0' />
                            <span>{t.footer.privacyBadge}</span>
                        </span>
                    </div>

                    <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'>
                        {t.footer.tools.map((service) => {
                            const isActive = normalizedPath === service.href;
                            const Icon =
                                service.id === 'files'
                                    ? Files
                                    : service.id === 'date'
                                      ? Calendar
                                      : service.id === 'color'
                                        ? Palette
                                        : service.id === 'encode'
                                          ? Lock
                                          : service.id === 'replace'
                                            ? Replace
                                            : service.id === 'qrcode'
                                              ? QrCode
                                              : KeyRound;
                            const accentClasses =
                                service.id === 'files'
                                    ? 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/70 dark:text-cyan-400'
                                    : service.id === 'date'
                                      ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-400'
                                      : service.id === 'color'
                                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400'
                                        : service.id === 'encode'
                                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-400'
                                          : service.id === 'replace'
                                            ? 'bg-pink-100 text-pink-700 dark:bg-pink-950/70 dark:text-pink-400'
                                            : service.id === 'qrcode'
                                              ? 'bg-violet-100 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300'
                                              : 'bg-teal-100 text-teal-700 dark:bg-teal-950/70 dark:text-teal-400';

                            return (
                                <a
                                    key={service.id}
                                    href={service.href}
                                    className={`group flex items-start gap-3 rounded-2xl border p-4 transition-all ${
                                        isActive
                                            ? 'border-cyan-500/70 bg-cyan-50/60 shadow-xs dark:border-cyan-500/50 dark:bg-cyan-950/20'
                                            : 'border-zinc-200 bg-zinc-50/70 hover:border-zinc-300 hover:bg-white dark:border-zinc-800/80 dark:bg-zinc-900/50 dark:hover:border-zinc-700 dark:hover:bg-zinc-900'
                                    }`}
                                >
                                    <div
                                        className={`flex-shrink-0 rounded-xl p-2.5 ${accentClasses}`}
                                    >
                                        <Icon className='h-4 w-4' />
                                    </div>
                                    <div className='min-w-0 flex-1 space-y-1'>
                                        <div className='flex items-center justify-between gap-2'>
                                            <span className='truncate text-sm font-bold text-zinc-900 dark:text-zinc-100'>
                                                {service.title}
                                            </span>
                                            {isActive ? (
                                                <span className='shrink-0 rounded-full bg-cyan-600 px-2 py-0.5 text-[10px] font-semibold text-white dark:bg-cyan-500 dark:text-zinc-950'>
                                                    {t.footer.activeBadge}
                                                </span>
                                            ) : (
                                                <ArrowUpRight className='h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-cyan-600 dark:group-hover:text-cyan-400' />
                                            )}
                                        </div>
                                        <p className='text-justify text-pretty text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400'>
                                            {service.description}
                                        </p>
                                    </div>
                                </a>
                            );
                        })}
                    </div>
                </div>

                <div className='flex flex-col justify-between gap-4 border-t border-zinc-200/70 pt-6 sm:flex-row sm:items-center dark:border-zinc-800/70'>
                    <div className='space-y-1'>
                        <div className='flex flex-wrap items-center gap-2'>
                            <a
                                href='/'
                                className='inline-flex items-center gap-2 bg-gradient-to-r from-cyan-600 to-indigo-600 bg-clip-text text-sm font-extrabold text-transparent dark:from-cyan-400 dark:to-indigo-400'
                            >
                                <img
                                    src='/images/logo/logo.webp'
                                    alt={t.header.brand.name}
                                    className='h-5 w-5 rounded-md object-contain'
                                />
                                <span>{t.header.brand.name}</span>
                            </a>
                            <span className='text-zinc-300 dark:text-zinc-700'>
                                •
                            </span>
                            <span>{copyrightText}</span>
                        </div>
                        <p className='text-[11px] text-zinc-500 dark:text-zinc-400'>
                            {t.header.brand.tagline}. {t.footer.taglineSuffix}
                        </p>
                    </div>

                    <div className='flex flex-wrap items-center gap-4 text-[11px] font-medium'>
                        <a
                            href='https://github.com/emadtoranji/free-tools'
                            target='_blank'
                            rel='noopener noreferrer'
                            className='inline-flex items-center gap-1 transition-colors hover:text-zinc-900 dark:hover:text-zinc-100'
                        >
                            <span>{t.footer.resources.github}</span>
                            <ExternalLink className='h-3 w-3' />
                        </a>
                        <a
                            href='/llms.txt'
                            className='transition-colors hover:text-zinc-900 dark:hover:text-zinc-100'
                        >
                            {t.footer.resources.llms}
                        </a>
                        <a
                            href='/sitemap.xml'
                            className='transition-colors hover:text-zinc-900 dark:hover:text-zinc-100'
                        >
                            {t.footer.resources.sitemap}
                        </a>
                    </div>
                </div>
            </div>
        </footer>
    );
};

export const Footer = React.memo(FooterComponent);
