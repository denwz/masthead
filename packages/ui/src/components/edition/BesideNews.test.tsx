import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";

import { BesideNews, OwnPages } from "./BesideNews";

describe("BesideNews", () => {
  it("reads the news first, and then each part of the reader's own column", async () => {
    await render(
      <BesideNews
        news={<Text>the news</Text>}
        newsWidth={842}
        own={[
          { key: "day", content: <Text>the day</Text> },
          { key: "parked", content: <Text>the pages</Text> },
        ]}
        ownWidth={266}
        gap={22}
      />,
    );
    expect(screen.getAllByText(/^the /).map((text) => text.props.children)).toEqual([
      "the news",
      "the day",
      "the pages",
    ]);
    const news = screen.getByText("the news").parent;
    expect(news?.props.collapsable).toBe(false);
    expect(StyleSheet.flatten(news?.props.style).width).toBe(842);
  });
});

describe("OwnPages", () => {
  it("prints the pages in order under a header", async () => {
    const pages = ["one", "two"].map((key) => ({ key, page: <Text>{`page ${key}`}</Text> }));
    await render(<OwnPages heading="Parked" pages={pages} />);
    expect(screen.getByRole("header", { name: "Parked" })).toBeOnTheScreen();
    expect(screen.getAllByText(/^page /).map((text) => text.props.children)).toEqual(["page one", "page two"]);
  });
});
