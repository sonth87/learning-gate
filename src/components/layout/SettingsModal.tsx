import React, { useRef, useState } from 'react';
import {
  X,
  Download,
  Upload,
  CheckCircle2,
  Sliders,
  Sparkles,
  Database,
  Sun,
  Moon,
  Monitor,
  ArrowRightLeft,
  Cloud,
  RefreshCw,
  LogOut,
  LogIn,
  AlertCircle,
} from 'lucide-react';
import { useNavigationStore } from '@/stores/useNavigationStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useUserDataStore } from '@/stores/useUserDataStore';
import { useCloudSyncStore } from '@/stores/useCloudSyncStore';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import { useWpProgress } from '@/features/workpath/store';
import { useKubeProgress, useCicdProgress, useRedisProgress } from '@/features/devops-course/store';
import { usePmpProgress } from '@/features/pmp-course/store';
import { useSdProgress } from '@/features/sysdesign-course/store';
import { backupService } from '@/db/backupService';
import { FullBackupPayload } from '@/types/user.types';
import { TextSizeSettingsRow } from '@/components/common/TextSizeControl';
import { cn } from '@/utils/cn';

export const SettingsModal: React.FC = () => {
  const { isSettingsOpen, setSettingsOpen } = useNavigationStore();
  const settings = useSettingsStore();
  const lang = useWorkbenchStore((s) => s.language);
  const hydrateAll = useUserDataStore((s) => s.hydrateAll);
  const wpState = useWpProgress((s) => s.state);
  const wpMeta = useWpProgress((s) => s.syncMeta);
  const kubeState = useKubeProgress((s) => s.state);
  const kubeMeta = useKubeProgress((s) => s.syncMeta);
  const cicdState = useCicdProgress((s) => s.state);
  const cicdMeta = useCicdProgress((s) => s.syncMeta);
  const redisState = useRedisProgress((s) => s.state);
  const redisMeta = useRedisProgress((s) => s.syncMeta);
  const pmpState = usePmpProgress((s) => s.state);
  const pmpMeta = usePmpProgress((s) => s.syncMeta);
  const sdState = useSdProgress((s) => s.state);
  const sdMeta = useSdProgress((s) => s.syncMeta);

  const cloudConfigured = useCloudSyncStore((s) => s.configured);
  const cloudAuthReady = useCloudSyncStore((s) => s.authReady);
  const cloudSigningIn = useCloudSyncStore((s) => s.signingIn);
  const cloudUser = useCloudSyncStore((s) => s.user);
  const cloudSyncStatus = useCloudSyncStore((s) => s.syncStatus);
  const lastCloudSyncAt = useCloudSyncStore((s) => s.lastCloudSyncAt);
  const cloudError = useCloudSyncStore((s) => s.lastError);
  const signInWithGoogle = useCloudSyncStore((s) => s.signInWithGoogle);
  const signOut = useCloudSyncStore((s) => s.signOut);
  const syncNow = useCloudSyncStore((s) => s.syncNow);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!isSettingsOpen) return null;

  const handleExportJson = async () => {
    const payload = await backupService.exportBackup({
      theme: settings.theme,
      organizationMode: settings.organizationMode,
      showJsTsComparison: settings.showJsTsComparison,
      enableAutoHighlight: settings.enableAutoHighlight,
      highlightKeywords: settings.highlightKeywords,
      highlightBuiltins: settings.highlightBuiltins,
      highlightConcepts: settings.highlightConcepts,
      fontSize: settings.fontSize,
      textScale: settings.textScale,
    });

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pymastery-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage(
      lang === 'en'
        ? 'Exported all IndexedDB data & Settings to JSON!'
        : 'Đã xuất toàn bộ dữ liệu IndexedDB & Settings ra file JSON!'
    );
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as FullBackupPayload;
      await backupService.importBackup(parsed);
      if (parsed.settings) {
        settings.replaceAllSettings(parsed.settings);
      }
      await Promise.all([
        hydrateAll(),
        parsed.workpath ? useWpProgress.getState().replaceAll(parsed.workpath) : Promise.resolve(),
        useKubeProgress.getState().hydrate(true),
        useCicdProgress.getState().hydrate(true),
        useRedisProgress.getState().hydrate(true),
        usePmpProgress.getState().hydrate(true),
        useSdProgress.getState().hydrate(true),
      ]);
      setStatusMessage(
        lang === 'en'
          ? 'Successfully restored all progress, notes, SRS Flashcards & Settings!'
          : 'Khôi phục thành công toàn bộ tiến độ, ghi chú, SRS Flashcard & Cài đặt!'
      );
    } catch {
      setStatusMessage(lang === 'en' ? 'Error: Invalid JSON file.' : 'Lỗi: File JSON không hợp lệ.');
    }
  };

  return (
    <div
      onClick={() => setSettingsOpen(false)}
      className="absolute inset-0 z-[100] flex flex-col bg-slate-950 lg:items-center lg:justify-center lg:bg-black/75 lg:p-4 lg:backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full h-full lg:h-auto lg:max-h-[90%] lg:max-w-xl rounded-none lg:rounded-2xl border-0 lg:border border-slate-700 bg-slate-900 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header - Fixed top with close */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5 sm:px-6 sm:py-4 shrink-0 bg-slate-900/95">
          <div className="flex items-center gap-2.5 min-w-0">
            <Sliders className="h-5 w-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-white truncate">
                {lang === 'en' ? 'System Settings & Data' : 'Cài đặt Hệ thống & Dữ liệu'}
              </h3>
              <p className="text-[11px] text-slate-400 hidden sm:block truncate">
                {lang === 'en'
                  ? 'Customize display, theme & LocalStorage + IndexedDB sync'
                  : 'Tùy chỉnh hiển thị, giao diện & đồng bộ LocalStorage + IndexedDB'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            aria-label={lang === 'en' ? 'Close settings' : 'Đóng cài đặt'}
            className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-xs font-extrabold text-rose-200 hover:bg-rose-500/25 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4 text-rose-400 shrink-0" />
            <span>{lang === 'en' ? 'Close' : 'Đóng'}</span>
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 sm:space-y-6">
          {/* Section 0: Google Account & Cloud Sync */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Cloud className="h-3.5 w-3.5 text-sky-400" />
              <span>
                {lang === 'en'
                  ? 'Google Account & Learning Gate Sync'
                  : 'Tài khoản Google & Đồng bộ toàn Learning Gate'}
              </span>
            </h4>

            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 sm:p-4 space-y-3">
              {!cloudConfigured ? (
                <div className="flex items-start gap-2.5 text-xs text-amber-300/90">
                  <AlertCircle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold text-amber-200">
                      {lang === 'en'
                        ? 'Firebase is not configured for Google sync'
                        : 'Chưa cấu hình Firebase cho đồng bộ Google'}
                    </p>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {lang === 'en' ? (
                        <>
                          Progress is still safely saved in LocalStorage &amp; IndexedDB. To enable
                          Google sign-in, add{' '}
                          <code className="text-slate-200 font-mono">VITE_FIREBASE_*</code> variables to{' '}
                          <code className="text-slate-200 font-mono">.env.local</code> (or Vercel
                          Environment Variables).
                        </>
                      ) : (
                        <>
                          Tiến độ vẫn đang được lưu an toàn tại LocalStorage &amp; IndexedDB. Để bật
                          đăng nhập Google, hãy điền các biến{' '}
                          <code className="text-slate-200 font-mono">VITE_FIREBASE_*</code> vào{' '}
                          <code className="text-slate-200 font-mono">.env.local</code> (hoặc Vercel
                          Environment Variables).
                        </>
                      )}
                    </p>
                  </div>
                </div>
              ) : cloudUser ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-3 min-w-0">
                      {cloudUser.photoURL ? (
                        <img
                          src={cloudUser.photoURL}
                          alt={cloudUser.displayName || 'Google'}
                          className="h-9 w-9 rounded-full object-cover ring-2 ring-emerald-500/40 shrink-0"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="h-9 w-9 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-xs font-bold text-emerald-300 shrink-0">
                          {(cloudUser.displayName || cloudUser.email || 'G')[0]?.toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">
                          {cloudUser.displayName || (lang === 'en' ? 'Google Account' : 'Tài khoản Google')}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {cloudUser.email || cloudUser.uid}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void syncNow(false)}
                        disabled={cloudSyncStatus === 'syncing'}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <RefreshCw
                          className={cn(
                            'h-3.5 w-3.5',
                            cloudSyncStatus === 'syncing' && 'animate-spin'
                          )}
                        />
                        <span>
                          {cloudSyncStatus === 'syncing'
                            ? lang === 'en'
                              ? 'Syncing...'
                              : 'Đang đồng bộ...'
                            : lang === 'en'
                              ? 'Sync now'
                              : 'Đồng bộ ngay'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void signOut()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-rose-500/40 hover:text-rose-200 transition-colors cursor-pointer"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>{lang === 'en' ? 'Sign out' : 'Đăng xuất'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 border-t border-slate-800/80 pt-2.5">
                    <span>
                      {cloudSyncStatus === 'syncing'
                        ? lang === 'en'
                          ? 'Merging & syncing all apps (Python, K8s, CI/CD, Redis, PMP, System Design)...'
                          : 'Đang hợp nhất & đồng bộ tất cả app (Python, K8s, CI/CD, Redis, PMP, System Design)...'
                        : cloudSyncStatus === 'error'
                          ? lang === 'en'
                            ? `Sync error: ${cloudError || 'Unknown'}`
                            : `Lỗi đồng bộ: ${cloudError || 'Không xác định'}`
                          : lang === 'en'
                            ? 'Auto-saving locally + syncing Google Cloud for all of Learning Gate.'
                            : 'Tự động lưu Local + đồng bộ Google Cloud cho toàn bộ Learning Gate.'}
                    </span>
                    {lastCloudSyncAt && (
                      <span className="font-mono text-[10px] text-emerald-300 shrink-0">
                        {new Date(lastCloudSyncAt).toLocaleTimeString(lang === 'en' ? 'en-US' : 'vi-VN')}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-white">
                      {lang === 'en'
                        ? 'Sign in with Google to learn seamlessly across devices'
                        : 'Đăng nhập Google để học liền mạch mọi thiết bị'}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                      {lang === 'en'
                        ? 'Sign in once for all of Learning Gate (Python, K8s, CI/CD, Redis, PMP, System Design). LocalStorage + IndexedDB offline saving remains active.'
                        : 'Đăng nhập một lần cho toàn bộ Learning Gate (Python, K8s, CI/CD, Redis, PMP, System Design). Vẫn giữ nguyên lưu LocalStorage + IndexedDB khi ngoại tuyến.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    disabled={!cloudAuthReady || cloudSigningIn}
                    className="inline-flex items-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/20 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-500/30 disabled:opacity-50 transition-colors shrink-0 cursor-pointer"
                  >
                    <LogIn className="h-3.5 w-3.5 text-sky-300" />
                    <span>
                      {cloudSigningIn
                        ? lang === 'en'
                          ? 'Opening Google...'
                          : 'Đang mở Google...'
                        : lang === 'en'
                          ? 'Sign in with Google'
                          : 'Đăng nhập Google'}
                    </span>
                  </button>
                </div>
              )}

              {cloudError && !cloudUser && (
                <p className="text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-2.5 py-1.5">
                  {cloudError}
                </p>
              )}
            </div>
          </div>

          {/* Section 1: Display & Mode */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {lang === 'en'
                ? '1. Theme, Learning Path Mode & Language Comparison'
                : '1. Giao diện (Theme), Chế độ Lộ trình & Đối chiếu Ngôn ngữ'}
            </h4>

            {/* Theme Switcher Row - Identical to Header */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 sm:p-3.5">
              <div>
                <p className="text-xs font-semibold text-white">
                  {lang === 'en' ? 'Theme Mode' : 'Chế độ Giao diện (Theme Mode)'}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {lang === 'en'
                    ? 'Light, Dark, or follow system preference (Auto).'
                    : 'Sáng (Light), Tối (Dark) hoặc Tự động theo hệ thống (Auto).'}
                </p>
              </div>

              {/* Theme Switcher: Exact Same as Header */}
              <div
                role="group"
                aria-label={lang === 'en' ? 'Theme mode Light / Dark / Auto' : 'Chế độ giao diện Sáng / Tối / Tự động'}
                className="flex items-center rounded-lg border border-slate-800 bg-slate-900 p-0.5 shrink-0"
              >
                <button
                  type="button"
                  onClick={() => settings.setTheme('light')}
                  aria-label={lang === 'en' ? 'Light Theme' : 'Giao diện Sáng (Light)'}
                  aria-pressed={settings.theme === 'light'}
                  title={lang === 'en' ? 'Light Theme' : 'Giao diện Sáng (Light)'}
                  className={cn(
                    'inline-flex h-8 w-8 sm:h-7 sm:w-7 items-center justify-center rounded-md transition-colors',
                    settings.theme === 'light'
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40 shadow-xs'
                      : 'text-slate-400 hover:text-slate-200'
                  )}
                >
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => settings.setTheme('dark')}
                  aria-label={lang === 'en' ? 'Dark Theme' : 'Giao diện Tối (Dark)'}
                  aria-pressed={settings.theme === 'dark'}
                  title={lang === 'en' ? 'Dark Theme' : 'Giao diện Tối (Dark)'}
                  className={cn(
                    'inline-flex h-8 w-8 sm:h-7 sm:w-7 items-center justify-center rounded-md transition-colors',
                    settings.theme === 'dark'
                      ? 'bg-sky-500/20 text-sky-400 border border-sky-500/40 shadow-xs'
                      : 'text-slate-400 hover:text-slate-200'
                  )}
                >
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => settings.setTheme('system')}
                  aria-label={lang === 'en' ? 'Follow System (Auto)' : 'Tự động theo hệ thống (Auto)'}
                  aria-pressed={settings.theme === 'system'}
                  title={lang === 'en' ? 'Follow System (Auto)' : 'Tự động theo hệ thống (Auto)'}
                  className={cn(
                    'inline-flex h-8 w-8 sm:h-7 sm:w-7 items-center justify-center rounded-md transition-colors',
                    settings.theme === 'system'
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-xs'
                      : 'text-slate-400 hover:text-slate-200'
                  )}
                >
                  <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Global Text Size Row (Applies to all 6 learning apps + code editors) */}
            <TextSizeSettingsRow lang={lang} />

            {/* JS/TS Comparison Mode Row - Identical to Header */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 sm:p-3.5">
              <div>
                <p className="text-xs font-semibold text-white">
                  {lang === 'en'
                    ? 'Show JS / TypeScript ↔ Python Comparison'
                    : 'Hiển thị phần Đối chiếu JS / TypeScript ↔ Python'}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {lang === 'en'
                    ? 'Toggle mental-model comparison cards and JS/TS syntax conversion tables.'
                    : 'Bật/tắt thẻ so sánh tư duy và bảng quy đổi cú pháp từ JS/TS.'}
                </p>
              </div>

              {/* JS/TS Toggle: Exact Same as Header */}
              <button
                type="button"
                onClick={() =>
                  settings.setShowJsTsComparison(!settings.showJsTsComparison)
                }
                aria-pressed={settings.showJsTsComparison}
                title={
                  lang === 'en'
                    ? 'Toggle syntax & mental-model comparison with JavaScript/TypeScript'
                    : 'Bật/Tắt chế độ đối chiếu cú pháp & tư duy với JavaScript/TypeScript'
                }
                className={cn(
                  'inline-flex h-9 sm:h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors shrink-0',
                  settings.showJsTsComparison
                    ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300 shadow-xs'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                )}
              >
                <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="font-mono text-[11px]">JS/TS</span>
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    settings.showJsTsComparison ? 'bg-cyan-400' : 'bg-slate-600'
                  )}
                />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 sm:p-3.5">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">
                  {lang === 'en' ? 'Roadmap Organization' : 'Cách tổ chức thanh lộ trình'}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {lang === 'en'
                    ? 'Switch between 7 Stages or 5 Mastery Levels.'
                    : 'Chuyển đổi linh hoạt giữa 7 Giai đoạn hoặc 5 Cấp độ.'}
                </p>
              </div>
              <select
                value={settings.organizationMode}
                onChange={(e) =>
                  settings.setOrganizationMode(
                    e.target.value as 'by-stage' | 'by-level'
                  )
                }
                className="w-full sm:w-auto max-w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
              >
                <option value="by-stage">
                  {lang === 'en' ? 'By 7 Stages (Stage 1 → 7)' : 'Theo 7 Giai đoạn (Stage 1 → 7)'}
                </option>
                <option value="by-level">
                  {lang === 'en'
                    ? 'By 5 Levels (Fundamental → Master)'
                    : 'Theo 5 Cấp độ (Fundamental → Master)'}
                </option>
              </select>
            </div>
          </div>

        {/* Section 2: Highlighting & Hover Preview */}
        <div className="space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            <span>
              {lang === 'en'
                ? '2. Term Highlighting & Hover Preview'
                : '2. Hệ thống Highlight & Hover Preview Thuật ngữ'}
            </span>
          </div>

          <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 cursor-pointer">
            <span className="min-w-0 text-xs font-semibold text-white">
              {lang === 'en'
                ? 'Auto-Highlight & Hover Preview'
                : 'Tự động Highlight & Xem nhanh khi di chuột (Hover Preview)'}
            </span>
            <input
              type="checkbox"
              checked={settings.enableAutoHighlight}
              onChange={() => settings.toggleAutoHighlight()}
              className="h-4 w-4 shrink-0 accent-amber-500"
            />
          </label>

          {settings.enableAutoHighlight && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <label className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 p-2.5 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.highlightKeywords}
                  onChange={(e) =>
                    settings.setHighlightCategory(
                      'highlightKeywords',
                      e.target.checked
                    )
                  }
                  className="accent-fuchsia-500"
                />
                <span>{lang === 'en' ? 'Keywords (def, yield...)' : 'Từ khóa (def, yield...)'}</span>
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 p-2.5 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.highlightBuiltins}
                  onChange={(e) =>
                    settings.setHighlightCategory(
                      'highlightBuiltins',
                      e.target.checked
                    )
                  }
                  className="accent-cyan-500"
                />
                <span>{lang === 'en' ? 'Built-ins & Dunder' : 'Hàm & Dunder'}</span>
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 p-2.5 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.highlightConcepts}
                  onChange={(e) =>
                    settings.setHighlightCategory(
                      'highlightConcepts',
                      e.target.checked
                    )
                  }
                  className="accent-indigo-500"
                />
                <span>{lang === 'en' ? 'Concepts & Tools' : 'Thuật ngữ & Công cụ'}</span>
              </label>
            </div>
          )}
        </div>

        {/* Section 3: JSON Export / Import */}
        <div className="space-y-3 border-t border-slate-800 pt-4">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
            <Database className="h-3.5 w-3.5 text-emerald-400" />
            <span>
              {lang === 'en'
                ? '3. Dual Storage Status (LocalStorage + IndexedDB) & JSON Backup'
                : '3. Trạng thái Lưu trữ Kép (LocalStorage + IndexedDB) & Sao lưu JSON'}
            </span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            {lang === 'en' ? (
              <>
                All learning progress is <b>instantly synced to LocalStorage</b> and{' '}
                <b>mirrored to IndexedDB</b> on the current origin (
                <code className="rounded bg-slate-800 px-1 py-0.5 font-mono text-[11px] text-emerald-300">
                  {typeof window !== 'undefined' ? window.location.origin : 'localhost'}
                </code>
                ). If you switch browsers or ports (e.g. <code>:5173</code> to{' '}
                <code>:5174</code>), use Export/Import JSON below to carry your progress over.
              </>
            ) : (
              <>
                Mọi thao tác học tập được <b>ghi đồng bộ tức thì vào LocalStorage</b> và <b>đồng bộ song song vào IndexedDB</b> trên địa chỉ hiện tại (
                <code className="rounded bg-slate-800 px-1 py-0.5 font-mono text-[11px] text-emerald-300">
                  {typeof window !== 'undefined' ? window.location.origin : 'localhost'}
                </code>
                ). Nếu bạn đổi trình duyệt hoặc đổi cổng chạy (ví dụ <code>:5173</code> sang <code>:5174</code>), hãy dùng nút Export/Import JSON bên dưới để mang tiến trình theo.
              </>
            )}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[
              { label: 'Python Mastery', st: wpState, meta: wpMeta },
              { label: 'Docker & K8s', st: kubeState, meta: kubeMeta },
              { label: 'CI/CD Architecture', st: cicdState, meta: cicdMeta },
              { label: 'Redis Mastery', st: redisState, meta: redisMeta },
              { label: 'PMP Mastery', st: pmpState, meta: pmpMeta },
              { label: 'System Design Mastery', st: sdState, meta: sdMeta },
            ].map((item) => {
              const passedEx = Object.values(item.st.exercises ?? {}).filter((e) => e.status === 'passed').length;
              const skippedCount =
                Object.keys(item.st.skippedModules ?? {}).length +
                Object.values(item.st.exercises ?? {}).filter((e) => e.status === 'skipped').length;
              return (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-1 font-semibold text-white">
                    <span className="truncate">{item.label}</span>
                    <span
                      className={cn(
                        'h-2 w-2 shrink-0 rounded-full',
                        item.meta.localOk && item.meta.idbOk
                          ? 'bg-emerald-400'
                          : item.meta.localOk
                            ? 'bg-amber-400'
                            : 'bg-slate-600'
                      )}
                      title={
                        item.meta.localOk && item.meta.idbOk
                          ? lang === 'en'
                            ? 'Saved to both LocalStorage + IndexedDB'
                            : 'Đã lưu cả LocalStorage + IndexedDB'
                          : lang === 'en'
                            ? 'Saved to LocalStorage'
                            : 'Đã lưu LocalStorage'
                      }
                    />
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-400">
                    {item.st.xp} XP · {Object.keys(item.st.lessons ?? {}).length}{' '}
                    {lang === 'en' ? 'lessons' : 'bài'} · {passedEx}{' '}
                    {lang === 'en' ? 'passed' : 'đạt'}
                    {skippedCount > 0
                      ? ` · ${skippedCount} ${lang === 'en' ? 'skipped' : 'bỏ qua'}`
                      : ''}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleExportJson}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition-colors"
            >
              <Download className="h-4 w-4" />
              <span>{lang === 'en' ? 'Export to JSON file' : 'Export ra file JSON'}</span>
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
            >
              <Upload className="h-4 w-4" />
              <span>{lang === 'en' ? 'Import from JSON file' : 'Import từ file JSON'}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportJson}
              className="hidden"
            />
          </div>

          {statusMessage && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}
        </div>
      </div>

      {/* Mobile & Tablet (< lg) Sticky Bottom Close Bar */}
      <div className="flex lg:hidden items-center justify-end border-t border-slate-800 bg-slate-900/95 px-4 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shrink-0">
        <button
          type="button"
          onClick={() => setSettingsOpen(false)}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 transition-all shadow-md cursor-pointer"
        >
          <X className="h-4 w-4 shrink-0" />
          <span>{lang === 'en' ? 'Close Settings & Return' : 'Đóng Cài đặt & Quay lại'}</span>
        </button>
      </div>
    </div>
  </div>
);
};
