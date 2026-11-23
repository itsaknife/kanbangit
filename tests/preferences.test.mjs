import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
function controls() {
  const state = { theme: "light", language: "vi" };
  const compiled = { exports: {} };
  const { outputText } = ts.transpileModule(
    readFileSync("src/components/auth/PreferenceControls.tsx", "utf8"),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
  );
  new Function("require", "module", "exports", outputText)(
    (name) => {
      if (name === "react") return { useId: () => "radio-group" };
      if (name === "@/providers/ThemeProvider")
        return {
          useTheme: () => ({
            theme: state.theme,
            setTheme: (value) => {
              state.theme = value;
            },
          }),
        };
      if (name === "@/providers/LanguageProvider")
        return {
          useLanguage: () => ({
            language: state.language,
            setLanguage: (value) => {
              state.language = value;
            },
          }),
          useTranslation: () => (text) => text,
        };
      if (name === "@/utils") return { cn: (...values) => values.filter(Boolean).join(" ") };
      return require(name);
    },
    compiled,
    compiled.exports,
  );
  return { ...compiled.exports, state };
}
function radios(node) {
  if (Array.isArray(node)) return node.flatMap(radios);
  if (!node?.props) return [];
  return [...(node.type === "input" ? [node.props] : []), ...radios(node.props.children)];
}
test("quick theme selection and settings cards share an explicit, idempotent choice", () => {
  const { ThemeOptions, state } = controls();
  const quick = radios(ThemeOptions({}));
  assert.deepEqual(
    quick.map((r) => [r.value, r.checked]),
    [
      ["light", true],
      ["dark", false],
    ],
  );
  quick[1].onChange();
  quick[1].onChange();
  assert.equal(state.theme, "dark");
  const cards = radios(ThemeOptions({ preview: true }));
  assert.equal(cards.find((r) => r.value === "dark").checked, true);
  cards[0].onChange();
  assert.equal(radios(ThemeOptions({}))[0].checked, true);
});
test("quick language selection uses canonical VI/ENG values with one checked option", () => {
  const { LanguageOptions, state } = controls();
  radios(LanguageOptions())[1].onChange();
  assert.equal(state.language, "en");
  assert.deepEqual(
    radios(LanguageOptions()).map((r) => r.checked),
    [false, true],
  );
});
