import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        claude: {
          bg: "#1a1a2e",
          surface: "#16213e",
          border: "#0f3460",
          accent: "#e94560",
          text: "#eaeaea",
          muted: "#a0a0b0",
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
