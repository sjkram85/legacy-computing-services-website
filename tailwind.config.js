/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './*.html',
    './prism/*.html',
    './speculum-form/*.html',
    './account/*.html',
    './account/*.js',
    './js/*.js',
    './assets/*.js',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        cyber: {
          obsidian: '#0B131E',
          slate: '#111B29',
          card: '#131E2D',
          elevated: '#182538',
          cyan: '#18A2D6',
          teal: '#00B4D8',
          silver: '#CBD5E1',
          emerald: '#10B981',
        },
      },
      boxShadow: {
        'cyber-cyan': '0 0 34px -6px rgba(24, 162, 214, 0.36)',
        'cyber-silver': '0 14px 34px -12px rgba(2, 6, 23, 0.75)',
      },
    },
  },
  plugins: [],
};
