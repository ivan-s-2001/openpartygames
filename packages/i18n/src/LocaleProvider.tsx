import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { directionFor, LOCALES, type Direction, type Locale } from "./locale";
import { DICTIONARIES } from "./dictionaries";
import type { Dictionary } from "./dictionary";

export interface LocaleValue {
  locale: Locale;
  dir: Direction;
  t: Dictionary;
  setLocale: (locale: Locale) => void;
}

const LocaleContext = createContext<LocaleValue | null>(null);

const STORAGE_KEY = "opg:locale";

function isLocale(value: string | null): value is Locale {
  return value !== null && LOCALES.some((locale) => locale === value);
}

/** URL selection takes priority, then a saved choice, then the application's default. */
export function initialLocale(defaultLocale: Locale = "en"): Locale {
  if (!("window" in globalThis)) return defaultLocale;
  const fromQuery = new URLSearchParams(window.location.search).get("lang");
  if (isLocale(fromQuery)) return fromQuery;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isLocale(stored)) return stored;
  } catch {
    // Storage can throw in private browsing; fall through.
  }
  return defaultLocale;
}

interface LocaleProviderProps {
  children: ReactNode;
  defaultLocale?: Locale;
  /**
   * The copy for each locale. The app always uses the shipped dictionaries; a test can hand in
   * its own, such as one that records which strings the screens under it read.
   */
  dictionaries?: Readonly<Record<Locale, Dictionary>>;
}

export function LocaleProvider({ children, dictionaries = DICTIONARIES, defaultLocale = "en" }: LocaleProviderProps) {
  const [locale, setLocaleState] = useState<Locale>(() => initialLocale(defaultLocale));
  const dir = directionFor(locale);
  const t = dictionaries[locale];

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    // A Hebrew screen reader announces the tab title first; it should not be English.
    document.title = t.common.documentTitle;
  }, [locale, dir, t]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore: the in-memory locale still updates.
    }
  }, []);

  const value = useMemo<LocaleValue>(
    () => ({ locale, dir, t, setLocale }),
    [locale, dir, t, setLocale],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleValue {
  const value = useContext(LocaleContext);
  if (value === null) {
    throw new Error("useLocale must be used within a LocaleProvider");
  }
  return value;
}
