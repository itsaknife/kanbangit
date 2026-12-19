import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);

function renderWizard(language = "en") {
  const states = [];
  let cursor = 0;
  const trackerStore = {
    byRepository: {
      p: {
        items: [
          {
            id: "tracker-id",
            name: "Feature",
            isActive: true,
            displayOrder: 0,
          },
        ],
        loaded: true,
        loading: false,
        error: null,
      },
    },
    fetch: () => {},
  };
  const mocks = {
    react: {
      useEffect: () => {},
      useState: (initial) => {
        const index = cursor++;
        if (!(index in states)) states[index] = initial;
        return [
          states[index],
          (value) => {
            states[index] = typeof value === "function" ? value(states[index]) : value;
          },
        ];
      },
    },
    "lucide-react": {
      ArrowLeft: "ArrowLeft",
      ArrowRight: "ArrowRight",
      SkipForward: "SkipForward",
      X: "X",
    },
    "@/components/ui": {
      Button: "Button",
      Input: "Input",
      Select: "Select",
      Textarea: "Textarea",
    },
    "@/stores/trackers.store": { useTrackersStore: (select) => select(trackerStore) },
    "@/providers/LanguageProvider": {
      useTranslation: () => (key) =>
        ({
          en: {
            "ai.assistant_field_title": "Title",
            "ai.assistant_field_trackerId": "Tracker",
            "ai.assistant_create_description_placeholder": "Add a description if needed",
          },
          vi: {
            "ai.assistant_field_title": "Tiêu đề",
            "ai.assistant_field_trackerId": "Tracker",
            "ai.assistant_create_description_placeholder": "Nhập mô tả nếu cần",
          },
        })[language][key] ?? key,
    },
  };
  const output = ts.transpileModule(
    readFileSync("src/components/ai/AssistantCreateIssueWizard.tsx", "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  const compiled = { exports: {} };
  new Function("require", "module", "exports", output)(
    (name) => mocks[name] ?? require(name),
    compiled,
    compiled.exports,
  );
  const calls = [];
  return {
    calls,
    render: () => {
      cursor = 0;
      return compiled.exports.AssistantCreateIssueWizard({
        projectId: "p",
        language,
        onSubmit: (message) => calls.push(message),
        onCancel: () => calls.push("cancel"),
      });
    },
  };
}

function nodes(node) {
  if (!node || typeof node !== "object") return [];
  if (Array.isArray(node)) return node.flatMap(nodes);
  return [node, ...nodes(node.props?.children)];
}

function button(nodesList, label) {
  return nodesList.find((node) => node.type === "Button" && contains(node.props.children, label));
}

function contains(node, value) {
  if (node === value) return true;
  if (Array.isArray(node)) return node.some((child) => contains(child, value));
  return Boolean(node && typeof node === "object" && contains(node.props?.children, value));
}

test("Skip stays hidden until title and tracker are selected, then optional steps can be skipped", () => {
  const wizard = renderWizard();
  let tree = nodes(wizard.render());
  assert.equal(button(tree, "ai.assistant_create_skip"), undefined);

  tree.find((node) => node.type === "Input").props.onChange({ target: { value: "New feature" } });
  button(nodes(wizard.render()), "ai.assistant_create_continue").props.onClick();
  tree = nodes(wizard.render());
  assert.equal(button(tree, "ai.assistant_create_skip"), undefined);
  tree.find((node) => node.type === "Select").props.onChange("tracker-id");
  button(nodes(wizard.render()), "ai.assistant_create_continue").props.onClick();

  tree = nodes(wizard.render());
  assert.equal(
    tree.find((node) => node.type === "Textarea").props.placeholder,
    "Add a description if needed",
  );
  button(tree, "ai.assistant_create_skip").props.onClick();
  tree = nodes(wizard.render());
  button(tree, "ai.assistant_create_skip").props.onClick();

  assert.equal(wizard.calls.length, 1);
  assert.match(wizard.calls[0], /Title: New feature/);
  assert.match(wizard.calls[0], /Tracker: Feature/);
});

test("the description placeholder uses the selected language", () => {
  const wizard = renderWizard("vi");
  let tree = nodes(wizard.render());
  tree.find((node) => node.type === "Input").props.onChange({ target: { value: "Tính năng mới" } });
  button(nodes(wizard.render()), "ai.assistant_create_continue").props.onClick();
  tree = nodes(wizard.render());
  tree.find((node) => node.type === "Select").props.onChange("tracker-id");
  button(nodes(wizard.render()), "ai.assistant_create_continue").props.onClick();

  tree = nodes(wizard.render());
  assert.equal(
    tree.find((node) => node.type === "Textarea").props.placeholder,
    "Nhập mô tả nếu cần",
  );
});
