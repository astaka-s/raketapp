import id from "./dictionaries/id.json";
import en from "./dictionaries/en.json";
import type { Locale } from "./config";

export type Dictionary = typeof id;
export type Vars = Record<string, string | number>;
export type TFunction = (key: string, vars?: Vars) => string;

const dictionaries: Record<Locale, Dictionary> = { id, en };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

export function translate(dict: Dictionary, key: string, vars?: Vars): string {
  let node: unknown = dict;
  for (const part of key.split(".")) {
    if (node && typeof node === "object" && part in node) {
      node = (node as Record<string, unknown>)[part];
    } else {
      node = undefined;
      break;
    }
  }
  // A missing key shows as itself so it is caught in review instead of rendering blank.
  if (typeof node !== "string") return key;
  if (!vars) return node;
  return node.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}

export function makeT(locale: Locale): TFunction {
  const dict = getDictionary(locale);
  return (key, vars) => translate(dict, key, vars);
}
