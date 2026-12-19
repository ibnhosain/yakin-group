import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50:  '#eff4ff',
          100: '#dbe6fe',
          200: '#bfd0fe',
          300: '#93b3fd',
          400: '#6089f8',
          500: '#3d64f4',
          600: '#2847e8',
          700: '#1f36d4',
          800: '#1f2fac',
          900: '#0f2d5e',
          950: '#0a1c3b',
        },
        emerald: {
          500: '#0d7c5f',
          600: '#0a6550',
        },
        gold: {
          200: '#f7e3a8',
          300: '#eecb76',
          400: '#e5a93a',
          500: '#c9902a',
          600: '#a8741c',
        },
        ink: {
          DEFAULT: '#0b1f45',
          soft: '#3b4a63',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(11, 31, 69, 0.04), 0 4px 16px -6px rgba(11, 31, 69, 0.08)',
        lift: '0 2px 4px rgba(11, 31, 69, 0.05), 0 14px 32px -12px rgba(11, 31, 69, 0.22)',
        gold: '0 8px 24px -10px rgba(201, 144, 42, 0.55)',
      },
      fontFamily: {
        sans: ['Hind Siliguri', 'Inter', 'system-ui', 'sans-serif'],
        bengali: ['Hind Siliguri', 'Noto Sans Bengali', 'sans-serif'],
        brand: ['Cinzel', 'Georgia', 'serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
}

export default config
