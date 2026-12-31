const fs = require("fs");
const path = require("path");

const { withDangerousMod, withXcodeProject } = require("expo/config-plugins");

const targetName = "ShareButton";
/** The storage that the app and the share button share. The files in share-button/ and SharedInbox.ts name it too. */
const entitlements = { "com.apple.security.application-groups": ["group.app.slowpaper.reader"] };
const swiftFiles = ["ShareViewController.swift", "SharedPage.swift"];
const pageScript = "SharedPage.js";
const settingsFiles = ["Info.plist", `${targetName}.entitlements`];

/** Copies the share button's own files into the iOS project, which Expo makes anew for each build. */
function withFiles(config) {
  return withDangerousMod(config, [
    "ios",
    (modConfig) => {
      const { projectRoot, platformProjectRoot } = modConfig.modRequest;
      const folder = path.join(platformProjectRoot, targetName);
      fs.mkdirSync(folder, { recursive: true });
      for (const name of [...swiftFiles, pageScript, ...settingsFiles]) {
        fs.copyFileSync(path.join(projectRoot, "share-button", name), path.join(folder, name));
      }
      return modConfig;
    },
  ]);
}

function addShareButton(project, { bundleIdentifier, version, appleTeamId }) {
  // Without these two lists the xcode package leaves out that the app needs the share button, and says nothing.
  project.hash.project.objects.PBXTargetDependency ??= {};
  project.hash.project.objects.PBXContainerItemProxy ??= {};

  const target = project.addTarget(targetName, "app_extension", targetName, bundleIdentifier);
  const group = project.addPbxGroup([...swiftFiles, pageScript, ...settingsFiles], targetName, targetName);
  project.addToPbxGroup(group.uuid, project.getFirstProject().firstProject.mainGroup);
  project.addBuildPhase(swiftFiles, "PBXSourcesBuildPhase", "Sources", target.uuid);
  project.addBuildPhase([pageScript], "PBXResourcesBuildPhase", "Resources", target.uuid);
  project.addBuildPhase([], "PBXFrameworksBuildPhase", "Frameworks", target.uuid);

  const settings = {
    APPLICATION_EXTENSION_API_ONLY: "YES",
    CODE_SIGN_ENTITLEMENTS: `"${targetName}/${targetName}.entitlements"`,
    CODE_SIGN_STYLE: "Automatic",
    CURRENT_PROJECT_VERSION: "1",
    DEVELOPMENT_TEAM: appleTeamId,
    INFOPLIST_FILE: `"${targetName}/Info.plist"`,
    MARKETING_VERSION: version,
    SWIFT_VERSION: "5.0",
    TARGETED_DEVICE_FAMILY: '"1,2"',
  };
  const configurations = project.pbxXCBuildConfigurationSection();
  const { buildConfigurations } = project.pbxXCConfigurationList()[target.pbxNativeTarget.buildConfigurationList];
  for (const { value } of buildConfigurations) {
    Object.assign(configurations[value].buildSettings, settings);
  }
}

/**
 * The share button in Safari and other apps (docs/specs/021-your-whole-morning.md, step 1): a small program of its
 * own inside the app, that leaves shared pages in a storage the app reads.
 */
module.exports = function withShareButton(config) {
  const { bundleIdentifier, appleTeamId } = config.ios;
  const button = { bundleIdentifier: `${bundleIdentifier}.share`, version: config.version, appleTeamId };
  config.ios.entitlements = { ...config.ios.entitlements, ...entitlements };
  // Expo's build service reads here which programs it has to sign, besides the app.
  config.extra.eas.build = {
    experimental: {
      ios: { appExtensions: [{ targetName, bundleIdentifier: button.bundleIdentifier, entitlements }] },
    },
  };
  return withXcodeProject(withFiles(config), (modConfig) => {
    addShareButton(modConfig.modResults, button);
    return modConfig;
  });
};
