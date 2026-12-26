import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";

import { Article } from "./article/Article";
import { StoryLink } from "./edition/StoryLink";
import { StoryReading } from "./StoryReading";
import { Type } from "./Type";

const headline = "الميناء يفتح من جديد";

describe("StoryReading", () => {
  it("gives a story's words its language, and its side when it reads from the right", async () => {
    await render(
      <StoryReading language="ar" fromRight>
        <StoryLink headline={headline} source="Al Mina">
          <Type role="headline">{headline}</Type>
        </StoryLink>
      </StoryReading>,
    );
    expect(screen.getByRole("link")).toHaveProp("accessibilityLanguage", "ar");
    expect(screen.getByText(headline)).toHaveStyle({ writingDirection: "rtl", textAlign: "right" });
  });

  it("leaves the paper's own stories, and its own words in a story, as they are", async () => {
    await render(
      <StoryReading language={null} fromRight={false}>
        <Type role="headline">Harbour reopens</Type>
      </StoryReading>,
    );
    const ours = screen.getByText("Harbour reopens");
    expect(ours.props.accessibilityLanguage).toBeUndefined();
    expect(ours).not.toHaveStyle({ writingDirection: "rtl" });

    const action = { label: "Read the full story at Al Mina", onPress: () => undefined };
    await render(
      <StoryReading language="ar" fromRight>
        <Article headline={headline} source="Al Mina" published="Published 07:12" action={action} />
      </StoryReading>,
    );
    expect(screen.getByRole("header")).toHaveStyle({ textAlign: "right" });
    expect(screen.getByText("Published 07:12")).not.toHaveStyle({ textAlign: "right" });
    expect(screen.getByText(action.label).props.accessibilityLanguage).toBeUndefined();
  });
});
