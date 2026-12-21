import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        black: "#13205a",
        brand: "#2f63f0",
        neutral: { 50: "#f5f7ff", 100: "#edf0fd", 200: "#e1e6f8", 300: "#cfd6f0", 400: "#98a1c4", 500: "#6d769c", 600: "#535c85", 700: "#3b446f", 800: "#273062", 900: "#1a2458" },
      },
      fontFamily: {
        sans: ["var(--font-latin)", "var(--font-ui)", "system-ui", "sans-serif"],
        serif: ["var(--font-read)", "Georgia", "serif"],
      },
      keyframes: {
        sweep: {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(250%)" },
        },
      },
      animation: { sweep: "sweep 1.4s ease-in-out infinite" },
    },
  },
  plugins: [],
};

export default config;
