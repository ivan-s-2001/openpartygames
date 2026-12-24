import type { Locale } from "./locale";
import { en } from "./en";
import { he } from "./he";
import { ru } from "./ru";
import type { Dictionary } from "./dictionary";

export const DICTIONARIES = { en, he, ru } satisfies Record<Locale, Dictionary>;

export function dictionaryFor(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}
