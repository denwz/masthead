import { useEffect } from "react";

import { router } from "./Router";

const scrollingKeys = new Set(["PageDown", "PageUp", "Home", "End", "ArrowDown", "ArrowUp", " "]);

const tickable = new Set(["checkbox", "switch"]);

/** The page the reader looks at: the nearest part around the middle of the window that scrolls. */
function pageInView(): HTMLElement | null {
  let element = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
  while (element !== null) {
    const { overflowY } = getComputedStyle(element);
    if (element instanceof HTMLElement && (overflowY === "auto" || overflowY === "scroll")) {
      return element;
    }
    element = element.parentElement;
  }
  return null;
}

function isTyping(): boolean {
  return document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement;
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) {
    return;
  }
  if (event.key === "Escape" && !isTyping() && router.canGoBack()) {
    router.back();
    return;
  }
  // A browser ticks a box with the space bar; React Native Web knows only Enter for boxes of its own.
  const focused = document.activeElement;
  if (event.key === " " && focused instanceof HTMLElement && tickable.has(focused.getAttribute("role") ?? "")) {
    event.preventDefault();
    if (!event.repeat) {
      focused.click();
    }
    return;
  }
  // The pages scroll inside the window, so until something in one has the focus the browser scrolls nothing.
  if (scrollingKeys.has(event.key) && document.activeElement === document.body) {
    const page = pageInView();
    if (page !== null) {
      page.tabIndex = -1;
      page.style.outline = "none";
      page.focus({ preventScroll: true });
    }
  }
}

/** On a computer, keys scroll the paper from the start, the space bar ticks a box and Escape closes a story or a sheet (spec 025, item 1). */
export function useKeyboard(): void {
  useEffect(() => {
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
}
