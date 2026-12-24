// Locale primitives: which locales exist, their writing direction, and the
// plural-category rule each one uses. No UI or dictionary content lives here.

export const LOCALES = ["en", "he", "ru"] as const;
export type Locale = (typeof LOCALES)[number];

/**
 * Each locale's name written in that locale. A picker labelled "Hebrew" in English is
 * no use to someone who only reads Hebrew, so a language never names itself in another
 * language. Not in the dictionaries: these read the same whatever the current locale is.
 */
export const LOCALE_NAMES = {
  en: "English",
  he: "עברית",
  ru: "Русский",
} satisfies Record<Locale, string>;

export type Direction = "ltr" | "rtl";

export const LOCALE_DIRECTION = {
  en: "ltr",
  he: "rtl",
  ru: "ltr",
} satisfies Record<Locale, Direction>;

export function directionFor(locale: Locale): Direction {
  return LOCALE_DIRECTION[locale];
}

/** Russian uses the full CLDR cardinal categories (including decimal "other").
 * Keep the existing Hebrew dual and English rules unchanged. */
export type PluralCategory = "one" | "two" | "few" | "many" | "other";
const russianCardinals = new Intl.PluralRules("ru");

export function pluralCategory(locale: Locale, count: number): PluralCategory {
  const n = Math.abs(count);
  if (locale === "ru") {
    const category = russianCardinals.select(n);
    return category === "zero" ? "other" : category;
  }
  if (locale === "he" && n === 2) return "two";
  if (n === 1) return "one";
  return "other";
}

export type PluralForms = { one: string; other: string; two?: string; few?: string; many?: string };

export function pickPlural(locale: Locale, count: number, forms: PluralForms): string {
  return forms[pluralCategory(locale, count)] ?? forms.other;
}

/** Legacy dictionary-only callers can recognize Russian by its explicit few/many forms.
 * Other dictionaries retain the existing English/Hebrew behavior without a locale argument. */
export function pickPluralByCount(count: number, forms: PluralForms): string {
  if (forms.few !== undefined || forms.many !== undefined) return pickPlural("ru", count, forms);
  const n = Math.abs(count);
  if (n === 2 && forms.two !== undefined) return forms.two;
  if (n === 1) return forms.one;
  return forms.other;
}
