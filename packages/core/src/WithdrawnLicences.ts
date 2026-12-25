/**
 * The catalogue ids of sources whose publisher asked us to stop, or withdrew its licence (docs/specs/015-a-fuller-paper.md,
 * item 5). The next hourly run deletes everything stored from them, and takes their stories out of every published
 * file. An id stays here for good, and is no longer in the catalogue.
 */
export const withdrawnSources: readonly string[] = [];
