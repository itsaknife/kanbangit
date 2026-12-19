import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";
const require = createRequire(import.meta.url);
test("only Owners see the Assistant switch and toggling forwards the selected value", async () => {
  const calls = [];
  const state = {
    capabilities: { p: { enabled: true, loading: false } },
    loadCapabilities: async () => {},
    setEnabled: async (...args) => calls.push(args),
  };
  const mocks = {
    react: { useEffect: () => {}, useState: (value) => [value, () => {}] },
    "@/components/ui": { Checkbox: "Checkbox", ErrorMessage: "ErrorMessage" },
    "@/stores/assistant.store": { useAssistantStore: (select) => select(state) },
    "@/providers/LanguageProvider": { useTranslation: () => (key) => key },
    "@/utils/assistantError": { assistantErrorKey: () => "ai.error" },
  };
  const output = ts.transpileModule(
    readFileSync("src/components/ai/AssistantProjectSettings.tsx", "utf8"),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
  ).outputText;
  const compiled = { exports: {} };
  new Function("require", "module", "exports", output)(
    (name) => mocks[name] ?? require(name),
    compiled,
    compiled.exports,
  );
  const Component = compiled.exports.AssistantProjectSettings;
  assert.ok(
    !nodes(Component({ projectId: "p", canManage: false })).some((n) => n.type === "Checkbox"),
  );
  const checkbox = nodes(Component({ projectId: "p", canManage: true })).find(
    (n) => n.type === "Checkbox",
  );
  await checkbox.props.onCheckedChange(false);
  assert.deepEqual(calls, [["p", false]]);
});
function fixture(messages = [], processing, tools = ["search_issues"]) {
  const states = [],
    calls = [];
  let cursor = 0;
  const state = {
    byProject: { p: { messages, busy: !!processing, processing } },
    history: {},
    capabilities: { p: { enabled: true, tools, loading: false } },
    send: (...args) => calls.push(["send", ...args]),
    stop: (p) => {
      calls.push(["stop", p]);
    },
    reset: () => {},
    loadCapabilities: () => calls.push(["capabilities"]),
    latest: () => calls.push(["latest"]),
    open: async () => {},
    clear: () => {},
    initialize: () => {},
    recover: () => calls.push(["recover"]),
  };
  const useStore = (select) => select(state);
  useStore.getState = () => state;
  const mocks = {
    react: {
      useEffect: () => {},
      useRef: () => ({ current: null }),
      useState: (initial) => {
        const n = cursor++;
        if (!(n in states)) states[n] = initial;
        return [
          states[n],
          (v) => {
            states[n] = typeof v === "function" ? v(states[n]) : v;
          },
        ];
      },
    },
    "@radix-ui/react-dialog": {
      Root: "DialogRoot",
      Trigger: "DialogTrigger",
      Portal: "DialogPortal",
      Content: "DialogContent",
      Title: "DialogTitle",
      Description: "DialogDescription",
      Close: "DialogClose",
    },
    "@/components/ui": { Button: "Button", Tooltip: "Tooltip" },
    "@/hooks/useAuth": { useAuth: () => ({ user: { id: "u" } }) },
    "@/hooks": { useRepoId: () => "p" },
    "@/providers/LanguageProvider": {
      useTranslation: () => (key) => key,
      useLanguage: () => ({ language: "en" }),
    },
    "@/stores/assistant.store": { useAssistantStore: useStore },
    "./AssistantMessage": { AssistantMessage: "AssistantMessage" },
    "./AssistantHistoryList": { AssistantHistoryList: "AssistantHistoryList" },
    "./AssistantActionPreview": { AssistantActionPreview: "AssistantActionPreview" },
    "./AssistantCreateIssueWizard": { AssistantCreateIssueWizard: "AssistantCreateIssueWizard" },
  };
  const output = ts.transpileModule(readFileSync("src/components/ai/AssistantPanel.tsx", "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const compiled = { exports: {} };
  new Function("require", "module", "exports", output)(
    (name) => mocks[name] ?? require(name),
    compiled,
    compiled.exports,
  );
  return {
    state,
    calls,
    render: () => {
      cursor = 0;
      return compiled.exports.Assistant();
    },
  };
}
function nodes(node) {
  if (!node || typeof node !== "object") return [];
  if (Array.isArray(node)) return node.flatMap(nodes);
  return [node, ...nodes(node.props?.children)];
}
test("opening the panel loads capabilities and the most recent conversation", () => {
  const f = fixture();
  const root = f.render();
  assert.equal(root.props.modal, false);
  root.props.onOpenChange(true);
  assert.deepEqual(f.calls, [["capabilities"], ["latest"]]);
  assert.ok(
    nodes(f.render())
      .find((n) => n.type === "DialogContent")
      .props.className.includes("bottom-[5.5rem]"),
  );
});
test("suggestions cover every available Assistant tool and Create opens the guided form", () => {
  const tools = [
    "search_issues",
    "get_project_summary",
    "create_issue",
    "update_issue",
    "change_issue_status",
  ];
  const f = fixture([], undefined, tools);
  const suggestions = nodes(f.render()).filter(
    (node) =>
      node.type === "Button" && String(node.props.children).startsWith("ai.assistant_suggestion_"),
  );
  assert.deepEqual(
    suggestions.map((node) => node.props.children),
    tools.map((tool) => `ai.assistant_suggestion_${tool}`),
  );
  suggestions
    .find((node) => node.props.children === "ai.assistant_suggestion_create_issue")
    .props.onClick();
  assert.ok(nodes(f.render()).some((node) => node.type === "AssistantCreateIssueWizard"));
});
test("history occupies its own screen and back restores the transcript", () => {
  const f = fixture([{ role: "user", text: "Current chat" }]);
  nodes(f.render())
    .find((n) => n.type === "Button" && n.props["aria-label"] === "ai.history_title")
    .props.onClick();
  assert.ok(nodes(f.render()).some((n) => n.type === "AssistantHistoryList"));
  assert.ok(!nodes(f.render()).some((n) => n.props?.role === "log"));
  nodes(f.render())
    .find((n) => n.type === "Button" && n.props["aria-label"] === "common.back")
    .props.onClick();
  assert.ok(nodes(f.render()).some((n) => n.props?.role === "log"));
  assert.ok(!nodes(f.render()).some((n) => n.type === "AssistantHistoryList"));
});
test("processing provides explicit stop while closing the panel keeps the request running", () => {
  const f = fixture([{ role: "user", text: "Working", state: "PENDING" }], "chat");
  assert.ok(nodes(f.render()).some((n) => n.props?.role === "status"));
  nodes(f.render())
    .find(
      (n) =>
        n.type === "Button" &&
        Array.isArray(n.props.children) &&
        n.props.children.includes("ai.assistant_stop"),
    )
    .props.onClick();
  assert.deepEqual(f.calls, [["stop", "p"]]);
  f.render().props.onOpenChange(false);
  assert.deepEqual(f.calls, [["stop", "p"]]);
});
