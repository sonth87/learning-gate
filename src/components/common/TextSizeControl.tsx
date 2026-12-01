import React from 'react';
import { Type } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import {
  TEXT_SCALE_DEFAULT,
  TEXT_SCALE_MAX,
  TEXT_SCALE_MIN,
  TEXT_SCALE_STEP,
  useSettingsStore,
} from '@/stores/useSettingsStore';
import { cn } from '@/utils/cn';

const PRESETS: { scale: number; labelVi: string; labelEn: string }[] = [
  { scale: 0.9, labelVi: 'Nhỏ', labelEn: 'Small' },
  { scale: 1, labelVi: 'Chuẩn', labelEn: 'Default' },
  { scale: 1.15, labelVi: 'Lớn', labelEn: 'Large' },
  { scale: 1.3, labelVi: 'Rất lớn', labelEn: 'XL' },
];

/**
 * Global Text Size settings row inside SettingsModal with live preview.
 */
export const TextSizeSettingsRow: React.FC<{ lang: 'vi' | 'en' }> = ({ lang }) => {
  const { textScale, setTextScale, increaseTextScale, decreaseTextScale, resetTextScale } =
    useSettingsStore(
      useShallow((s) => ({
        textScale: s.textScale ?? TEXT_SCALE_DEFAULT,
        setTextScale: s.setTextScale,
        increaseTextScale: s.increaseTextScale,
        decreaseTextScale: s.decreaseTextScale,
        resetTextScale: s.resetTextScale,
      }))
    );

  const pct = Math.round(textScale * 100);

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 sm:p-3.5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-white flex items-center gap-1.5">
            <Type className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            <span>
              {lang === 'en'
                ? 'Global Text Size (All Apps)'
                : 'Cỡ chữ toàn hệ thống (Tất cả các App)'}
            </span>
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {lang === 'en'
              ? 'Scale reading text, labels & code editors from 85% to 135% across every app.'
              : 'Tăng/giảm cỡ chữ bài học, nhãn giao diện và trình gõ code (85% – 135%) cho toàn bộ các app.'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={decreaseTextScale}
            disabled={textScale <= TEXT_SCALE_MIN + 0.001}
            aria-label={lang === 'en' ? 'Decrease text size' : 'Giảm cỡ chữ'}
            className="inline-flex h-8 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 font-mono text-xs font-bold text-slate-200 hover:border-slate-500 hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
          >
            A−
          </button>

          <button
            type="button"
            onClick={resetTextScale}
            title={lang === 'en' ? 'Reset to 100%' : 'Nhấn để đặt lại 100%'}
            className="inline-flex h-8 min-w-[54px] items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2 font-mono text-xs font-extrabold tabular-nums text-emerald-300 hover:bg-emerald-500/25 transition-colors cursor-pointer"
          >
            {pct}%
          </button>

          <button
            type="button"
            onClick={increaseTextScale}
            disabled={textScale >= TEXT_SCALE_MAX - 0.001}
            aria-label={lang === 'en' ? 'Increase text size' : 'Tăng cỡ chữ'}
            className="inline-flex h-8 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 font-mono text-xs font-bold text-slate-200 hover:border-slate-500 hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
          >
            A+
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <span className="font-mono text-[10px] text-slate-500 shrink-0">85%</span>
        <input
          type="range"
          min={TEXT_SCALE_MIN}
          max={TEXT_SCALE_MAX}
          step={TEXT_SCALE_STEP}
          value={textScale}
          onChange={(e) => setTextScale(Number(e.target.value))}
          aria-label={lang === 'en' ? 'Global text scale' : 'Thanh điều chỉnh cỡ chữ'}
          className="flex-1 cursor-pointer accent-emerald-400"
        />
        <span className="font-mono text-[10px] text-slate-500 shrink-0">135%</span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((p) => {
            const active = Math.abs(textScale - p.scale) < 0.01;
            return (
              <button
                key={p.scale}
                type="button"
                onClick={() => setTextScale(p.scale)}
                className={cn(
                  'rounded-lg border px-2 py-1 font-mono text-[11px] font-semibold transition-colors cursor-pointer',
                  active
                    ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                )}
              >
                {lang === 'en' ? p.labelEn : p.labelVi} ({Math.round(p.scale * 100)}%)
              </button>
            );
          })}
        </div>

        <span
          className="text-slate-300 leading-snug"
          style={{ fontSize: `${Math.round(13 * textScale * 10) / 10}px` }}
        >
          {lang === 'en' ? 'Sample text · ' : 'Chữ mẫu · '}
          <code className="rounded bg-slate-800 px-1 py-0.5 font-mono text-emerald-300">
            def scale():
          </code>
        </span>
      </div>
    </div>
  );
};
