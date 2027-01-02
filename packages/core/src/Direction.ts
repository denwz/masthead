const letters = new RegExp(String.raw`\p{L}`, "gu");
const lettersFromRight = new RegExp(
  String.raw`[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]`,
  "u",
);

/**
 * Whether a text reads from the right: most of its letters do. Read from the letters, because feeds often name the
 * wrong language, and an Arabic headline may begin with an English name.
 */
export function readsFromRight(text: string): boolean {
  const found = text.match(letters) ?? [];
  return found.filter((letter) => lettersFromRight.test(letter)).length * 2 > found.length;
}
