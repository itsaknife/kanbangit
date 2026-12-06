import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import ts from "typescript";
const require = createRequire(import.meta.url);
function load(file, mocks = {}) {
  const filename = path.resolve(file);
  const compiled = { exports: {} };
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
    fileName: filename,
  });
  new Function("require", "module", "exports", outputText)(
    (name) => {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      if (name.startsWith("@/")) return load("src/" + name.slice(2) + ".ts", mocks);
      return require(name);
    },
    compiled,
    compiled.exports,
  );
  return compiled.exports;
}
const utils = load("src/utils/commentAttachments.ts");
const file = (name = "notes.txt", size = 8) => ({
  name,
  size,
  lastModified: 1,
  type: "text/plain",
});
const mocks = {
  "@/utils": { getErrorMessage: (error) => error.message, cn: (...args) => args.join(" ") },
};
function store(service) {
  return load("src/stores/comments.store.ts", {
    ...mocks,
    "@/services/comment.service": { commentService: { list: async () => [], ...service } },
  }).useCommentsStore;
}
test("draft files accept exactly 2 MB, case-insensitive extensions and Dockerfile, reject empty/oversize/unsupported files", () => {
  assert.doesNotThrow(() =>
    utils.validateCommentFiles([file("PHOTO.PNG", 2 * 1024 * 1024), file("Dockerfile")]),
  );
  for (const bad of [
    file("empty.txt", 0),
    file("large.txt", 2 * 1024 * 1024 + 1),
    file("payload.exe"),
    file("txt"),
  ])
    assert.throws(() => utils.validateCommentFiles([bad]));
});
test("choosing files merges valid drafts without duplicates and rejects the entire invalid selection", () => {
  const a = file(),
    b = file("image.png");
  assert.deepEqual(utils.mergeCommentFiles([a], [a, b]), [a, b]);
  assert.throws(() => utils.mergeCommentFiles([a], [b, file("bad.zip")]));
  assert.equal(utils.COMMENT_ATTACHMENT_ACCEPT.includes(".png"), true);
});
test("submission creates one comment then uploads all selected files using the returned ID", async () => {
  const calls = [],
    files = [file(), file("image.png")];
  let state;
  const s = store({
    create: async (...args) => {
      calls.push(["create", ...args]);
      return { id: "new" };
    },
    upload: async (...args) => {
      assert.equal(s.getState().busy, true);
      calls.push(["upload", ...args]);
    },
  });
  state = s.getState();
  const result = await state.submitWithFiles("project", "issue", "hello", files);
  assert.deepEqual(calls, [
    ["create", "project", "issue", "hello"],
    ["upload", "project", "new", files[0]],
    ["upload", "project", "new", files[1]],
  ]);
  assert.deepEqual(result, { commentId: "new", remainingFiles: [], uploadError: null });
  assert.equal(s.getState().busy, false);
});
test("invalid draft files are rejected before creating a comment", async () => {
  let calls = 0;
  const s = store({
    create: async () => {
      calls++;
    },
  });
  await assert.rejects(s.getState().submitWithFiles("p", "i", "text", [file("bad.exe")]));
  assert.equal(calls, 0);
  assert.equal(s.getState().busy, false);
});
test("create failure never uploads and releases the busy state", async () => {
  let uploads = 0;
  const s = store({
    create: async () => {
      throw Error("Forbidden");
    },
    upload: async () => uploads++,
  });
  await assert.rejects(s.getState().submitWithFiles("p", "i", "text", [file()]), /Forbidden/);
  assert.equal(uploads, 0);
  assert.equal(s.getState().busy, false);
});
test("partial upload retries only unfinished files against the same comment and preserves edited content", async () => {
  const files = [file("first.txt"), file("second.txt"), file("third.txt")];
  const calls = [];
  let fail = true;
  const s = store({
    create: async () => {
      calls.push(["create"]);
      return { id: "existing" };
    },
    update: async (...args) => {
      calls.push(["update", ...args]);
      return { id: "existing" };
    },
    upload: async (_p, id, f) => {
      calls.push(["upload", id, f.name]);
      if (fail && f.name === "second.txt") throw Error("Storage unavailable");
    },
  });
  const first = await s.getState().submitWithFiles("p", "i", "text", files);
  assert.deepEqual(first.remainingFiles, files.slice(1));
  assert.equal(first.uploadError, "Storage unavailable");
  assert.equal(s.getState().busy, false);
  fail = false;
  const retry = await s
    .getState()
    .submitWithFiles("p", "i", "edited", first.remainingFiles, first.commentId);
  assert.equal(retry.uploadError, null);
  assert.equal(calls.filter((c) => c[0] === "create").length, 1);
  assert.equal(calls.filter((c) => c[0] === "upload" && c[2] === "first.txt").length, 1);
  assert.deepEqual(
    calls.find((c) => c[0] === "update"),
    ["update", "p", "existing", "edited"],
  );
});

function elements(node) {
  if (Array.isArray(node)) return node.flatMap(elements);
  return node?.props ? [node, ...elements(node.props.children)] : [];
}
function composer() {
  const states = [];
  let cursor = 0;
  const react = {
    useId: () => "composer",
    useRef(initial) {
      const i = cursor++;
      return (states[i] ??= { current: initial });
    },
    useState(initial) {
      const i = cursor++;
      if (!(i in states)) states[i] = initial;
      return [
        states[i],
        (next) => {
          states[i] = typeof next === "function" ? next(states[i]) : next;
        },
      ];
    },
  };
  const Component = load("src/components/comments/CommentComposer.tsx", {
    ...mocks,
    react,
    "@/components/ui": { Button: "Button" },
    "./CommentFilePicker": { CommentFilePicker: "CommentFilePicker" },
    "./CommentContent": { CommentContent: "CommentContent" },
    "@/providers/LanguageProvider": { useTranslation: () => (text) => text },
  }).CommentComposer;
  return (props) => {
    cursor = 0;
    return Component(props);
  };
}
const submitEvent = { preventDefault() {} };
test("composer queues files without a request, prevents duplicate submits and clears only after success", async () => {
  let resolve;
  const calls = [];
  const render = composer(),
    files = [file()];
  const props = {
    members: [],
    busy: false,
    attachmentsEnabled: true,
    initialContent: "hello",
    onSave: (...args) => {
      calls.push(args);
      return new Promise((r) => {
        resolve = r;
      });
    },
  };
  elements(render(props))
    .find((n) => n.type === "CommentFilePicker")
    .props.onChange(files);
  assert.equal(calls.length, 0);
  const form = render(props);
  const pending = form.props.onSubmit(submitEvent);
  await form.props.onSubmit(submitEvent);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], ["hello", files, undefined]);
  assert.equal(elements(render(props)).find((n) => n.type === "textarea").props.disabled, true);
  resolve({ commentId: "new", remainingFiles: [], uploadError: null });
  await pending;
  assert.equal(elements(render(props)).find((n) => n.type === "textarea").props.value, "");
  assert.deepEqual(
    elements(render(props)).find((n) => n.type === "CommentFilePicker").props.files,
    [],
  );
});
test("composer retains content, saved ID and only unfinished files after upload failure", async () => {
  const render = composer(),
    files = [file("first.txt"), file("second.txt")];
  const calls = [];
  const props = {
    members: [],
    busy: false,
    attachmentsEnabled: true,
    initialContent: "hello",
    onSave: async (...args) => {
      calls.push(args);
      return calls.length === 1
        ? { commentId: "saved", remainingFiles: [files[1]], uploadError: "Storage unavailable" }
        : { commentId: "saved", remainingFiles: [], uploadError: null };
    },
  };
  elements(render(props))
    .find((n) => n.type === "CommentFilePicker")
    .props.onChange(files);
  await render(props).props.onSubmit(submitEvent);
  assert.equal(elements(render(props)).find((n) => n.type === "textarea").props.value, "hello");
  assert.deepEqual(
    elements(render(props)).find((n) => n.type === "CommentFilePicker").props.files,
    [files[1]],
  );
  assert.ok(elements(render(props)).some((n) => n.props.role === "alert"));
  await render(props).props.onSubmit(submitEvent);
  assert.deepEqual(calls[1], ["hello", [files[1]], "saved"]);
});
test("composer preserves all files and content when comment creation fails", async () => {
  const render = composer(),
    files = [file()];
  const props = {
    members: [],
    busy: false,
    attachmentsEnabled: true,
    initialContent: "draft",
    onSave: async () => {
      throw Error("Network error");
    },
  };
  elements(render(props))
    .find((n) => n.type === "CommentFilePicker")
    .props.onChange(files);
  await render(props).props.onSubmit(submitEvent);
  assert.equal(elements(render(props)).find((n) => n.type === "textarea").props.value, "draft");
  assert.deepEqual(
    elements(render(props)).find((n) => n.type === "CommentFilePicker").props.files,
    files,
  );
  assert.equal(elements(render(props)).find((n) => n.type === "textarea").props.disabled, false);
});
