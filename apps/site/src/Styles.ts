import type { EditionFontName } from "@slowpaper/ui/src/fonts/EditionFonts.ts";
import { articleMeasure, paperMeasure, space, touchTarget } from "@slowpaper/ui/src/tokens/Layout.ts";
import { dayEdition, nightEdition, type Palette } from "@slowpaper/ui/src/tokens/Tones.ts";
import { type TypeRole, typeRoleNames, typeRoles } from "@slowpaper/ui/src/tokens/TypeRoles.ts";

import { fontStack } from "./Fonts.ts";

/** Points become rem, so the reader's own text size scales everything. */
const rem = (points: number) => `${points / 16}rem`;

const tones = (palette: Palette) => Object.entries(palette).map(([tone, colour]) => `--${tone}: ${colour};`);

function typeVariables(name: string, role: TypeRole): string[] {
  const lineHeight = role.lineHeight === undefined ? "normal" : (role.lineHeight / role.size).toFixed(3);
  return [
    `--${name}: ${rem(role.size)}/${lineHeight} ${fontStack(role.font)};`,
    `--${name}-tracking: ${((role.letterSpacing ?? 0) / role.size).toFixed(4)}em;`,
  ];
}

export type Stylesheet = { css: string; fonts: EditionFontName[] };

/** site.css with the design tokens of packages/ui in front, and a font face for each type role it uses. */
export function stylesheet(siteCss: string): Stylesheet {
  const used = typeRoleNames.filter((name) => siteCss.includes(`var(--${name})`));
  const fonts = [...new Set(used.map((name) => typeRoles[name].font))];
  const faces = fonts.map(
    (font) =>
      `@font-face { font-family: ${font}; src: url(/fonts/${font}.woff2) format("woff2"); font-display: swap; }`,
  );
  const variables = [
    ...tones(dayEdition),
    ...used.flatMap((name) => typeVariables(name, typeRoles[name])),
    ...Object.entries(space).map(([name, points]) => `--space-${name}: ${rem(points)};`),
    `--measure: ${rem(articleMeasure)};`,
    `--paper-measure: ${rem(paperMeasure)};`,
    `--touch-target: ${rem(touchTarget)};`,
  ];
  const css = [
    ...faces,
    `:root { color-scheme: light dark; ${variables.join(" ")} }`,
    `@media (prefers-color-scheme: dark) { :root { ${tones(nightEdition).join(" ")} } }`,
    siteCss,
  ].join("\n");
  return { css, fonts };
}
