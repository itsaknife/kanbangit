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
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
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
const errors = { "@/utils": { getErrorMessage: (error) => error.message } };

test("AI report presets use Vietnam calendar dates and validate bounded custom periods", () => {
  const { summaryPresetRange, validSummaryRange } = load("src/utils/summaryPeriod.ts");
  const now = Date.parse("2026-11-22T18:00:00Z"); // Monday in Vietnam
  assert.deepEqual(summaryPresetRange("week", now), { from: "2026-11-23", to: "2026-11-29" });
  assert.deepEqual(summaryPresetRange("lastWeek", now), { from: "2026-11-16", to: "2026-11-22" });
  assert.deepEqual(summaryPresetRange("month", now), { from: "2026-11-01", to: "2026-11-30" });
  assert.equal(validSummaryRange({ from: "2026-11-23", to: "2026-11-23" }, now), true);
  for (const range of [
    { from: "", to: "" },
    { from: "2026-02-30", to: "2026-03-01" },
    { from: "2026-11-02", to: "2026-11-01" },
    { from: "2025-01-01", to: "2026-11-01" },
    { from: "2026-11-24", to: "2026-11-25" },
  ])
    assert.equal(validSummaryRange(range, now), false);
});

test("AI store and service send the selected dates and keep the saved report period", async () => {
  const calls = [];
  const range = { from: "2026-11-01", to: "2026-11-19" };
  const saved = { id: "new", ...range, content: "Report" };
  const { aiService } = load("src/services/ai.service.ts", {
    "./http": {
      http: {
        post: async (...args) => {
          calls.push(args);
          return saved;
        },
      },
    },
  });
  const { store } = aiStore(aiService);
  await store.getState().generate("p1", range);
  assert.deepEqual(calls, [["/projects/p1/ai/weekly-summary", range]]);
  assert.deepEqual(store.getState().byProject.p1.summary, saved);
});

test("AI report period picker switches presets without issuing requests and exposes custom calendars", () => {
  const changes = [];
  const { SummaryPeriodPicker } = load("src/components/ai/SummaryPeriodPicker.tsx", {
    "@/components/ui": { Select: "Select", DatePicker: "DatePicker" },
    "@/providers/LanguageProvider": { useTranslation: () => (key) => key },
  });
  const range = { from: "2026-11-01", to: "2026-11-19" };
  const node = SummaryPeriodPicker({
    preset: "custom",
    range,
    disabled: false,
    onChange: (...args) => changes.push(args),
  });
  function nodes(n) {
    return Array.isArray(n) ? n.flatMap(nodes) : n?.props ? [n, ...nodes(n.props.children)] : [];
  }
  const controls = nodes(node);
  const select = controls.find((c) => c.type === "Select");
  assert.equal(select.props.options.length, 4);
  select.props.onChange("custom");
  assert.deepEqual(changes[0], ["custom", range]);
  const calendars = controls.filter((c) => c.type === "DatePicker");
  assert.equal(calendars.length, 2);
  calendars[1].props.onChange("2026-11-20");
  assert.deepEqual(changes[1], ["custom", { from: range.from, to: "2026-11-20" }]);
  select.props.onChange("lastWeek");
  assert.equal(changes[2][0], "lastWeek");
  assert.notDeepEqual(changes[2][1], range);
});
test("Dashboard service forwards independent progress and logged-time filters to the real Project API", async () => {
  const calls = [];
  const { dashboardService } = load("src/services/dashboard.service.ts", {
    "./http": { http: { get: async (...args) => calls.push(args) } },
  });
  const query = {
    period: "all",
    progressPeriod: "custom",
    progressFrom: "2026-11-01",
    progressTo: "2026-11-24",
    groupBy: "week",
  };
  await dashboardService.getStats("local-project", query);
  assert.deepEqual(calls, [["/projects/local-project/dashboard", query]]);
});
test("Dashboard isolates Projects and date ranges and rejects stale responses for the same query", async () => {
  const pending = [];
  const { useDashboardStore: store, dashboardKey } = load("src/stores/dashboard.store.ts", {
    ...errors,
    "@/services/dashboard.service": {
      dashboardService: { getStats: () => new Promise((resolve) => pending.push(resolve)) },
    },
  });
  const first = store.getState().load("p1", {}),
    second = store.getState().load("p1", {}),
    other = store.getState().load("p2", { period: "week" });
  pending[1]({ role: "MEMBER", marker: "new" });
  await second;
  pending[0]({ role: "OWNER", marker: "old" });
  await first;
  pending[2]({ marker: "p2" });
  await other;
  assert.equal(store.getState().entries[dashboardKey("p1", {})].data.marker, "new");
  assert.equal(store.getState().entries[dashboardKey("p2", { period: "week" })].data.marker, "p2");
  assert.equal(
    dashboardKey("p1", { period: "all", groupBy: "day" }),
    dashboardKey("p1", { groupBy: "day", period: "all" }),
  );
});
test("permission loss removes cached Project-wide Dashboard data instead of keeping it visible", async () => {
  let fail = false;
  const { useDashboardStore: store, dashboardKey } = load("src/stores/dashboard.store.ts", {
    ...errors,
    "@/services/dashboard.service": {
      dashboardService: {
        getStats: async () => {
          if (fail) throw Error("Forbidden");
          return { role: "OWNER" };
        },
      },
    },
  });
  await store.getState().load("p1", {});
  fail = true;
  await store.getState().load("p1", {});
  assert.equal(store.getState().entries[dashboardKey("p1", {})].data, undefined);
  assert.equal(store.getState().entries[dashboardKey("p1", {})].error, "Forbidden");
});
function aiStore(service) {
  class ApiError extends Error {
    constructor(status) {
      super("API");
      this.status = status;
    }
  }
  return {
    ApiError,
    store: load("src/stores/ai.store.ts", {
      ...errors,
      "@/services/ai.service": { aiService: service },
      "@/services/http": { ApiError },
    }).useAiStore,
  };
}
test("summary generation ignores slow pre-generation GET and deduplicates repeated clicks", async () => {
  let finishGet,
    finishGenerate,
    calls = 0;
  const { store } = aiStore({
    getLatestSummary: () =>
      new Promise((done) => {
        finishGet = done;
      }),
    generateSummary: () => {
      calls++;
      return new Promise((done) => {
        finishGenerate = done;
      });
    },
  });
  const loading = store.getState().load("p1"),
    generating = store.getState().generate("p1");
  await store.getState().generate("p1");
  finishGenerate({ id: "new" });
  await generating;
  finishGet({ id: "old" });
  await loading;
  assert.equal(calls, 1);
  assert.equal(store.getState().byProject.p1.summary.id, "new");
});
test("AI generation failure retains the last saved report and reports the failure", async () => {
  const { store } = aiStore({
    getLatestSummary: async () => ({ id: "saved" }),
    generateSummary: async () => {
      throw Error("AI unavailable");
    },
  });
  await store.getState().load("p1");
  await store.getState().generate("p1");
  assert.equal(store.getState().byProject.p1.summary.id, "saved");
  assert.equal(store.getState().byProject.p1.generateError, "AI unavailable");
  assert.equal(store.getState().byProject.p1.generating, false);
});
test("missing summary is an empty state while permission loss clears cached report content", async () => {
  let error;
  const f = aiStore({
    getLatestSummary: async () => {
      if (error) throw error;
      return { id: "saved" };
    },
  });
  await f.store.getState().load("p1");
  error = new f.ApiError(403);
  await f.store.getState().load("p1");
  assert.equal(f.store.getState().byProject.p1.summary, null);
  assert.ok(f.store.getState().byProject.p1.error);
  error = new f.ApiError(404);
  await f.store.getState().load("p1");
  assert.equal(f.store.getState().byProject.p1.error, null);
});
test("optional duplicate check failure is fail-soft and late checks cannot overwrite a newer draft", async () => {
  let resolve;
  const f = aiStore({
    checkDuplicate: async (_id, payload) => {
      if (payload.title === "old")
        return new Promise((done) => {
          resolve = done;
        });
      throw Error("Quota");
    },
  });
  const old = f.store.getState().check("p1", { title: "old" });
  assert.equal(await f.store.getState().check("p1", { title: "new" }), null);
  resolve({ isDuplicate: true, candidates: [{ issueId: "old" }] });
  await old;
  assert.equal(f.store.getState().drafts[JSON.stringify(["p1", "default"])].result, null);
  assert.equal(f.store.getState().drafts[JSON.stringify(["p1", "default"])].checking, false);
});

test("duplicate warnings are isolated per form and cleanup cannot restore a closed draft", async () => {
  let finish;
  const f = aiStore({
    checkDuplicate: async (_id, payload) =>
      payload.title === "slow"
        ? new Promise((done) => {
            finish = done;
          })
        : { isDuplicate: true, candidates: [{ issueId: payload.title }] },
  });
  await f.store.getState().check("p1", { title: "child" }, "create-child");
  assert.equal(f.store.getState().drafts[JSON.stringify(["p1", "edit-parent"])], undefined);
  const pending = f.store.getState().check("p1", { title: "slow" }, "edit-parent");
  f.store.getState().reset("p1", "edit-parent");
  finish({ isDuplicate: true, candidates: [{ issueId: "old" }] });
  await pending;
  assert.equal(f.store.getState().drafts[JSON.stringify(["p1", "edit-parent"])], undefined);
  assert.equal(
    f.store.getState().drafts[JSON.stringify(["p1", "create-child"])].result.candidates[0].issueId,
    "child",
  );
});

const statuses = [
  "todo",
  "in_progress",
  "done",
  "verified",
  "closed",
  "reopen",
  "rejected",
  "paused",
  "canceled",
].map((status) => ({ status, count: 0, percentage: 0 }));
function dashboardData(role) {
  const base = {
    role,
    progress: { percentage: 0, completed: 0, total: 0, series: [] },
    time: { totalMinutes: 0, daily: [] },
    deadlines: { upcoming: [], overdue: [] },
  };
  return role === "OWNER"
    ? {
        ...base,
        workload: [],
        unassigned: { id: null, total: 0, name: "Unassigned", statuses },
        trackers: {
          counters: { total: 0, open: 0, completed: 0, unassigned: 0, canceled: 0 },
          statuses,
          byTracker: [],
        },
      }
    : { ...base, myIssues: [], statuses };
}
test("Owner and Member render exactly their five analytics sections and only Owner mounts Project-wide AI", () => {
  const React = require("react"),
    { renderToStaticMarkup } = require("react-dom/server");
  const { translate } = load("src/utils/translate.ts");
  for (const role of ["OWNER", "MEMBER"]) {
    let aiCalls = 0;
    const state = {
      stats: dashboardData(role),
      loading: false,
      query: {},
      setQuery() {},
      reload() {},
    };
    const block = ({ children }) => React.createElement("div", null, children);
    const Component = load("src/components/dashboard/DashboardOverview.tsx", {
      "@/providers/LanguageProvider": {
        useTranslation: () => (key) => translate(key, "en"),
        useLanguage: () => ({ language: "en" }),
      },
      "@/hooks": { useRepoId: () => "p1", useDashboard: () => state },
      "@/components/ui": { Button: block, ErrorMessage: block, Spinner: block, Select: block },
      "@/components/ai": {
        WeeklySummaryPanel: () => {
          aiCalls++;
          return null;
        },
      },
      "@/constants": {
        STATUS_TITLES: Object.fromEntries(statuses.map((s) => [s.status, "common.status"])),
      },
      "@/utils/worklog": { formatDuration: () => "0 min" },
      "@/utils/dashboard": { DASHBOARD_COLORS: {} },
      "./DashboardFilters": { DashboardFilters: () => null },
      "./MemberWorkloadChart": { MemberWorkloadChart: () => null },
      "./DashboardIssueList": { DashboardIssueList: () => null },
      "./DashboardCharts": { ProgressChart: () => null, TimeChart: () => null },
    }).DashboardOverview;
    const html = renderToStaticMarkup(React.createElement(Component));
    assert.equal((html.match(/<section/g) ?? []).length, 5);
    assert.equal(aiCalls, role === "OWNER" ? 1 : 0);
    assert.doesNotMatch(html, /dashboard\.|Team analytics/);
    if (role === "MEMBER") {
      assert.match(html, /My issues/);
      assert.doesNotMatch(html, /Member workload|Tracker analytics/);
    } else {
      assert.match(html, /Member workload/);
      assert.match(html, /Tracker analytics/);
    }
  }
});
test("workload bars use a common count scale, retain zero members and show count/percentage tooltips", () => {
  const React = require("react"),
    { renderToStaticMarkup } = require("react-dom/server");
  const Component = load("src/components/dashboard/MemberWorkloadChart.tsx", {
    "@/providers/LanguageProvider": require("./helpers/i18n.mjs"),
    "@/constants": {
      STATUS_TITLES: Object.fromEntries(statuses.map((s) => [s.status, "common.toDo"])),
    },
  }).MemberWorkloadChart;
  const member = (id, total) => ({
    id,
    name: id,
    total,
    statuses: statuses.map((s, i) => ({ ...s, count: i === 0 ? total : 0 })),
  });
  const html = renderToStaticMarkup(
    React.createElement(Component, {
      data: [member("Big", 4), member("Small", 2), member("Zero", 0)],
      unassigned: member(null, 0),
    }),
  );
  assert.match(html, /width:50%/);
  assert.match(html, /width:100%/);
  assert.match(html, /Zero/);
  assert.match(html, /2 \(100.0%\)/);
});

test("create Issue proceeds after an AI outage; a duplicate suggestion requires an explicit create-anyway action", async () => {
  for (const duplicate of [false, true]) {
    const calls = [];
    const f = aiStore({
      checkDuplicate: async () => {
        if (!duplicate) throw Error("AI down");
        return {
          isDuplicate: true,
          candidates: [{ issueId: "existing", title: "Possible duplicate", reason: "Same issue" }],
        };
      },
    });
    const Form = load("src/components/issues/IssueForm.tsx", {
      react: {
        useState: (value) => [typeof value === "function" ? value() : value, () => {}],
        useEffect() {},
      },
      "@/providers/LanguageProvider": require("./helpers/i18n.mjs"),
      "@/components/ui": new Proxy({}, { get: (_, key) => key }),
      "@/components/repositories/TrackerIcon": { TrackerIcon: "TrackerIcon" },
      "./DuplicateWarning": { DuplicateWarning: "DuplicateWarning" },
      "@/constants": { BOARD_COLUMNS: [] },
      "@/utils": { getErrorMessage: String },
      "@/hooks": {
        useRepoId: () => "p1",
        useAssignees: () => ({ assignees: [] }),
        useDuplicateCheck: () => ({
          result: f.store.getState().drafts[JSON.stringify(["p1", "default"])]?.result,
          checking: false,
          check: (payload) => f.store.getState().check("p1", payload),
          reset() {},
        }),
      },
      "@/stores/teams.store": { useTeamsStore: (select) => select({ byProject: {}, load() {} }) },
      "@/stores/trackers.store": {
        useTrackersStore: (select) =>
          select({
            byRepository: {
              p1: { items: [{ id: "tracker", name: "Task", prefix: "TASK", isActive: true }] },
            },
            fetch() {},
          }),
      },
      "@/stores/issues.store": {
        useIssuesStore: (select) =>
          select({ byRepository: { p1: { loaded: true, issues: [] } }, fetchIssues() {} }),
      },
    }).IssueForm;
    const props = {
      initialValues: { title: "New Issue" },
      checkDuplicate: true,
      submitLabel: "Create",
      onSubmit: async (payload) => calls.push(payload),
      onCancel() {},
    };
    await Form(props).props.onSubmit({ preventDefault() {} });
    assert.equal(calls.length, duplicate ? 0 : 1);
    if (duplicate) {
      const elements = (node) =>
        Array.isArray(node)
          ? node.flatMap(elements)
          : node?.props
            ? [node, ...elements(node.props.children)]
            : [];
      await elements(Form(props))
        .find((node) => node.type === "DuplicateWarning")
        .props.onConfirm();
      assert.equal(calls.length, 1);
    }
  }
});
