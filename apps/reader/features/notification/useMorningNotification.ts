import { useEffect } from "react";
import { AppState } from "react-native";

import { router } from "../app-shell/Router";
import { closePublisherPage } from "../article/PublisherPage";
import { deliveryTime } from "../delivery/DeliveryTime";
import { openTodaysEdition } from "../edition/TodaysEdition";
import { morningNotification } from "./MorningNotification";
import { phoneNotifications } from "./PhoneNotifications";

/** Back to the Edition from wherever the reader left the app, with today's on it (spec 011, item 7). */
function openFromNotification(): void {
  closePublisherPage().catch((cause: unknown) => {
    console.error("The publisher's page could not be closed", cause);
  });
  router.dismissTo("/");
  openTodaysEdition();
}

/**
 * Keeps the week of notifications current while the reader is in the app, and answers a tap on one. Give it
 * `isReady` once the screens are there to go to; a tap that started the app opens on the Edition anyway.
 */
export function useMorningNotification(isReady: boolean): void {
  useEffect(() => {
    if (morningNotification === null) {
      return undefined;
    }
    const notification = morningNotification;
    const onOpen = (): void => {
      notification.clearDelivered();
      notification.refresh();
    };
    if (AppState.currentState === "active") {
      onOpen();
    }
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        onOpen();
      }
    });
    const stopFollowingTime = deliveryTime.subscribe(notification.refresh);
    return () => {
      appState.remove();
      stopFollowingTime();
    };
  }, []);

  useEffect(() => (isReady ? phoneNotifications?.onTap(openFromNotification) : undefined), [isReady]);
}
