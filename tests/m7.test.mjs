import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import ts from "typescript";
const require = createRequire(import.meta.url);

test("resend invitation calls the scoped API, refreshes rows and retains failures without optimistic success", async () => {
  const calls = [];
  let fail = false;
  const { invitationService } = load("src/services/invitation.service.ts", {
    "./http": {
      http: {
        post: async (...args) => {
          calls.push(args);
          if (fail) throw Error("Wait 60 seconds");
        },
      },
    },
  });
  const { useInvitationsStore: store } = load("src/stores/invitations.store.ts", {
    "@/utils": { getErrorMessage: (e) => e.message },
    "@/services/invitation.service": {
      invitationService: {
        ...invitationService,
        list: async () => [{ id: "i", status: "PENDING", email: "invited@example.com" }],
      },
    },
  });
  assert.equal(await store.getState().resend("p", "i"), true);
  assert.deepEqual(calls, [["/projects/p/invitations/i/resend"]]);
  assert.equal(store.getState().byProject.p.data[0].status, "PENDING");
  fail = true;
  assert.equal(await store.getState().resend("p", "i"), false);
  assert.equal(store.getState().byProject.p.error, "Wait 60 seconds");
  assert.equal(store.getState().byProject.p.data[0].id, "i");
  assert.equal(store.getState().byProject.p.busy, false);
});
function load(relative, mocks = {}) {
  const filename = path.resolve(relative),
    compiledModule = { exports: {} };
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    fileName: filename,
  });
  const resolve = (name) => {
    if (name.endsWith(".json"))
      return {
        default: JSON.parse(readFileSync(path.resolve(path.dirname(filename), name), "utf8")),
      };
    if (Object.hasOwn(mocks, name)) return mocks[name];
    if (name.startsWith("@/")) return load("src/" + name.slice(2) + ".ts", mocks);
    if (name.startsWith("."))
      return load(path.resolve(path.dirname(filename), name + ".ts"), mocks);
    return require(name);
  };
  new Function("require", "module", "exports", outputText)(
    resolve,
    compiledModule,
    compiledModule.exports,
  );
  return compiledModule.exports;
}

test("Member filters combine query, role and active status while retaining historical records", () => {
  const { filterMembers } = load("src/utils/memberList.ts");
  const members = [
    { id: "owner", role: "OWNER", isActive: true, displayName: "Trần Huy", login: "huy" },
    { id: "member", role: "MEMBER", isActive: true, email: "dev@example.test", login: "developer" },
    { id: "inactive", role: "MEMBER", isActive: false, login: "old-member" },
  ];
  assert.deepEqual(
    filterMembers(members, " TRẦN ", "ALL", "ACTIVE").map((m) => m.id),
    ["owner"],
  );
  assert.deepEqual(
    filterMembers(members, "example.test", "MEMBER", "ACTIVE").map((m) => m.id),
    ["member"],
  );
  assert.deepEqual(
    filterMembers(members, "", "ALL", "INACTIVE").map((m) => m.id),
    ["inactive"],
  );
  assert.equal(filterMembers(members, "", "ALL", "ALL").length, 3);
  assert.equal(members.length, 3);
});

test("Displayed invitation datetime uses Vietnam timezone across a UTC day boundary", () => {
  const { formatDateTime } = load("src/utils/formatDate.ts");
  const value = formatDateTime("2026-11-30T18:05:00Z");
  assert.match(value, /01:05/);
  assert.match(value, /01\/12\/26/);
});
test("unified Team directory filters invitations without treating them as memberships", () => {
  const { filterMembers, filterPendingInvitations } = load("src/utils/memberList.ts");
  const now = Date.parse("2026-11-23T00:00:00Z");
  const invitation = (id, status, expiresAt = "2026-11-24T00:00:00Z") => ({
    id,
    status,
    expiresAt,
    email: "dev@example.test",
  });
  const data = [
    invitation("pending", "PENDING"),
    invitation("accepted", "ACCEPTED"),
    invitation("revoked", "REVOKED"),
    invitation("expired", "PENDING", "2026-11-23T00:00:00Z"),
  ];
  assert.deepEqual(
    filterPendingInvitations(data, " DEV@ ", "MEMBER", "ACTIVE", now).map((i) => i.id),
    ["pending"],
  );
  assert.equal(filterPendingInvitations(data, "", "OWNER", "ALL", now).length, 0);
  assert.equal(filterPendingInvitations(data, "", "ALL", "INACTIVE", now).length, 0);
  assert.equal(filterPendingInvitations(data, "none", "ALL", "INVITED", now).length, 0);
  assert.equal(filterMembers([{ isActive: true, role: "MEMBER" }], "", "ALL", "INVITED").length, 0);
  assert.equal(
    filterPendingInvitations(data, "", "ALL", "ALL", Date.parse("2026-11-24T00:00:00Z")).length,
    0,
  );
  assert.equal(data[0].status, "PENDING");
});
test("Team membership uses project-scoped API and a replacement list", async () => {
  const calls = [];
  const http = Object.fromEntries(
    ["get", "post", "patch", "put", "delete"].map((method) => [
      method,
      async (...args) => {
        calls.push([method, ...args]);
      },
    ]),
  );
  const { teamService } = load("src/services/team.service.ts", { "./http": { http } });
  await teamService.setMembers("p1", "t1", ["member-1"]);
  await teamService.remove("p1", "t1");
  assert.deepEqual(calls, [
    ["put", "/projects/p1/teams/t1/members", { memberIds: ["member-1"] }],
    ["delete", "/projects/p1/teams/t1"],
  ]);
});
test("Team failure preserves data and never reports a successful save", async () => {
  const teamService = {
    list: async () => [{ id: "existing" }],
    create: async () => {
      throw Error("Owner required");
    },
  };
  const { useTeamsStore: store } = load("src/stores/teams.store.ts", {
    "@/services/team.service": { teamService },
    "@/utils": { getErrorMessage: (e) => e.message },
  });
  await store.getState().load("p1");
  assert.equal(await store.getState().save("p1", null, { name: "Team" }), false);
  assert.equal(store.getState().byProject.p1.busy, false);
  assert.equal(store.getState().byProject.p1.error, "Owner required");
  assert.deepEqual(store.getState().byProject.p1.data, [{ id: "existing" }]);
  assert.equal(store.getState().byProject.p2, undefined);
});
test("Late preference GET cannot overwrite a successfully saved choice", async () => {
  let resolveRead;
  const pending = new Promise((resolve) => {
    resolveRead = resolve;
  });
  const saved = { assignment: false, mention: true, status: true, deadline: true };
  const notificationPreferencesService = { get: () => pending, update: async () => saved };
  const { useNotificationPreferencesStore: store } = load(
    "src/stores/notification-preferences.store.ts",
    {
      "@/services/notification-preferences.service": { notificationPreferencesService },
      "@/utils": { getErrorMessage: (e) => e.message },
    },
  );
  const read = store.getState().load("p1");
  assert.equal(await store.getState().save("p1", saved), true);
  resolveRead({ assignment: true });
  await read;
  assert.deepEqual(store.getState().byProject.p1.data, saved);
  assert.equal(store.getState().byProject.p1.loading, false);
});
test("Preference API failure preserves the last confirmed server values", async () => {
  const original = { emailMention: true };
  const notificationPreferencesService = {
    get: async () => original,
    update: async () => {
      throw Error("No access");
    },
  };
  const { useNotificationPreferencesStore: store } = load(
    "src/stores/notification-preferences.store.ts",
    {
      "@/services/notification-preferences.service": { notificationPreferencesService },
      "@/utils": { getErrorMessage: (e) => e.message },
    },
  );
  await store.getState().load("p1");
  assert.equal(await store.getState().save("p1", { emailMention: false }), false);
  assert.deepEqual(store.getState().byProject.p1.data, original);
  assert.equal(store.getState().byProject.p1.error, "No access");
  assert.equal(store.getState().byProject.p1.saving, false);
});
test("Issue deletion calls KanbanGit API only", async () => {
  const calls = [];
  const { issueService } = load("src/services/issue.service.ts", {
    "./http": {
      http: {
        delete: async (url) => {
          calls.push(url);
          return { id: "i1" };
        },
      },
    },
  });
  assert.deepEqual(await issueService.delete("p1", "i1"), { id: "i1" });
  assert.deepEqual(calls, ["/projects/p1/issues/i1"]);
});
test("Invitation return retains only a scoped internal route and rejects malformed or stale tokens", () => {
  const memory = new Map();
  globalThis.sessionStorage = {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
    removeItem: (key) => memory.delete(key),
  };
  try {
    const helper = load("src/utils/pendingInvitation.ts");
    const project = "10000000-0000-4000-8000-000000000001";
    const invitation = "10000000-0000-4000-8000-000000000002";
    const pending = helper.savePendingInvitation(project, invitation, "a".repeat(64));
    assert.deepEqual(helper.readPendingInvitation(), pending);
    assert.equal(
      helper.invitationRoute(project, invitation),
      `/invitations/${project}/${invitation}`,
    );
    assert.equal(helper.invitationRoute("https://attacker.test", invitation), null);
    assert.throws(() => helper.savePendingInvitation(project, invitation, "bad-token"));
    memory.set(
      "kanbangit.pendingInvitation",
      JSON.stringify({ ...pending, savedAt: Date.now() - 86400001 }),
    );
    assert.equal(helper.readPendingInvitation(), null);
    helper.clearPendingInvitation();
    assert.equal(helper.readPendingInvitation(), null);
  } finally {
    delete globalThis.sessionStorage;
  }
});
