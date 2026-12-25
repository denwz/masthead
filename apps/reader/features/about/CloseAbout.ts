import { router } from "../app-shell/Router";

/** Back to the page that opened this one, or to the paper when a link opened the app here. */
export function closeAbout(): void {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace("/");
  }
}
