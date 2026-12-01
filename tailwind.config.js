/** @type {import('tailwindcss').Config} */
module.exports = {
  // Every file that uses Nativewind classes lives under src/.
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  // Lets the app switch Light/Dark/System. NativeWind crashes on web without it.
  darkMode: "class",
  presets: [require("nativewind/preset")],
  theme: {
    extend: {},
  },
  plugins: [],
};
