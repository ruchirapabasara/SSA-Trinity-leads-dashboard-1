import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#128C7E", // WhatsApp teal
          dark: "#075E54",
          light: "#25D366",
        },
      },
    },
  },
  plugins: [],
};

export default config;
