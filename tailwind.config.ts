import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: { sans: ['"DM Sans Variable"', 'Arial', 'sans-serif'] },
      colors: {
        cream: '#f7f8f6',
        stone: {
          50: '#f6f8f8', 100: '#edf2f1', 200: '#dde4e3', 300: '#cbd5d5',
          400: '#74888b', 500: '#5e7075', 600: '#485c62', 700: '#31484e',
          800: '#223a40', 900: '#142f36',
          150: '#F1EFEA',
          250: '#E5E2DC',
        },
        forest: {
          50: '#e8f4f0',
          100: '#cae8e1',
          600: '#19746d',
          700: '#115952',
          800: '#103f40',
        },
      },
    },
  },
  plugins: [],
};

export default config;
