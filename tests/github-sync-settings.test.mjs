import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";
const require = createRequire(import.meta.url);
function load(file, mocks) {
  const compiled = { exports: {} };
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  });
  new Function("require", "module", "exports", outputText)(
    (name) => (Object.hasOwn(mocks, name) ? mocks[name] : require(name)),
    compiled,
    compiled.exports,
  );
  return compiled.exports;
}
function mount(file, name, mocks) {
  const states = [];
  let cursor = 0;
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in states)) states[index] = initial;
      return [
        states[index],
        (next) => {
          states[index] = next;
        },
      ];
    },
    useRef(initial) {
      const index = cursor++;
      return (states[index] ??= { current: initial });
    },
    useCallback: (fn) => fn,
  };
  const component = load(file, {
    react,
    "@/components/ui": new Proxy({}, { get: (_, key) => key }),
    "@/providers/LanguageProvider": require("./helpers/i18n.mjs"),
    "@/utils": { getErrorMessage: (error) => error.message, formatDateTime: String },
    ...mocks,
  })[name];
  return (props) => {
    cursor = 0;
    return component(props);
  };
}
function elements(node) {
  if (Array.isArray(node)) return node.flatMap(elements);
  return node?.props ? [node, ...elements(node.props.children)] : [];
}
test("GitHub sync checkbox waits for API confirmation, prevents duplicate submits and retains errors", async () => {
  const calls = [];
  let settle;
  const render = mount("src/components/repositories/GithubSyncSettings.tsx", "GithubSyncSettings", {
    "@/stores/repositories.store": {
      useRepositoriesStore: (select) =>
        select({
          setGithubSync: (...args) => {
            calls.push(args);
            return new Promise((resolve, reject) => {
              settle = { resolve, reject };
            });
          },
        }),
    },
  });
  const props = { projectId: "project", enabled: true };
  const checkbox = () => elements(render(props)).find((n) => n.type === "Checkbox");
  const change = checkbox().props.onCheckedChange;
  const pending = change(false);
  await change(false);
  assert.deepEqual(calls, [["project", false]]);
  assert.equal(checkbox().props.disabled, true);
  assert.equal(checkbox().props.checked, true);
  settle.reject(Error("Permission revoked"));
  await pending;
  assert.equal(checkbox().props.checked, true);
  assert.equal(checkbox().props.disabled, false);
  assert.equal(
    elements(render(props)).find((n) => n.type === "ErrorMessage").props.message,
    "Permission revoked",
  );
  const retry = checkbox().props.onCheckedChange(false);
  assert.equal(
    elements(render(props)).find((n) => n.type === "ErrorMessage"),
    undefined,
  );
  settle.resolve();
  await retry;
  props.enabled = false;
  assert.equal(checkbox().props.checked, false);
  assert.equal(checkbox().props.id, "github-sync-project");
  assert.ok(
    elements(render(props)).some(
      (n) => n.type === "label" && n.props.htmlFor === "github-sync-project",
    ),
  );
  const resume = checkbox().props.onCheckedChange(true);
  settle.resolve();
  await resume;
  assert.deepEqual(calls.at(-1), ["project", true]);
});
test("Project store preserves sync settings on API failure and only publishes confirmed values", async () => {
  let settle;
  const project = { id: "project", providerType: "GITHUB", githubSyncEnabled: true };
  const { useRepositoriesStore: store } = load("src/stores/repositories.store.ts", {
    "@/services": {
      repositoryService: {
        setGithubSync: () =>
          new Promise((resolve, reject) => {
            settle = { resolve, reject };
          }),
      },
    },
    "@/utils": { getErrorMessage: String },
  });
  store.setState({
    repositories: [project],
    details: { project: { data: project, loaded: true } },
  });
  const request = store.getState().setGithubSync("project", false);
  assert.equal(store.getState().details.project.data.githubSyncEnabled, true);
  settle.reject(Error("Offline"));
  await assert.rejects(request, /Offline/);
  assert.equal(store.getState().repositories[0].githubSyncEnabled, true);
  const retry = store.getState().setGithubSync("project", false);
  settle.resolve({ ...project, githubSyncEnabled: false });
  await retry;
  assert.equal(store.getState().details.project.data.githubSyncEnabled, false);
  assert.equal(store.getState().repositories[0].githubSyncEnabled, false);
});
test("Sync Queue uses the refreshed API flag over a stale Project cache and blocks retry while paused", async () => {
  const calls = [];
  const result = { githubSyncEnabled: false, data: [], pagination: { total: 0, totalPages: 1 } };
  const render = mount("src/components/sync/SyncQueue.tsx", "SyncQueue", {
    "next/link": { default: "Link" },
    "@/hooks": {
      useRepoId: () => "project",
      useRepository: () => ({
        repository: { providerType: "GITHUB", canManage: true, githubSyncEnabled: true },
      }),
    },
    "@/hooks/useSyncRefresh": { useSyncRefresh() {} },
    "@/constants": { ROUTES: {} },
    "@/utils/sync": { SYNC_LABELS: {}, syncStatusClass: () => "" },
    "@/stores/sync.store": {
      syncKey: (...parts) => parts.join(":"),
      useSyncStore: (select) =>
        select({
          queues: { "project:1": { data: result } },
          busy: {},
          retry: (...args) => calls.push(args),
          loadQueue() {},
        }),
    },
  });
  const retry = () =>
    elements(render()).find((n) => n.type === "Button" && n.props.variant === undefined);
  assert.equal(retry().props.disabled, true);
  await retry().props.onClick();
  assert.deepEqual(calls, []);
  result.githubSyncEnabled = true;
  assert.equal(retry().props.disabled, false);
  assert.ok(
    elements(render()).some(
      (n) => n.type === "Link" && n.props.href === "/projects/project/settings#github-sync",
    ),
  );
});
