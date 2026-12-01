/** @type {import('tailwindcss').Config} */
module.exports = {
  // Every file that uses Nativewind classes lives under src/.
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {},
  },
  plugins: [],
};
