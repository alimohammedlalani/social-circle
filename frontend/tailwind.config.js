/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#FFF8F2',
        surface: '#FFFFFF',
        ink: '#1B1410',
        muted: '#6F645C',
        line: '#EADFD6',
        brand: {
          orange: '#F8731F',
          amber: '#F7A03C',
          sun: '#F2E27A',
          peach: '#EFB9A6',
          rose: '#EC6B7E',
        },
        ai: { DEFAULT: '#EDE7FF', ink: '#4B3A9E' },
        tint: {
          blue: '#E3ECFF',
          cream: '#FFF1D6',
          mint: '#DFF3E7',
          lilac: '#EADFFF',
          peach: '#FFE3D3',
        },
      },
      fontFamily: {
        display: ['"Inter Tight Variable"', '"Inter Tight"', 'system-ui', 'sans-serif'],
        sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        // Explicit display tokens only. Standard Tailwind sizes (text-xl, text-3xl, ...) are not overridden.
        'display-md': ['clamp(2.25rem, 4vw, 3.5rem)', { lineHeight: '1.02', letterSpacing: '-0.035em' }],
        'display-lg': ['clamp(2.75rem, 6vw, 4.5rem)', { lineHeight: '0.98', letterSpacing: '-0.04em' }],
        'display-xl': ['clamp(3.25rem, 9vw, 6rem)', { lineHeight: '0.95', letterSpacing: '-0.045em' }],
      },
      borderRadius: {
        DEFAULT: '16px',
        card: '24px',
        pill: '999px',
      },
      boxShadow: {
        soft: '0 20px 50px -20px rgba(120,60,20,.25)',
        lift: '0 28px 60px -24px rgba(120,60,20,.35)',
      },
      backgroundImage: {
        'brand-gradient':
          'radial-gradient(120% 90% at 0% 100%, #EC6B7E 0%, transparent 55%), radial-gradient(90% 80% at 25% 40%, #F8731F 0%, transparent 60%), radial-gradient(90% 90% at 80% 10%, #F2E27A 0%, transparent 55%), linear-gradient(135deg, #F7A03C 0%, #EFB9A6 100%)',
      },
    },
  },
  plugins: [],
};
