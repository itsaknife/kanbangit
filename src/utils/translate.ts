import { messages } from "../lang/index";

export type TranslationValues = Record<string, string | number | null | undefined>;

function interpolate(text: string, values: TranslationValues) {
  return text.replace(/\{(\w+)\}/g, (token, key: string) =>
    Object.hasOwn(values, key) ? String(values[key] ?? "") : token,
  );
}

const catalogs: Record<"vi" | "en", Record<string, Record<string, string>>> = messages;
function message(language: "vi" | "en", module: string, key: string): string | undefined {
  if (!Object.hasOwn(catalogs[language], module)) return;
  const entries = catalogs[language][module];
  return Object.hasOwn(entries, key) ? entries[key] : undefined;
}
/** Stable module keys only. Unknown server messages and user content remain untouched. */
export function translate(
  text: string,
  language: "vi" | "en",
  values: TranslationValues = {},
): string {
  const [module, key] = text.split(".");
  return interpolate(message(language, module, key) ?? message("vi", module, key) ?? text, values);
}
