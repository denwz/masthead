import { space } from "./Layout";
import type { TypeRoleName } from "./TypeRoles";

/**
 * Every character UnifrakturMaguntia draws that a name can hold. It has no Turkish ğ, ş, ı or İ, and lacks some
 * Polish, Czech and Romanian letters, so a phone would set those in another face (docs/specs/016-a-warmer-paper.md, item 5).
 */
const blackletterName = /^[\u0020-\u007e\u00a0-\u00f6\u00f8-\u00ffŒœŠšŸŽžẞ–—‘’‚“”„•…€™]*$/;

/** The face a Paper's name is printed in: blackletter, or the headline face when blackletter can't set it whole. */
export function nameplateRole(paperName: string, size: "large" | "small"): TypeRoleName {
  const blackletter = blackletterName.test(paperName.normalize("NFC"));
  if (size === "large") {
    return blackletter ? "masthead" : "mastheadPlain";
  }
  return blackletter ? "mastheadSmall" : "mastheadPlainSmall";
}

/**
 * Blackletter's last "f" reaches past its own width, by up to 3 points in the nameplate, and iOS cuts off what is
 * drawn outside a text's box. This makes the box wider on both sides and leaves the room for the letters as it was.
 */
export const nameplateOverhang = { marginHorizontal: -space.xs, paddingHorizontal: space.xs } as const;
