import React, { useState } from 'react';
import { ClipboardPaste, RotateCcw, Upload, X } from 'lucide-react';
import { compressImageFileToDataUrl } from '../utils/imageCompress';

interface ImageInputFieldProps {
  label?: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  previewUrl?: string;
  previewAspect?: 'square' | 'banner';
  maxDim?: number;
  quality?: number;
  maxLength?: number;
  resetLabel?: string;
  onReset?: () => void;
  onToast?: (msg: string) => void;
}

export const ImageInputField: React.FC<ImageInputFieldProps> = ({
  label,
  value,
  onChange,
  placeholder = 'Paste image, upload file, or enter URL...',
  previewUrl,
  previewAspect = 'square',
  maxDim = 900,
  quality = 0.8,
  maxLength = 320000,
  resetLabel,
  onReset,
  onToast
}) => {
  const [busy, setBusy] = useState(false);

  const processFile = async (file: File) => {
    setBusy(true);
    try {
      const steps: Array<[number, number]> = [
        [maxDim, quality],
        [Math.round(maxDim * 0.72), Math.max(0.55, quality - 0.12)],
        [Math.round(maxDim * 0.5), 0.5]
      ];
      let dataUrl = '';
      for (const [dim, q] of steps) {
        dataUrl = await compressImageFileToDataUrl(file, dim, q);
        if (dataUrl && dataUrl.length <= maxLength) break;
      }
      if (!dataUrl || dataUrl.length > maxLength + 35000) {
        onToast?.('Image too large; choose a smaller image.');
        return;
      }
      onChange(dataUrl);
      onToast?.('Image ready!');
    } catch {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          onChange(reader.result);
          onToast?.('Image loaded!');
        }
      };
      reader.readAsDataURL(file);
    } finally {
      setBusy(false);
    }
  };

  const handleInputPaste = async (e: React.ClipboardEvent<HTMLInputElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item && item.type && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          await processFile(file);
          return;
        }
      }
    }
  };

  const handlePasteButton = async () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.read === 'function') {
        const clipItems = await navigator.clipboard.read();
        for (const item of clipItems) {
          const imgType = item.types.find((t) => t.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            const file = new File([blob], `pasted_${Date.now()}.png`, { type: imgType });
            await processFile(file);
            return;
          }
        }
      }
      if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        const txt = (await navigator.clipboard.readText()).trim();
        if (txt) {
          onChange(txt);
          onToast?.('Pasted from clipboard!');
          return;
        }
      }
      onToast?.('Focus the input box and press Ctrl+V / Paste image directly.');
    } catch {
      onToast?.('Press Ctrl+V (or long-press Paste) inside the box to paste an image or link.');
    }
  };

  const resolvedPreview = value.trim() || previewUrl || '';

  return (
    <div className="space-y-2">
      {label && (
        <label className="text-[10px] font-bold text-zinc-400 uppercase block">{label}</label>
      )}
      {resolvedPreview && previewAspect === 'banner' && (
        <div className="h-28 rounded-xl overflow-hidden bg-[#111117] border border-white/[0.09]">
          <img
            src={resolvedPreview}
            alt="Preview"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {resolvedPreview && previewAspect === 'square' && (
          <div className="w-11 h-11 rounded-xl border border-white/[0.09] bg-[#0D0D12] flex items-center justify-center overflow-hidden flex-shrink-0">
            <img
              src={resolvedPreview}
              alt="Preview"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
        )}
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onPaste={handleInputPaste}
          placeholder={placeholder}
          className="flex-1 min-w-[160px] px-3 py-2 rounded-xl bg-[#111117] border border-white/[0.09] text-zinc-100 text-xs outline-none focus:border-cyan-500"
        />
        <label
          className={`px-2.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-black text-[11px] cursor-pointer flex items-center gap-1 whitespace-nowrap ${
            busy ? 'opacity-50 pointer-events-none' : ''
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{busy ? 'Loading...' : 'Upload'}</span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) await processFile(f);
            }}
          />
        </label>
        <button
          type="button"
          onClick={handlePasteButton}
          className="px-2.5 py-2 rounded-xl bg-[#16161F] hover:bg-white/[0.12] text-zinc-300 font-black text-[11px] flex items-center gap-1 whitespace-nowrap"
          title="Paste copied image or URL"
        >
          <ClipboardPaste className="w-3.5 h-3.5" />
          <span>Paste</span>
        </button>
        {value.trim() && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="p-2 rounded-xl bg-rose-500/12 hover:bg-rose-100 text-rose-400"
            title="Clear image"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
        {onReset && resetLabel && (
          <button
            type="button"
            onClick={onReset}
            className="px-2.5 py-2 rounded-xl bg-violet-500/12 border border-violet-500/28 text-violet-400 font-black text-[11px] hover:bg-violet-500/25 flex items-center gap-1 whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{resetLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
};
