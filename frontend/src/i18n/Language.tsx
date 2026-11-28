import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { en, hi, type StringKey } from './strings';

export type Lang = 'hi' | 'en';

const STORAGE_KEY = 'kisan.lang';
const DICTS: Record<Lang, Record<StringKey, string>> = { hi, en };

function detectInitial(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'hi' || saved === 'en') return saved;
  } catch {
    /* localStorage unavailable */
  }
  // Default Hindi-first (app is Hindi-primary); honor browser English preference.
  if (typeof navigator !== 'undefined') {
    const nav = (navigator.languages?.[0] ?? navigator.language ?? '').toLowerCase();
    if (nav.startsWith('en')) return 'en';
  }
  return 'hi';
}

interface LangContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  toggle: () => void;
  t: (key: StringKey, params?: Record<string, string | number>) => string;
}

const LangContext = createContext<LangContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(detectInitial);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* ignore */
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const setLang = useCallback((l: Lang) => setLangState(l), []);
  const toggle = useCallback(() => setLangState((l) => (l === 'hi' ? 'en' : 'hi')), []);

  const t = useCallback<LangContextValue['t']>(
    (key, params) => {
      let s = DICTS[lang][key] ?? DICTS.hi[key] ?? key;
      if (params) {
        for (const [k, v] of Object.entries(params)) s = s.replaceAll(`{${k}}`, String(v));
      }
      return s;
    },
    [lang],
  );

  const value = useMemo<LangContextValue>(() => ({ lang, setLang, toggle, t }), [lang, setLang, toggle, t]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang(): LangContextValue {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useLang must be used inside <LanguageProvider>');
  return ctx;
}

export function useT(): LangContextValue['t'] {
  return useLang().t;
}

/** Convenience: pick backend bilingual value for current language (honest fallback). */
export function bilingual(lang: Lang, hiText: string | null | undefined, enText: string | null | undefined): string {
  const h = (hiText ?? '').trim();
  const e = (enText ?? '').trim();
  if (lang === 'en') return e || h; // don't invent English; fall back to real Hindi source
  return h || e;
}
