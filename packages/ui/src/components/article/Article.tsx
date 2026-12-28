import type { ReactElement, ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { articleMeasure, buttonCornerRadius, pressedOpacity, space, touchTarget } from "../../tokens/Layout";
import { usePalette } from "../../tokens/Palette";
import { ImageWell } from "../edition/ImageWell";
import { Rule } from "../Rule";
import { OurWords } from "../StoryReading";
import { Type } from "../Type";

export type ArticleAction = {
  /** "Read the full story at …", naming the publisher. */
  label: string;
  onPress: () => void;
};

export type ArticleProps = {
  headline: string;
  source: string;
  byline?: string;
  /** "Published 07:12", written by the app. */
  published: string;
  standfirst?: string;
  /** The picture, drawn by the app in a 3:2 well; without one, a hairline takes its place. */
  renderImage?: () => ReactNode;
  /** Wraps the element the opening transition lands on: the picture, or the headline when there is none. */
  wrapZoomTarget?: (target: ReactElement) => ReactNode;
  /** The way on to the publisher's page; none when the whole story is here. */
  action?: ArticleAction;
  /** The whole story and its end, in place of the action. */
  children?: ReactNode;
  /** A line under the action, such as why it did not open. */
  notice?: string;
};

function zoomTarget(target: ReactElement, wrap: ArticleProps["wrapZoomTarget"]): ReactNode {
  return wrap === undefined ? target : wrap(target);
}

/**
 * One story as the paper holds it (spec 006, direction B): the picture edge to edge, the headline, who and when,
 * the standfirst, and then the whole story (spec 014) or the one way on to the publisher's page.
 */
export function Article({
  headline,
  source,
  byline,
  published,
  standfirst,
  renderImage,
  wrapZoomTarget,
  action,
  children,
  notice,
}: ArticleProps): React.JSX.Element {
  const palette = usePalette();
  return (
    <View style={styles.page}>
      {renderImage ? (
        zoomTarget(<ImageWell accessibilityLabel={headline}>{renderImage()}</ImageWell>, wrapZoomTarget)
      ) : (
        <View style={styles.column}>
          <Rule />
        </View>
      )}
      <View style={styles.column}>
        {zoomTarget(
          <Type role="headlineLead" accessibilityRole="header" style={styles.headline}>
            {headline}
          </Type>,
          renderImage ? undefined : wrapZoomTarget,
        )}
        <View style={styles.credits}>
          <Type role="byline">{source}</Type>
          {byline ? (
            <Type role="byline" tone="muted">
              {byline}
            </Type>
          ) : null}
          <OurWords>
            <Type role="dateline" tone="muted">
              {published}
            </Type>
          </OurWords>
        </View>
        {standfirst ? (
          <Type role="body" style={styles.standfirst}>
            {standfirst}
          </Type>
        ) : null}
        {children}
        <OurWords>
          {action ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={action.label}
              onPress={action.onPress}
              style={({ pressed }) => [styles.action, { backgroundColor: palette.accent }, pressed && styles.pressed]}
            >
              <Type role="sectionLabel" tone="paper" style={styles.centred}>
                {action.label}
              </Type>
            </Pressable>
          ) : null}
          {notice ? (
            <Type role="summary" tone="muted" style={[styles.notice, styles.centred]}>
              {notice}
            </Type>
          ) : null}
        </OurWords>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { width: "100%", maxWidth: articleMeasure + 2 * space.l, alignSelf: "center" },
  column: { paddingHorizontal: space.l },
  headline: { marginTop: space.l },
  credits: { marginTop: space.m, gap: space.xs },
  standfirst: { marginTop: space.l },
  action: {
    marginTop: space.xl,
    minHeight: touchTarget,
    borderRadius: buttonCornerRadius,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.l,
    paddingVertical: space.m,
  },
  pressed: { opacity: pressedOpacity },
  centred: { textAlign: "center" },
  notice: { marginTop: space.m },
});
