import React, { lazy, Suspense, useState, useEffect } from 'react';
import App from './App';

const DatePage = lazy(() =>
    import('./pages/DatePage').then((module) => ({ default: module.DatePage })),
);

const ColorPage = lazy(() =>
    import('./pages/ColorPage').then((module) => ({
        default: module.ColorPage,
    })),
);

const EncodePage = lazy(() =>
    import('./pages/EncodePage').then((module) => ({
        default: module.EncodePage,
    })),
);

const ReplacePage = lazy(() =>
    import('./pages/ReplacePage').then((module) => ({
        default: module.ReplacePage,
    })),
);

const UuidPage = lazy(() =>
    import('./pages/UuidPage').then((module) => ({
        default: module.UuidPage,
    })),
);

const AiImageAnalyzerPage = lazy(() =>
    import('./pages/AiImageAnalyzerPage').then((module) => ({
        default: module.AiImageAnalyzerPage,
    })),
);

const QrCodePage = lazy(() =>
    import('./pages/QrCodePage').then((module) => ({
        default: module.QrCodePage,
    })),
);

function normalizePath(pathname: string): string {
    const trimmed = pathname.trim();
    if (trimmed.length > 1 && trimmed.endsWith('/')) {
        return trimmed.slice(0, -1);
    }
    return trimmed;
}

export function RootRouter(): React.ReactElement {
    const [currentPath, setCurrentPath] = useState<string>(() => {
        if (typeof window !== 'undefined') {
            return normalizePath(window.location.pathname);
        }
        return '/';
    });

    useEffect(() => {
        const handlePopState = (): void => {
            setCurrentPath(normalizePath(window.location.pathname));
        };

        window.addEventListener('popstate', handlePopState);
        return () => {
            window.removeEventListener('popstate', handlePopState);
        };
    }, []);

    if (currentPath === '/date') {
        return (
            <Suspense
                fallback={
                    <div
                        className='flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950'
                        aria-hidden='true'
                    >
                        <div className='h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-cyan-500 dark:border-zinc-800 dark:border-t-cyan-400' />
                    </div>
                }
            >
                <DatePage />
            </Suspense>
        );
    }

    if (currentPath === '/color') {
        return (
            <Suspense
                fallback={
                    <div
                        className='flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950'
                        aria-hidden='true'
                    >
                        <div className='h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-cyan-500 dark:border-zinc-800 dark:border-t-cyan-400' />
                    </div>
                }
            >
                <ColorPage />
            </Suspense>
        );
    }

    if (currentPath === '/encode') {
        return (
            <Suspense
                fallback={
                    <div
                        className='flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950'
                        aria-hidden='true'
                    >
                        <div className='h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-cyan-500 dark:border-zinc-800 dark:border-t-cyan-400' />
                    </div>
                }
            >
                <EncodePage />
            </Suspense>
        );
    }

    if (currentPath === '/replace') {
        return (
            <Suspense
                fallback={
                    <div
                        className='flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950'
                        aria-hidden='true'
                    >
                        <div className='h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-cyan-500 dark:border-zinc-800 dark:border-t-cyan-400' />
                    </div>
                }
            >
                <ReplacePage />
            </Suspense>
        );
    }

    if (currentPath === '/uuid') {
        return (
            <Suspense
                fallback={
                    <div
                        className='flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950'
                        aria-hidden='true'
                    >
                        <div className='h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-cyan-500 dark:border-zinc-800 dark:border-t-cyan-400' />
                    </div>
                }
            >
                <UuidPage />
            </Suspense>
        );
    }

    if (currentPath === '/qrcode') {
        return (
            <Suspense
                fallback={
                    <div
                        className='flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950'
                        aria-hidden='true'
                    >
                        <div className='h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-cyan-500 dark:border-zinc-800 dark:border-t-cyan-400' />
                    </div>
                }
            >
                <QrCodePage />
            </Suspense>
        );
    }

    if (currentPath === '/ai-image-analyzer') {
        return (
            <Suspense
                fallback={
                    <div
                        className='flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950'
                        aria-hidden='true'
                    >
                        <div className='h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-cyan-500 dark:border-zinc-800 dark:border-t-cyan-400' />
                    </div>
                }
            >
                <AiImageAnalyzerPage />
            </Suspense>
        );
    }

    return <App />;
}

export default RootRouter;

