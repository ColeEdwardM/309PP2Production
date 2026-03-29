/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./src/**/*.{js,ts,jsx,tsx}", // ← IMPORTANT: broader match
  ],
  theme: {
    extend: {},
  },
  plugins: [],
};