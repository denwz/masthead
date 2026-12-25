import { describe, expect, it } from "@jest/globals";

import appConfig from "../../app.json";
import easConfig from "../../eas.json";
import { sourceMapPath } from "../../plugins/withReleaseSourceMap";

describe("a release build's source map", () => {
  it("is written by every release build", () => {
    expect(appConfig.expo.plugins).toContain("./plugins/withReleaseSourceMap");
  });

  it.each(["testflight", "production"] as const)("is kept with every %s build", (profile) => {
    expect(easConfig.build[profile].buildArtifactPaths).toContain(sourceMapPath);
  });
});
