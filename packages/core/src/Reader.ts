import type { EditionBundle } from "./Bundle.ts";
import { editionDate } from "./Bundle.ts";
import type { DeliveryClock } from "./Delivery.ts";
import { deliveryAfter, editionHour, ownDelivery, readerHour, standsIn } from "./Delivery.ts";

/** The local date of the delivery an Edition cut off at this instant comes with, where the reader is. */
export function readerDate(clock: DeliveryClock, cutoff: number): string {
  return editionDate(ownDelivery(clock, cutoff), clock.timezone);
}

/**
 * An Edition for the day of an instant. When a paper is still due that day, it is kept under the day before, so that
 * the due one comes too.
 */
function onDayOf(bundle: EditionBundle, clock: DeliveryClock, instant: number): EditionBundle {
  const day = editionDate(instant, clock.timezone);
  const dayBefore = new Date(Date.parse(day) - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const due = deliveryAfter(clock, dayBefore);
  const isDueYet = due > instant && editionDate(due, clock.timezone) === day;
  return retime(isDueYet ? { ...bundle, date: dayBefore, printedOn: day } : { ...bundle, date: day }, clock);
}

/**
 * The Edition as this reader reads it (docs/specs/010-your-morning.md, item 5): dated on the local day of
 * its delivery where the reader is, with the reader's next delivery. The stories are untouched.
 *
 * One that stands in for the paper of the delivery is for the day it was cut off (spec 021, step 3).
 */
export function forReader(bundle: EditionBundle, clock: DeliveryClock, delivery: number): EditionBundle {
  const { cutoff } = bundle.edition;
  return standsIn(cutoff, delivery)
    ? onDayOf(bundle, clock, cutoff)
    : retime({ ...bundle, date: readerDate(clock, cutoff) }, clock);
}

/**
 * The date of the last delivery an Edition is for: its own, or a later one whose stories it holds already. The reader
 * can move a delivery to before the paper they printed, or fly east past it (spec 021, step 3): no paper with older
 * stories comes then.
 */
export function deliveredDate(
  { date, edition }: Pick<EditionBundle, "date" | "edition">,
  clock: DeliveryClock,
): string {
  const next = deliveryAfter(clock, date);
  return editionHour(edition.cutoff) < readerHour(next)
    ? date
    : deliveredDate({ date: editionDate(next, clock.timezone), edition }, clock);
}

/**
 * An Edition the reader printed when they wanted it (spec 021, step 3), after the paper kept under the date in `last`.
 * It is for that day, and the next paper still comes at its own time. Printed in the last hour before that, from the
 * stories it would hold itself, it is that paper.
 */
export function printedNow(
  assembled: EditionBundle,
  clock: DeliveryClock,
  { now, last }: { now: number; last: string },
): EditionBundle {
  const bundle = { ...assembled, printedAt: now };
  const printed = onDayOf(bundle, clock, now);
  const delivered = deliveredDate(printed, clock);
  if (delivered !== printed.date) {
    return retime({ ...bundle, date: delivered }, clock);
  }
  // After a flight west the phone's day can be before the last paper's.
  return printed.date < last ? retime({ ...bundle, date: last }, clock) : printed;
}

/**
 * The Edition on the phone after the reader changes their delivery time or timezone (items 6 and 7): its
 * date stays, and the next one comes at the new time on the next day they chose, where the reader now is.
 */
export function retime(bundle: EditionBundle, clock: DeliveryClock): EditionBundle {
  return {
    ...bundle,
    paper: { ...bundle.paper, timezone: clock.timezone },
    edition: { ...bundle.edition, nextDelivery: deliveryAfter(clock, deliveredDate(bundle, clock)) },
  };
}
