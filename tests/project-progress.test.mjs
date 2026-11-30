import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const { translate } = require("./helpers/i18n.mjs");
function mount(file, name, mocks) {
  const states = [];
  let cursor = 0;
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  });
  const compiled = { exports: {} };
  new Function("require", "module", "exports", outputText)(
    (key) => {
      if (key === "react")
        return {
          useState(initial) {
            const index = cursor++;
            if (!(index in states))
              states[index] = typeof initial === "function" ? initial() : initial;
            return [
              states[index],
              (next) => {
                states[index] = typeof next === "function" ? next(states[index]) : next;
              },
            ];
          },
        };
      if (Object.hasOwn(mocks, key)) return mocks[key];
      if (key === "@/components/ui") return new Proxy({}, { get: (_, key) => key });
      if (key === "@/providers/LanguageProvider") return require("./helpers/i18n.mjs");
      return require(key);
    },
    compiled,
    compiled.exports,
  );
  return (props) => {
    cursor = 0;
    return compiled.exports[name](props);
  };
}
function elements(node) {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !node.props) return [];
  return [node, ...elements(node.props.children)];
}
function text(node) {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(text).join(" ");
  return node?.props ? text(node.props.children) : "";
}

test("Project sidebar shows administrative tabs only for confirmed Owners and updates after a role change", () => {
  let repository;
  const render = mount("src/components/layout/RepositorySidebar.tsx", "RepositorySidebar", {
    "next/link": { default: "Link" },
    "next/navigation": { usePathname: () => "/projects/p/board" },
    "@/components/ui/Tooltip": { Tooltip: "Tooltip" },
    "@/hooks/useRepository": { useRepository: () => ({ repository }) },
    "@/constants": {
      ROUTES: {
        board: (id) => `/projects/${id}/board`,
        issues: (id) => `/projects/${id}/issues`,
        dashboard: (id) => `/projects/${id}/dashboard`,
        repositories: "/projects",
      },
    },
    "@/utils": { cn: (...values) => values.filter(Boolean).join(" ") },
  });
  const links = () =>
    elements(render({ repoId: "p" }))
      .filter((node) => node.type === "Link")
      .map((node) => node.props.href);
  for (const providerType of ["GITHUB", "KANBANGIT"]) {
    for (const canManage of [true, false, undefined]) {
      repository = canManage === undefined ? undefined : { providerType, canManage };
      const hrefs = links();
      for (const page of ["trackers"])
        assert.equal(hrefs.includes(`/projects/p/${page}`), canManage === true);
      assert.equal(
        hrefs.includes("/projects/p/sync"),
        canManage === true && providerType === "GITHUB",
      );
      for (const page of ["board", "dashboard", "time", "teams", "settings"])
        assert.ok(hrefs.includes(`/projects/p/${page}`));
      assert.ok(!hrefs.includes("/projects/p/notifications"));
    }
  }
});

test("Project name navigates directly to Kanban and only the separate switcher control opens its popup", () => {
  for (const repoId of ["p1", undefined]) {
    const render = mount(
      "src/components/repositories/RepositorySwitcher.tsx",
      "RepositorySwitcher",
      {
        "next/link": { default: "Link" },
        "next/navigation": { useParams: () => ({ repoId }) },
        "@/components/ui/Tooltip": { Tooltip: "Tooltip" },
        "@/hooks": {
          useAuth: () => ({ user: { identities: [] } }),
          useRepositories: () => ({
            repositories: [
              {
                id: "p1",
                displayName: "Internal Project",
                fullName: "owner/repo",
                isConnected: true,
              },
              { id: "p2", fullName: "owner/other", isConnected: true },
            ],
          }),
        },
        "@/stores": {
          useRepositoriesStore: (select) => select({ details: {}, fetchAvailable() {} }),
        },
        "@/constants": {
          ROUTES: { board: (id) => `/projects/${id}/board`, repositories: "/projects" },
        },
        "@/utils": { getErrorMessage: String },
        "./CreateRepositoryForm": { CreateRepositoryForm: "CreateRepositoryForm" },
        "./ImportRepositoryDialog": { ImportRepositoryDialog: "ImportRepositoryDialog" },
      },
    );
    const nodes = () => elements(render());
    const name = () => render().props.children[0];
    const popover = () => nodes().find((node) => node.type === "Popover");
    const trigger = () =>
      elements(nodes().find((node) => node.type === "PopoverTrigger")).find(
        (node) => node.type === "button",
      );
    assert.equal(name().type, "Link");
    assert.equal(name().props.href, repoId ? "/projects/p1/board" : "/projects");
    assert.equal(text(name()), repoId ? "Internal Project" : "Kanbangit");
    assert.equal(text(trigger()), "");
    assert.equal(trigger().props["aria-label"], "Chọn Project");
    assert.equal(popover().props.open, false);
    name().props.onClick();
    assert.equal(popover().props.open, false);
    popover().props.onOpenChange(true);
    assert.equal(popover().props.open, true);
    nodes()
      .find((node) => node.type === "Input")
      .props.onChange({ target: { value: "other" } });
    assert.ok(
      nodes().some((node) => node.type === "Link" && node.props.href === "/projects/p2/board"),
    );
    name().props.onClick();
    assert.equal(popover().props.open, false);
    popover().props.onOpenChange(true);
    assert.equal(nodes().find((node) => node.type === "Input").props.value, "");
  }
});

test("Project and personal completion remain visible while the selected chart and tooltip scope change together", () => {
  for (const language of ["vi", "en"]) {
    const progress = {
      total: 10,
      completed: 3,
      percentage: 30,
      historyIncomplete: false,
      series: [{ date: "2026-11-24", percentage: 30 }],
    };
    const personalProgress = {
      total: 4,
      completed: 3,
      percentage: 75,
      historyIncomplete: true,
      series: [{ date: "2026-11-24", percentage: null }],
    };
    const render = mount("src/components/dashboard/DashboardProgress.tsx", "DashboardProgress", {
      "@/providers/LanguageProvider": {
        useTranslation: () => (key, values) => translate(key, values, language),
      },
      "@/utils": { cn: (...values) => values.filter(Boolean).join(" ") },
      "./DashboardCharts": { ProgressChart: "ProgressChart" },
    });
    const props = { progress, personalProgress };
    const nodes = () => elements(render(props));
    const buttons = () => nodes().filter((node) => node.type === "button");
    const chart = () => nodes().find((node) => node.type === "ProgressChart");
    assert.match(text(render(props)), /3\/10/);
    assert.match(text(render(props)), /3\/4/);
    assert.doesNotMatch(text(render(props)), /dashboard\./);
    assert.equal(buttons()[0].props["aria-pressed"], true);
    assert.equal(chart().props.data, progress.series);
    assert.equal(chart().props.label, "dashboard.progress");
    assert.ok(
      !text(render(props)).includes(translate("dashboard.incompleteHistory", {}, language)),
    );
    buttons()[1].props.onClick();
    assert.equal(buttons()[1].props["aria-pressed"], true);
    assert.equal(chart().props.data, personalProgress.series);
    assert.equal(chart().props.label, "dashboard.myProgress");
    assert.ok(text(render(props)).includes(translate("dashboard.incompleteHistory", {}, language)));
    buttons()[0].props.onClick();
    assert.equal(chart().props.data, progress.series);
  }
});
