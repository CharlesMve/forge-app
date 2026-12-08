/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  future: {
    // Hover colours only on devices with a real pointer, so taps on iPhone never leave them stuck
    hoverOnlyWhenSupported: true,
  },
  theme: {
    extend: {
      // Used by the completed-set row highlight (bg-emerald-500/12)
      opacity: { 12: '0.12' },
    },
  },
  plugins: [],
};
