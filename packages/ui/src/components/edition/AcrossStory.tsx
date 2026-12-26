import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { space } from "../../tokens/Layout";
import type { TypeRoleName } from "../../tokens/TypeRoles";
import { Type } from "../Type";
import { ImageWell } from "./ImageWell";
import { StoryLink, type StoryOpening, zoomSource } from "./StoryLink";
import { StorySection } from "./StorySection";

/** How large a story across several columns is set: the Front Page's main one, a Section's, or a later one. */
export type AcrossStorySize = "lead" | "sectionLead" | "later";

const roles: Record<AcrossStorySize, { headline: TypeRoleName; summary: TypeRoleName }> = {
  lead: { headline: "headlineLead", summary: "standfirst" },
  sectionLead: { headline: "headlineSection", summary: "summary" },
  later: { headline: "headline", summary: "summary" },
};

export type AcrossStoryProps = StoryOpening & {
  size: AcrossStorySize;
  section?: string;
  headline: string;
  /** Sets the headline smaller, as a share of its size, so that a very long word stays whole. */
  headlineScale?: number;
  standfirst?: string;
  /** The most lines the standfirst takes. */
  summaryLines?: number;
  source: string;
  /** How wide its words are set, in points. */
  textWidth: number;
  picture?: { width: number; height: number; wordsBeside: boolean; render: () => ReactNode };
  /** Between its picture and the words beside it, in points. */
  gap: number;
};

/** On a wide page, a story across several columns, its words under or beside its picture (docs/specs/019-one-wide-page.md). */
export function AcrossStory({
  size,
  section,
  headline,
  headlineScale,
  standfirst,
  summaryLines,
  source,
  textWidth,
  picture,
  gap,
  wrapZoomSource,
  ...opening
}: AcrossStoryProps): React.JSX.Element {
  const role = roles[size];
  return (
    <StoryLink section={section} headline={headline} source={source} {...opening}>
      <View style={picture?.wordsBeside === true ? [styles.beside, { gap }] : styles.under}>
        {picture === undefined ? null : (
          <View style={{ width: picture.width }}>
            {zoomSource(<ImageWell height={picture.height}>{picture.render()}</ImageWell>, wrapZoomSource)}
          </View>
        )}
        <View style={[styles.words, { width: textWidth }]}>
          <StorySection name={section} />
          {zoomSource(
            <Type role={role.headline} sizeScale={headlineScale}>
              {headline}
            </Type>,
            picture ? undefined : wrapZoomSource,
          )}
          {standfirst ? (
            <Type role={role.summary} numberOfLines={summaryLines}>
              {standfirst}
            </Type>
          ) : null}
          <Type role="credit" tone="muted">
            {source}
          </Type>
        </View>
      </View>
    </StoryLink>
  );
}

const styles = StyleSheet.create({
  under: { gap: space.s },
  beside: { flexDirection: "row" },
  words: { gap: space.s },
});
