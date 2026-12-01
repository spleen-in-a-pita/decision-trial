import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        court: {
          bg: "#F8F9FA",
          card: "#FFFFFF",
          border: "#E2E8F0",
          text: "#0F172A",
          muted: "#64748B",
          gold: "#B45309",
          goldBg: "#FEF3C7",
          proceed: "#15803D",
          proceedBg: "#DCFCE7",
          abandon: "#B91C1C",
          abandonBg: "#FEE2E2",
        },
      },
    },
  },
  plugins: [],
};
export default config;
