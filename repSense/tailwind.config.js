/** @type {import('tailwindcss').Config} */
module.exports = {
  // NOTE: Update this to include the paths to all files that contain Nativewind classes.
  content: ["./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: '#374741',
        secondary: '#494c65',
        secondaryDark: "#2b2d3b",
        accent: '#DDDE68',
        accent2:  '#BCFF00'
      }
    },
  },
  plugins: [],
}