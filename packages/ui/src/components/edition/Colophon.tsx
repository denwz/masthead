import { Fragment, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { pressedOpacity, space, touchTarget } from "../../tokens/Layout";
import { Nameplate } from "../Nameplate";
import { Rule } from "../Rule";
import { Type } from "../Type";
import { LinkPressable } from "../UnderPointer";

export type ColophonProps = {
  paperName: string;
  drawing: ReactNode;
  /** Closes the Edition, such as "That's the paper for Monday, 14 December." */
  line: string;
  nextLine: string;
  /** A quiet link right under the next line, "Change the time" (docs/specs/010-your-morning.md, decision 5). */
  nextAction?: ColophonAction;
  /** What the Edition held. Left out on a quiet day. */
  detail?: string;
  /** What this Edition had to do without, such as a source that did not answer (spec 017, item 7). */
  notes?: string[];
  /** Quiet links after the colophon, such as "Read another paper" (spec 007, item 6) and "Edit this paper" (spec 009). */
  actions?: ColophonAction[];
  /** On the reader's first day, a heading, a line and one link before the others (docs/specs/012-launch-essentials.md, item 4). */
  invitation?: { title: string; line: string; action: ColophonAction };
};

/** `note` stands under the link, such as what came of it. */
export type ColophonAction = { label: string; onPress: () => void; note?: string };

function QuietLink({ action, spaced = false }: { action: ColophonAction; spaced?: boolean }): React.JSX.Element {
  return (
    <LinkPressable
      underlines="all"
      accessibilityRole="link"
      onPress={action.onPress}
      style={({ pressed }) => [styles.action, spaced && styles.spacedAction, pressed && styles.pressed]}
    >
      <Type role="sectionLabel" tone="accent" style={styles.centred}>
        {action.label}
      </Type>
    </LinkPressable>
  );
}

export function Colophon({
  paperName,
  drawing,
  line,
  nextLine,
  nextAction,
  detail,
  notes = [],
  actions = [],
  invitation,
}: ColophonProps): React.JSX.Element {
  return (
    <View style={styles.colophon} accessibilityRole="summary">
      <Rule weight="double" tone="ink" />
      <View style={styles.body}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {drawing}
        </View>
        <Nameplate paperName={paperName} size="small" />
        <Type role="headline" style={[styles.centred, styles.spaced]}>
          {line}
        </Type>
        <Type role="standfirst" style={styles.centred}>
          {nextLine}
        </Type>
        {nextAction ? <QuietLink action={nextAction} /> : null}
        {detail ? (
          <Type role="credit" tone="muted" style={[styles.centred, styles.spaced]}>
            {detail}
          </Type>
        ) : null}
        {notes.map((note) => (
          <Type key={note} role="credit" tone="muted" style={styles.centred}>
            {note}
          </Type>
        ))}
        {invitation ? (
          <>
            <Type role="headline" accessibilityRole="header" style={[styles.centred, styles.invitation]}>
              {invitation.title}
            </Type>
            <Type role="summary" tone="muted" style={styles.centred}>
              {invitation.line}
            </Type>
            <QuietLink action={invitation.action} />
          </>
        ) : null}
        {actions.map((action, index) => (
          <Fragment key={index}>
            <QuietLink action={action} spaced={index === 0} />
            {action.note ? (
              <Type role="credit" tone="muted" style={styles.centred}>
                {action.note}
              </Type>
            ) : null}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  colophon: { marginTop: space.xxl },
  body: { alignItems: "center", gap: space.s, paddingTop: space.xxl, paddingBottom: space.xxl * 2 },
  spaced: { marginTop: space.l },
  centred: { textAlign: "center" },
  action: { minHeight: touchTarget, justifyContent: "center", paddingHorizontal: space.l },
  invitation: { marginTop: space.xxl },
  spacedAction: { marginTop: space.s },
  pressed: { opacity: pressedOpacity },
});
