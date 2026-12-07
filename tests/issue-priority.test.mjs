import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import ts from "typescript";
const require = createRequire(import.meta.url);
function load(file, mocks = {}) {
  const filename = path.resolve(file);
  const compiled = { exports: {} };
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
    fileName: filename,
  });
  new Function("require", "module", "exports", outputText)(
    (name) => {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (name.startsWith("@/") || name.startsWith(".")) {
        const base = name.startsWith("@/")
          ? path.resolve("src", name.slice(2))
          : path.resolve(path.dirname(filename), name);
        return load(base + (existsSync(base + ".ts") ? ".ts" : ".tsx"), mocks);
      }
      return require(name);
    },
    compiled,
    compiled.exports,
  );
  return compiled.exports;
}
const constants = { ALL: "all" };
const { filterIssues } = load("src/utils/filterIssues.ts", { "@/constants": constants });
const { groupIssuesByStatus } = load("src/utils/groupIssuesByStatus.ts");
const defaults = {
  search: "",
  status: "all",
  trackerId: "all",
  assignee: "all",
  dueFrom: "",
  dueTo: "",
};
const issue = (id, priority, extra = {}) => ({
  id,
  priority,
  status: "todo",
  title: id,
  body: null,
  issueCode: "TASK-" + id,
  number: null,
  trackerId: "tracker",
  assignees: [],
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  ...extra,
});

test("default Board/List sort follows semantic priority, not alphabetical order, without mutating source", () => {
  const source = [
    issue("a", "normal"),
    issue("b", "urgent"),
    issue("c", "low"),
    issue("d", "immediate"),
    issue("e", "high"),
  ];
  assert.deepEqual(
    filterIssues(source, defaults).map((i) => i.priority),
    ["immediate", "urgent", "high", "normal", "low"],
  );
  assert.deepEqual(
    source.map((i) => i.id),
    ["a", "b", "c", "d", "e"],
  );
});
test("equal priority uses newest created then ID, unaffected by status-only update time", () => {
  const source = [
    issue("b", "high"),
    issue("a", "high"),
    issue("c", "high", { createdAt: "2026-12-02T00:00:00.000Z" }),
    issue("d", "high", { updatedAt: "2026-12-07T00:00:00.000Z" }),
  ];
  assert.deepEqual(
    filterIssues(source, defaults).map((i) => i.id),
    ["c", "a", "b", "d"],
  );
});
test("ascending priority, date sorting, priority filtering and reset default are independent", () => {
  const source = [
    issue("a", "urgent"),
    issue("b", "low", { status: "done", createdAt: "2026-12-02T00:00:00.000Z" }),
  ];
  assert.deepEqual(
    filterIssues(source, { ...defaults, sortBy: "priority", sortOrder: "asc" }).map((i) => i.id),
    ["b", "a"],
  );
  assert.deepEqual(
    filterIssues(source, { ...defaults, sortBy: "createdAt", sortOrder: "desc" }).map((i) => i.id),
    ["b", "a"],
  );
  assert.deepEqual(
    filterIssues(source, { ...defaults, priority: "urgent", status: "todo" }).map((i) => i.id),
    ["a"],
  );
  assert.deepEqual(
    filterIssues(source, defaults).map((i) => i.id),
    ["a", "b"],
  );
});
test("Board grouping preserves sort after realtime priority changes and status moves", () => {
  const source = [
    issue("low", "low", { updatedAt: "2026-12-07T00:00:00Z" }),
    issue("urgent", "urgent"),
    issue("normal", "normal", { status: "done" }),
  ];
  assert.deepEqual(
    groupIssuesByStatus(filterIssues(source, defaults)).todo.map((i) => i.id),
    ["urgent", "low"],
  );
  source[0] = { ...source[0], priority: "immediate", status: "done" };
  assert.deepEqual(
    groupIssuesByStatus(filterIssues(source, defaults)).done.map((i) => i.id),
    ["low", "normal"],
  );
});
test("older Issue responses without priority display and sort as Normal", () => {
  const old = issue("old", undefined);
  assert.deepEqual(
    filterIssues([old, issue("urgent", "urgent")], { ...defaults, priority: "normal" }).map(
      (i) => i.id,
    ),
    ["old"],
  );
});

function nodes(node) {
  return Array.isArray(node)
    ? node.flatMap(nodes)
    : node?.props
      ? [node, ...nodes(node.props.children)]
      : [];
}
const ui = new Proxy({}, { get: (_obj, key) => key });
const translations = require("./helpers/i18n.mjs");
const mocks = {
  "@/components/ui": ui,
  "@/components/ui/Tooltip": { Tooltip: "Tooltip" },
  "@/providers/LanguageProvider": translations,
  "@/utils": { cn: (...parts) => parts.join(" ") },
};
test("priority badge uses translated text without icons, with colors and accessible tooltip", () => {
  const { IssuePriority } = load("src/components/issues/IssuePriority.tsx", mocks);
  const colors = new Set();
  for (const priority of ["low", "normal", "high", "urgent", "immediate"]) {
    const badge = IssuePriority({ priority });
    assert.equal(
      badge.props.content,
      `Độ ưu tiên: ${translations.translate(`issues.priority_${priority}`)}`,
    );
    assert.equal(badge.props.children.props.children, translations.translate(`issues.priority_${priority}`));
    colors.add(badge.props.children.props.className);
  }
  assert.equal(colors.size, 5);
  assert.ok(IssuePriority({}).props.content.includes("Bình thường"));
});
test("Board card renders Priority in the bottom Tracker row", () => {
  const { BoardCardContent } = load("src/components/board/BoardCardContent.tsx", {
    ...mocks,
    "next/link": { default: "Link" },
    "@/constants": { ROUTES: { issueDetail: () => "/issue" } },
    "@/components/issues": { AssigneeAvatars: "AssigneeAvatars" },
    "@/components/issues/IssueTracker": { IssueTracker: "IssueTracker" },
    "@/components/issues/IssuePriority": { IssuePriority: "IssuePriority" },
  });
  const tree = BoardCardContent({ issue: issue("a", "urgent"), repoId: "project" });
  const footer = nodes(tree).find(
    (n) => n.type === "div" && n.props.className?.includes("mt-auto"),
  );
  assert.deepEqual(
    nodes(footer)
      .filter((n) => typeof n.type === "string" && n.type.startsWith("Issue"))
      .map((n) => n.type),
    ["IssueTracker", "IssuePriority"],
  );
  assert.equal(nodes(footer).find((n) => n.type === "IssuePriority").props.priority, "urgent");
});
