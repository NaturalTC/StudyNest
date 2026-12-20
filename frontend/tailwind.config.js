/** @type {import('tailwindcss').Config} */

// Colors are CSS variables (see src/index.css) so light/dark mode swap
// automatically — no `dark:` duplicates needed for themed colors.
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`

export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        owl:     token('owl'),       // Pantone 280 — WSU brand blue
        paper:   token('paper'),     // page background
        surface: token('surface'),   // cards, panels
        sunken:  token('sunken'),    // inputs, hover fills, wells
        line:    token('line'),      // borders and dividers
        ink:     token('ink'),       // primary text
        muted:   token('muted'),     // secondary text
        action:  token('action'),    // buttons, links, focus
        'action-soft': token('action-soft'),
        lamp:    token('lamp'),      // points, ranks, live states
        'lamp-soft': token('lamp-soft'),
        good:    token('good'),
        'good-soft': token('good-soft'),
        bad:     token('bad'),
        'bad-soft': token('bad-soft'),

        // Legacy names, mapped onto the new tokens so any stragglers still theme.
        wsu: {
          blue:    token('action'),
          gold:    token('lamp'),
          navy:    token('ink'),
          slate:   token('muted'),
          mist:    token('sunken'),
          chalk:   token('paper'),
          crimson: token('bad'),
        },
      },
      fontFamily: {
        display: ['"Bodoni Moda"', 'Didot', 'Georgia', 'serif'],
        body:    ['Figtree', 'system-ui', 'sans-serif'],
        sans:    ['Figtree', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        // 13 / 15 / 17 / 20 / 24 / 32 / 44 / 64
        '2xs': ['0.75rem',  { lineHeight: '1rem' }],
        xs:   ['0.8125rem', { lineHeight: '1.15rem' }],
        sm:   ['0.9375rem', { lineHeight: '1.4rem' }],
        base: ['1.0625rem', { lineHeight: '1.6rem' }],
        lg:   ['1.25rem',   { lineHeight: '1.75rem' }],
        xl:   ['1.5rem',    { lineHeight: '2rem' }],
        '2xl': ['2rem',     { lineHeight: '2.4rem' }],
        '3xl': ['2.75rem',  { lineHeight: '3rem' }],
        '4xl': ['4rem',     { lineHeight: '4.1rem' }],
      },
      borderRadius: {
        card: '0.875rem',
      },
      boxShadow: {
        pop:  '0 12px 32px -12px rgb(var(--shadow) / 0.35), 0 2px 6px -2px rgb(var(--shadow) / 0.18)',
        lift: '0 1px 2px rgb(var(--shadow) / 0.08)',
      },
      keyframes: {
        fadeIn: {
          '0%':   { opacity: '0', transform: 'translateY(-4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        rise: {
          '0%':   { opacity: '0', transform: 'translateY(18px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'fadeIn 0.16s ease-out forwards',
        'rise':    'rise 0.7s cubic-bezier(0.2, 0.7, 0.2, 1) both',
      },
    },
  },
  plugins: [],
}
