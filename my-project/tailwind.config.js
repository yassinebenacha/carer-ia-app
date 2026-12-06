/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          950: 'var(--color-ink-950)',
          800: 'var(--color-ink-800)',
          700: 'var(--color-ink-700)',
          500: 'var(--color-ink-500)',
          300: 'var(--color-ink-300)',
          200: 'var(--color-ink-200)',
          100: 'var(--color-ink-100)',
          50: 'var(--color-ink-50)',
        },
        brand: {
          700: 'var(--color-teal-700)',
          600: 'var(--color-teal-600)',
          500: 'var(--color-teal-500)',
          100: 'var(--color-teal-100)',
          50: 'var(--color-teal-50)',
        },
        cobalt: {
          700: 'var(--color-cobalt-700)',
          600: 'var(--color-cobalt-600)',
          100: 'var(--color-cobalt-100)',
          50: 'var(--color-cobalt-50)',
        },
        surface: {
          page: 'var(--surface-page)',
          DEFAULT: 'var(--surface-primary)',
          subtle: 'var(--surface-subtle)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
      },
      borderRadius: {
        control: 'var(--radius-control)',
        panel: 'var(--radius-panel)',
        modal: 'var(--radius-modal)',
      },
      boxShadow: {
        panel: 'var(--shadow-panel)',
        floating: 'var(--shadow-floating)',
      },
    },
  },
  plugins: [],
}