import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";
const require = createRequire(import.meta.url);
function fixture(overrides = {}) {
  const calls = [];
  const api = {
    messages: async () => [],
    conversations: async () => [],
    remove: async () => ({ deleted: true }),
    historySettings: async () => ({ retentionDays: 30 }),
    updateHistorySettings: async (_p, retentionDays) => ({ retentionDays }),
    clearHistory: async () => ({ deleted: 2 }),
    chat: async (...args) => {
      calls.push(args);
      return { sessionId: "c", text: "reply" };
    },
    ...overrides,
  };
  const compiled = { exports: {} };
  const output = ts.transpileModule(readFileSync("src/stores/assistant.store.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  new Function("require", "module", "exports", output)(
    (name) =>
      name === "@/services/assistant.service"
        ? { assistantService: api }
        : name === "@/utils/assistantError"
          ? { assistantErrorKey: () => "ai.error" }
          : require(name),
    compiled,
    compiled.exports,
  );
  return { store: compiled.exports.useAssistantStore, api, calls };
}
test("opening history restores text, not an executable action", async () => {
  const { store } = fixture({
    messages: async () => [
      { role: "assistant", text: "preview", state: "COMPLETE", sequence: "2" },
      { role: "user", text: "create bug", state: "COMPLETE", sequence: "1" },
    ],
  });
  await store.getState().open("p", "c");
  assert.deepEqual(
    store.getState().byProject.p.messages.map((m) => m.text),
    ["create bug", "preview"],
  );
  assert.equal(store.getState().byProject.p.pending, undefined);
  assert.equal(store.getState().byProject.p.sessionId, "c");
});
test("account clear discards an in-flight history response", async () => {
  let resolve;
  const { store } = fixture({
    messages: () =>
      new Promise((r) => {
        resolve = r;
      }),
  });
  const request = store.getState().open("p", "c");
  store.getState().clear();
  resolve([{ role: "user", text: "private", state: "COMPLETE", sequence: "1" }]);
  await request;
  assert.deepEqual(store.getState().byProject, {});
});
test("account clear discards an in-flight conversation list", async () => {
  let resolve;
  const { store } = fixture({
    conversations: () =>
      new Promise((r) => {
        resolve = r;
      }),
  });
  const request = store.getState().list("p");
  store.getState().clear();
  resolve([{ id: "private", title: "secret" }]);
  await request;
  assert.deepEqual(store.getState().history, {});
});
test("retry retains requestId for the same message", async () => {
  const ids = [];
  let first = true;
  const { store } = fixture({
    chat: async (...args) => {
      ids.push(args[4]);
      if (first) {
        first = false;
        throw new Error("network");
      }
      return { sessionId: "c", text: "done" };
    },
  });
  await store.getState().send("p", "hello", "en");
  await store.getState().send("p", "hello", "en");
  assert.equal(ids[0], ids[1]);
  assert.ok(ids[0]);
  assert.equal(store.getState().byProject.p.messages.length, 2);
});
test("history pagination retains all loaded messages in chronological order", async () => {
  const { store } = fixture({
    messages: async (_p, _c, before) =>
      before
        ? [{ role: "user", text: "older", state: "COMPLETE", sequence: "1" }]
        : Array.from({ length: 31 }, (_, i) => ({
            role: "assistant",
            text: String(40 - i),
            state: "COMPLETE",
            sequence: String(40 - i),
          })),
  });
  await store.getState().open("p", "c");
  assert.equal(store.getState().byProject.p.messages.length, 30);
  assert.equal(store.getState().byProject.p.olderCursor, "11");
  await store.getState().open("p", "c", true);
  assert.equal(store.getState().byProject.p.messages[0].text, "older");
  assert.equal(store.getState().byProject.p.messages.length, 31);
});

test("retention stays separate for each project and updates only after save", async () => {
  const saved = [];
  const { store } = fixture({
    updateHistorySettings: async (p, days) => {
      saved.push([p, days]);
      return { retentionDays: days };
    },
  });
  await store.getState().loadSettings("p");
  await store.getState().loadSettings("q");
  assert.deepEqual(saved, []);
  assert.equal(await store.getState().saveSettings("p", 7), true);
  assert.deepEqual(saved, [["p", 7]]);
  assert.equal(store.getState().settings.p.data.retentionDays, 7);
  assert.equal(store.getState().settings.q.data.retentionDays, 30);
});

test("clear history drops pending previews and discards late chat responses only for that project", async () => {
  let resolve;
  const { store } = fixture({
    chat: () =>
      new Promise((r) => {
        resolve = r;
      }),
  });
  await store.getState().open("q", "keep");
  const pending = store.getState().send("p", "hello", "en");
  assert.equal(await store.getState().clearHistory("p"), true);
  resolve({ sessionId: "deleted", text: "late", action: { id: "old" } });
  await pending;
  assert.deepEqual(store.getState().history.p.items, []);
  assert.deepEqual(store.getState().byProject.p.messages, []);
  assert.equal(store.getState().byProject.p.pending, undefined);
  assert.equal(store.getState().byProject.q.sessionId, "keep");
});

test("failed deletion preserves history and reports the error", async () => {
  const { store } = fixture({
    clearHistory: async () => {
      throw new Error("offline");
    },
    conversations: async () => [{ id: "keep", title: "private" }],
  });
  await store.getState().list("p");
  assert.equal(await store.getState().clearHistory("p"), false);
  assert.equal(store.getState().history.p.items[0].id, "keep");
  assert.ok(store.getState().settings.p.error);
});

test("account clear also discards pending preferences responses", async () => {
  let resolve;
  const { store } = fixture({
    historySettings: () =>
      new Promise((r) => {
        resolve = r;
      }),
  });
  const pending = store.getState().loadSettings("p");
  store.getState().clear();
  resolve({ retentionDays: 7 });
  await pending;
  assert.deepEqual(store.getState().settings, {});
});

test("bulk deletion prevents an older history list from restoring deleted rows", async () => {
  let resolve;
  const { store } = fixture({
    conversations: () =>
      new Promise((r) => {
        resolve = r;
      }),
  });
  const pending = store.getState().list("p");
  await store.getState().clearHistory("p");
  resolve([{ id: "deleted", title: "old" }]);
  await pending;
  assert.deepEqual(store.getState().history.p.items, []);
});
