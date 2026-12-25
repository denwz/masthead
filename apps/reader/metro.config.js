const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// assets/licences.txt ships as a file beside the JavaScript bundle, not inside it (ADR 0002, condition 5).
config.resolver.assetExts.push("txt");

module.exports = config;
