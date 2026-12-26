import { EditorField, EditorRow, Rule, space, Type } from "@slowpaper/ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { languageOf, languagesNamed } from "./Languages";
import { chosenLabel, findLanguageLabel, noSuchLanguage } from "./SiteWords";

/** Every language by name, with a field that finds one by its English name or its own. */
export function LanguagePicker({
  chosen,
  onChoose,
}: {
  /** A language tag; null when nobody said which it is. */
  chosen: string | null;
  onChoose: (tag: string) => void;
}): React.JSX.Element {
  const [typed, setTyped] = useState("");
  const current = languageOf(chosen);
  const [first] = useState(current);
  // The one chosen before comes first, where the reader sees it. A new choice stays in its place under the finger.
  const found = [...languagesNamed(typed)].sort((a, b) => Number(b === first) - Number(a === first));
  return (
    <View>
      <Type role="byline" tone="muted" style={styles.label}>
        {findLanguageLabel}
      </Type>
      <EditorField
        label={findLanguageLabel}
        autoFocus={false}
        value={typed}
        onChangeText={setTyped}
        onSubmit={() => {
          const [only, ...others] = found;
          if (only !== undefined && others.length === 0) {
            onChoose(only.tag);
          }
        }}
      />
      {found.length === 0 ? (
        <Type role="summary" tone="muted" style={styles.label}>
          {noSuchLanguage}
        </Type>
      ) : null}
      {found.map((language, index) => (
        <View key={language.tag}>
          {index > 0 ? <Rule /> : null}
          <EditorRow
            title={language.name}
            detail={language.ownName === language.name ? undefined : language.ownName}
            aside={language === current ? chosenLabel : undefined}
            onPress={() => onChoose(language.tag)}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { marginVertical: space.s },
});
