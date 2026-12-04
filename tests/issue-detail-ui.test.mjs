import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import ts from "typescript";
const require = createRequire(import.meta.url);
function load(file, mocks = {}) {
  const compiled = { exports: {} };
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  });
  new Function("require", "module", "exports", outputText)(
    (name) => {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (name.endsWith(".json"))
        return {
          default: JSON.parse(readFileSync(path.resolve(path.dirname(file), name), "utf8")),
        };
      if (name.startsWith("@/") || name.startsWith(".")) {
        const base = name.startsWith("@/")
          ? path.resolve("src", name.slice(2))
          : path.resolve(path.dirname(file), name);
        return load(existsSync(base + ".ts") ? base + ".ts" : base + ".tsx", mocks);
      }
      return require(name);
    },
    compiled,
    compiled.exports,
  );
  return compiled.exports;
}
const react = {
  useState: (value) => [typeof value === "function" ? value() : value, () => {}],
  useCallback: (fn) => fn,
};
const ui = new Proxy({}, { get: (_, name) => name });
function elements(node) {
  return Array.isArray(node)
    ? node.flatMap(elements)
    : node?.props
      ? [node, ...elements(node.props.children)]
      : [];
}
function text(node) {
  return typeof node === "string"
    ? node
    : Array.isArray(node)
      ? node.map(text).join("")
      : node?.props
        ? text(node.props.children)
        : "";
}
const { ROUTES } = load("src/constants/routes.ts");
const { translate } = load("src/utils/translate.ts");

test("Tracker deletion retains cached data on failure and removes it after API confirmation", async () => {
  let fail = true,
    rows = [{ id: "unused" }];
  const calls = [];
  const { useTrackersStore: store } = load("src/stores/trackers.store.ts", {
    "@/utils": { getErrorMessage: (error) => error.message },
    "@/services/tracker.service": {
      trackerService: {
        list: async () => rows,
        remove: async (...args) => {
          calls.push(args);
          if (fail) throw Error("Tracker in use");
          rows = [];
        },
      },
    },
  });
  await store.getState().fetch("project");
  await assert.rejects(store.getState().remove("project", "unused"), /Tracker in use/);
  assert.equal(store.getState().byRepository.project.items[0].id, "unused");
  assert.equal(store.getState().byRepository.project.actionError, "Tracker in use");
  assert.equal(store.getState().byRepository.project.busy, false);
  fail = false;
  await store.getState().remove("project", "unused");
  assert.deepEqual(store.getState().byRepository.project.items, []);
  assert.deepEqual(calls, [
    ["project", "unused"],
    ["project", "unused"],
  ]);
});

test("Button hover information uses a themed Radix tooltip without a native title", () => {
  const { Button } = load("src/components/ui/Button.tsx", {
    "@/utils": { cn: (...values) => values.filter(Boolean).join(" ") },
    "./Spinner": { Spinner: "Spinner" },
    "./Tooltip": { Tooltip: "Tooltip" },
  });
  const button = Button({
    title: "Delete tracker",
    "aria-label": "Delete tracker",
    variant: "danger-outline",
    children: "Trash",
  });
  assert.equal(button.type, "Tooltip");
  assert.equal(button.props.content, "Delete tracker");
  assert.equal(button.props.children.props.title, undefined);
  assert.match(button.props.children.props.className, /border-destructive/);
  assert.equal(button.props.children.props["aria-label"], "Delete tracker");
});

test("compact Tracker editor preserves stored order and prefix while new Trackers append", async () => {
  const tracker = {
    id: "bug",
    name: "Bug",
    prefix: "BUG",
    color: "#EF4444",
    displayOrder: 4,
    isActive: true,
  };
  let states = [],
    cursor = 0,
    fail = false;
  const calls = [];
  const { TrackerManagement } = load("src/components/repositories/TrackerManagement.tsx", {
    react: {
      useEffect() {},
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
    },
    "@/components/ui": ui,
    "@/providers/LanguageProvider": require("./helpers/i18n.mjs"),
    "./TrackerIcon": { TrackerIcon: "TrackerIcon" },
    "@/hooks": {
      useRepoId: () => "project",
      useRepository: () => ({ repository: { displayName: "Project name", canManage: true } }),
    },
    "@/stores/trackers.store": {
      useTrackersStore: (select) =>
        select({
          byRepository: { project: { items: [tracker], loaded: true } },
          fetch() {},
          setActive() {},
          remove: async (...args) => {
            if (fail) throw Error("In use");
            calls.push(["delete", ...args]);
          },
          save: async (...args) => {
            if (fail) throw Error("Conflict");
            calls.push(args);
          },
        }),
    },
  });
  const render = () => {
    cursor = 0;
    return TrackerManagement();
  };
  const find = (predicate) => elements(render()).find(predicate);
  assert.equal(
    elements(render()).some((node) => node.type === "Card"),
    false,
  );
  assert.equal(
    elements(find((node) => node.type === "ul")).some((node) => node.type === "li"),
    true,
  );
  assert.equal(
    elements(render()).some((node) => node.type === "Input" && node.props.type === "number"),
    false,
  );
  find((node) => node.props["aria-label"] === "Chỉnh sửa Bug").props.onClick();
  assert.equal(find((node) => node.type === "Modal").props.context, "Project name");
  await find((node) => node.type === "form").props.onSubmit({ preventDefault() {} });
  assert.deepEqual(calls[0], [
    "project",
    { name: "Bug", prefix: "BUG", color: "#EF4444", displayOrder: 4 },
    "bug",
  ]);
  find((node) => node.type === "Button" && text(node) === "Tạo Tracker").props.onClick();
  find((node) => node.type === "Input" && node.props.id === "tracker-name").props.onChange({
    target: { value: "Task" },
  });
  find((node) => node.type === "Input" && node.props.id === "tracker-prefix").props.onChange({
    target: { value: "task" },
  });
  fail = true;
  await find((node) => node.type === "form").props.onSubmit({ preventDefault() {} });
  assert.equal(find((node) => node.type === "Modal").props.open, true);
  fail = false;
  await find((node) => node.type === "form").props.onSubmit({ preventDefault() {} });
  assert.equal(calls[1][1].displayOrder, 5);
  assert.equal(calls[1][1].prefix, "TASK");
  assert.equal(find((node) => node.type === "Modal").props.open, false);
  const deleteModal = () =>
    find((node) => node.type === "Modal" && node.props.title === "Xóa Tracker");
  const trash = find((node) => node.props["aria-label"] === "Xóa Tracker Bug");
  assert.equal(trash.props.variant, "danger-outline");
  trash.props.onClick();
  assert.equal(deleteModal().props.open, true);
  assert.equal(calls.length, 2);
  deleteModal().props.onClose();
  assert.equal(deleteModal().props.open, false);
  trash.props.onClick();
  const confirm = () =>
    elements(deleteModal()).find(
      (node) => node.type === "Button" && node.props.variant === "danger",
    );
  fail = true;
  await confirm().props.onClick();
  assert.equal(deleteModal().props.open, true);
  fail = false;
  await confirm().props.onClick();
  assert.deepEqual(calls[2], ["delete", "project", "bug"]);
  assert.equal(deleteModal().props.open, false);
});

test("create Issue places Team next to Assignee and defaults to the first matching membership", async () => {
  let states = [],
    cursor = 0;
  const payloads = [];
  const teamEntry = {
    loaded: true,
    loading: false,
    error: null,
    data: [
      { id: "first", name: "First", members: [{ repositoryMemberId: "multiple" }] },
      {
        id: "second",
        name: "Second",
        members: [{ repositoryMemberId: "multiple" }, { repositoryMemberId: "single" }],
      },
    ],
  };
  const { IssueForm } = load("src/components/issues/IssueForm.tsx", {
    react: {
      useRef: (initial) => ({ current: initial }),
      useEffect() {},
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
    },
    "@/components/ui": ui,
    "@/providers/LanguageProvider": require("./helpers/i18n.mjs"),
    "@/components/repositories/TrackerIcon": { TrackerIcon: "TrackerIcon" },
    "./DuplicateWarning": { DuplicateWarning: "DuplicateWarning" },
    "@/constants": { BOARD_COLUMNS: [] },
    "@/utils": { getErrorMessage: String },
    "@/hooks": {
      useRepoId: () => "project",
      useAssignees: () => ({
        assignees: ["multiple", "single", "none"].map((id) => ({ id, login: id })),
        loading: false,
      }),
      useDuplicateCheck: () => ({ checking: false, result: null, reset() {} }),
    },
    "@/stores/teams.store": {
      useTeamsStore: (select) => select({ byProject: { project: teamEntry }, load() {} }),
    },
    "@/stores/issues.store": {
      useIssuesStore: (select) =>
        select({ byRepository: { project: { loaded: true, issues: [] } }, fetchIssues() {} }),
    },
    "@/stores/trackers.store": {
      useTrackersStore: (select) =>
        select({
          byRepository: { project: { items: [{ id: "tracker", name: "Task", isActive: true }] } },
          fetch() {},
        }),
    },
  });
  const props = {
    initialValues: { title: "New Issue", assigneeId: "multiple" },
    submitLabel: "Create",
    onSubmit: async (payload) => payloads.push(payload),
    onCancel() {},
  };
  const render = (overrides = {}) => {
    cursor = 0;
    return IssueForm({ ...props, ...overrides });
  };
  const select = (form, label) =>
    elements(form).find((node) => node.type === "Select" && node.props.label === label);
  const assigneeLabel = translate("issues.assignee", "vi");
  let form = render();
  const selects = elements(form).filter((node) => node.type === "Select");
  assert.equal(
    selects[selects.findIndex((node) => node.props.label === assigneeLabel) + 1].props.label,
    "Team",
  );
  assert.equal(select(form, "Team").props.value, "first");
  await form.props.onSubmit({ preventDefault() {} });
  assert.equal(payloads.at(-1).teamId, "first");
  select(form, "Team").props.onChange("second");
  form = render();
  assert.equal(select(form, "Team").props.value, "second");
  select(form, assigneeLabel).props.onChange("single");
  form = render();
  assert.equal(select(form, "Team").props.value, "second");
  select(form, assigneeLabel).props.onChange("none");
  form = render();
  assert.equal(select(form, "Team").props.value, "");
  select(form, assigneeLabel).props.onChange("multiple");
  teamEntry.loading = true;
  teamEntry.loaded = false;
  teamEntry.data = [];
  form = render();
  const count = payloads.length;
  await form.props.onSubmit({ preventDefault() {} });
  assert.equal(payloads.length, count);
  teamEntry.data = [
    { id: "loaded-later", name: "Loaded later", members: [{ repositoryMemberId: "multiple" }] },
  ];
  teamEntry.loaded = true;
  teamEntry.loading = false;
  form = render();
  assert.equal(select(form, "Team").props.value, "loaded-later");
  select(form, "Team").props.onChange("");
  assert.equal(select(render(), "Team").props.value, "");
  states = [];
  form = render({
    issueId: "existing",
    initialValues: { title: "Existing", assigneeId: "multiple", teamId: "historical" },
  });
  select(form, assigneeLabel).props.onChange("single");
  assert.equal(select(render({ issueId: "existing" }), "Team").props.value, "historical");
});

test("Issue detail hides view tabs while Board and issue list retain navigation and the toolbar", () => {
  let pathname;
  const { RepoTabs } = load("src/components/layout/RepoTabs.tsx", {
    "next/link": { default: "Link" },
    "next/navigation": { usePathname: () => pathname },
    "@/hooks": { useRepoId: () => "project" },
    "@/constants": { ROUTES },
    "@/utils": { cn: (...values) => values.filter(Boolean).join(" ") },
    "@/providers/LanguageProvider": require("./helpers/i18n.mjs"),
  });
  for (const route of ["/projects/project/issues/id", "/projects/project/issues/id/"]) {
    pathname = route;
    assert.equal(RepoTabs({}), null);
  }
  for (const route of ["/projects/project/issues", "/projects/project/board"]) {
    pathname = route;
    const nodes = elements(RepoTabs({}));
    assert.equal(nodes.filter((n) => n.type === "Link").length, 2);
    assert.ok(nodes.find((n) => n.type === "nav"));
  }
});

test("detail Back always links to the Project Kanban board and uses a translated label", () => {
  const { IssueDetail } = load("src/components/issues/IssueDetail.tsx", {
    "@/hooks/useCollaborationRefresh": { useCollaborationRefresh: () => {} },
    react,
    "next/link": { default: "Link" },
    "next/navigation": { useRouter: () => ({}) },
    "@/providers/LanguageProvider": require("./helpers/i18n.mjs"),
    "@/components/ui": ui,
    "@/constants": { ROUTES, BOARD_COLUMNS: [] },
    "@/utils": { getErrorMessage: String },
    "@/hooks": {
      useRepoId: () => "project",
      useIssueId: () => "issue",
      useRepository: () => ({ repository: {} }),
      useIssue: () => ({
        issue: {
          id: "issue",
          issueCode: "TASK-001",
          number: null,
          assignees: [],
          estimateMinutes: null,
        },
      }),
    },
    "@/stores/issues.store": { useIssuesStore: (select) => select({}) },
    "./IssueHierarchy": { IssueHierarchy: "IssueHierarchy" },
    "./IssueForm": { IssueForm: "IssueForm" },
    "@/components/worklogs/IssueWorklogs": { IssueWorklogs: "IssueWorklogs" },
    "@/components/comments/IssueComments": { IssueComments: "IssueComments" },
    "@/components/sync/IssueSync": { IssueSync: "IssueSync" },
  });
  const detail = IssueDetail();
  const back = elements(detail).find((n) => n.type === "Link");
  assert.equal(back.props.href, "/projects/project/board");
  assert.equal(text(back), "Quay lại");
  assert.match(detail.props.className, /100dvh-6rem/);
});

test("all sync statuses translate in the detail badge, popover and queue for VI/ENG", () => {
  let language = "vi",
    status = "SYNCED";
  const details = () => ({
    syncStatus: status,
    retryCount: 0,
    lastSyncedAt: null,
    canRetry: false,
  });
  const store = { busy: {}, details: {}, queues: {}, loadInfo() {}, loadQueue() {} };
  const mocks = {
    react,
    "@/components/ui": ui,
    "next/link": { default: "Link" },
    "@/constants": { ROUTES },
    "@/providers/LanguageProvider": { useTranslation: () => (key) => translate(key, language) },
    "@/utils": { formatDateTime: String, getErrorMessage: String },
    "@/hooks/useSyncRefresh": { useSyncRefresh() {} },
    "@/hooks": {
      useRepoId: () => "project",
      useRepository: () => ({ repository: { providerType: "GITHUB", canManage: true } }),
    },
    "@/stores/sync.store": {
      syncKey: (...parts) => parts.join(":"),
      useSyncStore: (select) => select(store),
    },
  };
  const { IssueSync } = load("src/components/sync/IssueSync.tsx", mocks);
  const { SyncQueue } = load("src/components/sync/SyncQueue.tsx", mocks);
  const keys = {
    SYNCED: "sync.syncedWithGitHub",
    PENDING_SYNC: "sync.pendingGitHubSync",
    NEEDS_ATTENTION: "sync.syncNeedsAttention",
  };
  for (language of ["vi", "en"])
    for (status of Object.keys(keys)) {
      store.details["project:issue"] = { data: details() };
      store.queues["project:1"] = {
        data: {
          data: [{ ...details(), issueId: "issue", issueCode: "TASK-001", title: "User title" }],
          pagination: { total: 1, totalPages: 1 },
        },
      };
      const detail = IssueSync({ repoId: "project", issueId: "issue", status });
      const translated = translate(keys[status], language);
      assert.equal(
        elements(detail).filter(
          (n) => (n.type === "Button" || n.type === "dd") && text(n) === translated,
        ).length,
        2,
      );
      assert.match(text(SyncQueue()), new RegExp(translated));
      assert.doesNotMatch(text(detail), /sync\.(synced|pending|syncNeeds)/);
    }
});

test("worklog duration shares the calendar row without removing validation or author controls", async () => {
  const calls = [];
  const { WorklogForm } = load("src/components/worklogs/WorklogForm.tsx", {
    react,
    "@/components/ui": ui,
    "@/providers/LanguageProvider": require("./helpers/i18n.mjs"),
    "@/utils": { getErrorMessage: (e) => e.message },
  });
  const props = {
    members: [{ id: "me", login: "Member", isActive: true }],
    currentMemberId: "me",
    canManage: true,
    busy: false,
    onSave: async (value) => calls.push(value),
    onCancel() {},
  };
  const form = WorklogForm(props),
    nodes = elements(form);
  const row = nodes.find((n) => n.props.className?.includes("md:grid-cols-["));
  assert.equal(elements(row).filter((n) => n.type === "DateTimePicker").length, 2);
  assert.equal(elements(row).filter((n) => n.type === "output").length, 1);
  assert.ok(nodes.some((n) => n.type === "Select"));
  assert.doesNotMatch(text(form), /UTC\+7/);
  await form.props.onSubmit({ preventDefault() {} });
  assert.equal(calls.length, 0);
  const existing = {
    memberId: "me",
    member: { name: "Member" },
    startAt: "2026-11-20T01:00:00Z",
    endAt: "2026-11-20T02:30:00Z",
  };
  const edited = WorklogForm({ ...props, worklog: existing });
  await edited.props.onSubmit({ preventDefault() {} });
  assert.equal(calls.length, 1);
  assert.equal(Date.parse(calls[0].startAt), Date.parse(existing.startAt));
  assert.equal(Date.parse(calls[0].endAt), Date.parse(existing.endAt));
  assert.equal(Object.hasOwn(calls[0], "memberId"), false);
});
