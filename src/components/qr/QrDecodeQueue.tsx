import React, { useCallback, useEffect, useRef, useState } from 'react';
import UploadCloud from 'lucide-react/icons/cloud-upload';
import Copy from 'lucide-react/icons/copy';
import Check from 'lucide-react/icons/check';
import Trash2 from 'lucide-react/icons/trash-2';
import FileImage from 'lucide-react/icons/file-image';
import { t } from '../../utils/i18n';
import { formatByteSize } from '../../utils/qrCodeGenerator';
import { decodeQrFile } from '../../utils/qrDecoder';

const copy = t.qrcode.decode;
const MAX_DECODE_BYTES = 20 * 1024 * 1024;

type DecodeStatus = 'queued' | 'decoding' | 'done' | 'failed';

interface DecodeItem {
  id: string;
  file: File;
  fileName: string;
  size: number;
  previewUrl: string;
  status: DecodeStatus;
  text: string | null;
  error: string | null;
}

function isImageFile(file: File): boolean {
  return file.type === '' || file.type.startsWith('image/');
}

function createItem(file: File): DecodeItem {
  const image = isImageFile(file);
  const tooBig = file.size > MAX_DECODE_BYTES;
  let error: string | null = null;
  if (!image) {
    error = copy.notImage;
  } else if (tooBig) {
    error = copy.tooBig;
  }
  return {
    id: crypto.randomUUID(),
    file,
    fileName: file.name || 'image',
    size: file.size,
    previewUrl: image ? URL.createObjectURL(file) : '',
    status: error ? 'failed' : 'queued',
    text: null,
    error,
  };
}

const QrDecodeQueueComponent: React.FC = (): React.ReactElement => {
  const [queue, setQueue] = useState<DecodeItem[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const processingRef = useRef(false);
  const queueRef = useRef<DecodeItem[]>([]);

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  useEffect(() => {
    return () => {
      for (const item of queueRef.current) {
        if (item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
        }
      }
    };
  }, []);

  const enqueueFiles = useCallback((files: File[]) => {
    if (files.length === 0) {
      return;
    }
    setQueue((current) => [...current, ...files.map(createItem)]);
  }, []);

  useEffect(() => {
    let dragDepth = 0;

    const hasFiles = (event: DragEvent): boolean =>
      Boolean(event.dataTransfer?.types.includes('Files'));

    const onDragEnter = (event: DragEvent): void => {
      if (!hasFiles(event)) {
        return;
      }
      event.preventDefault();
      dragDepth += 1;
      setIsDragOver(true);
    };

    const onDragOver = (event: DragEvent): void => {
      if (!hasFiles(event)) {
        return;
      }
      event.preventDefault();
    };

    const onDragLeave = (event: DragEvent): void => {
      if (!hasFiles(event)) {
        return;
      }
      event.preventDefault();
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) {
        setIsDragOver(false);
      }
    };

    const onDrop = (event: DragEvent): void => {
      if (!hasFiles(event)) {
        return;
      }
      event.preventDefault();
      dragDepth = 0;
      setIsDragOver(false);
      const target = event.target;
      if (target instanceof Element && target.closest('[data-qr-decode-drop]')) {
        return;
      }
      const files = event.dataTransfer?.files
        ? Array.from(event.dataTransfer.files)
        : [];
      enqueueFiles(files);
    };

    const onPaste = (event: ClipboardEvent): void => {
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const items = event.clipboardData?.items;
      if (!items) {
        return;
      }
      const files: File[] = [];
      for (const item of items) {
        if (item.kind !== 'file') {
          continue;
        }
        const file = item.getAsFile();
        if (file) {
          files.push(file);
        }
      }
      if (files.length > 0) {
        enqueueFiles(files);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
      window.removeEventListener('paste', onPaste);
    };
  }, [enqueueFiles]);

  useEffect(() => {
    const next = queue.find((item) => item.status === 'queued');
    if (!next || processingRef.current) {
      return;
    }
    processingRef.current = true;
    const targetId = next.id;
    setQueue((current) =>
      current.map((item) =>
        item.id === targetId ? { ...item, status: 'decoding' } : item,
      ),
    );

    void (async () => {
      try {
        const text = await decodeQrFile(next.file);
        setQueue((current) =>
          current.map((item) =>
            item.id === targetId
              ? {
                  ...item,
                  status: text ? 'done' : 'failed',
                  text,
                  error: text ? null : copy.notFound,
                }
              : item,
          ),
        );
      } catch {
        setQueue((current) =>
          current.map((item) =>
            item.id === targetId
              ? { ...item, status: 'failed', text: null, error: copy.unreadable }
              : item,
          ),
        );
      } finally {
        processingRef.current = false;
      }
    })();
  }, [queue]);

  const handleRemove = useCallback((id: string) => {
    setQueue((current) => {
      const target = current.find((item) => item.id === id);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return current.filter((item) => item.id !== id);
    });
  }, []);

  const handleClear = useCallback(() => {
    setQueue((current) => {
      for (const item of current) {
        if (item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
        }
      }
      return [];
    });
  }, []);

  const handleCopy = useCallback(async (id: string, text: string) => {
    if (!navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 1600);
    } catch {
      setCopiedId(null);
    }
  }, []);

  const decodedTexts = queue
    .map((item) => item.text)
    .filter((text): text is string => Boolean(text));

  return (
    <div className='space-y-4'>
      <div
        data-qr-decode-drop
        role='button'
        tabIndex={0}
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragEnter={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
        onDragOver={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
        onDrop={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setIsDragOver(false);
          enqueueFiles(Array.from(event.dataTransfer.files));
        }}
        className={`group cursor-pointer rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
          queue.length > 0 ? 'py-5' : 'py-10'
        } ${
          isDragOver
            ? 'border-violet-500 bg-violet-500/10 ring-2 ring-violet-500/30'
            : 'border-zinc-300 bg-zinc-50/70 hover:border-violet-400 dark:border-zinc-700 dark:bg-zinc-950/50 dark:hover:border-violet-400'
        }`}
      >
        <input
          ref={fileInputRef}
          type='file'
          multiple
          accept='image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif'
          className='sr-only'
          onChange={(event) => {
            enqueueFiles(Array.from(event.target.files ?? []));
            event.target.value = '';
          }}
        />
        <div className='mx-auto flex max-w-md flex-col items-center gap-2'>
          <div className='flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-100 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300'>
            <UploadCloud className='h-5 w-5' />
          </div>
          <p className='text-sm font-bold text-zinc-900 dark:text-zinc-100'>
            {isDragOver ? copy.dropActive : copy.dropTitle}
          </p>
          <p className='text-xs leading-relaxed text-zinc-500 dark:text-zinc-400'>
            {copy.dropHint}
          </p>
        </div>
      </div>

      {queue.length > 0 && (
        <div className='space-y-3'>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <h2 className='text-sm font-bold text-zinc-900 dark:text-zinc-100'>
              {copy.queueTitle} ({queue.length})
            </h2>
            <div className='flex flex-wrap gap-2'>
              {decodedTexts.length > 0 && (
                <button
                  type='button'
                  onClick={() => void handleCopy('all', decodedTexts.join('\n\n'))}
                  className='inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-cyan-600 bg-cyan-600 px-3 text-xs font-semibold text-white hover:bg-cyan-500 dark:border-cyan-500 dark:bg-cyan-500 dark:text-zinc-950 dark:hover:bg-cyan-400'
                >
                  {copiedId === 'all' ? (
                    <Check className='h-3.5 w-3.5' />
                  ) : (
                    <Copy className='h-3.5 w-3.5' />
                  )}
                  {copiedId === 'all' ? copy.copied : copy.copyAll}
                </button>
              )}
              <button
                type='button'
                onClick={handleClear}
                className='inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
              >
                <Trash2 className='h-3.5 w-3.5' />
                {copy.clear}
              </button>
            </div>
          </div>

          <div className='space-y-2'>
            {queue.map((item) => (
              <article
                key={item.id}
                className='space-y-2 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/50'
              >
                <div className='flex items-center justify-between gap-3'>
                  <div className='flex min-w-0 items-center gap-2.5'>
                    {item.previewUrl ? (
                      <img
                        src={item.previewUrl}
                        alt=''
                        className='h-10 w-10 shrink-0 rounded-lg border border-zinc-200 bg-white object-cover dark:border-zinc-700 dark:bg-zinc-900'
                      />
                    ) : (
                      <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900'>
                        <FileImage className='h-4 w-4' />
                      </div>
                    )}
                    <div className='min-w-0'>
                      <p className='truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100'>
                        {item.fileName}
                      </p>
                      <p className='font-mono text-[11px] text-zinc-500 dark:text-zinc-400'>
                        {formatByteSize(item.size)}
                      </p>
                    </div>
                  </div>
                  <div className='flex shrink-0 items-center gap-2'>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        item.status === 'done'
                          ? 'border-emerald-500/30 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : item.status === 'failed'
                            ? 'border-rose-500/30 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/50 dark:text-rose-300'
                            : 'border-cyan-500/30 bg-cyan-50 text-cyan-800 dark:border-cyan-500/30 dark:bg-cyan-950/50 dark:text-cyan-300'
                      }`}
                    >
                      {item.status === 'queued'
                        ? copy.statusQueued
                        : item.status === 'decoding'
                          ? copy.statusDecoding
                          : item.status === 'done'
                            ? copy.statusDone
                            : copy.statusFailed}
                    </span>
                    <button
                      type='button'
                      aria-label={copy.remove}
                      onClick={() => handleRemove(item.id)}
                      className='inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
                    >
                      <Trash2 className='h-3.5 w-3.5' />
                    </button>
                  </div>
                </div>

                {item.text && (
                  <div className='space-y-2'>
                    <pre className='max-h-40 overflow-auto rounded-xl border border-zinc-200 bg-white px-3 py-2 font-mono text-xs break-all whitespace-pre-wrap text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'>
                      {item.text}
                    </pre>
                    <button
                      type='button'
                      onClick={() => void handleCopy(item.id, item.text ?? '')}
                      className='inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                    >
                      {copiedId === item.id ? (
                        <Check className='h-3.5 w-3.5' />
                      ) : (
                        <Copy className='h-3.5 w-3.5' />
                      )}
                      {copiedId === item.id ? copy.copied : copy.copy}
                    </button>
                  </div>
                )}

                {item.error && (
                  <p className='text-[11px] text-rose-600 dark:text-rose-400'>{item.error}</p>
                )}
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const QrDecodeQueue = React.memo(QrDecodeQueueComponent);
