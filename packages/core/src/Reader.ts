import type { EditionBundle } from "./Bundle.ts";
import { editionDate } from "./Bundle.ts";
import type { DeliveryClock } from "./Delivery.ts";
import { deliveryAfter, ownDelivery, standsIn } from "./Delivery.ts";

/** The local date of the delivery an Edition cut off at this instant comes with, where the reader is. */
export function readerDate(clock: DeliveryClock, cutoff: number): string {
  return editionDate(ownDelivery(clock, cutoff), clock.timezone);
}

/** The day a stand-in was cut off, or the day before when a paper is still due that day, so that it comes too. */
function standInDate(clock: DeliveryClock, cutoff: number): string {
  const day = editionDate(cutoff, clock.timezone);
  const dayBefore = new Date(Date.parse(day) - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const due = deliveryAfter(clock, dayBefore);
  return due > cutoff && editionDate(due, clock.timezone) === day ? dayBefore : day;
}

/**
 * The Edition as this reader reads it (docs/specs/010-your-morning.md, item 5): dated on the local day of
 * its delivery where the reader is, with the reader's next delivery. The stories are untouched.
 *
 * One that stands in for the paper of the delivery is dated the day it was cut off (spec 021, step 3).
 */
export function forReader(bundle: EditionBundle, clock: DeliveryClock, delivery: number): EditionBundle {
  const { cutoff } = bundle.edition;
  const date = standsIn(cutoff, delivery) ? standInDate(clock, cutoff) : readerDate(clock, cutoff);
  return retime({ ...bundle, date }, clock);
}

/**
 * The Edition on the phone after the reader changes their delivery time or timezone (items 6 and 7): its
 * date stays, and the next one comes at the new time on the next day they chose, where the reader now is.
 */
export function retime(bundle: EditionBundle, clock: DeliveryClock): EditionBundle {
  return {
    ...bundle,
    paper: { ...bundle.paper, timezone: clock.timezone },
    edition: { ...bundle.edition, nextDelivery: deliveryAfter(clock, bundle.date) },
  };
}
