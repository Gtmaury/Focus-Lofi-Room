/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        espresso: "#1B130E",
        walnut: {
          dark: "#241913",
          light: "#3D2B21",
        },
        parchment: "#F4E7D3",
        sand: "#BFA88F",
        amber: {
          candle: "#E8A84E",
          hover: "#F2BA68",
        },
        terracotta: {
          DEFAULT: "#D97757",
          hover: "#E88B6D",
        },
      },
      borderRadius: {
        cozy: "8px",
      },
    },
  },
  plugins: [],
};
