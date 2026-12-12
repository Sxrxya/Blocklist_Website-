import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        abyss: "#003135",
        "deep-teal": "#024950",
        lagoon: "#0FA4AF",
        mist: "#AFDDE5",
        frost: "#f2f8fbff",
        status: {
          restricted: "#9F2F4A",
          watch: "#5B4B8A",
          clear: "#1F6F54",
          draft: "#54666B",
        },
      },
      fontFamily: {
        heading: ["var(--font-manrope)", "Manrope", "sans-serif"],
        sans: ["var(--font-inter)", "Inter", "sans-serif"],
      },
      borderRadius: {
        card: "16px",
      },
      boxShadow: {
        soft: "0 4px 20px -4px rgba(0, 49, 53, 0.08), 0 1px 3px rgba(0, 49, 53, 0.04)",
        "soft-dark": "0 10px 30px -6px rgba(0, 14, 16, 0.55)",
      },
    },
  },
  plugins: [],
};

export default config;
