import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
function load(file, mocks) {
  const compiled = { exports: {} };
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
    },
  });
  new Function("require", "module", "exports", outputText)(
    (name) => {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (name === "@/components/ui") return new Proxy({}, { get: (_, key) => key });
      if (name === "@/providers/LanguageProvider") return require("./helpers/i18n.mjs");
      if (name === "@/components/notifications/NotificationPreferences")
        return { NotificationPreferences: "NotificationPreferences" };
      if (name === "@/components/ai/AssistantHistorySettings")
        return { AssistantHistorySettings: "AssistantHistorySettings" };
      if (name === "./GithubSyncSettings") return { GithubSyncSettings: "GithubSyncSettings" };
      if (name === "./DuplicateDetectionSettings")
        return { DuplicateDetectionSettings: "DuplicateDetectionSettings" };
      if (name === "@/constants") return { ROUTES: { workspace: "/workspace" } };
      return require(name);
    },
    compiled,
    compiled.exports,
  );
  return compiled.exports;
}
function mount(file, name, mocks) {
  const states = [];
  let cursor = 0;
  const component = load(file, {
    ...mocks,
    react: {
      useEffect() {},
      useState(initial) {
        const index = cursor++;
        if (!(index in states)) states[index] = typeof initial === "function" ? initial() : initial;
        return [
          states[index],
          (next) => {
            states[index] = typeof next === "function" ? next(states[index]) : next;
          },
        ];
      },
    },
  })[name];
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
const owner = {
  id: "owner-member",
  userId: "owner",
  role: "OWNER",
  isActive: true,
  login: "owner",
};
const successor = {
  id: "member",
  userId: "successor",
  role: "MEMBER",
  isActive: true,
  login: "successor",
};

test("transfer modal requires eligible successor and exact current project name, retaining failed input", async () => {
  for (const initialMemberId of [undefined, "member"]) {
    const calls = [];
    let succeeds = false;
    const entry = {
      canManage: true,
      loading: false,
      busy: false,
      error: null,
      members: [
        owner,
        successor,
        { ...successor, id: "inactive", isActive: false },
        { ...successor, id: "unlinked", userId: null },
      ],
    };
    const render = mount(
      "src/components/repositories/TransferOwnershipModal.tsx",
      "TransferOwnershipModal",
      {
        "@/stores/members.store": {
          useMembersStore: (select) =>
            select({
              byRepository: { project: entry },
              fetch() {},
              transfer: async (...args) => {
                calls.push(args);
                return succeeds;
              },
            }),
        },
      },
    );
    const props = {
      projectId: "project",
      projectName: "Internal name",
      initialMemberId,
      onClose: () => calls.push("close"),
    };
    const nodes = () => elements(render(props));
    const select = () => nodes().find((node) => node.type === "Select");
    const input = () => nodes().find((node) => node.type === "Input");
    const submit = () =>
      nodes()
        .find((node) => node.type === "form")
        .props.onSubmit({ preventDefault() {} });
    assert.deepEqual(
      select().props.options.map((item) => item.value),
      ["member"],
    );
    assert.deepEqual(calls, []);
    await submit();
    assert.deepEqual(calls, []);
    if (!initialMemberId) {
      input().props.onChange({ target: { value: "Internal name" } });
      await submit();
      assert.deepEqual(calls, []);
      select().props.onChange("member");
    }
    for (const value of ["owner/repo", "internal name", "Internal name "]) {
      input().props.onChange({ target: { value } });
      await submit();
      assert.deepEqual(calls, []);
    }
    input().props.onChange({ target: { value: "Internal name" } });
    entry.busy = true;
    await submit();
    nodes()
      .find((node) => node.type === "Modal")
      .props.onClose();
    assert.deepEqual(calls, []);
    entry.busy = false;
    await submit();
    assert.deepEqual(calls, [["project", "member", "Internal name"]]);
    assert.equal(input().props.value, "Internal name");
    assert.equal(select().props.value, "member");
    entry.members = [owner];
    await submit();
    assert.equal(calls.length, 1);
    entry.members = [owner, successor];
    entry.canManage = false;
    await submit();
    assert.equal(calls.length, 1);
    entry.canManage = true;
    succeeds = true;
    await submit();
    assert.deepEqual(calls.at(-1), "close");
  }
});

test("Team stages member permissions until Save and opens transfer confirmation separately", async () => {
  const calls = [];
  let saveSucceeds = false;
  const render = mount("src/components/repositories/RepositoryMembers.tsx", "RepositoryMembers", {
    "next/navigation": { useRouter: () => ({}) },
    "@/hooks": {
      useRepoId: () => "project",
      useAuth: () => ({ user: { id: "owner" } }),
      useRepository: () => ({
        repository: {
          providerType: "KANBANGIT",
          displayName: "Internal name",
          fullName: "owner/repo",
          canManage: true,
        },
      }),
    },
    "@/stores/members.store": {
      useMembersStore: (select) =>
        select({
          byRepository: {
            project: {
              members: [
                { ...owner, displayName: "Owner display name" },
                { ...successor, displayName: "Member display name", email: "private@example.test" },
                { ...successor, id: "member2", userId: "second", canDeleteIssues: true },
              ],
              canManage: true,
            },
          },
          fetch() {},
          transfer: () => calls.push("transfer"),
          setIssueDeletePermissions: async (...args) => {
            calls.push(args);
            return saveSucceeds;
          },
        }),
    },
    "@/stores/invitations.store": { useInvitationsStore: (select) => select({ byProject: {} }) },
    "@/stores/github-invitations.store": {
      useGithubInvitationsStore: (select) => select({ byProject: {} }),
    },
    "@/hooks/useCollaborationRefresh": { useCollaborationRefresh() {} },
    "@/components/invitations/InviteMembersSheet": { InviteMembersSheet: "InviteMembersSheet" },
    "@/components/invitations/InvitationActions": { InvitationActions: "InvitationActions" },
    "@/components/invitations/GithubInvitations": {
      GithubInviteSheet: "GithubInviteSheet",
      GithubInvitationRows: "GithubInvitationRows",
    },
    "@/utils/memberList": {
      filterMembers: (members) => members,
      filterPendingInvitations: () => [],
      filterGithubInvitations: () => [],
    },
    "@/constants": { ROUTES: {} },
    "./TransferOwnershipModal": { TransferOwnershipModal: "TransferOwnershipModal" },
  });
  const nodes = () => elements(render());
  const text = (node) =>
    typeof node === "string"
      ? node
      : Array.isArray(node)
        ? node.map(text).join("")
        : node?.props
          ? text(node.props.children)
          : "";
  const paragraphs = nodes().filter((node) => node.type === "p");
  assert.ok(paragraphs.some((node) => text(node).startsWith("Owner display name")));
  assert.ok(paragraphs.some((node) => text(node) === "Member display name"));
  assert.ok(paragraphs.some((node) => text(node) === "@successor"));
  assert.ok(!paragraphs.some((node) => text(node).includes("private@example.test")));
  const grants = nodes().filter((node) => node.type === "Checkbox");
  assert.equal(grants.length, 2);
  assert.equal(grants[0].props.checked, false);
  grants[0].props.onCheckedChange(true);
  assert.deepEqual(calls, []);
  const save = () =>
    nodes().find((node) => node.type === "Button" && node.props.children === "Lưu thay đổi");
  assert.ok(save());
  nodes()
    .filter((node) => node.type === "Checkbox")[0]
    .props.onCheckedChange(false);
  assert.equal(save(), undefined);
  nodes()
    .filter((node) => node.type === "Checkbox")[0]
    .props.onCheckedChange(true);
  nodes()
    .filter((node) => node.type === "Checkbox")[1]
    .props.onCheckedChange(false);
  assert.deepEqual(calls, []);
  await save().props.onClick();
  assert.deepEqual(calls, [
    [
      "project",
      [
        { memberId: "member", canDeleteIssues: true },
        { memberId: "member2", canDeleteIssues: false },
      ],
    ],
  ]);
  assert.ok(save());
  assert.deepEqual(
    nodes()
      .filter((node) => node.type === "Checkbox")
      .map((node) => node.props.checked),
    [true, false],
  );
  nodes()
    .find((node) => node.type === "Button" && node.props.children === "Hủy")
    .props.onClick();
  assert.equal(save(), undefined);
  assert.deepEqual(
    nodes()
      .filter((node) => node.type === "Checkbox")
      .map((node) => node.props.checked),
    [false, true],
  );
  nodes()
    .filter((node) => node.type === "Checkbox")[0]
    .props.onCheckedChange(true);
  nodes()
    .filter((node) => node.type === "Checkbox")[1]
    .props.onCheckedChange(false);
  saveSucceeds = true;
  await save().props.onClick();
  assert.equal(save(), undefined);
  calls.length = 0;
  nodes()
    .find((node) => node.type === "Button" && node.props.children === "Chuyển quyền Owner")
    .props.onClick();
  const modal = nodes().find((node) => node.type === "TransferOwnershipModal");
  assert.equal(modal.props.projectId, "project");
  assert.equal(modal.props.projectName, "Internal name");
  assert.equal(modal.props.initialMemberId, "member");
  assert.deepEqual(calls, []);
});

test("saving multiple member permissions makes one API request and retains confirmed state on failure", async () => {
  const calls = [];
  let settle;
  const { repositoryService } = load("src/services/repository.service.ts", {
    "./http": {
      http: {
        patch: (...args) => {
          calls.push(args);
          return new Promise((resolve, reject) => {
            settle = { resolve, reject };
          });
        },
      },
    },
  });
  const { useMembersStore: store } = load("src/stores/members.store.ts", {
    "@/services": { repositoryService },
    "@/services/invitation.service": {},
    "./repositories.store": {},
    "@/utils": { getErrorMessage: (error) => error.message },
  });
  const members = [
    { ...successor, canDeleteIssues: false },
    { ...successor, id: "member2", canDeleteIssues: true },
  ];
  store.setState({ byRepository: { project: { members, canManage: true, busy: false } } });
  const changes = [
    { memberId: "member", canDeleteIssues: true },
    { memberId: "member2", canDeleteIssues: false },
  ];
  const request = store.getState().setIssueDeletePermissions("project", changes);
  assert.equal(await store.getState().setIssueDeletePermissions("project", changes), false);
  assert.deepEqual(calls, [["/projects/project/members/permissions", { changes }]]);
  assert.deepEqual(store.getState().byRepository.project.members, members);
  settle.reject(Error("Member no longer active"));
  assert.equal(await request, false);
  assert.deepEqual(store.getState().byRepository.project.members, members);
  assert.equal(store.getState().byRepository.project.error, "Member no longer active");
  const retry = store.getState().setIssueDeletePermissions("project", changes);
  settle.resolve(
    members.map((member) => ({ ...member, canDeleteIssues: !member.canDeleteIssues })),
  );
  assert.equal(await retry, true);
  assert.deepEqual(
    store.getState().byRepository.project.members.map((member) => member.canDeleteIssues),
    [true, false],
  );
  assert.equal(store.getState().byRepository.project.busy, false);
  assert.equal(store.getState().byRepository.project.error, null);
  assert.equal(calls.length, 2);
});

test("Project Settings has an Owner-only transfer entry and matching danger-outline deletion", () => {
  for (const providerType of ["GITHUB", "KANBANGIT"])
    for (const canManage of [true, false]) {
      const render = mount("src/components/repositories/ProjectSettings.tsx", "ProjectSettings", {
        "next/navigation": { useRouter: () => ({}) },
        "@/hooks": {
          useRepoId: () => "project",
          useRepository: () => ({
            repository: { displayName: "Internal name", canManage, providerType },
          }),
        },
        "@/stores/repositories.store": { useRepositoriesStore: (select) => select({}) },
        "@/utils": { getErrorMessage: String },
        "./TransferOwnershipModal": { TransferOwnershipModal: "TransferOwnershipModal" },
      });
      const nodes = () => elements(render());
      const entry = nodes().find(
        (node) => node.type === "Button" && node.props.children?.includes("Chuyển quyền Owner"),
      );
      assert.equal(!!entry, canManage);
      assert.equal(
        nodes().some((node) => node.type === "DuplicateDetectionSettings"),
        canManage,
      );
      assert.equal(
        nodes().some((node) => node.type === "NotificationPreferences"),
        !canManage,
      );
      const personalSettings = elements(render({ assistantOnly: true }));
      assert.ok(personalSettings.some((node) => node.type === "AssistantHistorySettings"));
      assert.ok(
        !personalSettings.some((node) =>
          ["GithubSyncSettings", "DuplicateDetectionSettings", "NotificationPreferences"].includes(
            node.type,
          ),
        ),
      );
      if (!canManage) {
        assert.ok(
          !nodes().some((node) =>
            [
              "Input",
              "GithubSyncSettings",
              "DuplicateDetectionSettings",
              "TransferOwnershipModal",
              "Modal",
            ].includes(node.type),
          ),
        );
      }
      if (entry) {
        assert.equal(entry.props.variant, "danger-outline");
        const deletion = nodes().find(
          (node) => node.type === "Button" && node.props.children?.includes("Xóa Project"),
        );
        assert.equal(deletion.props.variant, "danger-outline");
        entry.props.onClick();
        // GitHub settings and the opened transfer modal are keyed siblings.
        // Checking each parent's children catches the React duplicate-key regression.
        for (const node of nodes()) {
          const children = Array.isArray(node.props.children) ? node.props.children : [];
          const keys = children.filter((child) => child?.key != null).map((child) => child.key);
          assert.equal(new Set(keys).size, keys.length, "Sibling keys must be unique");
        }
        const modal = nodes().find((node) => node.type === "TransferOwnershipModal");
        assert.equal(modal.props.projectName, "Internal name");
        assert.equal(modal.props.initialMemberId, undefined);
        modal.props.onClose();
        assert.equal(
          nodes().some((node) => node.type === "TransferOwnershipModal"),
          false,
        );
      }
    }
});

test("transfer service/store forwards confirmation, blocks duplicate submits and revokes cached ownership after success", async () => {
  const calls = [];
  let resolve;
  const { repositoryService } = load("src/services/repository.service.ts", {
    "./http": {
      http: {
        patch: (...args) => {
          calls.push(args);
          return new Promise((done) => {
            resolve = done;
          });
        },
      },
    },
  });
  const { useRepositoriesStore: projects } = load("src/stores/repositories.store.ts", {
    "@/services": { repositoryService },
    "@/utils": { getErrorMessage: (e) => e.message },
  });
  projects.setState({
    repositories: [{ id: "project", canManage: true }],
    details: { project: { data: { id: "project", canManage: true } } },
    fetchRepository: async () => {},
  });
  const { useMembersStore: members } = load("src/stores/members.store.ts", {
    "@/services": { repositoryService },
    "@/services/invitation.service": {},
    "./repositories.store": { useRepositoriesStore: projects },
    "@/utils": { getErrorMessage: (e) => e.message },
  });
  members.setState({
    byRepository: { project: { members: [owner, successor], canManage: true, busy: false } },
    fetch: async () => {},
  });
  const result = members.getState().transfer("project", "member", "Internal name");
  assert.equal(await members.getState().transfer("project", "member", "Internal name"), false);
  assert.deepEqual(calls, [
    ["/projects/project/owner", { memberId: "member", confirmation: "Internal name" }],
  ]);
  assert.equal(projects.getState().details.project.data.canManage, true);
  resolve({ message: "ok" });
  assert.equal(await result, true);
  assert.equal(projects.getState().details.project.data.canManage, false);
  assert.equal(projects.getState().repositories[0].canManage, false);
  assert.equal(members.getState().byRepository.project.canManage, false);
  assert.equal(members.getState().byRepository.project.busy, false);
});

test("an earlier members request cannot restore Owner privileges after a successful transfer", async () => {
  let resolveMembers, resolveRepo, resolveRefresh;
  let memberReads = 0,
    repoReads = 0;
  const repositoryService = {
    getMembers: () =>
      ++memberReads === 1
        ? new Promise((resolve) => {
            resolveMembers = resolve;
          })
        : Promise.resolve([owner, successor]),
    getById: () =>
      ++repoReads === 1
        ? new Promise((resolve) => {
            resolveRepo = resolve;
          })
        : Promise.resolve({ canManage: false }),
    transferOwner: async () => {},
  };
  const { useRepositoriesStore: projects } = load("src/stores/repositories.store.ts", {
    "@/services": { repositoryService },
    "@/utils": { getErrorMessage: String },
  });
  projects.setState({
    fetchRepository: () =>
      new Promise((resolve) => {
        resolveRefresh = resolve;
      }),
  });
  const { useMembersStore: members } = load("src/stores/members.store.ts", {
    "@/services": { repositoryService },
    "./repositories.store": { useRepositoriesStore: projects },
    "@/services/invitation.service": {},
    "@/utils": { getErrorMessage: String },
  });
  const oldRead = members.getState().fetch("project");
  const mutation = members.getState().transfer("project", "member", "Internal name");
  await Promise.resolve();
  resolveMembers([owner, successor]);
  resolveRepo({ canManage: true });
  await oldRead;
  assert.equal(members.getState().byRepository.project.canManage, false);
  resolveRefresh();
  assert.equal(await mutation, true);
  assert.equal(members.getState().byRepository.project.canManage, false);
});

test("failed transfer retains ownership and reports errors without optimistic success", async () => {
  const projects = {
    setState() {
      assert.fail("must not change ownership on API failure");
    },
  };
  const { useMembersStore: members } = load("src/stores/members.store.ts", {
    "@/services": {
      repositoryService: {
        transferOwner: async () => {
          throw Error("Name changed");
        },
      },
    },
    "@/services/invitation.service": {},
    "./repositories.store": { useRepositoriesStore: projects },
    "@/utils": { getErrorMessage: (e) => e.message },
  });
  members.setState({ byRepository: { project: { canManage: true, busy: false } } });
  assert.equal(await members.getState().transfer("project", "member", "Old name"), false);
  assert.equal(members.getState().byRepository.project.canManage, true);
  assert.equal(members.getState().byRepository.project.error, "Name changed");
  assert.equal(members.getState().byRepository.project.busy, false);
});
