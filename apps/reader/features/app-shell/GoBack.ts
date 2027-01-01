import { router } from "./Router";

/** To the page before this one, or to the paper when the app opened here. */
export function goBack(): void {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace("/");
  }
}
