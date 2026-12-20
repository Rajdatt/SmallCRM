/** @type {import('tailwindcss').Config} */

// Bahi-khata palette: the red cloth-bound account book.
//   khata  — the red cloth cover (sidebar, auth cover)
//   stitch — the yellow thread that binds it
//   brand  — fountain-pen blue, for anything you can press
//   canvas — ledger paper
//   slip   — the yellow tear-off sheet every AI draft is written on
//
// `stone` / `slate` are both remapped to one ink-grey ramp and `violet` to
// blue-ink tints, so pages written against those names stay on palette.
const ink = {
  50: "#F5F7F3",
  100: "#ECEFEA",
  200: "#DADFD8",
  300: "#BEC6C1",
  400: "#8D98A0",
  500: "#5E6A78",
  600: "#465262",
  700: "#323D4F",
  800: "#232C3E",
  900: "#1A2236",
  950: "#111829",
};

const blueInk = {
  50: "#EEF2FB",
  100: "#DFE6F7",
  200: "#C0CDEE",
  300: "#95ABE0",
  400: "#6583CF",
  500: "#3E5FC0",
  600: "#2B4BAE",
  700: "#22409A",
  800: "#1B337C",
  900: "#162A66",
  950: "#0E1B45",
};

module.exports = {
  content: ["./app/**/*.{js,jsx}", "./components/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: blueInk[700], hover: blueInk[800], dark: blueInk[900], soft: blueInk[100] },
        khata: { light: "#B5303F", DEFAULT: "#9B1C2C", dark: "#7D1522", deep: "#5C0E18" },
        stitch: "#F2C94C",
        slip: { DEFAULT: "#FFF3B8", edge: "#E3CB63", ink: "#4A3C05" },
        canvas: "#F3F5F0",
        stone: ink,
        slate: ink,
        violet: blueInk,
      },
      fontFamily: {
        sans: ["var(--font-anek)", "system-ui", "sans-serif"],
        display: ["var(--font-anek)", "system-ui", "sans-serif"],
      },
      // Paper has crisp corners: the large radii are pulled in on purpose.
      borderRadius: {
        lg: "5px",
        xl: "6px",
        "2xl": "8px",
      },
      boxShadow: {
        lift: "0 0 0 1px rgb(34 64 154 / 0.5), 0 8px 16px -10px rgb(26 34 54 / 0.4)",
      },
    },
  },
  plugins: [],
};
