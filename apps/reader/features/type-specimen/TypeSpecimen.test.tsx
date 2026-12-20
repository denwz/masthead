import { describe, expect, it } from "@jest/globals";
import { typeRoleNames } from "@slowpaper/ui";
import { render, screen } from "@testing-library/react-native";

import { specimenSamples } from "./Samples";
import { TypeSpecimen } from "./TypeSpecimen";

describe("TypeSpecimen", () => {
  it("has one sample for every type role", () => {
    expect(specimenSamples.map((sample) => sample.role).sort()).toEqual([...typeRoleNames].sort());
  });

  it.each(specimenSamples)("shows the $name sample", async (sample) => {
    await render(<TypeSpecimen />);
    expect(screen.getByText(sample.text)).toBeTruthy();
  });

  it.each(specimenSamples)("reads the $name role as its name, then its sample", async (sample) => {
    await render(<TypeSpecimen />);
    expect(screen.getByLabelText(`${sample.name}. ${sample.text}`)).toBeTruthy();
  });
});
