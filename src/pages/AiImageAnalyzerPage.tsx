import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  DragEvent,
  ChangeEvent,
} from 'react';
import SearchCheck from 'lucide-react/icons/search-check';
import UploadCloud from 'lucide-react/icons/cloud-upload';
import ShieldCheck from 'lucide-react/icons/shield-check';
import Zap from 'lucide-react/icons/zap';
import Layers from 'lucide-react/icons/layers';
import FileCheck from 'lucide-react/icons/file-check';
import RotateCcw from 'lucide-react/icons/rotate-ccw';
import Eye from 'lucide-react/icons/eye';
import FileImage from 'lucide-react/icons/file-image';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { FaqSection } from '../components/shared/FaqSection';
import { TermsSection } from '../components/shared/TermsSection';
import {
  analyzeImageForAi,
  type AiAnalysisResult,
  type ForensicSignal,
} from '../utils/aiImageAnalyzer';
import {
  applyThemeToDocument,
  getOrInitEffectiveTheme,
  setThemeCookie,
  type ThemeMode,
} from '../utils/theme';
import { t } from '../utils/i18n';

const copy = t.aiImageAnalyzer;

type VisualMode = 'original' | 'noise' | 'variance';

interface SignalRowProps {
  signal: ForensicSignal;
}

const SignalRow = React.memo<SignalRowProps>(({ signal }): React.ReactElement => {
  const badgeClasses =
    signal.status === 'ai'
      ? 'border-amber-500/30 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/50 dark:text-amber-300'
      : signal.status === 'authentic'
        ? 'border-emerald-500/30 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300'
        : 'border-zinc-300 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300';

  const barClasses =
    signal.status === 'ai'
      ? 'bg-amber-500'
      : signal.status === 'authentic'
        ? 'bg-emerald-500'
        : 'bg-cyan-500';

  return (
    <div className='space-y-1.5 rounded-xl border border-zinc-200/80 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-950/60'>
      <div className='flex items-center justify-between gap-2'>
        <span className='text-xs font-semibold text-zinc-900 dark:text-zinc-100'>
          {signal.label}
        </span>
        <span
          className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${badgeClasses}`}
        >
          {signal.score}%
        </span>
      </div>
      <div className='h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800'>
        <div
          className={`h-full rounded-full transition-all duration-300 ${barClasses}`}
          style={{ width: `${signal.score}%` }}
        />
      </div>
      <p className='text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400'>
        {signal.detail}
      </p>
    </div>
  );
});

const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const renderForensicVisual = (
  canvas: HTMLCanvasElement,
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  mode: Exclude<VisualMode, 'original'>
): void => {
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const out = ctx.createImageData(width, height);
  const dst = out.data;

  const luma = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const idx = i * 4;
    luma[i] = 0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const dstIdx = i * 4;

      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        dst[dstIdx] = 12;
        dst[dstIdx + 1] = 16;
        dst[dstIdx + 2] = 24;
        dst[dstIdx + 3] = 255;
        continue;
      }

      if (mode === 'noise') {
        const lap = Math.abs(
          4 * luma[i] - luma[i - 1] - luma[i + 1] - luma[i - width] - luma[i + width]
        );
        const amplified = Math.min(255, Math.round(lap * 6));
        dst[dstIdx] = Math.round(amplified * 0.25);
        dst[dstIdx + 1] = amplified;
        dst[dstIdx + 2] = Math.min(255, Math.round(amplified * 1.15));
        dst[dstIdx + 3] = 255;
      } else {
        const mean =
          (luma[i] + luma[i - 1] + luma[i + 1] + luma[i - width] + luma[i + width]) / 5;
        const variance =
          ((luma[i] - mean) ** 2 +
            (luma[i - 1] - mean) ** 2 +
            (luma[i + 1] - mean) ** 2 +
            (luma[i - width] - mean) ** 2 +
            (luma[i + width] - mean) ** 2) /
          5;
        const heat = Math.min(255, Math.round(Math.sqrt(variance) * 10));
        dst[dstIdx] = heat;
        dst[dstIdx + 1] = Math.max(0, 180 - Math.abs(heat - 128));
        dst[dstIdx + 2] = 255 - heat;
        dst[dstIdx + 3] = 255;
      }
    }
  }

  ctx.putImageData(out, 0, 0);
};

const createSampleFile = async (kind: 'synthetic' | 'camera'): Promise<File> => {
  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new File([], 'sample.png', { type: 'image/png' });
  }

  if (kind === 'synthetic') {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#0891b2');
    grad.addColorStop(0.5, '#6366f1');
    grad.addColorStop(1, '#ec4899');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath();
    ctx.arc(256, 256, 140, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const imgData = ctx.createImageData(width, height);
    let seed = 4242;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const grain = ((seed >>> 24) % 25) - 12;
        const idx = (y * width + x) * 4;
        const sky = Math.round(90 + (y / height) * 85 + grain);
        imgData.data[idx] = Math.min(255, Math.max(0, sky));
        imgData.data[idx + 1] = Math.min(255, Math.max(0, sky + 18 + (grain >> 1)));
        imgData.data[idx + 2] = Math.min(255, Math.max(0, sky + 42 - (grain >> 1)));
        imgData.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((result) => resolve(result), 'image/png')
  );
  if (!blob) {
    return new File([], 'sample.png', { type: 'image/png' });
  }

  if (kind === 'synthetic') {
    const raw = new Uint8Array(await blob.arrayBuffer());
    const iendIndex = raw.length - 12;
    const key = new TextEncoder().encode('parameters');
    const val = new TextEncoder().encode(
      'vibrant abstract orb, Steps: 28, Sampler: Euler a, Software: Stable Diffusion'
    );
    const payload = new Uint8Array(key.length + 1 + val.length);
    payload.set(key, 0);
    payload[key.length] = 0;
    payload.set(val, key.length + 1);
    const chunk = new Uint8Array(12 + payload.length);
    new DataView(chunk.buffer).setUint32(0, payload.length, false);
    chunk.set(new TextEncoder().encode('tEXt'), 4);
    chunk.set(payload, 8);
    const combined = new Uint8Array(raw.length + chunk.length);
    combined.set(raw.subarray(0, iendIndex), 0);
    combined.set(chunk, iendIndex);
    combined.set(raw.subarray(iendIndex), iendIndex + chunk.length);
    return new File([combined], 'synthetic-sample.png', { type: 'image/png' });
  }

  return new File([blob], 'camera-noise-sample.png', { type: 'image/png' });
};

const AiImageAnalyzerPageComponent: React.FC = (): React.ReactElement => {
  const [theme, setTheme] = useState<ThemeMode>(() => getOrInitEffectiveTheme());
  const [isDragOver, setIsDragOver] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AiAnalysisResult | null>(null);
  const [visualMode, setVisualMode] = useState<VisualMode>('original');
  const [sampledFrame, setSampledFrame] = useState<{
    rgba: Uint8ClampedArray;
    width: number;
    height: number;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const visualCanvasRef = useRef<HTMLCanvasElement>(null);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (
      visualMode !== 'original' &&
      sampledFrame &&
      visualCanvasRef.current
    ) {
      renderForensicVisual(
        visualCanvasRef.current,
        sampledFrame.rgba,
        sampledFrame.width,
        sampledFrame.height,
        visualMode
      );
    }
  }, [visualMode, sampledFrame]);

  const handleToggleTheme = useCallback((): void => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      setThemeCookie(next);
      applyThemeToDocument(next);
      return next;
    });
  }, []);

  const analyzeFile = useCallback(async (file: File): Promise<void> => {
    setIsAnalyzing(true);
    setErrorMessage(null);
    setVisualMode('original');

    try {
      const buffer = await file.arrayBuffer();
      const blob = new Blob([buffer], { type: file.type || 'image/png' });
      const bitmap = await createImageBitmap(blob);

      const origWidth = bitmap.width;
      const origHeight = bitmap.height;
      const maxSampleSide = 512;
      const scale = Math.min(1, maxSampleSide / Math.max(origWidth, origHeight));
      const sampleWidth = Math.max(1, Math.round(origWidth * scale));
      const sampleHeight = Math.max(1, Math.round(origHeight * scale));

      const canvas = document.createElement('canvas');
      canvas.width = sampleWidth;
      canvas.height = sampleHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        bitmap.close();
        setErrorMessage('Canvas 2D context is unavailable in this browser.');
        setIsAnalyzing(false);
        return;
      }

      ctx.drawImage(bitmap, 0, 0, sampleWidth, sampleHeight);
      const imageData = ctx.getImageData(0, 0, sampleWidth, sampleHeight);
      bitmap.close();

      const result = analyzeImageForAi(
        buffer,
        file.name,
        imageData.data,
        origWidth,
        origHeight
      );

      if ('error' in result) {
        setErrorMessage(result.error);
        setIsAnalyzing(false);
        return;
      }

      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
      const nextUrl = URL.createObjectURL(blob);
      previewUrlRef.current = nextUrl;

      setPreviewUrl(nextUrl);
      setFileName(file.name);
      setSampledFrame({
        rgba: imageData.data,
        width: sampleWidth,
        height: sampleHeight,
      });
      setAnalysis(result);
    } catch {
      setErrorMessage('Unable to decode this file as a supported raster image.');
    } finally {
      setIsAnalyzing(false);
    }
  }, []);

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent): void => {
      const items = event.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.kind === 'file') {
          const pasted = item.getAsFile();
          if (pasted) {
            void analyzeFile(pasted);
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('paste', handlePaste);
    };
  }, [analyzeFile]);

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>): void => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>): void => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>): void => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(false);
      const files = Array.from(e.dataTransfer.files);
      if (files.length > 0) {
        void analyzeFile(files[0]);
      }
    },
    [analyzeFile]
  );

  const handleFileChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>): void => {
      const files = e.target.files ? Array.from(e.target.files) : [];
      if (files.length > 0) {
        void analyzeFile(files[0]);
        e.target.value = '';
      }
    },
    [analyzeFile]
  );

  const handleReset = useCallback((): void => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
    setAnalysis(null);
    setSampledFrame(null);
    setErrorMessage(null);
    setFileName('');
    setVisualMode('original');
  }, []);

  const handleRunSample = useCallback(
    async (kind: 'synthetic' | 'camera'): Promise<void> => {
      const sample = await createSampleFile(kind);
      await analyzeFile(sample);
    },
    [analyzeFile]
  );

  const verdictLabel =
    analysis?.verdict === 'likely-ai'
      ? copy.results.verdictLikelyAi
      : analysis?.verdict === 'likely-real'
        ? copy.results.verdictLikelyReal
        : copy.results.verdictUncertain;

  const verdictBadgeClass =
    analysis?.verdict === 'likely-ai'
      ? 'border-amber-500/30 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/60 dark:text-amber-300'
      : analysis?.verdict === 'likely-real'
        ? 'border-emerald-500/30 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/60 dark:text-emerald-300'
        : 'border-cyan-500/30 bg-cyan-50 text-cyan-800 dark:border-cyan-500/30 dark:bg-cyan-950/60 dark:text-cyan-300';

  const gaugeBarClass =
    analysis?.verdict === 'likely-ai'
      ? 'bg-gradient-to-r from-amber-500 to-rose-500'
      : analysis?.verdict === 'likely-real'
        ? 'bg-gradient-to-r from-emerald-500 to-cyan-500'
        : 'bg-gradient-to-r from-cyan-500 to-indigo-500';

  const confidenceLabel =
    analysis?.confidence === 'high'
      ? copy.results.confidenceHigh
      : analysis?.confidence === 'medium'
        ? copy.results.confidenceMedium
        : copy.results.confidenceLow;

  return (
    <div className='flex min-h-screen flex-col bg-zinc-50 text-zinc-900 transition-colors duration-200 dark:bg-zinc-950 dark:text-zinc-100'>
      <Header
        isDark={theme === 'dark'}
        onToggleTheme={handleToggleTheme}
        currentPath='/ai-image-analyzer'
      />

      <main className='mx-auto w-full max-w-7xl flex-1 space-y-6 px-3 py-6 sm:space-y-8 sm:px-6 sm:py-8 lg:px-8'>
        <section className='space-y-5 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:rounded-3xl sm:p-7 dark:border-zinc-800/90 dark:bg-zinc-900/40'>
          <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
            <div className='flex items-start gap-3'>
              <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400'>
                <SearchCheck className='h-5 w-5' />
              </div>
              <div>
                <h1 className='text-xl font-bold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-50'>
                  {copy.title}
                </h1>
                <p className='mt-0.5 text-xs text-zinc-600 sm:text-sm dark:text-zinc-400'>
                  {copy.subtitle}
                </p>
              </div>
            </div>

            {analysis && (
              <button
                type='button'
                onClick={handleReset}
                className='inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-100 px-3.5 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700'
              >
                <RotateCcw className='h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400' />
                {copy.actions.analyzeAnother}
              </button>
            )}
          </div>

          {errorMessage && (
            <div className='rounded-xl border border-rose-500/30 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200'>
              {errorMessage}
            </div>
          )}

          {!analysis ? (
            <div className='space-y-4'>
              <div
                role='button'
                tabIndex={0}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`group relative cursor-pointer rounded-2xl border-2 border-dashed p-7 text-center transition-all duration-200 sm:p-12 ${
                  isDragOver
                    ? 'scale-[1.005] border-cyan-500 bg-cyan-500/10 ring-2 ring-cyan-500/30'
                    : 'border-zinc-300 bg-zinc-50/70 hover:border-cyan-500 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950/50 dark:hover:border-cyan-500/70 dark:hover:bg-zinc-900/60'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type='file'
                  accept='image/png,image/jpeg,image/webp,image/avif,image/gif,image/bmp'
                  onChange={handleFileChange}
                  className='hidden'
                />
                <div className='mx-auto flex max-w-md flex-col items-center gap-3'>
                  <div className='flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-500/20 bg-cyan-500/10 text-cyan-600 transition-transform group-hover:scale-105 dark:text-cyan-400'>
                    <UploadCloud className='h-7 w-7' />
                  </div>
                  <div className='space-y-1'>
                    <p className='text-sm font-bold text-zinc-900 sm:text-base dark:text-zinc-100'>
                      {isAnalyzing ? 'Analyzing image locally...' : copy.dropzone.title}
                    </p>
                    <p className='text-xs text-zinc-600 dark:text-zinc-400'>
                      {copy.dropzone.subtitle}
                    </p>
                  </div>
                  <span className='inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300'>
                    <ShieldCheck className='h-3.5 w-3.5' />
                    {copy.dropzone.privacy}
                  </span>
                </div>
              </div>

              <div className='flex flex-wrap items-center justify-center gap-2.5'>
                <button
                  type='button'
                  onClick={() => void handleRunSample('synthetic')}
                  className='inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-xs font-medium text-zinc-800 transition-colors hover:border-cyan-500/50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-900'
                >
                  <FileImage className='h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400' />
                  {copy.dropzone.sampleSynthetic}
                </button>
                <button
                  type='button'
                  onClick={() => void handleRunSample('camera')}
                  className='inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-xs font-medium text-zinc-800 transition-colors hover:border-cyan-500/50 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-900'
                >
                  <FileImage className='h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400' />
                  {copy.dropzone.sampleCamera}
                </button>
              </div>
            </div>
          ) : (
            <div className='grid grid-cols-1 gap-6 lg:grid-cols-12'>
              <div className='space-y-4 lg:col-span-5'>
                <div className='overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950'>
                  <div className='flex items-center justify-between border-b border-zinc-200 bg-white/80 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900/80'>
                    <span className='truncate font-mono text-[11px] font-medium text-zinc-700 dark:text-zinc-300'>
                      {fileName}
                    </span>
                    <div className='flex items-center gap-1'>
                      {(
                        [
                          { id: 'original', label: copy.actions.viewOriginal },
                          { id: 'noise', label: copy.actions.viewNoise },
                          { id: 'variance', label: copy.actions.viewVariance },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type='button'
                          onClick={() => setVisualMode(tab.id)}
                          className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold transition-colors ${
                            visualMode === tab.id
                              ? 'bg-cyan-600 text-white'
                              : 'text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-400 dark:hover:bg-zinc-800'
                          }`}
                        >
                          <Eye className='h-3 w-3' />
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className='flex aspect-square max-h-96 w-full items-center justify-center p-3'>
                    {visualMode === 'original' && previewUrl ? (
                      <img
                        src={previewUrl}
                        alt={fileName}
                        className='max-h-full max-w-full rounded-lg object-contain'
                      />
                    ) : (
                      <canvas
                        ref={visualCanvasRef}
                        className='max-h-full max-w-full rounded-lg object-contain'
                      />
                    )}
                  </div>
                </div>

                <div className='grid grid-cols-2 gap-2.5 text-xs'>
                  <div className='rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/60'>
                    <div className='text-[10px] font-semibold text-zinc-500 uppercase'>
                      {copy.results.formatLabel}
                    </div>
                    <div className='mt-0.5 font-mono font-semibold text-zinc-900 uppercase dark:text-zinc-100'>
                      {analysis.metadata.format}
                    </div>
                  </div>
                  <div className='rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/60'>
                    <div className='text-[10px] font-semibold text-zinc-500 uppercase'>
                      {copy.results.dimensionsLabel}
                    </div>
                    <div className='mt-0.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100'>
                      {analysis.metadata.width} × {analysis.metadata.height}
                    </div>
                  </div>
                  <div className='rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/60'>
                    <div className='text-[10px] font-semibold text-zinc-500 uppercase'>
                      {copy.results.fileSizeLabel}
                    </div>
                    <div className='mt-0.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100'>
                      {formatBytes(analysis.metadata.fileSizeBytes)}
                    </div>
                  </div>
                  <div className='rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/60'>
                    <div className='text-[10px] font-semibold text-zinc-500 uppercase'>
                      {copy.results.c2paLabel}
                    </div>
                    <div className='mt-0.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100'>
                      {analysis.metadata.c2paDetected ? copy.results.yes : copy.results.no}
                    </div>
                  </div>
                </div>
              </div>

              <div className='space-y-5 lg:col-span-7'>
                <div className='space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-950/60'>
                  <div className='flex flex-wrap items-center justify-between gap-2'>
                    <span className='text-xs font-semibold tracking-wide text-zinc-600 uppercase dark:text-zinc-400'>
                      {copy.results.aiLikelihood}
                    </span>
                    <div className='flex items-center gap-2'>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${verdictBadgeClass}`}
                      >
                        {verdictLabel}
                      </span>
                      <span className='rounded-full border border-zinc-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'>
                        {copy.results.confidenceLabel}: {confidenceLabel}
                      </span>
                    </div>
                  </div>

                  <div className='flex items-baseline justify-between'>
                    <span className='font-mono text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50'>
                      {analysis.aiProbability}%
                    </span>
                    <span className='font-mono text-xs text-zinc-600 dark:text-zinc-400'>
                      {copy.results.humanLikelihood}: {analysis.humanProbability}%
                    </span>
                  </div>

                  <div className='h-3 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800'>
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${gaugeBarClass}`}
                      style={{ width: `${analysis.aiProbability}%` }}
                    />
                  </div>

                  {analysis.confidence !== 'high' && (
                    <p className='rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[11px] leading-relaxed text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'>
                      {copy.results.strippedNotice}
                    </p>
                  )}
                </div>

                <div className='space-y-2.5'>
                  <h2 className='text-sm font-bold text-zinc-900 dark:text-zinc-100'>
                    {copy.results.signalsTitle}
                  </h2>
                  <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2'>
                    {analysis.signals.map((signal) => (
                      <SignalRow key={signal.id} signal={signal} />
                    ))}
                  </div>
                </div>

                <div className='space-y-2.5'>
                  <h2 className='text-sm font-bold text-zinc-900 dark:text-zinc-100'>
                    {copy.results.metadataTitle}
                  </h2>
                  {analysis.metadata.tags.length === 0 ? (
                    <div className='rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400'>
                      {copy.results.noMetadata}
                    </div>
                  ) : (
                    <div className='max-h-52 space-y-1.5 overflow-y-auto rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/60'>
                      {analysis.metadata.tags.map((entry, idx) => (
                        <div
                          key={`${entry.key}-${idx}`}
                          className='flex flex-col gap-0.5 border-b border-zinc-200/70 pb-1.5 text-[11px] last:border-b-0 last:pb-0 sm:flex-row sm:items-baseline sm:gap-2 dark:border-zinc-800'
                        >
                          <span className='shrink-0 font-mono font-semibold text-cyan-700 dark:text-cyan-400'>
                            {entry.key}:
                          </span>
                          <span className='font-mono break-all text-zinc-700 dark:text-zinc-300'>
                            {entry.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        <section className='space-y-4 text-center'>
          <div className='inline-flex items-center justify-center'>
            <div className='feature-badge__rotator'>
              {copy.overview.rotator.map((phrase) => (
                <span key={phrase} className='feature-badge__item'>
                  {phrase}
                </span>
              ))}
            </div>
          </div>

          <h2 className='text-2xl font-extrabold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-50'>
            {copy.overview.headingPrefix}{' '}
            <span className='bg-gradient-to-r from-cyan-500 to-indigo-500 bg-clip-text text-transparent'>
              {copy.overview.headingAccent}
            </span>
          </h2>

          <p className='mx-auto max-w-3xl text-xs leading-relaxed text-zinc-600 sm:text-sm dark:text-zinc-400'>
            {copy.overview.description}
          </p>
        </section>

        <section className='grid grid-cols-1 gap-4 text-xs sm:grid-cols-3 sm:gap-6'>
          {copy.capabilities.map((cap, idx) => {
            const Icon = idx === 0 ? ShieldCheck : idx === 1 ? Layers : Zap;
            return (
              <div
                key={cap.title}
                className='flex items-start gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800/80 dark:bg-zinc-900/50'
              >
                <div className='flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400'>
                  <Icon className='h-4 w-4' />
                </div>
                <div className='space-y-1'>
                  <h4 className='font-bold text-zinc-900 dark:text-zinc-100'>{cap.title}</h4>
                  <p className='text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400'>
                    {cap.description}
                  </p>
                </div>
              </div>
            );
          })}
        </section>

        <section className='space-y-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:rounded-3xl sm:p-6 dark:border-zinc-800/80 dark:bg-zinc-900/50'>
          <div className='flex items-center gap-2'>
            <div className='rounded-lg bg-cyan-100 p-1.5 text-cyan-700 dark:bg-cyan-950/70 dark:text-cyan-400'>
              <FileCheck className='h-4 w-4' />
            </div>
            <h3 className='text-base font-bold text-zinc-900 sm:text-lg dark:text-zinc-100'>
              {copy.matrix.heading}
            </h3>
          </div>

          <div className='grid grid-cols-1 gap-4 text-xs sm:grid-cols-3'>
            {copy.matrix.items.map((item) => (
              <div
                key={item.title}
                className='space-y-2 rounded-xl border border-zinc-200/80 bg-zinc-50 p-4 dark:border-zinc-800/80 dark:bg-zinc-950/60'
              >
                <h4 className='flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-200'>
                  <span
                    className={`h-2 w-2 rounded-full ${
                      item.dot === 'cyan'
                        ? 'bg-cyan-500'
                        : item.dot === 'indigo'
                          ? 'bg-indigo-500'
                          : 'bg-emerald-500'
                    }`}
                  />
                  {item.title}
                </h4>
                <p className='text-justify text-pretty text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400'>
                  {item.description}
                </p>
                <div className='space-y-0.5 pt-1 text-[11px]'>
                  <div>
                    <span className='font-semibold text-zinc-700 dark:text-zinc-300'>
                      {item.metaLeftLabel}{' '}
                    </span>
                    <span className='font-mono text-zinc-600 dark:text-zinc-400'>
                      {item.metaLeftValue}
                    </span>
                  </div>
                  <div>
                    <span className='font-semibold text-zinc-700 dark:text-zinc-300'>
                      {item.metaRightLabel}{' '}
                    </span>
                    <span className='font-mono text-zinc-600 dark:text-zinc-400'>
                      {item.metaRightValue}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <FaqSection
          badge='Offline AI Forensics'
          title='Frequently Asked Questions'
          subtitle='How client-side AI image forensics, C2PA metadata inspection, and pixel-level noise analysis work.'
          items={copy.faqs.map((item, idx) => ({
            id: `ai-faq-${idx}`,
            question: item.question,
            answer: item.answer,
          }))}
        />

        <TermsSection />
      </main>

      <Footer currentPath='/ai-image-analyzer' />
    </div>
  );
};

export const AiImageAnalyzerPage = React.memo(AiImageAnalyzerPageComponent);
