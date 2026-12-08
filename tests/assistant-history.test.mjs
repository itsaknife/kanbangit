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
