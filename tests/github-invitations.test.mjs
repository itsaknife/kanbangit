import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
      if (name.startsWith("@/")) return load(path.resolve("src", name.slice(2) + ".ts"), mocks);
      return require(name);
    },
    compiled,
    compiled.exports,
  );
  return compiled.exports;
}
const row = { id: 123, login: "octocat", avatarUrl: "avatar", createdAt: "2026-11-23T01:00:00Z" };
function storeFor(service) {
  return load("src/stores/github-invitations.store.ts", {
    "@/services/github-invitation.service": { githubInvitationService: service },
    "@/utils": { getErrorMessage: (error) => error.message },
  }).useGithubInvitationsStore;
}

test("GitHub invitation service uses only the scoped provider endpoints", async () => {
  const calls = [];
  const { githubInvitationService: service } = load("src/services/github-invitation.service.ts", {
    "./http": {
      http: Object.fromEntries(
        ["get", "post", "delete"].map((method) => [
          method,
          async (...args) => calls.push([method, ...args]),
        ]),
      ),
    },
  });
  await service.list("p1");
  await service.invite("p1", "octocat");
  await service.cancel("p1", 123);
  assert.deepEqual(calls, [
    ["get", "/projects/p1/github-invitations"],
    ["post", "/projects/p1/github-invitations", { username: "octocat" }],
    ["delete", "/projects/p1/github-invitations/123"],
  ]);
});

test("pending GitHub invitations filter by username and never count as active memberships", () => {
  const { filterGithubInvitations, filterMembers } = load("src/utils/memberList.ts", {
    "./invitation": {},
  });
  assert.deepEqual(filterGithubInvitations([row], " OCTO ", "ALL", "INVITED"), [row]);
  assert.deepEqual(filterGithubInvitations([row], "", "OWNER", "ALL"), []);
  assert.deepEqual(filterGithubInvitations([row], "", "ALL", "INACTIVE"), []);
  assert.deepEqual(filterGithubInvitations([row], "else", "MEMBER", "ACTIVE"), []);
  assert.deepEqual(
    filterMembers([{ id: "member", isActive: true, role: "MEMBER" }], "", "ALL", "INVITED"),
    [],
  );
});

test("inviting deduplicates pending rows without creating membership or changing another Project", async () => {
  const calls = [];
  const store = storeFor({
    list: async () => [row],
    invite: async (...args) => {
      calls.push(args);
      return { status: "INVITED", invitation: row };
    },
  });
  await store.getState().load("p1");
  await store.getState().load("p2");
  const second = store.getState().byProject.p2;
  await store.getState().invite("p1", " octocat ");
  assert.deepEqual(calls, [["p1", "octocat"]]);
  assert.deepEqual(store.getState().byProject.p1.data, [row]);
  assert.equal(store.getState().byProject.p2, second);
});

test("a slow pre-mutation GET cannot restore a canceled invitation", async () => {
  let resolve;
  let slow = false;
  const store = storeFor({
    list: () =>
      slow
        ? new Promise((done) => {
            resolve = done;
          })
        : Promise.resolve([row]),
    cancel: async () => ({ id: 123 }),
  });
  await store.getState().load("p1");
  slow = true;
  const loading = store.getState().load("p1");
  await store.getState().cancel("p1", 123);
  resolve([row]);
  await loading;
  assert.deepEqual(store.getState().byProject.p1.data, []);
  assert.equal(store.getState().byProject.p1.loading, false);
});

test("an already accepted collaborator is not displayed as a pending invitation", async () => {
  const store = storeFor({
    list: async () => [row],
    invite: async () => ({ status: "ALREADY_MEMBER", invitation: null }),
  });
  await store.getState().load("p1");
  assert.equal((await store.getState().invite("p1", " OCTOCAT ")).status, "ALREADY_MEMBER");
  assert.deepEqual(store.getState().byProject.p1.data, []);
});

test("failed cancellation and failed listing retain the last confirmed invitations", async () => {
  let fail = false;
  const store = storeFor({
    list: async () => {
      if (fail) throw Error("GitHub unavailable");
      return [row];
    },
    cancel: async () => {
      throw Error("No permission");
    },
    invite: async () => {
      throw Error("Rate limit");
    },
  });
  await store.getState().load("p1");
  assert.equal(await store.getState().cancel("p1", 123), false);
  assert.deepEqual(store.getState().byProject.p1.data, [row]);
  assert.equal(store.getState().byProject.p1.actionError, "No permission");
  assert.equal(await store.getState().invite("p1", "new-user"), null);
  assert.equal(store.getState().byProject.p1.actionError, "Rate limit");
  fail = true;
  await store.getState().load("p1");
  assert.equal(store.getState().byProject.p1.error, "GitHub unavailable");
  assert.deepEqual(store.getState().byProject.p1.data, [row]);
  assert.equal(store.getState().byProject.p1.busy, false);
});

test("double submit sends only one GitHub invitation and reconciles slow GET responses", async () => {
  let complete, finishLoad;
  let calls = 0;
  const store = storeFor({
    list: () =>
      new Promise((done) => {
        finishLoad = done;
      }),
    invite: () => {
      calls++;
      return new Promise((done) => {
        complete = done;
      });
    },
  });
  const loading = store.getState().load("p1");
  const creating = store.getState().invite("p1", "octocat");
  assert.equal(await store.getState().invite("p1", "octocat"), null);
  complete({ status: "INVITED", invitation: row });
  await creating;
  finishLoad([]);
  await loading;
  assert.equal(calls, 1);
  assert.deepEqual(store.getState().byProject.p1.data, [row]);
});

function mount(exportName, store) {
  const states = [];
  let cursor = 0;
  const component = load("src/components/invitations/GithubInvitations.tsx", {
    react: {
      useState: (initial) => {
        const i = cursor++;
        if (!(i in states)) states[i] = initial;
        return [
          states[i],
          (value) => {
            states[i] = value;
          },
        ];
      },
    },
    "@/components/ui": new Proxy({}, { get: (_, key) => key }),
    "@/components/auth/ProviderIcon": { ProviderIcon: "ProviderIcon" },
    "@/providers/LanguageProvider": require("./helpers/i18n.mjs"),
    "@/stores/github-invitations.store": { useGithubInvitationsStore: (select) => select(store) },
  })[exportName];
  return (props) => {
    cursor = 0;
    return component(props);
  };
}
function elements(node) {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !node.props) return [];
  return [node, ...elements(node.props.children)];
}

test("Team entry loads pending invitations only for GitHub Owners and never auto-syncs memberships", async () => {
  for (const [providerType, canManage] of [
    ["GITHUB", true],
    ["GITHUB", false],
    ["KANBANGIT", true],
  ]) {
    const calls = [],
      effects = [];
    const members = { members: [], canManage, loading: false };
    const Component = load("src/components/repositories/RepositoryMembers.tsx", {
      "./TransferOwnershipModal": { TransferOwnershipModal: "TransferOwnershipModal" },
      react: {
        useState: (value) => [typeof value === "function" ? value() : value, () => {}],
        useEffect: (effect) => effects.push(effect),
      },
      "next/navigation": { useRouter: () => ({}) },
      "@/hooks": {
        useRepoId: () => "p1",
        useAuth: () => ({ user: { id: "user" } }),
        useRepository: () => ({ repository: { providerType, canManage } }),
      },
      "@/components/ui": new Proxy({}, { get: (_, key) => key }),
      "@/providers/LanguageProvider": require("./helpers/i18n.mjs"),
      "@/stores/members.store": {
        useMembersStore: (select) =>
          select({
            byRepository: { p1: members },
            fetch: async () => calls.push("fetch"),
            sync: async () => calls.push("sync"),
          }),
      },
      "@/stores/invitations.store": {
        useInvitationsStore: (select) =>
          select({ byProject: {}, load: async () => calls.push("local-invitations") }),
      },
      "@/stores/github-invitations.store": {
        useGithubInvitationsStore: (select) =>
          select({ byProject: {}, load: async () => calls.push("github-invitations") }),
      },
      "@/hooks/useCollaborationRefresh": { useCollaborationRefresh() {} },
      "@/components/invitations/GithubInvitations": {
        GithubInvitationRows: "GithubInvitationRows",
        GithubInviteSheet: "GithubInviteSheet",
      },
      "@/components/invitations/InviteMembersSheet": { InviteMembersSheet: "InviteMembersSheet" },
      "@/components/invitations/InvitationActions": { InvitationActions: "InvitationActions" },
      "@/utils/memberList": {
        filterMembers: () => [],
        filterPendingInvitations: () => [],
        filterGithubInvitations: () => [],
      },
      "@/constants": { ROUTES: {} },
    }).RepositoryMembers;
    const tree = Component();
    const cleanups = effects.map((effect) => effect());
    cleanups.forEach((cleanup) => {
      if (typeof cleanup === "function") cleanup();
    });
    assert.equal(calls.includes("sync"), false);
    assert.equal(calls.includes("github-invitations"), providerType === "GITHUB" && canManage);
    assert.equal(
      elements(tree).some((node) => node.type === "GithubInviteSheet"),
      providerType === "GITHUB" && canManage,
    );
    if (providerType === "GITHUB" && canManage) {
      const button = elements(tree).find(
        (node) => node.type === "Button" && node.props.children?.includes("Đồng bộ từ GitHub"),
      );
      await button.props.onClick();
      assert.deepEqual(calls.slice(-2), ["sync", "github-invitations"]);
    }
  }
});
test("cancel invitation requires a modal confirmation before the actual API action", async () => {
  const calls = [];
  const render = mount("GithubInvitationRows", {
    byProject: {},
    cancel: async (...args) => {
      calls.push(args);
      return true;
    },
  });
  const props = { projectId: "p1", invitations: [row] };
  const nodes = () => elements(render(props));
  nodes()
    .find((node) => node.type === "Button")
    .props.onClick();
  assert.deepEqual(calls, []);
  nodes()
    .find((node) => node.type === "Modal")
    .props.onClose();
  assert.equal(
    nodes().some((node) => node.type === "Modal"),
    false,
  );
  nodes()
    .find((node) => node.type === "Button")
    .props.onClick();
  await nodes()
    .find((node) => node.type === "Button" && node.props.variant === "danger")
    .props.onClick();
  assert.deepEqual(calls, [["p1", 123]]);
});

test("GitHub invitation form submits username and explains acceptance without reporting membership", async () => {
  const calls = [];
  const render = mount("GithubInviteSheet", {
    byProject: {},
    invite: async (...args) => {
      calls.push(args);
      return { status: "INVITED", invitation: row };
    },
  });
  const props = { projectId: "p1", open: true, onClose() {} };
  const nodes = () => elements(render(props));
  nodes()
    .find((node) => node.type === "Input")
    .props.onChange({ target: { value: "octocat" } });
  await nodes()
    .find((node) => node.type === "form")
    .props.onSubmit({ preventDefault() {} });
  assert.deepEqual(calls, [["p1", "octocat"]]);
  assert.match(
    nodes().find((node) => node.props.role === "status").props.children,
    /chờ chấp nhận/,
  );
});
