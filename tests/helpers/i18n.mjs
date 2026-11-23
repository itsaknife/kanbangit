import fs from "node:fs";
import path from "node:path";
const root = path.resolve("src/lang");
function translate(key, values = {}, language = "vi") {
  const [module, name] = key.split(".");
  const filename = path.join(root, module || "", language + ".json");
  const message = fs.existsSync(filename)
    ? (JSON.parse(fs.readFileSync(filename, "utf8"))[name] ?? key)
    : key;
  return message.replace(/\{(\w+)\}/g, (token, name) =>
    Object.hasOwn(values, name) ? String(values[name] ?? "") : token,
  );
}
export { translate };
export const useTranslation = () => translate;
export const useLanguage = () => ({ language: "vi" });
