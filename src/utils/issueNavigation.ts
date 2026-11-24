import { ROUTES } from "@/constants/routes";

export function isIssueDetailPath(pathname: string, repoId: string) {
  const prefix = ROUTES.issues(repoId) + "/";
  if (!pathname.startsWith(prefix)) return false;
  const segment = pathname.slice(prefix.length).replace(/\/$/, "");
  return !!segment && segment !== "new" && !segment.includes("/");
}
