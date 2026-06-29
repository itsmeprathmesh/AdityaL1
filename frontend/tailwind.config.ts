import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        space: {
          black: "#05070D",
          navy: "#071330",
          panel: "rgba(7, 19, 48, 0.72)",
          border: "rgba(0, 229, 255, 0.22)"
        },
        isro: {
          orange: "#FF8C00",
          cyan: "#00E5FF",
          blue: "#2979FF",
          green: "#00E676",
          yellow: "#FFD600",
          white: "#F8F9FA"
        }
      },
      boxShadow: {
        glowCyan: "0 0 32px rgba(0, 229, 255, 0.24)",
        glowOrange: "0 0 34px rgba(255, 140, 0, 0.26)",
        panel: "0 24px 80px rgba(0, 0, 0, 0.42)"
      },
      fontFamily: {
        display: ["Orbitron", "Rajdhani", "Inter", "system-ui", "sans-serif"],
        sans: ["Inter", "Poppins", "system-ui", "sans-serif"]
      },
      backgroundImage: {
        "radial-space": "radial-gradient(circle at 20% 15%, rgba(41,121,255,0.22), transparent 32%), radial-gradient(circle at 82% 22%, rgba(255,140,0,0.16), transparent 28%), linear-gradient(135deg, #05070D 0%, #071330 48%, #05070D 100%)"
      }
    }
  },
  plugins: []
};

export default config;

