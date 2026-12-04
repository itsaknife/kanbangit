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

test("notification preferences display API email opt-in values with all in-app categories enabled", () => {
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const { translate } = load("src/utils/translate.ts");
  for (const language of ["vi", "en"]) {
    for (const optedIn of [false, true]) {
      const data = {
        assignment: true,
        mention: true,
        status: true,
        deadline: true,
        emailAssignment: false,
        emailMention: false,
        emailStatus: optedIn,
        emailDeadline: false,
        retentionDays: optedIn ? 30 : null,
      };
      const state = {
        byProject: { p1: { data, loading: false, saving: false } },
        load() {},
        save() {},
      };
      const block = ({ children }) => React.createElement("div", null, children);
      const { NotificationPreferences } = load(
        "src/components/notifications/NotificationPreferences.tsx",
        {
          "@/providers/LanguageProvider": {
            useTranslation: () => (key, values) => translate(key, language, values),
          },
          "@/hooks": { useRepoId: () => "p1" },
          "@/stores/notification-preferences.store": {
            useNotificationPreferencesStore: (selector) => selector(state),
          },
          "@/components/ui": {
            Button: block,
            Spinner: block,
            ErrorMessage: block,
            Checkbox: ({ id, checked }) =>
              React.createElement("input", { id, type: "checkbox", checked, readOnly: true }),
            Select: ({ options, value, ...props }) =>
              React.createElement(
                "select",
                { ...props, value, onChange() {} },
                options.map((option) =>
                  React.createElement(
                    "option",
                    { key: option.value, value: option.value },
                    option.label,
                  ),
                ),
              ),
          },
        },
      );
      const html = renderToStaticMarkup(React.createElement(NotificationPreferences));
      const inputs = html.match(/<input[^>]+>/g);
      assert.equal(inputs.length, 8);
      for (const input of inputs) {
        const key = input.match(/id="preference-([^"]+)"/)[1];
        assert.equal(input.includes('checked=""'), data[key]);
      }
      assert.ok(html.includes(translate("notifications.emailDisabledByDefault", language)));
      assert.ok(html.includes(translate("notifications.retentionTitle", language)));
      assert.match(html, new RegExp(`value="${data.retentionDays ?? "never"}" selected=""`));
      assert.equal((html.match(/<option /g) ?? []).length, 5);
      assert.doesNotMatch(html, /notifications\.[a-zA-Z]/);
    }
  }
});

test("retention preference API preserves the selected age and nullable opt-out without sending server metadata", async () => {
  const calls = [];
  const data = {
    assignment: true,
    mention: true,
    status: true,
    deadline: true,
    emailAssignment: false,
    emailMention: false,
    emailStatus: false,
    emailDeadline: false,
    retentionDays: 14,
  };
  const { notificationPreferencesService } = load(
    "src/services/notification-preferences.service.ts",
    {
      "./http": {
        http: {
          get: async () => ({ ...data, id: "internal", userId: "owner", projectId: "p1" }),
          patch: async (...args) => {
            calls.push(args);
            return args[1];
          },
        },
      },
    },
  );
  assert.deepEqual(await notificationPreferencesService.get("p1"), data);
  assert.deepEqual(
    await notificationPreferencesService.update("p1", {
      ...data,
      retentionDays: null,
      id: "untrusted",
    }),
    { ...data, retentionDays: null },
  );
  assert.deepEqual(calls, [
    ["/projects/p1/notification-preferences", { ...data, retentionDays: null }],
  ]);
});

test("retention preferences save through the store, preserve failed drafts and isolate project changes", async () => {
  let project = "p1",
    index = 0,
    succeeds = false;
  let pending;
  const values = [],
    calls = [];
  const data = {
    assignment: true,
    mention: true,
    status: true,
    deadline: true,
    emailAssignment: false,
    emailMention: false,
    emailStatus: false,
    emailDeadline: false,
    retentionDays: null,
  };
  const store = {
    byProject: { p1: { data }, p2: { data: { ...data, retentionDays: 90 } } },
    load() {},
    async save(id, payload) {
      calls.push([id, payload]);
      return pending ?? succeeds;
    },
  };
  const { NotificationPreferences } = load(
    "src/components/notifications/NotificationPreferences.tsx",
    {
      react: {
        useEffect() {},
        useState(initial) {
          const key = index++;
          if (!(key in values)) values[key] = initial;
          return [
            values[key],
            (next) => {
              values[key] = typeof next === "function" ? next(values[key]) : next;
            },
          ];
        },
      },
      "@/hooks": { useRepoId: () => project },
      "@/providers/LanguageProvider": { useTranslation: () => (key) => key },
      "@/stores/notification-preferences.store": {
        useNotificationPreferencesStore: (select) => select(store),
      },
      "@/components/ui": new Proxy({}, { get: (_, name) => name }),
    },
  );
  const nodes = (node) =>
    Array.isArray(node)
      ? node.flatMap(nodes)
      : node?.props
        ? [node, ...nodes(node.props.children)]
        : [];
  const render = () => {
    index = 0;
    return nodes(NotificationPreferences());
  };
  let tree = render();
  tree.find((node) => node.type === "Select").props.onChange("7");
  tree = render();
  await tree.find((node) => node.type === "form").props.onSubmit({ preventDefault() {} });
  assert.equal(calls[0][0], "p1");
  assert.deepEqual(calls[0][1], { ...data, retentionDays: 7 });
  assert.equal(render().find((node) => node.type === "Select").props.value, "7");
  project = "p2";
  assert.equal(render().find((node) => node.type === "Select").props.value, "90");
  tree = render();
  tree.find((node) => node.type === "Select").props.onChange("never");
  tree = render();
  succeeds = true;
  await tree.find((node) => node.type === "form").props.onSubmit({ preventDefault() {} });
  assert.deepEqual(calls[1], ["p2", { ...data, retentionDays: null }]);
  project = "p1";
  tree = render();
  tree.find((node) => node.type === "Select").props.onChange("14");
  let finish;
  pending = new Promise((resolve) => {
    finish = resolve;
  });
  tree = render();
  const saving = tree.find((node) => node.type === "form").props.onSubmit({ preventDefault() {} });
  project = "p2";
  tree = render();
  tree.find((node) => node.type === "Select").props.onChange("30");
  finish(true);
  await saving;
  assert.equal(render().find((node) => node.type === "Select").props.value, "30");
});

test("notification deletion sends explicit scopes, keeps rows on API failure and refreshes unread counts", async () => {
  const calls = [];
  let fail = true;
  const { notificationService } = load("src/services/notification.service.ts", {
    "./http": {
      http: {
        delete: async (...args) => {
          calls.push(args);
          if (fail) throw Error("Offline");
        },
      },
    },
  });
  const { useNotificationsStore: store } = load("src/stores/notifications.store.ts", {
    ...errors,
    "@/services/notification.service": {
      notificationService: {
        ...notificationService,
        list: async () => ({ data: [], unreadCount: 0 }),
      },
    },
  });
  store.setState({ data: [{ id: "a", readAt: null }], unreadCount: 1 });
  assert.equal(await store.getState().remove([]), false);
  assert.equal(calls.length, 0);
  assert.equal(await store.getState().remove(["a"], true), false);
  assert.equal(store.getState().data.length, 1);
  assert.equal(store.getState().unreadCount, 1);
  fail = false;
  await store.getState().remove(["a"]);
  assert.deepEqual(calls.at(-1), ["/notifications", { scope: "SELECTED", ids: ["a"] }]);
  await store.getState().remove();
  assert.deepEqual(calls.at(-1), ["/notifications", { scope: "ALL" }]);
  assert.equal(store.getState().unreadCount, 0);
  assert.equal(store.getState().deleting, false);
});

test("a notification poll started before deletion cannot restore dismissed rows", async () => {
  const responses = [];
  const { useNotificationsStore: store } = load("src/stores/notifications.store.ts", {
    ...errors,
    "@/services/notification.service": {
      notificationService: {
        list: () => new Promise((resolve) => responses.push(resolve)),
        removeMany: async () => {},
      },
    },
  });
  const poll = store.getState().load();
  const deletion = store.getState().remove(["a"]);
  await Promise.resolve();
  responses[1]({ data: [], unreadCount: 0 });
  await deletion;
  responses[0]({ data: [{ id: "a", readAt: null }], unreadCount: 1 });
  await poll;
  assert.deepEqual(store.getState().data, []);
  assert.equal(store.getState().unreadCount, 0);
});

test("Project notifications reject old responses after switching scope and mutations retain their original Project", async () => {
  const requests = [],
    mutations = [];
  const { useNotificationsStore: store } = load("src/stores/notifications.store.ts", {
    ...errors,
    "@/services/notification.service": {
      notificationService: {
        list: (id) => new Promise((resolve) => requests.push({ id, resolve })),
        removeMany: async (ids, projectId) => mutations.push({ ids, projectId }),
        readAll: async (id) => mutations.push({ readAll: id }),
        counts: async () => ({ p2: 5 }),
      },
    },
  });
  const first = store.getState().load("p1");
  const second = store.getState().load("p2");
  requests[1].resolve({ data: [{ id: "b", repositoryId: "p2" }], unreadCount: 5 });
  await second;
  requests[0].resolve({ data: [{ id: "a", repositoryId: "p1" }], unreadCount: 9 });
  await first;
  assert.equal(store.getState().projectId, "p2");
  assert.equal(store.getState().unreadCount, 5);
  assert.equal(store.getState().data[0].id, "b");
  const deletion = store.getState().remove();
  await Promise.resolve();
  assert.deepEqual(mutations[0], { ids: undefined, projectId: "p2" });
  requests[2].resolve({ data: [], unreadCount: 0 });
  await deletion;
  const read = store.getState().readAll();
  await Promise.resolve();
  assert.deepEqual(mutations[1], { readAll: "p2" });
  requests[3].resolve({ data: [], unreadCount: 0 });
  await read;
});

test("Workspace notification badges hide zero counts and cap their visible label at 99+", () => {
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  let count = 0;
  const { ProjectNotificationBadge } = load(
    "src/components/notifications/ProjectNotificationBadge.tsx",
    {
      "@/stores/notifications.store": {
        useNotificationsStore: (select) => select({ counts: { p1: count } }),
      },
      "@/providers/LanguageProvider": {
        useTranslation: () => (_key, values) => `${values.value0} unread`,
      },
      "@/components/ui": { Tooltip: ({ children }) => children },
    },
  );
  assert.equal(
    renderToStaticMarkup(React.createElement(ProjectNotificationBadge, { projectId: "p1" })),
    "",
  );
  count = 120;
  const html = renderToStaticMarkup(
    React.createElement(ProjectNotificationBadge, { projectId: "p1" }),
  );
  assert.match(html, /99\+/);
  assert.match(html, /120 unread/);
});

test("Header mounts notifications only inside a Project and keys the popup by Project ID", () => {
  let repoId;
  const { Header } = load("src/components/layout/Header.tsx", {
    "@/components/ui": new Proxy({}, { get: (_, name) => name }),
    react: { useState: (value) => [value, () => {}] },
    "next/navigation": { useParams: () => ({ repoId }) },
    "@/providers/LanguageProvider": { useTranslation: () => (key) => key },
    "@/components/ui/Tooltip": { Tooltip: "Tooltip" },
    "@/hooks": { useAuth: () => ({ user: { login: "user" } }) },
    "@/constants": { ROUTES: { repositories: "/workspace", settings: "/settings" } },
    "@/components/repositories/RepositorySwitcher": { RepositorySwitcher: "RepositorySwitcher" },
    "@/components/auth/LogoutButton": { LogoutButton: "LogoutButton" },
    "@/components/notifications/MentionNotifications": {
      MentionNotifications: "MentionNotifications",
    },
    "@/components/auth/PreferenceControls": {
      ThemeOptions: "ThemeOptions",
      LanguageOptions: "LanguageOptions",
    },
    "./ThemeToggle": { ThemeToggle: "ThemeToggle" },
  });
  const nodes = (node) =>
    Array.isArray(node)
      ? node.flatMap(nodes)
      : node?.props
        ? [node, ...nodes(node.props.children)]
        : [];
  assert.ok(!nodes(Header()).some((node) => node.type === "MentionNotifications"));
  repoId = "p1";
  const popup = nodes(Header()).find((node) => node.type === "MentionNotifications");
  assert.equal(popup.props.projectId, "p1");
  assert.equal(popup.key, "p1");
});

test("Workspace routes preserve existing Project URLs and redirect old list/settings URLs", async () => {
  const { ROUTES } = load("src/constants/routes.ts");
  assert.equal(ROUTES.repositories, "/workspace");
  assert.equal(ROUTES.board("p1"), "/projects/p1/board");
  const config = load("next.config.ts").default;
  const redirects = await config.redirects();
  for (const source of ["/projects", "/repositories"])
    assert.equal(redirects.find((row) => row.source === source).destination, "/workspace");
  assert.equal(
    redirects.find((row) => row.source === "/projects/:id/notifications").destination,
    "/projects/:id/settings/notifications",
  );
});

test("Workspace navigation labels and legacy aliases resolve consistently in VI/ENG while Project entities keep their name", () => {
  const { translate } = load("src/utils/translate.ts");
  for (const language of ["vi", "en"]) {
    const title = language === "vi" ? "Không gian làm việc" : "Workspace";
    for (const key of [
      "common.workspace",
      "common.allProjects",
      "common.yourProjects",
      "repositories.workspaceTitle",
      "repositories.pageTitle",
      "repositories.allProjects",
    ])
      assert.equal(translate(key, language), title);
    for (const key of [
      "common.backToWorkspace",
      "common.backToProjects",
      "auth.backToProjects",
      "common.kanbangitHome",
    ]) {
      assert.ok(
        translate(key, language).includes(
          language === "vi" ? "không gian làm việc" : "Workspace",
        ) || translate(key, language).includes("Không gian làm việc"),
      );
    }
    assert.match(translate("repositories.createProject", language), /[Pp]roject/);
    assert.match(translate("common.projectSettings", language), /[Pp]roject/);
  }
});

test("notification checkbox selection changes clear-all into delete-selected without marking rows as read", async () => {
  const values = [true, null, []];
  let index = 0;
  const calls = [];
  const store = {
    projectId: "project",
    data: [
      { id: "a", repositoryId: "project" },
      { id: "b", repositoryId: "project" },
    ],
    unreadCount: 2,
    loading: false,
    error: null,
    deleting: false,
    remove: async (...args) => {
      calls.push(args);
      return true;
    },
    read: async () => calls.push("read"),
    load() {},
    readAll() {},
  };
  const { MentionNotifications } = load("src/components/notifications/MentionNotifications.tsx", {
    ...errors,
    react: {
      useCallback: (fn) => fn,
      useEffect() {},
      useState: () => {
        const key = index++;
        return [
          values[key],
          (value) => {
            values[key] = typeof value === "function" ? value(values[key]) : value;
          },
        ];
      },
    },
    "@/components/ui": new Proxy({}, { get: (_, name) => name }),
    "@/providers/LanguageProvider": { useTranslation: () => (key) => key },
    "@/stores/notifications.store": { useNotificationsStore: (select) => select(store) },
    "./NotificationRow": { NotificationRow: "NotificationRow" },
  });
  function nodes(n) {
    return Array.isArray(n) ? n.flatMap(nodes) : n?.props ? [n, ...nodes(n.props.children)] : [];
  }
  const render = () => {
    index = 0;
    return nodes(MentionNotifications({ projectId: "project" }));
  };
  let tree = render();
  assert.equal(
    tree
      .filter((n) => n.type === "Button")
      .at(-1)
      .props.children.at(-1),
    "notifications.deleteAll",
  );
  tree.find((n) => n.type === "NotificationRow").props.onSelect(true);
  assert.deepEqual(calls, []);
  tree = render();
  const remove = tree.filter((n) => n.type === "Button").at(-1);
  assert.equal(remove.props.children.at(-1), "notifications.deleteSelected");
  await remove.props.onClick();
  assert.deepEqual(calls, [[["a"]]]);
  assert.deepEqual(values[2], []);
});

test("manual logout requires confirmation, permits cancellation and prevents duplicate submissions", async () => {
  const values = [false, false, null],
    pending = { current: false };
  let index = 0,
    calls = 0,
    finish;
  const { LogoutButton } = load("src/components/auth/LogoutButton.tsx", {
    react: {
      useState: () => {
        const key = index++;
        return [
          values[key],
          (next) => {
            values[key] = next;
          },
        ];
      },
      useRef: () => pending,
    },
    "@/components/ui": new Proxy({}, { get: (_, name) => name }),
    "@/providers/LanguageProvider": { useTranslation: () => (key) => key },
    "@/hooks": {
      useAuth: () => ({
        logout: () => {
          calls++;
          return new Promise((resolve) => {
            finish = resolve;
          });
        },
      }),
    },
    ...errors,
  });
  function nodes(n) {
    return Array.isArray(n) ? n.flatMap(nodes) : n?.props ? [n, ...nodes(n.props.children)] : [];
  }
  const render = () => {
    index = 0;
    return nodes(LogoutButton());
  };
  let buttons = render().filter((n) => n.type === "Button");
  buttons[0].props.onClick();
  assert.equal(values[0], true);
  assert.equal(calls, 0);
  buttons = render().filter((n) => n.type === "Button");
  buttons[1].props.onClick();
  assert.equal(values[0], false);
  assert.equal(calls, 0);
  buttons[0].props.onClick();
  buttons = render().filter((n) => n.type === "Button");
  const first = buttons[2].props.onClick();
  await buttons[2].props.onClick();
  assert.equal(calls, 1);
  render()
    .find((n) => n.type === "Modal")
    .props.onClose();
  assert.equal(values[0], true);
  finish();
  await first;
  assert.equal(values[0], false);
  assert.equal(values[1], false);
});

test("logout failure keeps the confirmation open and exposes the request error", async () => {
  const values = [true, false, null];
  let index = 0;
  const { LogoutButton } = load("src/components/auth/LogoutButton.tsx", {
    react: {
      useState: () => {
        const key = index++;
        return [
          values[key],
          (next) => {
            values[key] = next;
          },
        ];
      },
      useRef: () => ({ current: false }),
    },
    "@/components/ui": new Proxy({}, { get: (_, name) => name }),
    "@/providers/LanguageProvider": { useTranslation: () => (key) => key },
    "@/hooks": {
      useAuth: () => ({
        logout: async () => {
          throw Error("Offline");
        },
      }),
    },
    ...errors,
  });
  function nodes(n) {
    return Array.isArray(n) ? n.flatMap(nodes) : n?.props ? [n, ...nodes(n.props.children)] : [];
  }
  const confirm = nodes(LogoutButton()).filter((n) => n.type === "Button")[2];
  await confirm.props.onClick();
  assert.equal(values[0], true);
  assert.equal(values[2], "Offline");
  assert.equal(values[1], false);
});

test("notification rows show one issue code, category and unread status while preserving the destination", () => {
  const React = require("react"),
    { renderToStaticMarkup } = require("react-dom/server");
  const { NotificationRow } = load("src/components/notifications/NotificationRow.tsx", {
    "@/components/ui": { Button: () => null, Checkbox: () => null },
    "@/utils": {
      cn: (...classes) => classes.filter(Boolean).join(" "),
      formatDateTime: (value) => value,
    },
    "@/providers/LanguageProvider": {
      useTranslation: () => (key, values) =>
        load("src/utils/translate.ts").translate(key, "en", values),
    },
    "next/link": { default: ({ children, ...props }) => React.createElement("a", props, children) },
  });
  const item = {
    id: "n",
    repositoryId: "p",
    issueId: "issue",
    commentId: null,
    type: "DEADLINE",
    title: "TASK-006: deadline reminder",
    message: "TASK-006: Đã quá hạn.",
    readAt: null,
    createdAt: "2026-11-18T11:06:00Z",
    issue: { id: "issue", issueCode: "TASK-006", title: "Deploy the demo" },
  };
  const html = renderToStaticMarkup(React.createElement(NotificationRow, { item, onOpen() {} }));
  assert.equal((html.match(/TASK-006/g) ?? []).length, 1);
  assert.match(html, /Deploy the demo/);
  assert.match(html, /Unread/);
  assert.match(html, /Overdue\./);
  assert.doesNotMatch(html, /Đã quá hạn/);
  assert.match(html, /\/projects\/p\/issues\/issue/);
  assert.doesNotMatch(
    renderToStaticMarkup(
      React.createElement(NotificationRow, {
        item: { ...item, readAt: item.createdAt },
        onOpen() {},
      }),
    ),
    /aria-label="Unread"/,
  );
});

test("stored notification system messages localize on language change without translating user content", () => {
  const { notificationMessage } = load("src/utils/notification.ts");
  const { translate } = load("src/utils/translate.ts");
  const issue = { issueCode: "TASK-006", title: "Tiêu đề tiếng Việt của người dùng" };
  const en = (key, values) => translate(key, "en", values),
    vi = (key, values) => translate(key, "vi", values);
  for (const [raw, english] of [
    ["Đã quá hạn.", "Overdue."],
    ["Đến hạn hôm nay.", "Due today."],
    ["Đến hạn vào ngày mai.", "Due tomorrow."],
  ]) {
    const item = { type: "DEADLINE", issue, message: `TASK-006: ${raw}` };
    assert.equal(notificationMessage(item, en), english);
    assert.equal(notificationMessage(item, vi), raw);
  }
  assert.equal(
    notificationMessage(
      {
        type: "ASSIGNMENT",
        issue,
        message: "TASK-006: Người được giao việc đã thay đổi (chưa phân công).",
      },
      en,
    ),
    "This issue is unassigned.",
  );
  const status = notificationMessage(
    { type: "STATUS", issue, message: "TASK-006: Trạng thái thay đổi từ Cần làm sang Hoàn thành." },
    en,
  );
  assert.match(status, /Status changed from/);
  assert.doesNotMatch(status, /TASK-006|Cần làm|Hoàn thành/);
  assert.equal(
    notificationMessage(
      {
        type: "MENTION",
        issue,
        message: `Trần Huy đã nhắc đến bạn trong bình luận của TASK-006: ${issue.title}.`,
      },
      en,
    ),
    "Trần Huy mentioned you in a comment.",
  );
  assert.equal(
    notificationMessage(
      { type: "PROJECT_MEMBER", message: "Bạn đã được thêm vào Project Dự án nội bộ." },
      en,
    ),
    "You were added to Project Dự án nội bộ.",
  );
  const custom = { type: "MENTION", issue, message: "Ghi chú tự do TASK-006: Đã quá hạn." };
  assert.equal(notificationMessage(custom, en), custom.message);
  assert.equal(issue.title, "Tiêu đề tiếng Việt của người dùng");
});

test("invitation row actions dispatch resend or cancellation and disable actions while busy", async () => {
  for (const busy of [false, true]) {
    const actions = [];
    const { InvitationActions } = load("src/components/invitations/InvitationActions.tsx", {
      react: { useState: () => [true, () => actions.push("closed")] },
      "@/components/ui": new Proxy({}, { get: (_, name) => name }),
      "@/providers/LanguageProvider": { useTranslation: () => (key) => key },
    });
    function nodes(n) {
      return Array.isArray(n) ? n.flatMap(nodes) : n?.props ? [n, ...nodes(n.props.children)] : [];
    }
    const tree = nodes(
      InvitationActions({
        email: "invited@example.com",
        busy,
        onResend: async () => {
          actions.push("resend");
          return true;
        },
        onCancel: () => actions.push("confirm-cancel"),
      }),
    );
    const buttons = tree.filter((n) => n.type === "Button");
    assert.equal(buttons.length, 3);
    assert.ok(buttons.every((button) => button.props.disabled === busy));
    if (!busy) {
      await buttons[1].props.onClick();
      assert.deepEqual(actions, ["closed", "resend"]);
      actions.length = 0;
      buttons[2].props.onClick();
      assert.deepEqual(actions, ["closed", "confirm-cancel"]);
    }
  }
});

test("settings navigation prevents fragment jumps and explicitly scrolls the target smoothly", () => {
  const previousWindow = globalThis.window,
    previousDocument = globalThis.document;
  const calls = [];
  let reduced = false;
  const target = {
    setAttribute: (...args) => calls.push(["attribute", ...args]),
    focus: (options) => calls.push(["focus", options]),
    scrollIntoView: (options) => calls.push(["scroll", options]),
  };
  globalThis.document = { getElementById: (id) => (id === "profile" ? target : null) };
  globalThis.window = {
    matchMedia: () => ({ matches: reduced }),
    location: { hash: "" },
    history: {
      state: { existing: true },
      pushState: (...args) => calls.push(["history", ...args]),
    },
  };
  try {
    const { navigateSettingsSection } = load("src/utils/settingsNavigation.ts");
    const event = { button: 0, preventDefault: () => calls.push(["prevent"]) };
    assert.equal(navigateSettingsSection(event, "profile"), true);
    assert.deepEqual(
      calls.find((c) => c[0] === "scroll"),
      ["scroll", { behavior: "smooth", block: "start" }],
    );
    assert.deepEqual(
      calls.find((c) => c[0] === "focus"),
      ["focus", { preventScroll: true }],
    );
    assert.deepEqual(calls.at(-1), ["history", { existing: true }, "", "#profile"]);
    assert.equal(calls[0][0], "prevent");
    calls.length = 0;
    reduced = true;
    navigateSettingsSection(event, "profile");
    assert.equal(calls.find((c) => c[0] === "scroll")[1].behavior, "instant");
    calls.length = 0;
    assert.equal(navigateSettingsSection({ ...event, ctrlKey: true }, "profile"), false);
    assert.equal(navigateSettingsSection(event, "missing"), false);
    assert.deepEqual(calls, []);
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});

test("account deletion requires a loaded plan, retains errors and submits only through its service", async () => {
  const calls = [];
  let fail = true;
  const { useAccountDeletionStore: store } = load("src/stores/account-deletion.store.ts", {
    ...errors,
    "@/services/account-deletion.service": {
      accountDeletionService: {
        plan: async () => [{ id: "p", name: "Project", successors: [] }],
        remove: async (payload) => {
          calls.push(payload);
          if (fail) throw Error("Owner changed");
          return { deleted: true };
        },
      },
    },
  });
  const payload = {
    confirmation: "account",
    projects: [{ projectId: "p", action: "DELETE", projectName: "Project" }],
  };
  assert.equal(await store.getState().remove(payload), false);
  assert.equal(calls.length, 0);
  await store.getState().load();
  assert.equal(await store.getState().remove(payload), false);
  assert.equal(store.getState().error, "Owner changed");
  assert.equal(store.getState().loaded, false);
  fail = false;
  await store.getState().load();
  assert.equal(await store.getState().remove(payload), true);
  assert.deepEqual(store.getState().projects, []);
  assert.equal(store.getState().busy, false);
});

test("account deletion modal blocks missing project decisions and redirects only after confirmed success", async () => {
  const redirects = [],
    calls = [];
  const previous = globalThis.window;
  globalThis.window = { location: { replace: (value) => redirects.push(value) } };
  try {
    for (const valid of [false, true]) {
      const values = [
        true,
        "account",
        valid ? { p: { projectId: "p", action: "TRANSFER", successorId: "member" } } : {},
      ];
      let index = 0;
      const state = {
        loaded: true,
        loading: false,
        busy: false,
        error: null,
        projects: [{ id: "p", name: "Project", successors: [{ id: "member", name: "Member" }] }],
        remove: async (payload) => {
          calls.push(payload);
          return true;
        },
        load() {},
      };
      const { DeleteAccountSection } = load("src/components/auth/DeleteAccountSection.tsx", {
        react: { useState: () => [values[index++], () => {}] },
        "@/components/ui": new Proxy({}, { get: (_, name) => name }),
        "@/providers/LanguageProvider": { useTranslation: () => (key) => key },
        "@/stores/account-deletion.store": { useAccountDeletionStore: () => state },
      });
      function nodes(n) {
        return Array.isArray(n)
          ? n.flatMap(nodes)
          : n?.props
            ? [n, ...nodes(n.props.children)]
            : [];
      }
      const tree = nodes(DeleteAccountSection({ login: "account" }));
      await tree.find((n) => n.type === "form").props.onSubmit({ preventDefault() {} });
      assert.equal(calls.length, valid ? 1 : 0);
      assert.equal(redirects.length, valid ? 1 : 0);
    }
    assert.deepEqual(redirects, ["/login"]);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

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
    personalProgress: { percentage: 0, completed: 0, total: 0, series: [] },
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
      "@/utils": { cn: (...values) => values.filter(Boolean).join(" ") },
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

test("duplicate review is a separate modal, keeps candidate links in a new tab and treats closing as back unless creating", () => {
  let backs = 0;
  const { DuplicateWarning } = load("src/components/issues/DuplicateWarning.tsx", {
    "@/providers/LanguageProvider": require("./helpers/i18n.mjs"),
    "@/hooks": { useRepoId: () => "project" },
    "@/constants": { ROUTES: { issueDetail: (id, issue) => `/projects/${id}/issues/${issue}` } },
    "@/components/ui": new Proxy({}, { get: (_, name) => name }),
    "next/link": { default: "Link" },
  });
  const props = {
    candidates: [
      {
        issueId: "existing",
        issueNumber: null,
        title: "Existing issue",
        reason: "Similar requirement",
      },
    ],
    submitting: false,
    onBack: () => backs++,
    onConfirm() {},
    error: "API unavailable",
  };
  const nodes = (node) =>
    Array.isArray(node)
      ? node.flatMap(nodes)
      : node?.props
        ? [node, ...nodes(node.props.children)]
        : [];
  const tree = DuplicateWarning(props);
  assert.equal(tree.type, "Modal");
  assert.equal(tree.props.open, true);
  const link = nodes(tree).find((node) => node.type === "Link");
  assert.equal(link.props.href, "/projects/project/issues/existing");
  assert.equal(link.props.target, "_blank");
  assert.equal(link.props.rel, "noopener noreferrer");
  assert.ok(
    nodes(tree).some(
      (node) => node.props.role === "alert" && node.props.children === "API unavailable",
    ),
  );
  tree.props.onClose();
  assert.equal(backs, 1);
  DuplicateWarning({ ...props, submitting: true }).props.onClose();
  assert.equal(backs, 1);
});

test("create Issue proceeds after an AI outage; a duplicate suggestion requires an explicit create-anyway action", async () => {
  for (const duplicate of [false, true]) {
    const calls = [];
    const refs = [];
    let refIndex = 0;
    let checks = 0;
    const f = aiStore({
      checkDuplicate: async () => {
        checks++;
        if (!duplicate) throw Error("AI down");
        return {
          isDuplicate: true,
          candidates: [{ issueId: "existing", title: "Possible duplicate", reason: "Same issue" }],
        };
      },
    });
    const Form = load("src/components/issues/IssueForm.tsx", {
      react: {
        useRef: (initial) => {
          const index = refIndex++;
          return refs[index] ?? (refs[index] = { current: initial });
        },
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
    const render = () => {
      refIndex = 0;
      return Form(props);
    };
    const first = render();
    const checking = first.props.onSubmit({ preventDefault() {} });
    await first.props.onSubmit({ preventDefault() {} });
    await checking;
    assert.equal(checks, 1);
    assert.equal(calls.length, duplicate ? 0 : 1);
    if (duplicate) {
      const elements = (node) =>
        Array.isArray(node)
          ? node.flatMap(elements)
          : node?.props
            ? [node, ...elements(node.props.children)]
            : [];
      await render().props.onSubmit({ preventDefault() {} });
      assert.equal(checks, 1);
      const warning = elements(render()).find((node) => node.type === "DuplicateWarning");
      const creating = warning.props.onConfirm();
      await warning.props.onConfirm();
      await creating;
      assert.equal(calls.length, 1);
      assert.equal(checks, 1);
    }
  }
});
