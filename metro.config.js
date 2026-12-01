const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

// Drizzle migrations. Must come before withNativeWind.
config.resolver.sourceExts.push("sql");

// Browser testing only: expo-sqlite on web needs wasm files.
// The headers it needs come from scripts/web-test-proxy.js.
config.resolver.assetExts.push("wasm");

module.exports = withNativeWind(config, { input: "./src/global.css" });
