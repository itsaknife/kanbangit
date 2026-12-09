import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";
const require = createRequire(import.meta.url);
function fixture(days = 30) {
  const states = [];
  let cursor = 0;
  const calls = [];
  const store = {
    settings: { p: { data: { retentionDays: days }, loading: false, saving: false } },
    loadSettings: async () => {},
    saveSettings: async (...args) => {
      calls.push(["save", ...args]);
      return true;
    },
    clearHistory: async (...args) => {
      calls.push(["clear", ...args]);
      return true;
    },
  };
  const mocks = {
    "./AssistantProjectSettings": { AssistantProjectSettings: "AssistantProjectSettings" },
    react: {
      useEffect: () => {},
      useState: (initial) => {
        const index = cursor++;
        if (!(index in states)) states[index] = initial;
        return [
          states[index],
          (value) => {
            states[index] = value;
          },
        ];
      },
    },
    "@/components/ui": new Proxy({}, { get: (_, key) => key }),
    "@/stores/assistant.store": { useAssistantStore: (select) => select(store) },
    "@/providers/LanguageProvider": { useTranslation: () => (key) => key },
  };
  const output = ts.transpileModule(
    readFileSync("src/components/ai/AssistantHistorySettings.tsx", "utf8"),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    },
  ).outputText;
  const compiled = { exports: {} };
  new Function("require", "module", "exports", output)(
    (name) => mocks[name] ?? require(name),
    compiled,
    compiled.exports,
  );
  const render = () => {
    cursor = 0;
    return compiled.exports.AssistantHistorySettings({ projectId: "p", projectName: "Example" });
  };
  return { calls, render };
}
function nodes(node) {
  if (!node || typeof node !== "object") return [];
  if (Array.isArray(node)) return node.flatMap(nodes);
  if (node.type === "Modal" && !node.props.open) return [node];
  return [node, ...nodes(node.props?.children)];
}
test("shortening retention asks for confirmation before calling the API", async () => {
  const f = fixture();
  nodes(f.render())
    .find((n) => n.type === "Select")
    .props.onChange("7");
  nodes(f.render())
    .find((n) => n.type === "form")
    .props.onSubmit({ preventDefault() {} });
  assert.deepEqual(f.calls, []);
  const modal = nodes(f.render()).find((n) => n.type === "Modal");
  assert.equal(modal.props.open, true);
  await nodes(modal)
    .find((n) => n.type === "Button" && n.props.variant === "danger")
    .props.onClick();
  assert.deepEqual(f.calls, [["save", "p", 7]]);
});
test("increasing retention saves without a destructive confirmation", async () => {
  const f = fixture(7);
  nodes(f.render())
    .find((n) => n.type === "Select")
    .props.onChange("30");
  nodes(f.render())
    .find((n) => n.type === "form")
    .props.onSubmit({ preventDefault() {} });
  assert.deepEqual(f.calls, [["save", "p", 30]]);
});
test("delete history requires a separate modal confirmation", async () => {
  const f = fixture();
  nodes(f.render())
    .find((n) => n.type === "Button" && n.props.variant === "danger-outline")
    .props.onClick();
  assert.deepEqual(f.calls, []);
  const modal = nodes(f.render()).find((n) => n.type === "Modal");
  assert.equal(modal.props.open, true);
  await nodes(modal)
    .find((n) => n.type === "Button" && n.props.variant === "danger")
    .props.onClick();
  assert.deepEqual(f.calls, [["clear", "p"]]);
});
