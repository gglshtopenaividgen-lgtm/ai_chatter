import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        cyber: {
          black: '#050505',
          gray: '#111111',
          border: '#222222',
        },
        neon: {
          green: '#00ff41',
          orange: '#ff5722',
          red: '#ff003c',
        }
      },
      boxShadow: {
        'neon-green': '0 0 5px theme("colors.neon.green"), 0 0 15px theme("colors.neon.green")',
        'neon-orange': '0 0 5px theme("colors.neon.orange"), 0 0 15px theme("colors.neon.orange")',
        'neon-red': '0 0 5px theme("colors.neon.red"), 0 0 15px theme("colors.neon.red")',
      }
    },
  },
  plugins: [
    require('@tailwindcss/typography'),
  ],
};
export default config;
