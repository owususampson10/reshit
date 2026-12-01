module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ["babel-preset-expo", { jsxImportSource: "nativewind" }],
      "nativewind/babel",
    ],
    // Puts Drizzle's .sql migration files into the app as text.
    // After changing one, start Expo with --clear.
    plugins: [["inline-import", { extensions: [".sql"] }]],
  };
};
