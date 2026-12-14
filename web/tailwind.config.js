/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx}", "./components/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "#6d28d9", dark: "#5b21b6", soft: "#ede9fe" },
      },
    },
  },
  plugins: [],
};
