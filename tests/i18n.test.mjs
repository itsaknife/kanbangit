import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";

const root = path.resolve("src/lang");
const messages = { vi: {}, en: {} };
for (const namespace of readdirSync(root).filter((name) =>
  statSync(path.join(root, name)).isDirectory(),
)) {
  for (const locale of ["vi", "en"])
    messages[locale][namespace] = JSON.parse(
      readFileSync(path.join(root, namespace, locale + ".json"), "utf8"),
    );
}
const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const source = readFileSync("src/utils/translate.ts", "utf8");
const compiled = { exports: {} };
new Function(
  "require",
  "module",
  "exports",
  ts.transpileModule(source, { compilerOptions: { namespace: ts.ModuleKind.CommonJS } }).outputText,
)(() => ({ messages }), compiled, compiled.exports);
const { translate } = compiled.exports;
const require = createRequire(import.meta.url);

test("every module has matching VI/ENG keys and interpolation parameters", () => {
  for (const namespace of Object.keys(messages.vi)) {
    assert.deepEqual(
      Object.keys(messages.vi[namespace]).sort(),
      Object.keys(messages.en[namespace]).sort(),
      namespace,
    );
    for (const key of Object.keys(messages.vi[namespace])) {
      assert.ok(messages.en[namespace][key].trim(), `${namespace}.${key}`);
      assert.deepEqual(
        placeholders(messages.vi[namespace][key]),
        placeholders(messages.en[namespace][key]),
        `${namespace}.${key}`,
      );
    }
  }
});

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const filename = path.join(dir, name);
    return statSync(filename).isDirectory()
      ? files(filename)
      : /\.tsx?$/.test(name)
        ? [filename]
        : [];
  });
}
test("UI has no hardcoded Vietnamese or missing static translation keys", () => {
  const violations = [];
  const neutralText = new Set([
    "KanbanGit",
    "KB",
    "Member",
    "Email",
    "GitHub #",
    "Tracker",
    "Team",
    "h",
    "Label",
    "Sub issue",
    "Trackers",
    "Prefix",
    "GitHub Sync",
    "Issue",
    "Teams",
    "sub issue)",
    "Asia/Ho_Chi_Minh · UTC+7",
    "Worklog",
  ]);
  for (const filename of [
    ...files("src/components"),
    ...files("src/app"),
    ...files("src/constants"),
    ...files("src/utils"),
  ]) {
    const ast = ts.createSourceFile(
      filename,
      readFileSync(filename, "utf8"),
      ts.ScriptTarget.Latest,
      true,
      filename.endsWith("tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    function visit(node) {
      if (ts.isStringLiteral(node) || ts.isJsxText(node)) {
        const text = node.text.trim();
        const [namespace, key] = text.split(".");
        const location = `${filename}:${ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1}`;
        if (ts.isJsxText(node) && /[a-zA-ZÀ-ỹ]/.test(text) && !neutralText.has(text))
          violations.push(`${location}: UI text must use a module key: ${text}`);
        if (
          ts.isStringLiteral(node) &&
          ts.isCallExpression(node.parent) &&
          node.parent.expression.getText(ast) === "t" &&
          !messages.vi[namespace]?.[key]
        )
          violations.push(`${location}: translation call requires a stable key: ${text}`);
        if (
          messages.vi[namespace] &&
          /^[a-z]+\.[A-Za-z0-9]+$/.test(text) &&
          !Object.hasOwn(messages.vi[namespace], key)
        )
          violations.push(`${location}: missing ${text}`);
        if (/components|app/.test(filename) && /[À-ỹ]/.test(text) && text !== "VI — Tiếng Việt")
          violations.push(`${location}: hardcoded ${text}`);
      }
      ts.forEachChild(node, visit);
    }
    visit(ast);
  }
  assert.deepEqual(violations, []);
});

test("repositories headings and empty states translate using stable module keys", () => {
  assert.equal(translate("repositories.pageTitle", "vi"), "Không gian làm việc");
  assert.equal(translate("repositories.pageTitle", "en"), "Workspace");
  assert.equal(translate("repositories.emptyTitle", "en"), "No projects yet");
  assert.equal(
    translate("repositories.emptyDescription", "en"),
    "Create a KanbanGit project or connect a GitHub repository to get started.",
  );
});

test("interpolation preserves user text literally and unknown API messages pass through", () => {
  const title = "Người dùng $& {other} <script>";
  assert.equal(translate("repositories.sync", "en", { value0: title }), `Sync ${title}`);
  assert.equal(translate("Error from server", "en"), "Error from server");
  assert.equal(translate("unregistered.key", "en"), "unregistered.key");
  assert.equal(translate("common.constructor", "en"), "common.constructor");
});

test("duration formatting localizes units without conflating unknown, zero and private totals", () => {
  const result = { exports: {} };
  const code = ts.transpileModule(readFileSync("src/utils/worklog.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  new Function("require", "module", "exports", code)(() => ({ translate }), result, result.exports);
  assert.equal(result.exports.formatDuration(90, "en"), "1 h 30 min");
  assert.equal(result.exports.formatDuration(0, "en"), "0 min");
  assert.equal(result.exports.formatDuration(null, "en"), "Not authorized to view");
  assert.equal(result.exports.formatEstimateDuration(null, "en"), "---");
});

test("repositories renders English empty and populated views without translating project content", () => {
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  let repositories = [];
  const hooks = {
    useAuth: () => ({ user: { identities: [] } }),
    useRepositories: () => ({ repositories }),
  };
  const t = (key, values) => translate(key, "en", values);
  const ui = {
    EmptyState: ({ title, description }) => React.createElement("div", null, title, description),
    ErrorMessage: ({ message }) => React.createElement("p", null, t(message)),
    Card: ({ children }) => React.createElement("article", null, children),
    Badge: ({ children }) => React.createElement("span", null, children),
    Button: ({ children }) => React.createElement("button", null, children),
    buttonClassName: () => "",
  };
  function component(filename) {
    const mod = { exports: {} };
    const code = ts.transpileModule(readFileSync(filename, "utf8"), {
      compilerOptions: { namespace: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    }).outputText;
    new Function("require", "module", "exports", code)(
      (name) => {
        if (name === "@/providers/LanguageProvider") return { useTranslation: () => t };
        if (name === "@/hooks") return hooks;
        if (name === "@/stores/notifications.store")
          return {
            useNotificationsStore: (select) =>
              select({ counts: {}, countsError: null, loadCounts() {} }),
          };
        if (name === "@/components/notifications/ProjectNotificationBadge")
          return { ProjectNotificationBadge: () => null };
        if (name === "@/components/ui") return ui;
        if (name === "@/utils") return { getErrorMessage: String };
        if (name === "@/constants")
          return { ROUTES: { board: (id) => "/projects/" + id + "/board" } };
        if (name === "./RepositoryCard")
          return component("src/components/repositories/RepositoryCard.tsx");
        if (name === "./CreateRepositoryForm") return { CreateRepositoryForm: () => null };
        if (name === "./ImportRepositoryDialog") return { ImportRepositoryDialog: () => null };
        if (name === "next/link")
          return { default: ({ children, href }) => React.createElement("a", { href }, children) };
        return require(name);
      },
      mod,
      mod.exports,
    );
    return mod.exports;
  }
  const { RepositoryList } = component("src/components/repositories/RepositoryList.tsx");
  const empty = renderToStaticMarkup(React.createElement(RepositoryList));
  assert.match(empty, /No projects yet/);
  repositories = [
    {
      id: "project",
      displayName: "Tạo Project",
      fullName: "owner/repo",
      description: "Mô tả của tôi",
      isConnected: true,
      isPrivate: true,
      openIssuesCount: 2,
    },
  ];
  const populated = renderToStaticMarkup(React.createElement(RepositoryList));
  assert.match(populated, /Tạo Project/);
  assert.match(populated, /Mô tả của tôi/);
  assert.match(populated, /Private/);
  assert.match(populated, /2 open issues/);
  assert.match(populated, /Open board/);
  assert.doesNotMatch(populated, /repositories\./);
});
