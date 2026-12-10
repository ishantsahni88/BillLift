import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: '#1F5F5B',
        secondary: '#E9DCC9',
        pay: '#2E7D5B',
        pass: '#6B7280',
        warning: '#D97706',
        error: '#B42318',
        background: '#F7F5F2',
        surface: '#FFFFFF',
        subtle: '#E5E1DA',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

export default config
