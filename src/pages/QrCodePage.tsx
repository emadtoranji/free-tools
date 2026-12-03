import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
} from 'react';
import QrCode from 'lucide-react/icons/qr-code';
import Download from 'lucide-react/icons/download';
import Copy from 'lucide-react/icons/copy';
import Check from 'lucide-react/icons/check';
import ImagePlus from 'lucide-react/icons/image-plus';
import Trash2 from 'lucide-react/icons/trash-2';
import ShieldCheck from 'lucide-react/icons/shield-check';
import Zap from 'lucide-react/icons/zap';
import Layers from 'lucide-react/icons/layers';
import { Header } from '../components/layout/Header';
import { Footer } from '../components/layout/Footer';
import { FaqSection } from '../components/shared/FaqSection';
import { TermsSection } from '../components/shared/TermsSection';
import {
  applyThemeToDocument,
  getOrInitEffectiveTheme,
  setThemeCookie,
  type ThemeMode,
} from '../utils/theme';
import { QrDecodeQueue } from '../components/qr/QrDecodeQueue';
import { t } from '../utils/i18n';
import {
  QR_ERROR_LEVELS,
  blobToDataUrl,
  buildQrSvg,
  canvasExportBlob,
  compressLogoBitmap,
  createQrMatrix,
  paintQr,
  formatByteSize,
  isQrCapacityError,
  layoutQr,
  maxLogoFraction,
  type QrErrorCorrection,
  type QrMatrix,
} from '../utils/qrCodeGenerator';

const copy = t.qrcode;
const MAX_LOGO_BYTES = 8 * 1024 * 1024;

interface CompressedLogo {
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  dataUrl: string;
  bitmap: ImageBitmap;
}

interface SliderFieldProps {
  id: string;
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
}

const SliderField: React.FC<SliderFieldProps> = ({
  id,
  label,
  valueLabel,
  min,
  max,
  step,
  value,
  onChange,
}) => (
  <div className='space-y-1.5'>
    <div className='flex items-center justify-between gap-3 text-[11px] font-medium text-zinc-600 dark:text-zinc-400'>
      <label htmlFor={id}>{label}</label>
      <span className='font-mono font-semibold text-zinc-900 dark:text-zinc-100'>
        {valueLabel}
      </span>
    </div>
    <input
      id={id}
      type='range'
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
      className='h-2 w-full cursor-pointer appearance-none rounded-lg bg-zinc-200 dark:bg-zinc-800'
    />
  </div>
);

interface ColorFieldProps {
  id: string;
  label: string;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}

const ColorField: React.FC<ColorFieldProps> = ({
  id,
  label,
  value,
  disabled = false,
  onChange,
}) => {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const pickerValue = /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#000000';

  return (
    <div className='space-y-1.5'>
      <label
        htmlFor={id}
        className='block text-[11px] font-semibold text-zinc-700 dark:text-zinc-300'
      >
        {label}
      </label>
      <div className='flex items-center gap-2'>
        <input
          id={id}
          type='color'
          value={pickerValue}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          className='h-9 w-12 cursor-pointer rounded-lg border border-zinc-200 bg-white p-1 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900'
        />
        <input
          type='text'
          value={draft}
          disabled={disabled}
          spellCheck={false}
          onChange={(event) => {
            const next = event.target.value;
            setDraft(next);
            if (/^#[0-9a-fA-F]{6}$/.test(next)) {
              onChange(next);
            }
          }}
          className='h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-900 uppercase focus:border-cyan-500 focus:outline-none disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'
        />
      </div>
    </div>
  );
};

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

const QrCodePageComponent: React.FC = (): React.ReactElement => {
  const [isDark, setIsDark] = useState<boolean>(
    () => getOrInitEffectiveTheme() === 'dark',
  );
  const [mode, setMode] = useState<'create' | 'decode'>('create');
  const [text, setText] = useState<string>('https://tools.apidevelopers.ir');
  const [foreground, setForeground] = useState('#09090b');
  const [background, setBackground] = useState('#ffffff');
  const [borderColor, setBorderColor] = useState('#09090b');
  const [backdropColor, setBackdropColor] = useState('#ffffff');
  const [transparent, setTransparent] = useState(false);
  const [margin, setMargin] = useState(2);
  const [borderWidth, setBorderWidth] = useState(0);
  const [targetSize, setTargetSize] = useState(512);
  const [errorCorrection, setErrorCorrection] = useState<QrErrorCorrection>('H');
  const [logoScale, setLogoScale] = useState(0.22);
  const [logoPadding, setLogoPadding] = useState(8);
  const [logoRadius, setLogoRadius] = useState(24);
  const [logoMaxEdge, setLogoMaxEdge] = useState(192);
  const [logoQuality, setLogoQuality] = useState(0.72);
  const [exportFormat, setExportFormat] = useState<'png' | 'webp' | 'svg'>('png');
  const [exportQuality, setExportQuality] = useState(0.85);
  const [logo, setLogo] = useState<CompressedLogo | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [logoBusy, setLogoBusy] = useState(false);
  const [logoDragOver, setLogoDragOver] = useState(false);
  const [outputBytes, setOutputBytes] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const logoDropDepth = useRef(0);
  const sourceFileRef = useRef<File | null>(null);
  const logoRequestRef = useRef(0);
  const logoRef = useRef<CompressedLogo | null>(null);

  useEffect(() => {
    logoRef.current = logo;
  }, [logo]);

  useEffect(() => {
    applyThemeToDocument(isDark ? 'dark' : 'light');
  }, [isDark]);

  useEffect(() => {
    return () => {
      logoRef.current?.bitmap.close();
    };
  }, []);

  const handleToggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const nextMode: ThemeMode = prev ? 'light' : 'dark';
      setThemeCookie(nextMode);
      return !prev;
    });
  }, []);

  const encoded = useMemo(() => {
    if (text.length === 0) {
      return { matrix: null as QrMatrix | null, error: 'empty' as const };
    }
    try {
      return { matrix: createQrMatrix(text, errorCorrection), error: null };
    } catch (error) {
      return {
        matrix: null,
        error: isQrCapacityError(error) ? ('capacity' as const) : ('failed' as const),
      };
    }
  }, [text, errorCorrection]);

  const layout = useMemo(() => {
    if (!encoded.matrix) {
      return null;
    }
    return layoutQr({
      foreground,
      background,
      borderColor,
      backdropColor,
      margin,
      borderWidth,
      targetSize,
      errorCorrection,
      transparentBackground: transparent,
      logoScale: logo ? logoScale : 0,
      logoPadding,
      logoRadius,
      matrixSize: encoded.matrix.size,
    });
  }, [
    encoded.matrix,
    foreground,
    background,
    borderColor,
    backdropColor,
    margin,
    borderWidth,
    targetSize,
    errorCorrection,
    transparent,
    logo,
    logoScale,
    logoPadding,
    logoRadius,
  ]);

  const textBytes = useMemo(() => new TextEncoder().encode(text).length, [text]);
  const logoCap = Math.round(maxLogoFraction(errorCorrection) * 100);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (mode !== 'create' || !canvas || !encoded.matrix || !layout) {
      return;
    }
    canvas.width = layout.pixelSize;
    canvas.height = layout.pixelSize;
    const ctx = canvas.getContext('2d', { alpha: layout.transparentBackground });
    if (!ctx || !encoded.matrix) {
      return;
    }
    paintQr(ctx, encoded.matrix, layout, logo?.bitmap ?? null);
  }, [mode, encoded.matrix, layout, logo]);

  const compressSource = useCallback(async () => {
    const file = sourceFileRef.current;
    if (!file) {
      return;
    }
    const requestId = logoRequestRef.current + 1;
    logoRequestRef.current = requestId;
    setLogoBusy(true);
    setLogoError(null);
    try {
      const decoded = await createImageBitmap(file);
      try {
        const compressed = await compressLogoBitmap(
          decoded,
          logoMaxEdge,
          logoQuality,
        );
        const dataUrl = await blobToDataUrl(compressed.blob);
        const bitmap = await createImageBitmap(compressed.blob);
        if (requestId !== logoRequestRef.current) {
          bitmap.close();
          return;
        }
        setLogo((current) => {
          current?.bitmap.close();
          return {
            originalBytes: file.size,
            compressedBytes: compressed.blob.size,
            width: compressed.width,
            height: compressed.height,
            dataUrl,
            bitmap,
          };
        });
      } finally {
        decoded.close();
      }
    } catch {
      if (requestId === logoRequestRef.current) {
        setLogoError(copy.workspace.logoError);
      }
    } finally {
      if (requestId === logoRequestRef.current) {
        setLogoBusy(false);
      }
    }
  }, [logoMaxEdge, logoQuality]);

  useEffect(() => {
    if (!sourceFileRef.current) {
      return;
    }
    void compressSource();
  }, [compressSource]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (mode !== 'create' || !canvas || !encoded.matrix || !layout) {
      if (mode === 'create') {
        setOutputBytes(null);
      }
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (exportFormat === 'svg') {
        const svg = buildQrSvg(encoded.matrix as QrMatrix, layout, logo?.dataUrl ?? null);
        if (!cancelled) {
          setOutputBytes(new TextEncoder().encode(svg).length);
        }
        return;
      }
      void canvasExportBlob(canvas, exportFormat, exportQuality).then((blob) => {
        if (!cancelled) {
          setOutputBytes(blob.size);
        }
      });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mode, encoded.matrix, layout, logo, exportFormat, exportQuality]);

  const handleLogoFile = useCallback(
    (file: File | undefined) => {
      if (!file) {
        return;
      }
      if (file.type && !file.type.startsWith('image/')) {
        setLogoError(copy.workspace.logoType);
        return;
      }
      if (file.size > MAX_LOGO_BYTES) {
        setLogoError(copy.workspace.logoTooBig);
        return;
      }
      sourceFileRef.current = file;
      if (errorCorrection === 'L' || errorCorrection === 'M') {
        setErrorCorrection('H');
      }
      void compressSource();
    },
    [compressSource, errorCorrection],
  );

  useEffect(() => {
    const preventFileNavigation = (event: DragEvent): void => {
      if (event.dataTransfer?.types.includes('Files')) {
        event.preventDefault();
      }
    };
    window.addEventListener('dragover', preventFileNavigation);
    window.addEventListener('drop', preventFileNavigation);
    return () => {
      window.removeEventListener('dragover', preventFileNavigation);
      window.removeEventListener('drop', preventFileNavigation);
    };
  }, []);

  const handleLogoDragEnter = useCallback((event: ReactDragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    logoDropDepth.current += 1;
    setLogoDragOver(true);
  }, []);

  const handleLogoDragOver = useCallback((event: ReactDragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  }, []);

  const handleLogoDragLeave = useCallback((event: ReactDragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    logoDropDepth.current = Math.max(0, logoDropDepth.current - 1);
    if (logoDropDepth.current === 0) {
      setLogoDragOver(false);
    }
  }, []);

  const handleLogoDrop = useCallback(
    (event: ReactDragEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.stopPropagation();
      logoDropDepth.current = 0;
      setLogoDragOver(false);
      const files = Array.from(event.dataTransfer.files);
      const image = files.find((file) => file.type.startsWith('image/')) ?? files[0];
      handleLogoFile(image);
    },
    [handleLogoFile],
  );

  const handleRemoveLogo = useCallback(() => {
    logoRequestRef.current += 1;
    sourceFileRef.current = null;
    setLogoError(null);
    setLogoBusy(false);
    setLogo((current) => {
      current?.bitmap.close();
      return null;
    });
  }, []);

  const handleDownload = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || !encoded.matrix || !layout) {
      return;
    }
    if (exportFormat === 'svg') {
      const svg = buildQrSvg(encoded.matrix, layout, logo?.dataUrl ?? null);
      downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), 'qrcode.svg');
      return;
    }
    const blob = await canvasExportBlob(canvas, exportFormat, exportQuality);
    downloadBlob(blob, `qrcode.${blob.type === 'image/webp' ? 'webp' : 'png'}`);
  }, [encoded.matrix, exportFormat, exportQuality, layout, logo]);

  const handleCopy = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || !encoded.matrix || !navigator.clipboard || !window.ClipboardItem) {
      setCopyError(copy.workspace.copyFailed);
      return;
    }
    try {
      const blob = await canvasExportBlob(canvas, 'png', 1);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopyError(null);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopyError(copy.workspace.copyFailed);
    }
  }, [encoded.matrix]);

  const sameColors =
    !transparent &&
    foreground.trim().toLowerCase() === background.trim().toLowerCase();

  const featureBadgePhrases = useMemo(
    () => [
      {
        text: copy.overview.badgePhrases[0],
        icon: ShieldCheck,
        color: 'text-teal-800 dark:text-teal-200',
      },
      {
        text: copy.overview.badgePhrases[1],
        icon: Zap,
        color: 'text-emerald-800 dark:text-emerald-200',
      },
      {
        text: copy.overview.badgePhrases[2],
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
        currentPath='/qrcode'
      />

      <main className='mx-auto w-full max-w-7xl flex-1 space-y-6 px-3 py-6 sm:space-y-8 sm:px-6 sm:py-8 lg:px-8'>
        <section
          aria-label='QR Code Generator Workspace'
          className='space-y-5 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:rounded-3xl sm:p-7 dark:border-zinc-800/90 dark:bg-zinc-900/40'
        >
          <div className='space-y-1'>
            <div className='flex items-center gap-2.5'>
              <div className='rounded-xl bg-violet-100 p-2 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300'>
                <QrCode className='h-5 w-5' />
              </div>
              <h1 className='text-lg font-bold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-100'>
                {copy.title}
              </h1>
            </div>
            <p className='text-justify text-pretty text-xs leading-relaxed text-zinc-600 sm:text-sm dark:text-zinc-400'>
              {mode === 'create' ? copy.subtitle : copy.workspace.decodeSubtitle}
            </p>
          </div>

          <div role='tablist' aria-label={copy.title} className='flex flex-wrap gap-2'>
            {(
              [
                ['create', copy.workspace.createTab],
                ['decode', copy.workspace.decodeTab],
              ] as const
            ).map(([id, label]) => {
              const selected = mode === id;
              return (
                <button
                  key={id}
                  type='button'
                  role='tab'
                  aria-selected={selected}
                  onClick={() => setMode(id)}
                  className={`cursor-pointer rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    selected
                      ? 'border-cyan-600 bg-cyan-600 text-white dark:border-cyan-500 dark:bg-cyan-500 dark:text-zinc-950'
                      : 'border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {mode === 'decode' ? (
            <QrDecodeQueue />
          ) : (
          <div className='grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]'>
            <div className='space-y-4'>
              <div className='space-y-2'>
                <label
                  htmlFor='qr-text'
                  className='block text-[11px] font-semibold text-zinc-700 dark:text-zinc-300'
                >
                  {copy.workspace.textLabel}
                </label>
                <textarea
                  id='qr-text'
                  value={text}
                  rows={4}
                  onChange={(event) => setText(event.target.value)}
                  placeholder={copy.workspace.textPlaceholder}
                  className='w-full resize-y rounded-xl border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-cyan-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'
                />
                {encoded.matrix && layout ? (
                  <p className='font-mono text-[11px] text-zinc-500 dark:text-zinc-400'>
                    {t('qrcode.workspace.stats', {
                      version: encoded.matrix.version,
                      modules: encoded.matrix.size,
                      pixels: layout.pixelSize,
                      bytes: textBytes,
                    })}
                  </p>
                ) : (
                  <p className='text-[11px] text-red-600 dark:text-red-400'>
                    {encoded.error === 'capacity'
                      ? copy.workspace.capacity
                      : encoded.error === 'failed'
                        ? copy.workspace.failed
                        : copy.workspace.empty}
                  </p>
                )}
                {sameColors && (
                  <p className='text-[11px] text-amber-700 dark:text-amber-300'>
                    {copy.workspace.lowContrast}
                  </p>
                )}
              </div>

              <div className='space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/50'>
                <h2 className='text-sm font-bold text-zinc-900 dark:text-zinc-100'>
                  {copy.workspace.colorsTitle}
                </h2>
                <div className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
                  <ColorField
                    id='qr-foreground'
                    label={copy.workspace.foreground}
                    value={foreground}
                    onChange={setForeground}
                  />
                  <ColorField
                    id='qr-background'
                    label={copy.workspace.background}
                    value={background}
                    disabled={transparent}
                    onChange={setBackground}
                  />
                  <ColorField
                    id='qr-border-color'
                    label={copy.workspace.borderColor}
                    value={borderColor}
                    onChange={setBorderColor}
                  />
                </div>
                <label className='flex items-start gap-2 text-xs text-zinc-700 dark:text-zinc-300'>
                  <input
                    type='checkbox'
                    checked={transparent}
                    onChange={(event) => setTransparent(event.target.checked)}
                    className='mt-0.5 h-4 w-4 accent-cyan-600'
                  />
                  <span>
                    <span className='font-semibold'>{copy.workspace.transparent}</span>
                    <span className='mt-0.5 block text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400'>
                      {copy.workspace.transparentHint}
                    </span>
                  </span>
                </label>
              </div>

              <div className='space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/50'>
                <h2 className='text-sm font-bold text-zinc-900 dark:text-zinc-100'>
                  {copy.workspace.geometryTitle}
                </h2>
                <SliderField
                  id='qr-margin'
                  label={copy.workspace.margin}
                  valueLabel={t('qrcode.workspace.marginValue', { count: margin })}
                  min={0}
                  max={10}
                  step={1}
                  value={margin}
                  onChange={setMargin}
                />
                <SliderField
                  id='qr-border'
                  label={copy.workspace.border}
                  valueLabel={t('qrcode.workspace.borderValue', { count: borderWidth })}
                  min={0}
                  max={48}
                  step={1}
                  value={borderWidth}
                  onChange={setBorderWidth}
                />
                <SliderField
                  id='qr-size'
                  label={copy.workspace.resolution}
                  valueLabel={t('qrcode.workspace.resolutionValue', {
                    count: targetSize,
                  })}
                  min={128}
                  max={2048}
                  step={64}
                  value={targetSize}
                  onChange={setTargetSize}
                />
                {layout && (
                  <p className='text-[11px] text-zinc-500 dark:text-zinc-400'>
                    {t('qrcode.workspace.actualSize', { count: layout.pixelSize })}
                  </p>
                )}
              </div>

              <div className='space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/50'>
                <h2 className='text-sm font-bold text-zinc-900 dark:text-zinc-100'>
                  {copy.workspace.accuracyTitle}
                </h2>
                <div className='flex flex-wrap gap-2'>
                  {QR_ERROR_LEVELS.map((level) => (
                    <button
                      key={level}
                      type='button'
                      aria-pressed={errorCorrection === level}
                      onClick={() => setErrorCorrection(level)}
                      className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        errorCorrection === level
                          ? 'border-cyan-600 bg-cyan-600 text-white dark:border-cyan-500 dark:bg-cyan-500 dark:text-zinc-950'
                          : 'border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {copy.workspace.levels[level]}
                    </button>
                  ))}
                </div>
                <p className='text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400'>
                  {copy.workspace.accuracyHint}
                </p>
              </div>

              <div className='space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/50'>
                <h2 className='text-sm font-bold text-zinc-900 dark:text-zinc-100'>
                  {copy.workspace.logoTitle}
                </h2>
                <p className='text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400'>
                  {copy.workspace.logoHint}
                </p>
                <div
                  data-logo-drop
                  role='button'
                  tabIndex={0}
                  onClick={() => logoInputRef.current?.click()}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      logoInputRef.current?.click();
                    }
                  }}
                  onDragEnter={handleLogoDragEnter}
                  onDragOver={handleLogoDragOver}
                  onDragLeave={handleLogoDragLeave}
                  onDrop={handleLogoDrop}
                  className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-5 text-center transition-colors ${
                    logoDragOver
                      ? 'border-violet-500 bg-violet-500/10 ring-2 ring-violet-500/30'
                      : 'border-zinc-300 bg-white hover:border-violet-400 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-violet-400'
                  }`}
                >
                  <ImagePlus className='h-5 w-5 text-violet-600 dark:text-violet-300' />
                  <p className='text-xs font-semibold text-zinc-800 dark:text-zinc-100'>
                    {logoDragOver
                      ? copy.workspace.logoDropActive
                      : copy.workspace.logoDrop}
                  </p>
                  <input
                    id='qr-logo-file'
                    ref={logoInputRef}
                    type='file'
                    accept='image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif'
                    className='sr-only'
                    onChange={(event) => {
                      handleLogoFile(event.target.files?.[0]);
                      event.target.value = '';
                    }}
                  />
                </div>
                <div className='flex flex-wrap items-center gap-2'>
                  {logo && (
                    <button
                      type='button'
                      onClick={handleRemoveLogo}
                      className='inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                    >
                      <Trash2 className='h-3.5 w-3.5' />
                      {copy.workspace.logoRemove}
                    </button>
                  )}
                  {logoBusy && (
                    <span className='text-[11px] text-zinc-500'>
                      {copy.workspace.logoBusy}
                    </span>
                  )}
                </div>
                {logoError && (
                  <p className='text-[11px] text-red-600 dark:text-red-400'>{logoError}</p>
                )}
                {logo && (
                  <p className='font-mono text-[11px] text-zinc-500 dark:text-zinc-400'>
                    {t('qrcode.workspace.logoBytes', {
                      original: formatByteSize(logo.originalBytes),
                      compressed: formatByteSize(logo.compressedBytes),
                      width: logo.width,
                      height: logo.height,
                    })}
                  </p>
                )}
                <p className='text-[11px] text-zinc-500 dark:text-zinc-400'>
                  {t('qrcode.workspace.logoLevelNote', {
                    count: logoCap,
                    level: errorCorrection,
                  })}
                </p>
                <SliderField
                  id='qr-logo-scale'
                  label={copy.workspace.logoScale}
                  valueLabel={t('qrcode.workspace.logoScaleValue', {
                    count: Math.round(logoScale * 100),
                  })}
                  min={8}
                  max={logoCap}
                  step={1}
                  value={Math.min(logoCap, Math.round(logoScale * 100))}
                  onChange={(value) => setLogoScale(value / 100)}
                />
                <SliderField
                  id='qr-logo-padding'
                  label={copy.workspace.logoPadding}
                  valueLabel={t('qrcode.workspace.borderValue', { count: logoPadding })}
                  min={0}
                  max={32}
                  step={1}
                  value={logoPadding}
                  onChange={setLogoPadding}
                />
                <SliderField
                  id='qr-logo-radius'
                  label={copy.workspace.logoRadius}
                  valueLabel={t('qrcode.workspace.logoRadiusValue', {
                    count: logoRadius * 2,
                  })}
                  min={0}
                  max={50}
                  step={1}
                  value={logoRadius}
                  onChange={setLogoRadius}
                />
                <ColorField
                  id='qr-logo-backdrop'
                  label={copy.workspace.logoBackdrop}
                  value={backdropColor}
                  onChange={setBackdropColor}
                />
                <SliderField
                  id='qr-logo-edge'
                  label={copy.workspace.logoMaxEdge}
                  valueLabel={t('qrcode.workspace.borderValue', { count: logoMaxEdge })}
                  min={48}
                  max={384}
                  step={16}
                  value={logoMaxEdge}
                  onChange={setLogoMaxEdge}
                />
                <SliderField
                  id='qr-logo-quality'
                  label={copy.workspace.logoQuality}
                  valueLabel={t('qrcode.workspace.exportQualityValue', {
                    count: Math.round(logoQuality * 100),
                  })}
                  min={40}
                  max={92}
                  step={1}
                  value={Math.round(logoQuality * 100)}
                  onChange={(value) => setLogoQuality(value / 100)}
                />
              </div>
            </div>

            <div className='space-y-3 lg:sticky lg:top-20 lg:self-start'>
              <div
                className={`flex min-h-72 items-center justify-center rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800 ${
                  transparent
                    ? 'bg-[length:16px_16px] bg-[linear-gradient(45deg,#d4d4d8_25%,transparent_25%),linear-gradient(-45deg,#d4d4d8_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#d4d4d8_75%),linear-gradient(-45deg,transparent_75%,#d4d4d8_75%)] dark:bg-[linear-gradient(45deg,#3f3f46_25%,transparent_25%),linear-gradient(-45deg,#3f3f46_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#3f3f46_75%),linear-gradient(-45deg,transparent_75%,#3f3f46_75%)]'
                    : 'bg-zinc-100 dark:bg-zinc-950'
                }`}
              >
                <canvas
                  ref={canvasRef}
                  className='h-auto max-h-[420px] w-full max-w-[420px]'
                  aria-label={copy.title}
                />
              </div>

              <div className='space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/50'>
                <h2 className='text-sm font-bold text-zinc-900 dark:text-zinc-100'>
                  {copy.workspace.exportTitle}
                </h2>
                <div className='flex flex-wrap gap-2'>
                  {(['png', 'webp', 'svg'] as const).map((format) => (
                    <button
                      key={format}
                      type='button'
                      aria-pressed={exportFormat === format}
                      onClick={() => setExportFormat(format)}
                      className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        exportFormat === format
                          ? 'border-cyan-600 bg-cyan-600 text-white dark:border-cyan-500 dark:bg-cyan-500 dark:text-zinc-950'
                          : 'border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {copy.workspace[format]}
                    </button>
                  ))}
                </div>
                {exportFormat === 'webp' && (
                  <SliderField
                    id='qr-export-quality'
                    label={copy.workspace.exportQuality}
                    valueLabel={t('qrcode.workspace.exportQualityValue', {
                      count: Math.round(exportQuality * 100),
                    })}
                    min={40}
                    max={100}
                    step={1}
                    value={Math.round(exportQuality * 100)}
                    onChange={(value) => setExportQuality(value / 100)}
                  />
                )}
                <p className='font-mono text-[11px] text-zinc-500 dark:text-zinc-400'>
                  {outputBytes === null
                    ? copy.workspace.fileSizePending
                    : t('qrcode.workspace.fileSize', {
                        size: formatByteSize(outputBytes),
                      })}
                </p>
                {copyError && (
                  <p className='text-[11px] text-red-600 dark:text-red-400'>{copyError}</p>
                )}
                <div className='flex flex-wrap gap-2'>
                  <button
                    type='button'
                    disabled={!encoded.matrix}
                    onClick={() => void handleDownload()}
                    className='inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-cyan-600 bg-cyan-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-40 dark:border-cyan-500 dark:bg-cyan-500 dark:text-zinc-950 dark:hover:bg-cyan-400'
                  >
                    <Download className='h-3.5 w-3.5' />
                    {copy.workspace.download}
                  </button>
                  <button
                    type='button'
                    disabled={!encoded.matrix}
                    onClick={() => void handleCopy()}
                    className='inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                  >
                    {copied ? (
                      <Check className='h-3.5 w-3.5' />
                    ) : (
                      <Copy className='h-3.5 w-3.5' />
                    )}
                    {copied ? copy.workspace.copied : copy.workspace.copy}
                  </button>
                </div>
              </div>
            </div>
          </div>
          )}
        </section>

        <section aria-label='QR Code Generator Overview' className='space-y-4 text-center'>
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
            <span className='sr-only'>{copy.overview.badge}</span>
          </div>
          <h2 className='text-2xl leading-tight font-black tracking-tight text-zinc-900 sm:text-4xl md:text-5xl dark:text-white'>
            {copy.overview.heroTitle}{' '}
            <span className='bg-gradient-to-r from-cyan-600 via-violet-500 to-indigo-600 bg-clip-text text-transparent dark:from-cyan-400 dark:via-violet-300 dark:to-indigo-400'>
              {copy.overview.heroTitleAccent}
            </span>
          </h2>
          <p className='mx-auto max-w-3xl text-justify text-pretty text-xs leading-relaxed text-zinc-600 sm:text-sm md:text-base dark:text-zinc-400'>
            {copy.overview.heroSubtitle}
          </p>
        </section>

        <section
          aria-label='Key Capabilities'
          className='grid grid-cols-1 gap-4 text-xs text-zinc-600 sm:grid-cols-3 sm:gap-6 dark:text-zinc-400'
        >
          {copy.cards.map((card) => (
            <div
              key={card.id}
              className='flex items-start gap-3.5 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:p-5 dark:border-zinc-800/90 dark:bg-zinc-900/40'
            >
              <div className='flex-shrink-0 rounded-xl bg-violet-50 p-2 text-violet-600 dark:bg-violet-950/60 dark:text-violet-300'>
                {card.id === 'privacy' ? (
                  <ShieldCheck className='h-5 w-5' />
                ) : card.id === 'control' ? (
                  <Zap className='h-5 w-5' />
                ) : (
                  <Layers className='h-5 w-5' />
                )}
              </div>
              <div>
                <h3 className='mb-1 text-sm font-bold text-zinc-900 dark:text-zinc-100'>
                  {card.title}
                </h3>
                <p className='text-justify text-pretty leading-relaxed'>
                  {card.description}
                </p>
              </div>
            </div>
          ))}
        </section>

        <FaqSection
          badge={copy.faq.badge}
          title={copy.faq.title}
          subtitle={copy.faq.subtitle}
          items={[...copy.faq.items]}
        />
        <TermsSection />
      </main>
      <Footer currentPath='/qrcode' />
    </div>
  );
};

export const QrCodePage = React.memo(QrCodePageComponent);
