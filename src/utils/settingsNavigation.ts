import type { MouseEvent } from "react";

/** Prevent native fragment jumping; keep normal modified-click and URL behavior. */
export function navigateSettingsSection(event: MouseEvent<HTMLAnchorElement>, id: string) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return false;
  const target = document.getElementById(id);
  if (!target) return false;
  event.preventDefault();
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Focus without scrolling first so keyboard navigation follows the chosen section.
  target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
  target.scrollIntoView({ behavior: reduceMotion ? "instant" : "smooth", block: "start" });
  const hash = `#${encodeURIComponent(id)}`;
  if (window.location.hash !== hash) window.history.pushState(window.history.state, "", hash);
  return true;
}
