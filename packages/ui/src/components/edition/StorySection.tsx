import { Type } from "../Type";

/** The name of a story's Section above its headline, on the Front Page (docs/specs/016-a-warmer-paper.md, item 2). */
export function StorySection({ name }: { name: string | undefined }): React.JSX.Element | null {
  return name === undefined ? null : (
    <Type role="sectionLabel" tone="accent">
      {name}
    </Type>
  );
}
