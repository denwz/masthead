import type { EditionBundle } from "./Bundle.ts";
import { editionDate } from "./Bundle.ts";
import type { DeliveryClock } from "./Delivery.ts";
import { deliveryAfter, ownDelivery } from "./Delivery.ts";

/** The local date of the delivery an Edition cut off at this instant comes with, where the reader is. */
export function readerDate(clock: DeliveryClock, cutoff: number): string {
  return editionDate(ownDelivery(clock, cutoff), clock.timezone);
}

/**
 * The Edition as this reader reads it (docs/specs/010-your-morning.md, item 5): dated on the local day of
 * its delivery where the reader is, with the reader's next delivery. The stories are untouched.
 */
export function forReader(bundle: EditionBundle, clock: DeliveryClock): EditionBundle {
  return retime({ ...bundle, date: readerDate(clock, bundle.edition.cutoff) }, clock);
}

/**
 * The Edition on the phone after the reader changes their delivery time or timezone (items 6 and 7): its
 * date stays, and the next one comes at the new time on the following day, where the reader now is.
 */
export function retime(bundle: EditionBundle, clock: DeliveryClock): EditionBundle {
  return {
    ...bundle,
    paper: { ...bundle.paper, timezone: clock.timezone },
    edition: { ...bundle.edition, nextDelivery: deliveryAfter(clock, bundle.date) },
  };
}
