import { en } from "./en";

/** English defines the namespaces; Russian adds its mandatory plural categories. */
type WithPlurals<T, Russian extends boolean> = T extends { one: string; other: string }
  ? T & (Russian extends true ? { few: string; many: string } : { few?: string; many?: string })
  : T extends string ? string : { [K in keyof T]: WithPlurals<T[K], Russian> };
export type Dictionary = WithPlurals<typeof en, false>;
export type RussianDictionary = WithPlurals<typeof en, true>;

export { en };
