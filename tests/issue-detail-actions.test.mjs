import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);

test("project deletion requires the exact displayed name and keeps failed confirmation local", async () => {
  const calls = [];
  const render = mount("src/components/repositories/ProjectSettings.tsx", "ProjectSettings", {
    "./TransferOwnershipModal": { TransferOwnershipModal: "TransferOwnershipModal" },
    "next/navigation": { useRouter: () => ({ replace: (url) => calls.push(url) }) },
    "@/hooks": {
      useRepoId: () => "project",
      useRepository: () => ({
        repository: { displayName: "Internal name", fullName: "owner/repo", canManage: true },
      }),
    },
    "@/stores/repositories.store": {
      useRepositoriesStore: (select) =>
        select({ removeProject: async (...args) => calls.push(args) }),
    },
    "@/utils": { getErrorMessage: String },
  });
  const nodes = () => elements(render());
  nodes()
    .find((e) => e.type === "Button" && e.props.children?.includes("Xóa Project"))
    .props.onClick();
  const modal = () => nodes().find((e) => e.type === "Modal");
  const form = () => elements(modal()).find((e) => e.type === "form");
  assert.equal(modal().props.open, true);
  await form().props.onSubmit({ preventDefault() {} });
  assert.deepEqual(calls, []);
  elements(modal())
    .find((e) => e.type === "Input")
    .props.onChange({ target: { value: "owner/repo" } });
  await form().props.onSubmit({ preventDefault() {} });
  assert.deepEqual(calls, []);
  elements(modal())
    .find((e) => e.type === "Input")
    .props.onChange({ target: { value: "Internal name" } });
  await form().props.onSubmit({ preventDefault() {} });
  assert.deepEqual(calls, [["project", "Internal name"], "/workspace"]);
});

// Exercise component handlers and rerenders without a browser or network calls.
function mount(file, exportName, mocks) {
  const states = [];
  let cursor = 0;
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in states)) states[index] = initial;
      return [
        states[index],
        (next) => {
          states[index] = typeof next === "function" ? next(states[index]) : next;
        },
      ];
    },
  };
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  });
  const compiled = { exports: {} };
  new Function("require", "module", "exports", outputText)(
    (name) => {
      if (name === "react") return react;
      if (name === "@/components/ui") return new Proxy({}, { get: (_, key) => key });
      if (name === "@/providers/LanguageProvider") return require("./helpers/i18n.mjs");
      if (name === "@/components/notifications/NotificationPreferences")
        return { NotificationPreferences: "NotificationPreferences" };
      if (name === "@/components/ai/AssistantHistorySettings")
        return { AssistantHistorySettings: "AssistantHistorySettings" };
      if (name === "./GithubSyncSettings") return { GithubSyncSettings: "GithubSyncSettings" };
      if (name === "./DuplicateDetectionSettings")
        return { DuplicateDetectionSettings: "DuplicateDetectionSettings" };
      if (name === "@/hooks/useCollaborationRefresh") return { useCollaborationRefresh: () => {} };
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (name === "@/constants") return { ROUTES: { workspace: "/workspace" } };
      return require(name);
    },
    compiled,
    compiled.exports,
  );
  return (props) => {
    cursor = 0;
    return compiled.exports[exportName](props);
  };
}

function elements(node) {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !node.props) return [];
  return [node, ...elements(node.props.children)];
}

for (const permission of [
  { canManage: true },
  { canManage: false, canDeleteIssues: true },
  { canManage: false, canDeleteIssues: false },
])
  test(`issue deletion respects effective permission ${JSON.stringify(permission)}`, async () => {
    const calls = [];
    const issue = {
      id: "issue",
      issueCode: "TASK-001",
      number: null,
      assignees: [],
      estimateMinutes: null,
    };
    const render = mount("src/components/issues/IssueDetail.tsx", "IssueDetail", {
      "next/link": { default: "Link" },
      "next/navigation": { useRouter: () => ({ replace: (url) => calls.push(url) }) },
      "@/stores/issues.store": {
        useIssuesStore: (select) => select({ deleteIssue: async (...args) => calls.push(args) }),
      },
      "@/constants": {
        BOARD_COLUMNS: [],
        ROUTES: { issues: () => "/projects/repo/issues", board: () => "/projects/repo/board" },
      },
      "@/constants/issues": { STATUS_STYLES: {} },
      "@/hooks": {
        useRepoId: () => "repo",
        useIssueId: () => "issue",
        useRepository: () => ({ repository: permission }),
        useIssue: () => ({ issue }),
      },
      "@/utils": { getErrorMessage: String },
      "./IssueHierarchy": { IssueHierarchy: "IssueHierarchy" },
      "./IssueForm": { IssueForm: "IssueForm" },
      "@/components/worklogs/IssueWorklogs": { IssueWorklogs: "IssueWorklogs" },
      "@/components/comments/IssueComments": { IssueComments: "IssueComments" },
      "@/components/sync/IssueSync": { IssueSync: "IssueSync" },
    });
    const find = (predicate) => elements(render()).find(predicate);
    const open = () => find((e) => e.props["aria-label"] === "Xóa issue").props.onClick();
    if (!permission.canManage && !permission.canDeleteIssues) {
      assert.equal(
        find((e) => e.props["aria-label"] === "Xóa issue"),
        undefined,
      );
      assert.equal(find((e) => e.type === "Modal").props.open, false);
      assert.deepEqual(calls, []);
      return;
    }
    assert.equal(find((e) => e.type === "Modal").props.open, false);
    open();
    let modal = find((e) => e.type === "Modal");
    assert.equal(modal.props.open, true);
    assert.deepEqual(calls, []);
    modal.props.onClose();
    assert.equal(find((e) => e.type === "Modal").props.open, false);
    assert.deepEqual(calls, []);
    open();
    modal = find((e) => e.type === "Modal");
    await elements(modal)
      .find((e) => e.type === "Button" && e.props.variant === "danger")
      .props.onClick();
    assert.deepEqual(calls, [["repo", "issue"], "/projects/repo/issues"]);
  });

test("cascade close requires confirmation and warns that all descendant worklogs are deleted", () => {
  let calls = 0;
  const state = {
    cascadeClose: async () => {
      calls++;
    },
    byRepository: {},
  };
  const render = mount("src/components/issues/IssueHierarchy.tsx", "IssueHierarchy", {
    "next/link": { default: "Link" },
    "@/stores/issues.store": { useIssuesStore: (select) => select(state) },
    "@/constants": {
      ROUTES: { issueDetail: () => "/issue" },
      SOCKET_EVENTS: {},
      STATUS_TITLES: { NEW: "Mới" },
    },
    "@/hooks/useAsync": {
      useAsync: () => ({ data: [{ id: "child", issueCode: "TASK-002", status: "NEW" }] }),
    },
    "@/hooks/useRepository": { useRepository: () => ({ repository: { canManage: true } }) },
    "@/hooks/useSocketEvent": { useSocketEvent: () => {} },
    "@/utils": { getErrorMessage: String },
    "@/utils/worklog": { formatEstimateDuration: () => "---" },
    "./CreateIssueModal": { CreateIssueModal: "CreateIssueModal" },
  });
  const props = { repoId: "repo", issue: { id: "issue" } };
  const nodes = () => elements(render(props));
  // Locate by its visible action text, independently of icon markup.
  const closeAction = nodes().find(
    (e) =>
      e.type === "Button" &&
      JSON.stringify(e.props.children).includes("Đóng issue và các sub issue"),
  );
  closeAction.props.onClick();
  const modal = nodes().find((e) => e.type === "Modal");
  assert.equal(modal.props.open, true);
  assert.equal(calls, 0);
  assert.match(JSON.stringify(modal.props.children), /thời gian đã ghi.*sẽ bị xóa/);
  modal.props.onClose();
  assert.equal(nodes().find((e) => e.type === "Modal").props.open, false);
  assert.equal(calls, 0);
});
