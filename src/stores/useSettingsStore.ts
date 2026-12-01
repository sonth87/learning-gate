import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useStore as useDeviceStore } from '@sonth87/device-layout';
import { useWorkbenchStore } from '@/stores/useWorkbenchStore';
import {
  CurriculumOrganizationMode,
  IdeThemeId,
  ThemeMode,
  UserSettings,
} from '@/types/user.types';

export function resolveWorkbenchTheme(theme: ThemeMode): 'light' | 'dark' {
  if (theme === 'light' || theme === 'dark') return theme;
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

export const TEXT_SCALE_MIN = 0.85;
export const TEXT_SCALE_MAX = 1.35;
export const TEXT_SCALE_STEP = 0.05;
export const TEXT_SCALE_DEFAULT = 1;

export function clampTextScale(val: number): number {
  if (!Number.isFinite(val)) return TEXT_SCALE_DEFAULT;
  const clamped = Math.max(TEXT_SCALE_MIN, Math.min(TEXT_SCALE_MAX, val));
  return Math.round(clamped * 100) / 100;
}

function fontSizeFromScale(scale: number): 'sm' | 'base' | 'lg' {
  if (scale <= 0.93) return 'sm';
  if (scale >= 1.1) return 'lg';
  return 'base';
}

function scaleFromFontSize(size?: 'sm' | 'base' | 'lg'): number {
  if (size === 'sm') return 0.9;
  if (size === 'lg') return 1.15;
  return 1;
}

interface SettingsState extends UserSettings {
  textScale: number;
  setOrganizationMode: (mode: CurriculumOrganizationMode) => void;
  toggleJsTsComparison: () => void;
  setShowJsTsComparison: (val: boolean) => void;
  toggleAutoHighlight: () => void;
  setHighlightCategory: (
    cat: 'highlightKeywords' | 'highlightBuiltins' | 'highlightConcepts',
    val: boolean
  ) => void;
  setFontSize: (size: 'sm' | 'base' | 'lg') => void;
  setTextScale: (scale: number) => void;
  increaseTextScale: () => void;
  decreaseTextScale: () => void;
  resetTextScale: () => void;
  setTheme: (theme: ThemeMode) => void;
  setIdeTheme: (ideTheme: IdeThemeId) => void;
  replaceAllSettings: (settings: UserSettings) => void;
}

export const DEFAULT_SETTINGS: UserSettings & { textScale: number } = {
  theme: 'dark',
  ideTheme: 'nord',
  organizationMode: 'by-stage',
  showJsTsComparison: true,
  enableAutoHighlight: true,
  highlightKeywords: true,
  highlightBuiltins: true,
  highlightConcepts: true,
  fontSize: 'base',
  textScale: TEXT_SCALE_DEFAULT,
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,

      setOrganizationMode: (mode) => set({ organizationMode: mode }),
      toggleJsTsComparison: () =>
        set((s) => ({ showJsTsComparison: !s.showJsTsComparison })),
      setShowJsTsComparison: (val) => set({ showJsTsComparison: val }),
      toggleAutoHighlight: () =>
        set((s) => ({ enableAutoHighlight: !s.enableAutoHighlight })),
      setHighlightCategory: (cat, val) => set({ [cat]: val }),
      setFontSize: (fontSize) =>
        set({ fontSize, textScale: scaleFromFontSize(fontSize) }),
      setTextScale: (scale) => {
        const next = clampTextScale(scale);
        set({ textScale: next, fontSize: fontSizeFromScale(next) });
      },
      increaseTextScale: () =>
        set((s) => {
          const next = clampTextScale((s.textScale ?? TEXT_SCALE_DEFAULT) + TEXT_SCALE_STEP);
          return { textScale: next, fontSize: fontSizeFromScale(next) };
        }),
      decreaseTextScale: () =>
        set((s) => {
          const next = clampTextScale((s.textScale ?? TEXT_SCALE_DEFAULT) - TEXT_SCALE_STEP);
          return { textScale: next, fontSize: fontSizeFromScale(next) };
        }),
      resetTextScale: () =>
        set({ textScale: TEXT_SCALE_DEFAULT, fontSize: 'base' }),
      setTheme: (theme) => {
        set({ theme });
        const resolved = resolveWorkbenchTheme(theme);
        if (useWorkbenchStore.getState().workbenchTheme !== resolved) {
          useWorkbenchStore.getState().setWorkbenchTheme(resolved);
        }
        const mapped = theme === 'system' ? 'auto' : theme;
        if (useDeviceStore.getState().colorScheme !== mapped) {
          useDeviceStore.getState().setColorScheme(mapped);
        }
      },
      setIdeTheme: (ideTheme) => set({ ideTheme }),
      replaceAllSettings: (settings) => {
        const nextScale =
          typeof settings.textScale === 'number'
            ? clampTextScale(settings.textScale)
            : scaleFromFontSize(settings.fontSize);
        set({
          ...settings,
          textScale: nextScale,
          fontSize: fontSizeFromScale(nextScale),
        });
      },
    }),
    {
      name: 'pylearn_settings_v1',
    }
  )
);
