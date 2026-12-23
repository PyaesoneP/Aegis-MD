import type { Config } from 'tailwindcss'

// White form, ink panel. The only colours are the five ATS levels, so a level
// is never mistaken for decoration.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#11181c',
        'ink-2': '#1d272d',
        'ink-3': '#33414a',
        muted: '#56646c',
        mist: '#b3c0c7',
        line: '#d5dcdf',
        field: '#f2f5f6',
        alert: '#b42318',
      },
      fontFamily: { sans: ['Geist', 'system-ui', 'sans-serif'] },
      keyframes: {
        settle: { from: { opacity: '0', transform: 'translateY(10px)' }, to: { opacity: '1', transform: 'none' } },
        scan: { '0%, 100%': { opacity: '.35' }, '50%': { opacity: '1' } },
      },
      animation: { settle: 'settle .4s cubic-bezier(.2,.8,.2,1) both', scan: 'scan 1.5s ease-in-out infinite' },
    },
  },
  plugins: [],
} satisfies Config
