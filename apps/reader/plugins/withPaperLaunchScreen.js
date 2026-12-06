const { withMod } = require("expo/config-plugins");

/**
 * expo-splash-screen only points the iOS launch screen at its SplashScreenBackground colour set when the splash
 * has an image. Without one, the launch screen keeps systemBackgroundColor and flashes white or black before the
 * paper appears. This points the launch screen at the colour set, which already holds the day and night papers.
 *
 * Mods run newest first, so this plugin must be listed before expo-splash-screen in app.json to run after it.
 */
const colourSetName = "SplashScreenBackground";

function pointAtPaperColourSet(storyboard) {
  const view = storyboard.document.scenes[0]?.scene[0]?.objects[0]?.viewController[0]?.view[0];
  const resources = storyboard.document.resources[0];
  if (view === undefined || resources === undefined) {
    throw new Error("withPaperLaunchScreen: SplashScreen.storyboard has no launch view or resources to update.");
  }
  view.color = [{ $: { key: "backgroundColor", name: colourSetName } }];
  delete resources.systemColor;
  resources.namedColor = [{ $: { name: colourSetName } }];
  return storyboard;
}

module.exports = function withPaperLaunchScreen(config) {
  return withMod(config, {
    platform: "ios",
    mod: "splashScreenStoryboard",
    action: (modConfig) => {
      modConfig.modResults = pointAtPaperColourSet(modConfig.modResults);
      return modConfig;
    },
  });
};
