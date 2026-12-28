import { describe, expect, it } from "@jest/globals";

import appConfig from "../../app.json";
import easConfig from "../../eas.json";
import { readersBuilds } from "../../plugins/withoutHomeNetwork";

describe("the builds readers get", () => {
  it("can't use plain http inside the reader's home", () => {
    expect(appConfig.expo.plugins).toContain("./plugins/withoutHomeNetwork");
  });

  it("are all the builds for the store", () => {
    const storeBuilds = Object.entries(easConfig.build).filter(([, build]) => build.distribution === "store");
    expect(readersBuilds).toEqual(storeBuilds.map(([name]) => name));
  });
});
